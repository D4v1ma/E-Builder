// Generic hands-on assembly engine shared by the PC workshop and the phone lab.
//
// Concepts:
//  - Slot:    a place a part can be installed. Anchored to the base model or to another part.
//  - Install: a placed part. Installing can create child slots, screws and actions.
//  - Screw:   a fastener the player must drive before the part counts as secured.
//  - Cable:   a connection the player plugs once both ends exist.
//  - Action:  any other tap-able task (thermal paste, socket latch, peel film...).
import * as THREE from 'three';
import { h, mount, clearUI, toast, modal, money } from '../ui/ui.js';
import { highlightBox, marker, cyl, cableMesh, M, colorMat } from '../core/kit.js';
import { sfx } from '../core/audio.js';

let uidCounter = 1;
const UP = new THREE.Vector3(0, 1, 0);

export class AssemblyMode {
  constructor(app, { job, selection, title }) {
    this.app = app;
    this.stage = app.stage;
    this.job = job;
    this.sel = selection; // { cat: part }
    this.title = title;
    this.slots = [];
    this.installs = [];
    this.screws = [];
    this.actions = [];
    this.cables = new Map(); // id -> { def, mesh }
    this.cableMarkers = new Map();
    this.items = [];
    this.selected = null;
    this.flags = {};
    this.root = new THREE.Group();
  }

  // ---------- subclass hooks ----------
  buildBase() {}
  createModel(/* part, item */) { return new THREE.Group(); }
  onInstalled(/* inst */) {}
  onRemoved(/* inst */) {}
  cableDefs() { return []; }
  checklist() { return []; }
  itemsFor(part) { return [{ part, label: part.name }]; }
  async powerOn() { return { booted: false, lines: [] }; }
  resetView() {}

  // ---------- lifecycle ----------
  start() {
    this.stage.world.add(this.root);
    this.buildBase();
    for (const part of Object.values(this.sel)) {
      if (!part) continue;
      for (const it of this.itemsFor(part)) this.items.push({ uid: uidCounter++, installed: false, ...it });
    }
    this.stage.onTap = (hit) => this.onTap(hit);
    this.stage.updaters.add((dt, t) => this.animate(dt, t));
    this.buildHUD();
    this.resetView();
    this.refresh();
  }

  animate(dt, t) {
    const pulse = 0.18 + 0.14 * Math.sin(t * 5);
    for (const s of this.slots) if (s.hl.visible) s.hl.material.opacity = pulse;
    const mk = 0.55 + 0.35 * Math.sin(t * 6);
    for (const s of this.screws) if (s.marker.visible) s.marker.material.opacity = mk;
    for (const a of this.actions) if (a.marker.visible) a.marker.material.opacity = mk;
    for (const m of this.cableMarkers.values()) m.material.opacity = mk;
  }

  // ---------- slots ----------
  /**
   * @param parent  Object3D to anchor to (base model or a part's model)
   * @param opts    { id, label, accepts(part,item), check(part,item)->err, pos, rot, size:[w,h,d],
   *                  center:[x,y,z] (hit box offset), approach:[x,y,z], owner: install|null }
   */
  addSlot(parent, opts) {
    const anchor = new THREE.Object3D();
    anchor.position.fromArray(opts.pos || [0, 0, 0]);
    if (opts.rot) anchor.rotation.set(...opts.rot);
    parent.add(anchor);
    const [w, hh, d] = opts.size || [4, 4, 4];
    const hl = highlightBox(w, hh, d);
    hl.position.fromArray(opts.center || [0, 0, 0]);
    hl.visible = false;
    anchor.add(hl);
    const slot = { ...opts, anchor, hl, occupied: null };
    this.stage.addPickable(hl, { type: 'slot', slot });
    this.slots.push(slot);
    if (opts.owner) opts.owner.childSlots.push(slot);
    return slot;
  }

  removeSlot(slot) {
    this.stage.removePickable(slot.hl);
    slot.anchor.parent && slot.anchor.parent.remove(slot.anchor);
    this.slots = this.slots.filter((s) => s !== slot);
  }

  // ---------- screws ----------
  addScrews(inst, positions, normal = [0, 1, 0], opts = {}) {
    const n = new THREE.Vector3(...normal).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, n);
    const headR = opts.r || 0.32;
    for (const p of positions) {
      const holder = new THREE.Group();
      holder.position.fromArray(p);
      holder.quaternion.copy(q);
      inst.obj.add(holder);
      const screw = new THREE.Group();
      const head = cyl(headR, headR, headR * 0.6, opts.mat || M.steelLight, 12);
      head.position.y = headR * 0.3;
      screw.add(head);
      const slotMark = cyl(headR * 0.15, headR * 0.15, 0.02, M.plasticBlack, 6);
      slotMark.scale.set(5, 1, 1); slotMark.position.y = headR * 0.61;
      screw.add(slotMark);
      screw.visible = false;
      holder.add(screw);
      const mk = marker(opts.marker || headR * 1.6, 0xffc23f);
      mk.position.y = headR;
      holder.add(mk);
      const s = { inst, holder, screw, marker: mk, done: false, headR };
      this.stage.addPickable(mk, { type: 'screw', screw: s });
      this.screws.push(s);
      inst.screws.push(s);
    }
  }

  driveScrew(s) {
    if (s.done) return;
    s.done = true;
    s.marker.visible = false;
    s.screw.visible = true;
    sfx.screw();
    const y0 = s.headR * 4;
    this.stage.tween(0.45, (k) => { s.screw.position.y = y0 * (1 - k); s.screw.rotation.y = k * Math.PI * 6; });
    this.refresh();
  }

  // ---------- actions ----------
  addAction(parent, pos, label, fn, opts = {}) {
    const mk = marker(opts.size || 1, opts.color || 0x5dff9d);
    mk.position.fromArray(pos);
    parent.add(mk);
    const a = { label, fn, marker: mk, done: false, owner: opts.owner || null };
    this.stage.addPickable(mk, { type: 'action', action: a });
    this.actions.push(a);
    if (opts.owner) opts.owner.actions.push(a);
    return a;
  }

  // ---------- installing ----------
  candidateSlots(item) {
    return this.slots.filter((s) => !s.occupied && s.accepts(item.part, item));
  }

  async install(item, slot) {
    const err = slot.check ? slot.check(item.part, item) : null;
    if (err) { sfx.error(); toast(err, 'error', 3800); this.app.shake(); return false; }
    const obj = this.createModel(item.part, item, slot);
    const inst = { item, part: item.part, slot, obj, childSlots: [], screws: [], actions: [], state: {} };
    slot.occupied = inst;
    item.installed = true;
    slot.anchor.add(obj);
    const ap = new THREE.Vector3(...(slot.approach || [0, 12, 0]));
    obj.position.copy(ap);
    this.installs.push(inst);
    this.stage.addPickable(obj, { type: 'part', inst });
    this.selected = null;
    this.refreshHighlights();
    this.renderTray();
    await this.stage.tween(0.55, (k) => obj.position.copy(ap).multiplyScalar(1 - k));
    sfx.snap();
    this.onInstalled(inst);
    this.refresh();
    return true;
  }

  canRemove(inst) {
    return inst.childSlots.every((s) => !s.occupied) && !inst.locked;
  }

  remove(inst) {
    if (!this.canRemove(inst)) { toast('Remove the parts attached to it first.', 'error'); return; }
    this.onRemoved(inst);
    for (const s of inst.childSlots) this.removeSlot(s);
    for (const s of inst.screws) this.stage.removePickable(s.marker);
    this.screws = this.screws.filter((s) => s.inst !== inst);
    for (const a of inst.actions) this.stage.removePickable(a.marker);
    this.actions = this.actions.filter((a) => a.owner !== inst);
    this.stage.removePickable(inst.obj);
    inst.obj.parent.remove(inst.obj);
    inst.slot.occupied = null;
    inst.item.installed = false;
    this.installs = this.installs.filter((i) => i !== inst);
    sfx.click();
    this.refresh();
  }

  installed(cat) { return this.installs.filter((i) => i.part.cat === cat); }
  firstInstalled(cat) { return this.installs.find((i) => i.part.cat === cat) || null; }
  secured(inst) { return inst && inst.screws.every((s) => s.done); }

  // ---------- cables ----------
  refreshCables() {
    const defs = this.cableDefs();
    const ids = new Set(defs.map((d) => d.id));
    for (const [id, c] of this.cables) {
      if (!ids.has(id)) { c.mesh.parent && c.mesh.parent.remove(c.mesh); c.mesh.geometry.dispose(); this.cables.delete(id); }
    }
    for (const [id, m] of this.cableMarkers) {
      if (!ids.has(id) || this.cables.has(id)) { this.stage.removePickable(m); m.parent && m.parent.remove(m); this.cableMarkers.delete(id); }
    }
    for (const d of defs) {
      if (this.cables.has(d.id) || this.cableMarkers.has(d.id)) continue;
      const mk = marker(d.markerSize || 1.1, 0xff7a3f);
      mk.position.copy(d.to);
      this.root.add(mk);
      this.stage.addPickable(mk, { type: 'cable', def: d });
      this.cableMarkers.set(d.id, mk);
    }
  }

  connectCable(def) {
    const pts = [def.from, ...(def.via || []), def.to];
    const mesh = cableMesh(pts, def.radius || 0.45, def.material || M.cable);
    this.root.add(mesh);
    if (def.plug) {
      const plug = def.plug();
      plug.position.copy(def.to);
      mesh.add(plug);
    }
    this.cables.set(def.id, { def, mesh });
    sfx.click();
    toast(`Connected: ${def.label}`, 'ok', 1500);
    this.refresh();
  }

  cableConnected(id) { return this.cables.has(id); }

  // ---------- interaction ----------
  onTap(hit) {
    this.hidePartPanel();
    if (!hit) return;
    const d = hit.data;
    if (d.type === 'slot' && this.selected) {
      if (!d.slot.hl.visible) return;
      this.install(this.selected, d.slot);
    } else if (d.type === 'screw') {
      this.driveScrew(d.screw);
    } else if (d.type === 'action') {
      if (!d.action.done) { d.action.done = true; d.action.marker.visible = false; d.action.fn(); this.refresh(); }
    } else if (d.type === 'cable') {
      this.connectCable(d.def);
    } else if (d.type === 'part') {
      if (this.selected) {
        // Tapping a part while holding another: try the first free slot on that part.
        const s = this.candidateSlots(this.selected).find((x) => x.owner === d.inst);
        if (s) { this.install(this.selected, s); return; }
      }
      this.showPartPanel(d.inst);
    }
  }

  selectItem(item) {
    if (this.poweredOn) return;
    if (this.selected === item) { this.selected = null; }
    else {
      this.selected = item;
      sfx.select();
      const c = this.candidateSlots(item);
      if (!c.length) toast(this.noSlotHint(item), 'warn', 3200);
      else {
        const center = new THREE.Vector3();
        const p = new THREE.Vector3();
        c.forEach((s) => center.add(s.hl.getWorldPosition(p)));
        center.multiplyScalar(1 / c.length);
        this.stage.focus(center, null, 0.6);
      }
    }
    this.refreshHighlights();
    this.renderTray();
  }

  noSlotHint(item) { return `Nowhere to install ${item.label} yet.`; }

  refreshHighlights() {
    for (const s of this.slots) s.hl.visible = !!this.selected && !s.occupied && s.accepts(this.selected.part, this.selected);
  }

  refresh() {
    this.refreshHighlights();
    this.refreshCables();
    this.renderTray();
    this.renderChecklist();
  }

  // ---------- HUD ----------
  buildHUD() {
    clearUI();
    const budget = this.job.budget === Infinity ? 'Sandbox' : `Budget ${money(this.job.budget)}`;
    this.hud = mount(h('div', { class: 'hud' },
      h('div', { class: 'topbar' },
        h('button', { class: 'icon-btn', title: 'Menu', onClick: () => this.exitPrompt() }, '☰'),
        h('div', { class: 'title' }, h('b', {}, this.title), h('span', {}, `${this.job.title} · ${budget}`)),
        h('button', { class: 'icon-btn', title: 'Reset camera', onClick: () => this.resetView() }, '⌖'),
        h('button', { class: 'icon-btn', id: 'chk-toggle', title: 'Checklist', onClick: () => this.hud.classList.toggle('show-check') }, '✓'),
      ),
      h('div', { class: 'checklist', id: 'checklist' }),
      h('div', { class: 'part-panel', id: 'part-panel' }),
      h('div', { class: 'bottom' },
        h('div', { class: 'tray', id: 'tray' }),
        h('button', { class: 'power-btn', id: 'power', onClick: () => this.doPower() }, h('span', {}, '⏻'), h('small', {}, 'POWER')),
      ),
    ));
  }

  renderTray() {
    const tray = document.getElementById('tray');
    if (!tray) return;
    tray.innerHTML = '';
    const left = this.items.filter((i) => !i.installed);
    if (!left.length) tray.append(h('div', { class: 'tray-empty' }, 'All parts installed — finish the checklist and press POWER.'));
    for (const it of left) {
      tray.append(h('button', { class: `card ${this.selected === it ? 'sel' : ''}`, onClick: () => this.selectItem(it) },
        h('div', { class: 'card-ico' }, it.icon || this.iconFor(it.part)),
        h('div', { class: 'card-name' }, it.label),
      ));
    }
  }

  iconFor() { return '■'; }

  renderChecklist() {
    const el = document.getElementById('checklist');
    if (!el) return;
    const list = this.checklist();
    const done = list.filter((x) => x.done).length;
    el.innerHTML = '';
    el.append(h('div', { class: 'chk-head' }, `Build steps ${done}/${list.length}`));
    for (const x of list) el.append(h('div', { class: `chk ${x.done ? 'done' : ''}` }, h('i', {}, x.done ? '✔' : '○'), x.label));
    const next = list.find((x) => !x.done);
    const t = document.getElementById('chk-toggle');
    if (t) t.textContent = `${done}/${list.length}`;
    this.allDone = !next;
    const p = document.getElementById('power');
    if (p) p.classList.toggle('ready', this.allDone);
  }

  showPartPanel(inst) {
    const el = document.getElementById('part-panel');
    el.innerHTML = '';
    const p = inst.part;
    const pending = inst.screws.filter((s) => !s.done).length;
    el.append(
      h('div', { class: 'pp-name' }, inst.item.label),
      h('div', { class: 'pp-desc' }, p.desc || ''),
      pending ? h('div', { class: 'pp-warn' }, `${pending} screw(s) to drive — tap the yellow markers.`) : null,
      h('div', { class: 'pp-btns' },
        this.poweredOn ? null : h('button', { class: 'btn small danger', onClick: () => { this.remove(inst); this.hidePartPanel(); } }, 'Remove'),
        h('button', { class: 'btn small', onClick: () => this.hidePartPanel() }, 'Close')),
    );
    el.classList.add('show');
  }

  hidePartPanel() { const el = document.getElementById('part-panel'); if (el) el.classList.remove('show'); }

  async exitPrompt() {
    const v = await modal('Leave build?', 'Your progress on this build will be lost.', [{ label: 'Stay', value: false }, { label: 'Leave', value: true, kind: 'danger' }]);
    if (v) this.app.home();
  }

  async doPower() {
    if (this.poweredOn) return;
    if (!this.allDone) {
      const go = await modal('Checklist incomplete', 'Some build steps are not finished. Power on anyway? Things may not work…', [{ label: 'Keep building', value: false }, { label: 'Power on', value: true, kind: 'danger' }]);
      if (!go) return;
    }
    this.poweredOn = true;
    this.selected = null;
    this.refreshHighlights();
    document.getElementById('power').classList.add('on');
    const result = await this.powerOn();
    await this.showResult(result);
  }

  async showResult(r) {
    const jobUnmet = this.job.check(this.sel, r);
    const spent = Object.values(this.sel).reduce((a, p) => a + (p ? p.price : 0), 0);
    const passed = r.booted && jobUnmet.length === 0;
    let payout = 0;
    const save = this.app.save;
    if (this.job.id !== 'free') {
      if (passed) {
        const leftover = Math.max(0, this.job.budget - spent);
        payout = this.job.fee + Math.round(leftover * 0.25);
        save.money += payout;
        save.rep += 1;
        save.completed[this.job.id] = Math.max(save.completed[this.job.id] || 0, r.score || 1);
      } else {
        save.rep = Math.max(0, save.rep - 1);
      }
    }
    save.builds += 1;
    this.app.persist();
    if (passed && this.job.id !== 'free') sfx.coin(); else if (passed) sfx.success(); else sfx.error();

    const body = h('div', {},
      h('div', { class: `verdict ${passed ? 'ok' : 'bad'}` }, passed ? (this.job.id === 'free' ? 'BUILD WORKS!' : 'JOB COMPLETE') : (r.booted ? 'REQUIREMENTS NOT MET' : 'BUILD FAILED')),
      h('div', { class: 'res-lines' }, r.lines.map(([k, v, cls]) => h('div', { class: `res ${cls || ''}` }, h('span', {}, k), h('b', {}, v)))),
      jobUnmet.length ? h('div', { class: 'unmet' }, h('b', {}, 'Problems:'), h('ul', {}, jobUnmet.map((u) => h('li', {}, u)))) : null,
      this.job.id !== 'free' ? h('div', { class: 'payout' }, passed ? `Paid ${money(payout)} (fee + 25% of unspent budget)` : 'Client refused the build. Reputation −1.') : null,
    );
    const v = await modal(passed ? 'Success' : 'Diagnostics', body, [
      { label: 'Keep looking', value: 'stay' },
      { label: 'Back to menu', value: 'home', kind: 'primary' },
    ]);
    if (v === 'home') this.app.home();
    else {
      // Allow fixing problems: power off and continue editing.
      const off = h('button', { class: 'btn small floating', onClick: () => { off.remove(); this.powerOff(); } }, 'Power off & keep building');
      this.hud.append(off);
    }
  }

  powerOff() {
    this.poweredOn = false;
    document.getElementById('power').classList.remove('on');
    this.onPowerOff && this.onPowerOff();
    this.refresh();
  }

  /** Dev/test helper: performs every possible build step automatically. */
  async autoBuild(maxRounds = 30) {
    for (let r = 0; r < maxRounds; r++) {
      let progress = false;
      for (const a of this.actions) if (!a.done) { a.done = true; a.marker.visible = false; a.fn(); progress = true; }
      for (const s of this.screws) if (!s.done) { this.driveScrew(s); progress = true; }
      for (const d of this.cableDefs()) if (!this.cables.has(d.id)) { this.connectCable(d); progress = true; }
      const order = this.autoOrder || [];
      const items = [...this.items].sort((a, b) => order.indexOf(a.part.cat) - order.indexOf(b.part.cat));
      for (const it of items) {
        if (it.installed) continue;
        const slot = this.candidateSlots(it).find((s) => !s.check || !s.check(it.part, it));
        if (slot) { await this.install(it, slot); progress = true; }
      }
      if (!progress) break;
    }
    this.refresh();
  }

  dispose() {}
}

/** Shared parts shop screen used by PC & phone modes. */
export function partsShop(app, { title, categories, parts, job, compat, warnings, extra, onStart, initial }) {
  clearUI();
  const sel = { ...(initial || {}) };
  let tab = categories[0].id;
  const free = job.id === 'free';
  const wrap = mount(h('div', { class: 'shop' }));
  const render = () => {
    wrap.innerHTML = '';
    const total = Object.values(sel).reduce((a, p) => a + (p ? p.price : 0), 0);
    const issues = compat(sel);
    const warns = warnings ? warnings(sel) : [];
    const missing = categories.filter((c) => c.required && !sel[c.id]);
    const over = !free && total > job.budget;
    wrap.append(
      h('div', { class: 'shop-top' },
        h('button', { class: 'icon-btn', onClick: () => app.home() }, '‹'),
        h('div', { class: 'title' }, h('b', {}, title), h('span', {}, `${job.title}${job.client ? ' · ' + job.client : ''}`)),
        h('div', { class: `budget ${over ? 'over' : ''}` }, free ? 'Sandbox – parts are free' : `${money(total)} / ${money(job.budget)}`),
      ),
      job.reqs && job.reqs.length ? h('div', { class: 'brief' }, h('p', {}, job.brief), h('div', { class: 'reqs' }, job.reqs.map((r) => h('span', {}, r)))) : null,
      h('div', { class: 'tabs' }, categories.map((c) => h('button', { class: `tab ${tab === c.id ? 'on' : ''} ${sel[c.id] ? 'has' : ''}`, onClick: () => { tab = c.id; render(); } }, c.name, c.required ? '' : ' (opt)'))),
      h('div', { class: 'plist' }, parts.filter((p) => p.cat === tab).map((p) => {
        const trial = { ...sel, [tab]: p };
        const bad = compat(trial).length > compat({ ...sel, [tab]: undefined }).length;
        return h('button', { class: `pcard ${sel[tab] === p ? 'on' : ''} ${bad ? 'incompat' : ''}`, onClick: () => { sel[tab] = sel[tab] === p ? undefined : p; render(); } },
          h('div', { class: 'pc-swatch', style: { background: '#' + ((p.color ?? 0x3b4250).toString(16).padStart(6, '0')) } }),
          h('div', { class: 'pc-main' }, h('b', {}, p.name), h('span', {}, p.desc)),
          h('div', { class: 'pc-price' }, free ? 'free' : money(p.price), bad ? h('small', {}, '⚠ conflict') : null),
        );
      })),
      h('div', { class: 'shop-foot' },
        h('div', { class: 'issues' },
          issues.map((i) => h('div', { class: 'issue' }, '✖ ' + i)),
          warns.map((i) => h('div', { class: 'warn' }, '⚠ ' + i)),
          extra ? extra(sel) : null,
          missing.length ? h('div', { class: 'muted' }, 'Still needed: ' + missing.map((m) => m.name).join(', ')) : null,
        ),
        h('button', { class: 'btn primary', disabled: missing.length || over ? true : null, onClick: () => onStart(sel) }, over ? 'Over budget' : 'Start build ›'),
      ),
    );
  };
  render();
}

export { colorMat };
