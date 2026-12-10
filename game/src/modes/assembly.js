// Generic hands-on assembly engine shared by the PC workshop and the phone lab.
//
// Concepts:
//  - Slot:    a place a part can be installed. Anchored to the base model or to another part.
//  - Install: a placed part. Installing can create child slots, screws and actions.
//  - Screw:   a fastener; needs the screwdriver.
//  - Cable:   a connection the player plugs (by hand) once both ends exist.
//  - Action:  any other task, optionally needing a tool (thermal paste, cable ties, duster…).
//  - Tools:   picked from the tool belt. The anti-static strap is worn, not held.
import * as THREE from 'three';
import { h, mount, clearUI, toast, modal, money } from '../ui/ui.js';
import { highlightBox, marker, cyl, cableMesh, M, colorMat } from '../core/kit.js';
import { sfx } from '../core/audio.js';
import { addXp, unlock, checkWallet } from '../core/progress.js';
import { confetti, stars } from '../core/fx.js';

let uidCounter = 1;
const UP = new THREE.Vector3(0, 1, 0);

export const TOOL_INFO = {
  hand: ['✋', 'Hands', 'Install parts, plug cables, flip levers.'],
  screwdriver: ['🪛', 'Screwdriver', 'Drive the yellow screws.'],
  paste: ['🧴', 'Thermal paste', 'Apply on the CPU before the cooler.'],
  alcohol: ['🧽', 'Alcohol wipe', 'Clean off old thermal paste.'],
  ties: ['🎗', 'Cable ties', 'Tidy cables behind the tray — better airflow.'],
  duster: ['💨', 'Air duster', 'Blow dust out of fans and heatsinks.'],
  multimeter: ['📟', 'Multimeter', 'Tap a part to measure voltages.'],
  spudger: ['🔧', 'Spudger', 'Pry open clips and disconnect flex cables safely.'],
  strap: ['🔗', 'ESD strap', 'Wear it! Static can silently kill chips.'],
};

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
    this.cables = new Map();
    this.cableMarkers = new Map();
    this.items = [];
    this.selected = null;
    this.flags = {};
    this.tool = 'hand';
    this.strap = false;
    this.spent = 0; // money spent from the wallet on spare parts during this job
    this.tests = {};
    this.root = new THREE.Group();
  }

  // ---------- subclass hooks ----------
  get tools() { return ['hand', 'screwdriver', 'multimeter', 'strap']; }
  get esdCats() { return []; }
  buildBase() {}
  createModel() { return new THREE.Group(); }
  onInstalled() {}
  onRemoved() {}
  cableDefs() { return []; }
  checklist() { return []; }
  itemsFor(part) { return [{ part, label: part.name }]; }
  async powerOn() {}
  resetView() {}
  measure() { return null; }
  canDeliver() { return !!this.tests.booted; }
  afterStart() {}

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
    this.afterStart();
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
    const made = [];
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
      made.push(s);
    }
    return made;
  }

  driveScrew(s, instant = false) {
    if (s.done) return;
    s.done = true;
    s.marker.visible = false;
    s.screw.visible = true;
    if (instant) return;
    sfx.screw();
    const y0 = s.headR * 4;
    this.stage.tween(0.45, (k) => { s.screw.position.y = y0 * (1 - k); s.screw.rotation.y = k * Math.PI * 6; });
    this.refresh();
  }

  // ---------- actions ----------
  addAction(parent, pos, label, fn, opts = {}) {
    const colors = { paste: 0xb0b8c0, alcohol: 0x7fd6ff, ties: 0xc07dff, duster: 0xd8d8d8, spudger: 0x5dff9d };
    const mk = marker(opts.size || 1, opts.color || colors[opts.tool] || 0x5dff9d);
    mk.position.fromArray(pos);
    parent.add(mk);
    const a = { label, fn, marker: mk, done: false, owner: opts.owner || null, tool: opts.tool || 'hand' };
    this.stage.addPickable(mk, { type: 'action', action: a });
    this.actions.push(a);
    if (opts.owner) opts.owner.actions.push(a);
    return a;
  }

  runAction(a, instant = false) {
    if (a.done) return;
    a.done = true;
    a.marker.visible = false;
    this.stage.removePickable(a.marker);
    a.fn(instant);
    if (!instant) this.refresh();
  }

  // ---------- installing ----------
  candidateSlots(item) {
    return this.slots.filter((s) => !s.occupied && s.accepts(item.part, item));
  }

  async install(item, slot, instant = false) {
    const err = slot.check ? slot.check(item.part, item) : null;
    if (err) {
      if (!instant) { sfx.error(); toast(err, 'error', 3800); this.app.shake(); }
      return false;
    }
    const obj = this.createModel(item.part, item, slot);
    const inst = { item, part: item.part, slot, obj, childSlots: [], screws: [], actions: [], state: {} };
    slot.occupied = inst;
    item.installed = true;
    slot.anchor.add(obj);
    this.installs.push(inst);
    this.stage.addPickable(obj, { type: 'part', inst });
    // Static electricity: handling sensitive parts without the strap can kill them.
    if (!instant && !this.strap && this.esdCats.includes(item.part.cat) && Math.random() < 0.16) {
      item.damaged = true;
      this.app.save.stats.zaps = (this.app.save.stats.zaps || 0) + 1;
      unlock('zap');
      if (Math.random() < 0.6) { sfx.click(); toast('⚡ *zap* — you felt a tiny static shock…', 'warn', 3000); }
    }
    if (!instant) {
      this.selected = null;
      this.refreshHighlights();
      this.renderTray();
      const ap = new THREE.Vector3(...(slot.approach || [0, 12, 0]));
      obj.position.copy(ap);
      await this.stage.tween(0.55, (k) => obj.position.copy(ap).multiplyScalar(1 - k));
      sfx.snap();
    }
    this.onInstalled(inst, instant);
    if (!instant) this.refresh();
    return inst;
  }

  canRemove(inst) {
    return inst.childSlots.every((s) => !s.occupied) && !inst.locked;
  }

  remove(inst, quiet = false) {
    if (!this.canRemove(inst)) { toast(inst.locked ? inst.lockMsg || 'Something is holding it in place.' : 'Remove the parts attached to it first.', 'error'); return false; }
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
    if (!quiet) { sfx.click(); this.refresh(); }
    return true;
  }

  /** Throw away an item and buy a factory-fresh one (from the wallet). */
  buyReplacement(item) {
    const price = item.part.price;
    if (this.app.save.money < price) { toast(`You need ${money(price)} for a replacement.`, 'error'); return; }
    this.app.save.money -= price;
    this.spent += price;
    this.app.persist();
    const fresh = { ...item, uid: uidCounter++, damaged: false, installed: false };
    this.items = this.items.map((i) => (i === item ? fresh : i));
    sfx.coin();
    toast(`Bought a new ${item.part.name} (−${money(price)})`, 'ok');
    this.renderTray();
  }

  installed(cat) { return this.installs.filter((i) => i.part.cat === cat); }
  firstInstalled(cat) { return this.installs.find((i) => i.part.cat === cat) || null; }
  secured(inst) { return !!inst && inst.screws.every((s) => s.done); }

  // ---------- cables ----------
  refreshCables() {
    const defs = this.cableDefs();
    const ids = new Set(defs.map((d) => d.id));
    for (const [id, c] of this.cables) {
      if (!ids.has(id)) { c.mesh.parent && c.mesh.parent.remove(c.mesh); c.mesh.geometry.dispose(); this.cables.delete(id); this.onCableRemoved && this.onCableRemoved(id); }
    }
    for (const [id, m] of this.cableMarkers) {
      if (!ids.has(id) || this.cables.has(id)) { this.stage.removePickable(m); m.parent && m.parent.remove(m); this.cableMarkers.delete(id); }
    }
    for (const d of defs) {
      if (d.auto && !this.cables.has(d.id)) { this.connectCable(d, true); continue; }
      if (this.cables.has(d.id) || this.cableMarkers.has(d.id)) continue;
      const mk = marker(d.markerSize || 1.1, 0xff7a3f);
      mk.position.copy(d.to);
      this.root.add(mk);
      this.stage.addPickable(mk, { type: 'cable', def: d });
      this.cableMarkers.set(d.id, mk);
    }
  }

  connectCable(def, quiet = false) {
    if (this.cables.has(def.id)) return;
    if (!quiet && this.beforeCable && this.beforeCable(def) === false) return;
    const pts = [def.from, ...(def.via || []), def.to];
    const mesh = cableMesh(pts, def.radius || 0.45, def.material || M.cable);
    this.root.add(mesh);
    if (def.plug) {
      const plug = def.plug();
      plug.position.copy(def.to);
      mesh.add(plug);
    }
    this.cables.set(def.id, { def, mesh });
    if (!quiet) { sfx.click(); toast(`Connected: ${def.label}`, 'ok', 1500); this.refresh(); }
  }

  disconnectCable(id) {
    const c = this.cables.get(id);
    if (!c) return;
    c.mesh.parent && c.mesh.parent.remove(c.mesh);
    this.cables.delete(id);
    this.onCableRemoved && this.onCableRemoved(id);
    this.refresh();
  }

  cableConnected(id) { return this.cables.has(id); }

  // ---------- interaction ----------
  needTool(t) {
    if (this.tool === t) return true;
    const [ic, name] = TOOL_INFO[t];
    sfx.error();
    toast(`Use the ${ic} ${name} for that.`, 'warn', 2200);
    this.flashTool(t);
    return false;
  }

  onTap(hit) {
    this.hidePartPanel();
    if (!hit || this.poweredOn) return;
    const d = hit.data;
    if (d.type === 'slot' && this.selected) {
      if (!d.slot.hl.visible) return;
      this.install(this.selected, d.slot);
    } else if (d.type === 'screw') {
      if (this.needTool('screwdriver')) this.driveScrew(d.screw);
    } else if (d.type === 'action') {
      if (this.needTool(d.action.tool)) this.runAction(d.action);
    } else if (d.type === 'cable') {
      if (this.tool !== 'hand' && this.tool !== 'spudger') { this.needTool('hand'); return; }
      this.connectCable(d.def);
    } else if (d.type === 'part') {
      if (this.selected) {
        const s = this.candidateSlots(this.selected).find((x) => x.owner === d.inst);
        if (s) { this.install(this.selected, s); return; }
      }
      if (this.tool === 'multimeter') { sfx.select(); this.showPartPanel(d.inst, this.measure(d.inst)); return; }
      this.showPartPanel(d.inst);
    }
  }

  selectItem(item) {
    if (this.poweredOn) return;
    this.setTool('hand', true);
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
    this.renderDeliver();
  }

  // ---------- HUD ----------
  buildHUD() {
    clearUI();
    const budget = this.job.budget === Infinity ? 'Sandbox' : this.job.repair ? `Repair · fee ${money(this.job.fee)}` : `Budget ${money(this.job.budget)}`;
    this.hud = mount(h('div', { class: 'hud' },
      h('div', { class: 'topbar' },
        h('button', { class: 'icon-btn', title: 'Menu', onClick: () => this.exitPrompt() }, '☰'),
        h('div', { class: 'title' }, h('b', {}, this.title), h('span', {}, `${this.job.title} · ${budget}`)),
        h('button', { class: 'icon-btn', title: 'Reset camera', onClick: () => this.resetView() }, '⌖'),
        h('button', { class: 'icon-btn', id: 'chk-toggle', title: 'Checklist', onClick: () => this.hud.classList.toggle('show-check') }, '✓'),
      ),
      h('div', { class: 'checklist', id: 'checklist' }),
      h('div', { class: 'part-panel', id: 'part-panel' }),
      h('div', { class: 'deliver-wrap', id: 'deliver' }),
      h('div', { class: 'toolbelt', id: 'toolbelt' }),
      h('div', { class: 'bottom' },
        h('div', { class: 'tray', id: 'tray' }),
        h('button', { class: 'power-btn', id: 'power', onClick: () => this.doPower() }, h('span', {}, '⏻'), h('small', {}, 'POWER')),
      ),
    ));
    this.renderTools();
  }

  renderTools() {
    const el = document.getElementById('toolbelt');
    if (!el) return;
    el.innerHTML = '';
    for (const t of this.tools) {
      const [ic, name] = TOOL_INFO[t];
      const on = t === 'strap' ? this.strap : this.tool === t;
      el.append(h('button', { class: `tool ${on ? 'on' : ''} ${t === 'strap' && !this.strap ? 'warn' : ''}`, 'data-tool': t, title: name, onClick: () => this.setTool(t) },
        h('span', {}, ic), h('small', {}, t === 'strap' ? (this.strap ? 'Strap ✔' : 'Strap ✖') : name.split(' ')[0])));
    }
  }

  setTool(t, quiet = false) {
    if (t === 'strap') {
      this.strap = !this.strap;
      sfx.click();
      toast(this.strap ? '🔗 ESD strap on — you are grounded.' : 'ESD strap off. Careful with chips!', this.strap ? 'ok' : 'warn', 1800);
    } else {
      this.tool = t;
      if (t !== 'hand') { this.selected = null; this.refreshHighlights(); this.renderTray(); }
      if (!quiet) { sfx.select(); toast(`${TOOL_INFO[t][0]} ${TOOL_INFO[t][1]} — ${TOOL_INFO[t][2]}`, 'info', 1600); }
    }
    this.renderTools();
  }

  flashTool(t) {
    const b = document.querySelector(`.tool[data-tool="${t}"]`);
    if (!b) return;
    b.classList.remove('flash'); void b.offsetWidth; b.classList.add('flash');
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
    const req = list.filter((x) => !x.optional);
    const done = req.filter((x) => x.done).length;
    el.innerHTML = '';
    el.append(h('div', { class: 'chk-head' }, `Build steps ${done}/${req.length}`));
    for (const x of list) el.append(h('div', { class: `chk ${x.done ? 'done' : ''} ${x.optional ? 'opt' : ''}` }, h('i', {}, x.done ? '✔' : x.optional ? '◇' : '○'), x.label, x.tool ? h('em', {}, ' ' + TOOL_INFO[x.tool][0]) : null));
    const t = document.getElementById('chk-toggle');
    if (t) t.textContent = `${done}/${req.length}`;
    this.allDone = req.every((x) => x.done);
    const p = document.getElementById('power');
    if (p) p.classList.toggle('ready', this.allDone && !this.poweredOn);
  }

  renderDeliver() {
    const el = document.getElementById('deliver');
    if (!el) return;
    el.innerHTML = '';
    if (this.poweredOn || !this.canDeliver()) return;
    el.append(h('button', { class: 'btn primary deliver', onClick: () => this.deliver() }, this.job.id === 'free' ? '✔ Finish build' : this.job.repair ? '📦 Return to client' : '📦 Deliver to client'));
  }

  showPartPanel(inst, reading = null) {
    const el = document.getElementById('part-panel');
    el.innerHTML = '';
    const p = inst.part;
    const pending = inst.screws.filter((s) => !s.done).length;
    el.append(
      h('div', { class: 'pp-name' }, inst.item.label),
      h('div', { class: 'pp-desc' }, p.desc || ''),
      reading ? h('div', { class: 'pp-meter' }, h('b', {}, '📟 '), reading) : null,
      pending ? h('div', { class: 'pp-warn' }, `${pending} screw(s) to drive — pick the 🪛 and tap the yellow dots.`) : null,
      h('div', { class: 'pp-btns' },
        h('button', { class: 'btn small danger', onClick: () => { if (this.remove(inst)) this.hidePartPanel(); } }, 'Remove'),
        p.price ? h('button', { class: 'btn small', onClick: async () => {
          const ok = await modal('Buy a replacement?', `Remove this ${p.name} and swap it for a brand-new one for <b>${money(p.price)}</b> from your wallet (${money(this.app.save.money)}).`, [{ label: 'Cancel', value: false }, { label: `Buy ${money(p.price)}`, value: true, kind: 'primary' }]);
          if (ok && this.remove(inst)) { this.buyReplacement(inst.item); this.hidePartPanel(); }
        } }, '♻ Replace') : null,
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
    if (!this.allDone && !this.job.repair) {
      const go = await modal('Checklist incomplete', 'Some build steps are not finished. Power on anyway? Things may not work…', [{ label: 'Keep building', value: false }, { label: 'Power on', value: true, kind: 'danger' }]);
      if (!go) return;
    }
    this.poweredOn = true;
    this.selected = null;
    this.hidePartPanel();
    this.refreshHighlights();
    document.getElementById('power').classList.add('on');
    this.renderChecklist();
    this.renderDeliver();
    await this.powerOn();
    this.poweredOn = false;
    const p = document.getElementById('power');
    if (p) p.classList.remove('on');
    this.onPowerOff && this.onPowerOff();
    this.refresh();
  }

  // ---------- delivery & rating ----------
  rate(unmet) {
    if (unmet.length) return 1;
    let s = 3;
    const total = this.partsCost();
    if (this.job.repair) { if (this.spent === 0) s++; }
    else if (this.job.budget !== Infinity && total <= this.job.budget * 0.85) s++;
    if (this.bonusQuality && this.bonusQuality()) s++;
    if ((this.tests.crashes || 0) > 0) s--;
    return Math.max(1, Math.min(5, s));
  }

  partsCost() { return Object.values(this.sel).reduce((a, p) => a + (p ? p.price : 0), 0); }

  async deliver() {
    const save = this.app.save;
    const free = this.job.id === 'free';
    const unmet = this.job.check(this.sel, this.tests, this);
    const passed = unmet.length === 0;
    const st = this.rate(unmet);
    let pay = 0, xp = 0;
    if (!free) {
      if (passed) {
        const leftover = this.job.repair ? 0 : Math.max(0, this.job.budget - this.partsCost());
        pay = Math.round(this.job.fee * (0.6 + st * 0.1) + leftover * 0.25);
        xp = 40 + st * 20 + (this.job.xp || 0);
        save.money += pay;
        save.rep += st >= 4 ? 2 : 1;
        save.completed[this.job.id] = Math.max(save.completed[this.job.id] || 0, st);
        unlock('first_job');
        if (st === 5) unlock('five_star');
        if (this.job.repair) unlock('repair');
      } else {
        save.rep = Math.max(0, save.rep - 1);
      }
    } else xp = 20;
    save.builds += 1;
    this.app.persist();
    const leveled = xp ? addXp(xp) : false;
    checkWallet();
    if (passed) { confetti(); sfx.coin(); } else sfx.error();

    const t = this.tests;
    const body = h('div', {},
      h('div', { class: `verdict ${passed ? 'ok' : 'bad'}` }, passed ? (free ? 'BUILD COMPLETE' : 'CLIENT IS HAPPY') : 'CLIENT REJECTED IT'),
      !free ? h('div', { class: 'stars' }, stars(st)) : null,
      h('div', { class: 'res-lines' }, (this.reportLines ? this.reportLines() : []).map(([k, v, cls]) => h('div', { class: `res ${cls || ''}` }, h('span', {}, k), h('b', {}, v)))),
      unmet.length ? h('div', { class: 'unmet' }, h('b', {}, 'Client complaints:'), h('ul', {}, unmet.map((u) => h('li', {}, u)))) : null,
      !free ? h('div', { class: 'payout' }, passed ? `Paid ${money(pay)}${this.spent ? ` (you spent ${money(this.spent)} on spares)` : ''}` : 'No payment. Reputation −1. Fix it and try again!') : null,
      xp ? h('div', { class: 'xp-line' }, `+${xp} XP${leveled ? ' · LEVEL UP!' : ''}`) : null,
    );
    t.delivered = true;
    const v = await modal(passed ? 'Delivered!' : 'Not accepted', body, passed
      ? [{ label: 'Keep tinkering', value: 'stay' }, { label: 'Back to menu', value: 'home', kind: 'primary' }]
      : [{ label: 'Fix it', value: 'stay', kind: 'primary' }, { label: 'Give up', value: 'home' }]);
    if (v === 'home') this.app.home();
  }

  /** Dev/test helper: performs every possible build step automatically. */
  async autoBuild({ instant = false, skipCables = [], skipActions = [], maxRounds = 30 } = {}) {
    const prevTool = this.tool, prevStrap = this.strap;
    this.strap = true;
    for (let r = 0; r < maxRounds; r++) {
      let progress = false;
      for (let pass = 0; pass < 4; pass++) {
        const todo = this.actions.filter((a) => !a.done && !skipActions.some((k) => a.label.includes(k)));
        if (!todo.length) break;
        for (const a of todo) this.runAction(a, instant);
        progress = true;
      }
      for (const s of this.screws) if (!s.done) { this.driveScrew(s, instant); progress = true; }
      const defs = this.cableDefs().sort((a, b) => (a.id === 'bat') - (b.id === 'bat'));
      for (const d of defs) if (!this.cables.has(d.id) && !skipCables.includes(d.id)) { this.connectCable(d, instant); progress = true; }
      const order = this.autoOrder || [];
      const items = [...this.items].sort((a, b) => order.indexOf(a.part.cat) - order.indexOf(b.part.cat));
      for (const it of items) {
        if (it.installed || (it.skipAuto)) continue;
        const slot = this.candidateSlots(it).find((s) => !s.check || !s.check(it.part, it));
        if (slot) { await this.install(it, slot, instant); progress = true; }
      }
      if (instant) this.refresh();
      if (!progress && !this.actions.some((a) => !a.done && !skipActions.some((k) => a.label.includes(k)))) break;
    }
    this.tool = prevTool; this.strap = prevStrap;
    this.renderTools();
    this.refresh();
  }

  dispose() {}
}

/** Shared parts shop screen used by PC & phone modes. */
export function partsShop(app, { title, categories, parts, job, compat, warnings, extra, onStart, initial, isUnlocked = () => true }) {
  clearUI();
  const sel = { ...(initial || {}) };
  let tab = categories[0].id;
  const free = job.id === 'free';
  const wrap = mount(h('div', { class: 'shop' }));
  const render = () => {
    const scroll = wrap.querySelector('.plist')?.scrollTop || 0;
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
        const locked = !free && !isUnlocked(p);
        return h('button', { class: `pcard ${sel[tab] === p ? 'on' : ''} ${bad ? 'incompat' : ''} ${locked ? 'locked' : ''}`, onClick: () => { if (locked) { toast(`Reach workshop level ${p.lvl} to buy this.`, 'warn'); return; } sel[tab] = sel[tab] === p ? undefined : p; render(); } },
          h('div', { class: 'pc-swatch', style: { background: '#' + ((p.color ?? 0x3b4250).toString(16).padStart(6, '0')) } }, locked ? '🔒' : ''),
          h('div', { class: 'pc-main' }, h('b', {}, p.name), h('span', {}, p.desc)),
          h('div', { class: 'pc-price' }, locked ? `Lvl ${p.lvl}` : free ? 'free' : money(p.price), bad ? h('small', {}, '⚠ conflict') : null),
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
    const pl = wrap.querySelector('.plist'); if (pl) pl.scrollTop = scroll;
  };
  render();
}

export { colorMat };
