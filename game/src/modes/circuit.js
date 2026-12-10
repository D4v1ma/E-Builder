// Electronics Bench: place real components on a module board; a live DC simulator drives
// LEDs, lamps, motors and buzzers — and burns parts you overload.
import * as THREE from 'three';
import { solve, fmtSI } from '../sim/circuit.js';
import * as CM from '../models/circuitModels.js';
import { topTextured, colorMat, marker, M } from '../core/kit.js';
import { boardTexture } from '../core/textures.js';
import { sfx, buzz } from '../core/audio.js';
import { h, mount, clearUI, toast, modal, money } from '../ui/ui.js';

const COLS = 12, ROWS = 8, P = 2.5, TOP = 0.9;
const POT_LEVELS = [0.05, 0.1, 0.25, 0.5, 1.0];
const WIRE_COLORS = [0xd23b3b, 0x2a2a2a, 0x2f7fd8, 0x2fae5a, 0xe8c43a, 0xe07a2a, 0xeeeeee];

const LED_COLORS = { red: 0xff2a2a, green: 0x2aff5a, blue: 0x3a7bff, yellow: 0xffd42a };
export const TYPES = {
  wire: { label: 'Wire', icon: '〰', min: 1, max: 99, free: true },
  bat9: { label: '9V battery', icon: '🔋', min: 2, max: 4, polar: true, el: { kind: 'V', E: 9, r: 1.5 } },
  bat3: { label: '2×AA 3V', icon: '🔋', min: 2, max: 4, polar: true, el: { kind: 'V', E: 3, r: 0.4 } },
  r220: { label: '220 Ω', icon: '▭', min: 1, max: 3, ohms: 220 },
  r470: { label: '470 Ω', icon: '▭', min: 1, max: 3, ohms: 470 },
  r1k: { label: '1 kΩ', icon: '▭', min: 1, max: 3, ohms: 1000 },
  r10k: { label: '10 kΩ', icon: '▭', min: 1, max: 3, ohms: 10000 },
  ledR: { label: 'Red LED', icon: '🔴', min: 1, max: 2, polar: true, led: 'red', el: { kind: 'D', Vf: 1.8, Ron: 12 } },
  ledG: { label: 'Green LED', icon: '🟢', min: 1, max: 2, polar: true, led: 'green', el: { kind: 'D', Vf: 2.1, Ron: 12 } },
  ledB: { label: 'Blue LED', icon: '🔵', min: 1, max: 2, polar: true, led: 'blue', el: { kind: 'D', Vf: 3.0, Ron: 12 } },
  ledY: { label: 'Yellow LED', icon: '🟡', min: 1, max: 2, polar: true, led: 'yellow', el: { kind: 'D', Vf: 2.0, Ron: 12 } },
  sw: { label: 'Switch', icon: '⏻', min: 1, max: 2 },
  pot: { label: 'Pot 1 kΩ', icon: '◐', min: 1, max: 2 },
  buzzer: { label: 'Buzzer', icon: '🔊', min: 1, max: 2, polar: true, el: { kind: 'D', Vf: 1.5, Ron: 350 } },
  motor: { label: 'DC motor', icon: '⚙', min: 1, max: 3, el: { kind: 'R', R: 12 } },
  lamp: { label: 'Lamp', icon: '💡', min: 1, max: 2, el: { kind: 'R', R: 25 } },
};

const anyLit = (st, color) => st.comps.some((c) => c.def.led && (!color || c.def.led === color) && c.lit);
export const MISSIONS = [
  { id: 'c-led', title: 'First Light', reward: 40,
    brief: 'Light a red LED without burning it out. Tip: 9V battery → resistor → LED (+ leg toward battery +) → back to battery −.',
    goal: 'Red LED lit safely', check: (st) => anyLit(st, 'red') },
  { id: 'c-switch', title: 'Light Switch', reward: 60,
    brief: 'Build an LED circuit that turns on and off with a switch. Close the switch to prove it works.',
    goal: 'LED on only while the switch is closed', check: (st, alt) => st.comps.some((c) => c.type === 'sw') && anyLit(st) && !anyLit(alt({ switches: false })) },
  { id: 'c-dual', title: 'Status Indicator', reward: 80,
    brief: 'Light a red and a green LED at the same time. LEDs in parallel on one resistor hog current — give each its own resistor.',
    goal: 'Red + green LEDs both lit', check: (st) => anyLit(st, 'red') && anyLit(st, 'green') },
  { id: 'c-fan', title: 'Fan Speed Control', reward: 100,
    brief: 'Spin the DC motor through the potentiometer so its speed can be adjusted. Tap the pot to turn the knob.',
    goal: 'Motor spinning through the pot', check: (st) => st.comps.some((c) => c.type === 'motor' && Math.abs(c.I) > 0.03) && st.comps.some((c) => c.type === 'pot' && Math.abs(c.I) > 0.03) },
  { id: 'c-alarm', title: 'Door Alarm', reward: 100,
    brief: 'Make a buzzer sound only while a switch is closed (the "door contact").',
    goal: 'Buzzer sounds only with switch closed', check: (st, alt) => st.comps.some((c) => c.type === 'buzzer' && c.active) && st.comps.some((c) => c.type === 'sw') && !alt({ switches: false }).comps.some((c) => c.type === 'buzzer' && c.active) },
  { id: 'c-free', title: 'Sandbox', reward: 0, brief: 'Free experimentation with every component. Try burning an LED on purpose!', goal: null, check: null },
];

const ptPos = (c, r) => new THREE.Vector3((c - (COLS - 1) / 2) * P, TOP, (r - (ROWS - 1) / 2) * P);
const key = ([c, r]) => `${c},${r}`;
let uid = 1;

export class CircuitMode {
  constructor(app, mission) {
    this.app = app;
    this.stage = app.stage;
    this.mission = mission;
    this.comps = [];
    this.tool = null;
    this.pending = null;
    this.metered = null;
    this.root = new THREE.Group();
    this.done = !!app.save.completed[mission.id];
  }

  start() {
    this.stage.world.add(this.root);
    const board = topTextured(COLS * P + 1, 0.6, ROWS * P + 1, boardTexture(COLS, ROWS), colorMat(0x9c9684, 0.7), { roughness: 0.85 });
    board.position.y = 0.6;
    this.root.add(board);
    // holes (instanced for performance) + invisible bigger pick discs
    const n = COLS * ROWS;
    const holes = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 10), colorMat(0x1a1a1a, 0.8, 0.2), n);
    const picks = new THREE.InstancedMesh(new THREE.CylinderGeometry(1.0, 1.0, 0.1, 10), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }), n);
    const m = new THREE.Matrix4();
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const p = ptPos(c, r);
      m.makeTranslation(p.x, TOP - 0.01, p.z);
      holes.setMatrixAt(r * COLS + c, m);
      m.makeTranslation(p.x, TOP + 0.05, p.z);
      picks.setMatrixAt(r * COLS + c, m);
    }
    holes.receiveShadow = true;
    this.root.add(holes, picks);
    this.stage.addPickable(picks, { type: 'hole' });
    this.pendingMarker = marker(0.45, 0x3fb6ff);
    this.pendingMarker.visible = false;
    this.root.add(this.pendingMarker);
    this.hints = [];
    this.stage.onTap = (hit) => this.onTap(hit);
    this.stage.updaters.add((dt, t) => this.animate(dt, t));
    this.buildHUD();
    this.resetView();
    this.simulate();
  }

  resetView() {
    const portrait = innerWidth < innerHeight;
    this.stage.focus(new THREE.Vector3(0, 0, 1.5), portrait ? new THREE.Vector3(0, 62, 34) : new THREE.Vector3(0, 30, 30), 0.8);
  }

  // ---------- HUD ----------
  buildHUD() {
    clearUI();
    const tools = [['cursor', '👆', 'Hand'], ['meter', '📟', 'Meter'], ['delete', '🗑', 'Delete']];
    this.hud = mount(h('div', { class: 'hud' },
      h('div', { class: 'topbar' },
        h('button', { class: 'icon-btn', onClick: () => this.exitPrompt() }, '☰'),
        h('div', { class: 'title' }, h('b', {}, 'Electronics Bench'), h('span', {}, this.mission.title + (this.mission.reward ? ` · Reward ${money(this.mission.reward)}` : ''))),
        h('button', { class: 'icon-btn', title: 'Mission', onClick: () => modal(this.mission.title, this.mission.brief) }, '?'),
        h('button', { class: 'icon-btn', title: 'Reset camera', onClick: () => this.resetView() }, '⌖'),
        h('button', { class: 'icon-btn', title: 'Clear board', onClick: () => this.clearBoard() }, '⟲'),
      ),
      h('div', { class: 'readout', id: 'readout' }),
      h('div', { class: 'bottom' }, h('div', { class: 'tray', id: 'tray' })),
    ));
    const tray = this.hud.querySelector('#tray');
    const mk = (id, icon, label, extra = '') => h('button', { class: `card ${extra}`, 'data-tool': id, onClick: () => this.setTool(id) }, h('div', { class: 'card-ico' }, icon), h('div', { class: 'card-name' }, label));
    tools.forEach(([id, i, l]) => tray.append(mk(id, i, l, 'tool')));
    for (const [id, t] of Object.entries(TYPES)) tray.append(mk(id, t.icon, t.label));
    this.setTool('cursor');
    if (!this.done) setTimeout(() => modal(this.mission.title, `<p>${this.mission.brief}</p><p class="muted">Pick a component, then tap two holes. For polarised parts (batteries, LEDs, buzzer) the <b>first</b> hole is <b>+</b>. Tap a switch to flip it.</p>`, [{ label: 'Start', kind: 'primary' }]), 300);
  }

  setTool(id) {
    this.tool = id === 'cursor' ? null : id;
    this.pending = null;
    this.pendingMarker.visible = false;
    this.clearHints();
    this.hud.querySelectorAll('.card').forEach((c) => c.classList.toggle('sel', c.dataset.tool === id || (id === 'cursor' && c.dataset.tool === 'cursor')));
    this.renderReadout();
  }

  renderReadout() {
    const el = this.hud.querySelector('#readout');
    el.innerHTML = '';
    if (this.mission.goal) el.append(h('div', { class: 'goal' }, 'Goal: ', h('span', { class: this.goalMet ? 'ok' : '' }, (this.goalMet ? '✔ ' : '') + this.mission.goal)));
    const t = this.tool;
    let hint = 'Tap switches to flip them, pots to turn them.';
    if (t === 'meter') hint = 'Tap a component to measure it.';
    else if (t === 'delete') hint = 'Tap a component to remove it.';
    else if (t) hint = this.pending ? 'Now tap the second hole (blue dots are valid).' : (TYPES[t].polar ? 'Tap the + hole first.' : 'Tap the first hole.');
    el.append(h('div', { class: 'muted' }, hint));
    if (this.metered && this.comps.includes(this.metered)) {
      const c = this.metered;
      el.append(h('div', {}, h('b', {}, c.def.label), ` · ${fmtSI(c.Vd || 0, 'V')} · ${fmtSI(Math.abs(c.I || 0), 'A')}`, c.burnt ? h('span', { style: { color: '#ff5d5d' } }, ' · BURNT') : null));
    }
    if (this.shorted) el.append(h('div', { style: { color: '#ff5d5d' } }, '⚠ Short circuit — battery overheating!'));
  }

  // ---------- interaction ----------
  onTap(hit) {
    if (!hit) return;
    if (hit.data.type === 'hole') {
      if (!this.tool || !TYPES[this.tool]) return;
      const idx = hit.instanceId;
      const pt = [idx % COLS, Math.floor(idx / COLS)];
      if (!this.pending) {
        this.pending = pt;
        this.pendingMarker.position.copy(ptPos(...pt)).setY(TOP + 0.3);
        this.pendingMarker.visible = true;
        sfx.select();
        this.showHints(pt);
      } else if (key(pt) === key(this.pending)) {
        this.pending = null; this.pendingMarker.visible = false; this.clearHints();
      } else {
        const err = this.validSpan(this.tool, this.pending, pt);
        if (err) { sfx.error(); toast(err, 'error'); return; }
        this.place(this.tool, this.pending, pt);
        this.pending = null; this.pendingMarker.visible = false; this.clearHints();
      }
      this.renderReadout();
      return;
    }
    if (hit.data.type === 'comp') {
      const c = hit.data.comp;
      if (this.tool === 'delete') { this.removeComp(c); return; }
      if (this.tool === 'meter' || !this.tool) {
        if (!this.tool && c.type === 'sw') { c.on = !c.on; c.obj.userData.setOn(c.on); sfx.click(); this.simulate(); }
        else if (!this.tool && c.type === 'pot') { c.level = (c.level + 1) % POT_LEVELS.length; c.obj.userData.knob.rotation.y = -POT_LEVELS[c.level] * 4.5; sfx.click(); this.simulate(); }
        this.metered = c;
        this.renderReadout();
      }
    }
  }

  validSpan(type, a, b) {
    const t = TYPES[type];
    const dc = b[0] - a[0], dr = b[1] - a[1];
    if (t.free) return null;
    if (dc !== 0 && dr !== 0) return `${t.label} must be placed in a straight line.`;
    const len = Math.abs(dc + dr);
    if (len < t.min || len > t.max) return `${t.label} spans ${t.min}–${t.max} holes.`;
    return null;
  }

  showHints(a) {
    this.clearHints();
    const t = TYPES[this.tool];
    if (t.free) return;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (!this.validSpan(this.tool, a, [c, r]) && key([c, r]) !== key(a)) {
        const m = marker(0.28, 0x3fb6ff);
        m.material.opacity = 0.5;
        m.position.copy(ptPos(c, r)).setY(TOP + 0.2);
        this.root.add(m);
        this.hints.push(m);
      }
    }
  }

  clearHints() { for (const m of this.hints) this.root.remove(m); this.hints = []; }

  place(type, a, b, silent = false) {
    const def = TYPES[type];
    const pa = ptPos(...a), pb = ptPos(...b);
    const len = pa.distanceTo(pb);
    let obj;
    if (type === 'wire') obj = CM.wireModel(len, WIRE_COLORS[uid % WIRE_COLORS.length]);
    else if (def.ohms) obj = CM.resistorModel(len, def.ohms);
    else if (def.led) obj = CM.ledModel(len, LED_COLORS[def.led]);
    else if (type.startsWith('bat')) obj = CM.batteryModel(len, def.el.E);
    else if (type === 'sw') obj = CM.switchModel(len);
    else if (type === 'buzzer') obj = CM.buzzerModel(len);
    else if (type === 'motor') obj = CM.motorModel(len);
    else if (type === 'lamp') obj = CM.lampModel(len);
    else if (type === 'pot') obj = CM.potModel(len);
    obj.position.copy(pa);
    obj.rotation.y = -Math.atan2(pb.z - pa.z, pb.x - pa.x);
    this.root.add(obj);
    const comp = { id: uid++, type, def, a, b, obj, on: false, level: 2, burnt: false, I: 0, Vd: 0 };
    if (type === 'sw') obj.userData.setOn(false);
    if (type === 'pot') obj.userData.knob.rotation.y = -POT_LEVELS[2] * 4.5;
    this.stage.addPickable(obj, { type: 'comp', comp });
    this.comps.push(comp);
    if (!silent) {
      sfx.snap();
      obj.position.y += 3;
      this.stage.tween(0.25, (k) => { obj.position.y = pa.y + 3 * (1 - k); });
    }
    this.simulate();
    return comp;
  }

  removeComp(c) {
    this.stage.removePickable(c.obj);
    this.root.remove(c.obj);
    this.comps = this.comps.filter((x) => x !== c);
    if (this.metered === c) this.metered = null;
    sfx.click();
    this.simulate();
  }

  async clearBoard() {
    if (!this.comps.length) return;
    const ok = await modal('Clear board?', 'Remove every component from the board.', [{ label: 'Cancel', value: false }, { label: 'Clear', value: true, kind: 'danger' }]);
    if (!ok) return;
    for (const c of [...this.comps]) { this.stage.removePickable(c.obj); this.root.remove(c.obj); }
    this.comps = [];
    this.metered = null;
    this.simulate();
  }

  // ---------- simulation ----------
  elementFor(c, override = {}) {
    const base = { a: key(c.a), b: key(c.b) };
    if (c.type === 'wire') return { ...base, kind: 'R', R: 0.01 };
    if (c.type === 'sw') return { ...base, kind: 'R', R: 0.02, open: override.switches === false ? true : !c.on };
    if (c.type === 'pot') return { ...base, kind: 'R', R: Math.max(50, 1000 * POT_LEVELS[c.level]) };
    if (c.def.ohms) return { ...base, kind: 'R', R: c.def.ohms, open: c.burnt };
    return { ...base, ...c.def.el, open: c.burnt };
  }

  /** Pure evaluation (no side effects) used for "what if" checks. */
  evaluate(override = {}) {
    const els = this.comps.map((c) => this.elementFor(c, override));
    const res = solve(els);
    const comps = this.comps.map((c, i) => {
      const I = res.I[i];
      const Vd = (res.V.get(els[i].a) || 0) - (res.V.get(els[i].b) || 0);
      return { type: c.type, def: c.def, I, Vd, lit: !!c.def.led && I > 0.004 && I <= 0.05 && !c.burnt, active: c.type === 'buzzer' && I > 0.003 };
    });
    return { comps, res };
  }

  simulate(depth = 0) {
    const st = this.evaluate();
    let burned = false;
    st.comps.forEach((s, i) => {
      const c = this.comps[i];
      c.I = s.I; c.Vd = s.Vd;
      if (c.burnt) return;
      if (c.def.led && s.I > 0.05) { this.burn(c, `${c.def.label} burned out at ${fmtSI(s.I, 'A')}! Use a resistor.`); burned = true; }
      if (c.def.ohms && s.I * s.I * c.def.ohms > 0.6) { this.burn(c, `${c.def.label} resistor overheated (${(s.I * s.I * c.def.ohms).toFixed(1)} W)!`); burned = true; }
    });
    if (burned && depth < 5) return this.simulate(depth + 1);
    this.shorted = this.comps.some((c) => c.type.startsWith('bat') && Math.abs(c.I) > 1.5);
    this.applyVisuals();
    // mission check
    if (this.mission.check) {
      const alt = (o) => this.evaluate(o);
      this.goalMet = this.mission.check(st, alt);
      if (this.goalMet && !this.rewarded) this.complete();
    }
    this.renderReadout();
  }

  burn(c, msg) {
    c.burnt = true;
    sfx.pop();
    toast(msg, 'error', 3500);
    this.app.shake();
    if (c.obj.userData.lens) { c.obj.userData.lens.color.set(0x222222); c.obj.userData.lens.emissiveIntensity = 0; c.obj.userData.light.intensity = 0; }
    c.obj.traverse((o) => { if (o.isMesh && o.material && o.material.color && !o.userData.keep && c.def.ohms) o.material = colorMat(0x2a2016, 0.9); });
    // smoke puffs
    const base = c.obj.position.clone().add(new THREE.Vector3(0, 1.4, 0));
    for (let i = 0; i < 6; i++) {
      const s = CM.smokePuff();
      s.position.copy(base);
      this.root.add(s);
      const dx = (Math.random() - 0.5) * 1.5, dz = (Math.random() - 0.5) * 1.5;
      setTimeout(() => this.stage.tween(1.6, (k) => {
        s.position.set(base.x + dx * k, base.y + k * 6, base.z + dz * k);
        s.scale.setScalar(1 + k * 3);
        s.material.opacity = 0.6 * (1 - k);
      }, () => this.root.remove(s)), i * 120);
    }
  }

  applyVisuals() {
    let buzzing = false;
    for (const c of this.comps) {
      const u = c.obj.userData;
      if (c.def.led && u.lens && !c.burnt) {
        const b = c.I > 0.0005 ? Math.min(1.6, c.I / 0.018) : 0;
        u.lens.emissiveIntensity = b * 3;
        u.light.intensity = b * 0.9;
      }
      if (c.type === 'lamp') {
        const p = c.I * c.I * 25;
        const b = Math.min(1.5, p / 1.5);
        u.glass.emissiveIntensity = b * 3;
        u.light.intensity = b * 0.8;
      }
      if (c.type === 'buzzer' && c.I > 0.003) buzzing = true;
      if (c.type.startsWith('bat')) {
        const hot = Math.abs(c.I) > 1.5;
        c.obj.traverse((o) => { if (o.isMesh && o.material && o.material.emissive && !o.userData.hotMat && hot) { o.userData.hotMat = true; o.material = o.material.clone(); o.material.emissive.set(0x661100); } });
      }
    }
    buzz(buzzing);
  }

  animate(dt, t) {
    for (const c of this.comps) {
      if (c.type === 'motor') c.obj.userData.prop.rotation.z += dt * c.I * 120;
      if (c.type === 'buzzer' && c.I > 0.003) c.obj.children[1] && (c.obj.children[1].position.y = 0.75 + Math.sin(t * 90) * 0.01);
    }
    if (this.pendingMarker.visible) this.pendingMarker.material.opacity = 0.5 + 0.3 * Math.sin(t * 6);
  }

  async complete() {
    this.rewarded = true;
    if (this.done) { toast('Goal met again — nice!', 'ok'); return; }
    this.done = true;
    const s = this.app.save;
    s.completed[this.mission.id] = 1;
    s.money += this.mission.reward;
    s.rep += 1;
    this.app.persist();
    sfx.coin();
    const v = await modal('Project complete!', `<div class="verdict ok">${this.mission.goal.toUpperCase()}</div><p class="payout">Earned ${money(this.mission.reward)} · Reputation +1</p>`, [{ label: 'Keep tinkering', value: 'stay' }, { label: 'Back to menu', value: 'home', kind: 'primary' }]);
    if (v === 'home') this.app.home();
  }

  async exitPrompt() {
    const v = await modal('Leave the bench?', 'The board will be cleared.', [{ label: 'Stay', value: false }, { label: 'Leave', value: true, kind: 'danger' }]);
    if (v) this.app.home();
  }

  dispose() { buzz(false); }
}

export { M };
