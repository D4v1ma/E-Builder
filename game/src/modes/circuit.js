// Electronics Bench: place real components on a module board; a live DC simulator drives
// LEDs, lamps, motors and buzzers — and burns parts you overload.
import * as THREE from 'three';
import { solve, fmtSI } from '../sim/circuit.js';
import * as CM from '../models/circuitModels.js';
import { topTextured, colorMat, marker, M } from '../core/kit.js';
import { boardTexture } from '../core/textures.js';
import { sfx, buzz } from '../core/audio.js';
import { h, mount, clearUI, toast, modal, money } from '../ui/ui.js';
import { addXp, unlock } from '../core/progress.js';
import { confetti } from '../core/fx.js';

const COLS = 12, ROWS = 8, P = 2.5, TOP = 0.9;
const POT_LEVELS = [0.05, 0.1, 0.25, 0.5, 1.0];
const TIMER_HZ = [0.5, 1, 2, 4];
const DT = 1 / 15;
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
  diode: { label: 'Diode', icon: '▷', min: 1, max: 3, polar: true, el: { kind: 'D', Vf: 0.7, Ron: 1 } },
  cap: { label: '470 µF cap', icon: '🥫', min: 1, max: 2, polar: true },
  npn: { label: 'NPN transistor', icon: '⫛', min: 2, max: 2, pins3: 'C · B · E' },
  timer: { label: '555 blinker', icon: '⏱', min: 2, max: 2, pins3: '+ · OUT · −' },
  ldr: { label: 'Light sensor', icon: '☀', min: 1, max: 2 },
  solar: { label: 'Solar cell 5V', icon: '🔆', min: 2, max: 3, polar: true },
  fuse: { label: 'Fuse 250 mA', icon: '⧟', min: 1, max: 2 },
  button: { label: 'Push button', icon: '🔘', min: 1, max: 2 },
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
  { id: 'c-night', title: 'Night Light', reward: 140,
    brief: 'Make an LED turn ON when the room goes dark. Use the light sensor (LDR) and an NPN transistor as a switch: 10 kΩ from + to the base, LDR from base to −, LED + resistor into the collector. Toggle the room lights with 💡.',
    goal: 'LED on in the dark, off in the light', check: (st, alt) => st.comps.some((c) => c.type === 'ldr') && anyLit(alt({ dark: true })) && !anyLit(alt({ dark: false })) },
  { id: 'c-blink', title: 'Blinker', reward: 140,
    brief: 'Use the 555 timer module to blink an LED. Power the module (+ and −) from the 9V battery and drive an LED + resistor from OUT. Tap the module to change the speed.',
    goal: 'LED blinking from the 555', check: (st, alt) => st.comps.some((c) => c.type === 'timer') && anyLit(alt({ timer: true })) && !anyLit(alt({ timer: false })) },
  { id: 'c-fade', title: 'Fade Out', reward: 150,
    brief: 'Make an LED glow on after its switch is opened. A capacitor stores charge (470 µF, mind the + leg!) and releases it slowly through a resistor and the LED.',
    goal: 'LED glowing with the switch open', check: (st) => st.comps.some((c) => c.type === 'cap') && st.comps.some((c) => c.type === 'sw') && st.comps.filter((c) => c.type === 'sw').every((c) => !c.on) && anyLit(st) && !st.comps.some((c) => c.type.startsWith('bat') && Math.abs(c.I) > 0.0005) },
  { id: 'c-solar', title: 'Solar Power', reward: 120,
    brief: 'Light an LED using only the solar cell — no batteries allowed. It only works while the room lights are on!',
    goal: 'LED lit by solar power', check: (st) => st.comps.some((c) => c.type === 'solar') && !st.comps.some((c) => c.type.startsWith('bat')) && anyLit(st) },
  { id: 'c-fuse', title: 'Blow a Fuse', reward: 120,
    brief: 'Fuses protect circuits from short circuits. Put the fuse in series with the battery, then make a short (a wire straight across). The fuse should blow — not the battery!',
    goal: 'Fuse blown by a short', check: (st) => st.comps.some((c) => c.type === 'fuse' && c.burnt) },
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
    this.dark = false;
    this.acc = 0;
  }

  start() {
    this.stage.world.add(this.root);
    this.baseExposure = this.stage.renderer.toneMappingExposure;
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
        h('button', { class: 'icon-btn', id: 'lights', title: 'Room lights', onClick: () => this.toggleLights() }, '💡'),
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

  toggleLights() {
    this.dark = !this.dark;
    sfx.click();
    this.stage.renderer.toneMappingExposure = this.dark ? 0.3 : this.baseExposure;
    document.getElementById('lights').classList.toggle('off', this.dark);
    toast(this.dark ? '🌙 Lights off' : '💡 Lights on', 'info', 1200);
    this.simulate();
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
    let hint = 'Tap switches, buttons, pots and the 555 module to use them.';
    if (t === 'meter') hint = 'Tap a component to measure it.';
    else if (t === 'delete') hint = 'Tap a component to remove it.';
    else if (t) hint = this.pending ? 'Now tap the end hole (blue dots are valid).' : TYPES[t].pins3 ? `3 pins in a row: ${TYPES[t].pins3}. Tap the first pin.` : (TYPES[t].polar ? 'Tap the + hole first.' : 'Tap the first hole.');
    el.append(h('div', { class: 'muted' }, hint));
    if (this.metered && this.comps.includes(this.metered)) {
      const c = this.metered;
      let extra = '';
      if (c.type === 'npn') extra = ` · Ib ${fmtSI(c.Ib || 0, 'A')} · Ic ${fmtSI(Math.max(0, c.I || 0), 'A')}`;
      else if (c.type === 'timer') extra = ` · ${TIMER_HZ[c.level % 4]} Hz · OUT ${c.state ? 'HIGH' : 'low'} · VCC ${fmtSI(c.vcc || 0, 'V')}`;
      else if (c.type === 'ldr') extra = ` · ${this.dark ? '200 kΩ (dark)' : '300 Ω (light)'}`;
      else if (c.type === 'cap') extra = ` · charge ${fmtSI(c.vc || 0, 'V')}`;
      el.append(h('div', {}, h('b', {}, c.def.label), ` · ${fmtSI(c.Vd || 0, 'V')} · ${fmtSI(Math.abs(c.I || 0), 'A')}${extra}`, c.burnt ? h('span', { style: { color: '#ff5d5d' } }, c.type === 'fuse' ? ' · BLOWN' : ' · BURNT') : null));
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
        else if (!this.tool && c.type === 'button') { c.on = true; c.pressedUntil = performance.now() + 1200; c.obj.userData.setOn(true); sfx.click(); this.simulate(); }
        else if (!this.tool && c.type === 'timer') { c.level = (c.level + 1) % TIMER_HZ.length; sfx.click(); toast(`555 speed: ${TIMER_HZ[c.level]} Hz`, 'info', 1200); }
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
    else if (type === 'diode') obj = CM.diodeModel(len);
    else if (type === 'cap') obj = CM.capacitorModel(len);
    else if (type === 'npn') obj = CM.transistorModel(len);
    else if (type === 'timer') obj = CM.timerModel(len);
    else if (type === 'ldr') obj = CM.ldrModel(len);
    else if (type === 'solar') obj = CM.solarModel(len);
    else if (type === 'fuse') obj = CM.fuseModel(len);
    else if (type === 'button') obj = CM.buttonModel(len);
    obj.position.copy(pa);
    obj.rotation.y = -Math.atan2(pb.z - pa.z, pb.x - pa.x);
    this.root.add(obj);
    const comp = { id: uid++, type, def, a, b, obj, on: false, level: type === 'timer' ? 1 : 2, burnt: false, I: 0, Vd: 0, vc: 0, state: false, t: 0, vcc: 0 };
    if (def.pins3) comp.m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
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
  /** Elements for one component. The first element carries the component's reported current. */
  elementsFor(c, override = {}, base0 = 0) {
    const A = key(c.a), B = key(c.b);
    const base = { a: A, b: B };
    const dark = override.dark ?? this.dark;
    switch (c.type) {
      case 'wire': return [{ ...base, kind: 'R', R: 0.01 }];
      case 'sw': return [{ ...base, kind: 'R', R: 0.02, open: override.switches === false ? true : !c.on }];
      case 'button': return [{ ...base, kind: 'R', R: 0.05, open: override.switches === false ? true : !c.on }];
      case 'pot': return [{ ...base, kind: 'R', R: Math.max(50, 1000 * POT_LEVELS[c.level]) }];
      case 'ldr': return [{ ...base, kind: 'R', R: dark ? 200000 : 300 }];
      case 'solar': return [{ ...base, kind: 'V', E: dark ? 0.15 : 5.5, r: 60 }];
      case 'fuse': return [{ ...base, kind: 'R', R: 0.1, open: c.burnt }];
      case 'cap': return [{ ...base, kind: 'C', C: 470e-6, Vprev: c.vc, dt: DT, open: c.burnt }];
      case 'npn': {
        const M = key(c.m);
        return [{ a: A, b: B, kind: 'CE', beta: 120, ctrl: base0 + 1, open: c.burnt }, { a: M, b: B, kind: 'D', Vf: 0.65, Ron: 40, open: c.burnt }];
      }
      case 'timer': {
        const M = key(c.m);
        const st = override.timer ?? c.state;
        const run = c.vcc >= 4.5;
        return [{ a: M, b: B, kind: 'V', E: run && st ? c.vcc - 1.6 : 0, r: 30 }, { a: A, b: B, kind: 'R', R: 1800 }];
      }
      default:
        if (c.def.ohms) return [{ ...base, kind: 'R', R: c.def.ohms, open: c.burnt }];
        return [{ ...base, ...c.def.el, open: c.burnt }];
    }
  }

  /** Pure evaluation (no side effects) used for "what if" checks. */
  evaluate(override = {}) {
    const els = [];
    const first = this.comps.map((c) => { const i = els.length; els.push(...this.elementsFor(c, override, i)); return i; });
    const res = solve(els);
    const V = (k) => res.V.get(k) || 0;
    const comps = this.comps.map((c, n) => {
      const i = first[n];
      const I = res.I[i];
      const Vd = V(key(c.a)) - V(key(c.b));
      const Ib = c.type === 'npn' ? res.I[i + 1] : 0;
      return { type: c.type, def: c.def, I, Vd, Ib, burnt: c.burnt, on: c.on, lit: !!c.def.led && I > 0.004 && I <= 0.05 && !c.burnt, active: c.type === 'buzzer' && I > 0.003 };
    });
    return { comps, res };
  }

  simulate(depth = 0) {
    const st = this.evaluate();
    let burned = false;
    st.comps.forEach((s, i) => {
      const c = this.comps[i];
      c.I = s.I; c.Vd = s.Vd; c.Ib = s.Ib;
      if (c.type === 'cap') c.vc = s.Vd;
      if (c.type === 'timer') c.vcc = s.Vd;
      if (c.burnt) return;
      if (c.type === 'fuse' && Math.abs(s.I) > 0.25) { this.burn(c, `Fuse blew at ${fmtSI(Math.abs(s.I), 'A')} — it just saved your circuit!`, true); burned = true; }
      if (c.type === 'cap' && (s.Vd < -1 || s.Vd > 16)) { this.burn(c, s.Vd < 0 ? 'BANG! The electrolytic capacitor was in backwards (+ leg to −).' : 'Capacitor over-voltage!'); c.vc = 0; burned = true; }
      if (c.type === 'npn' && (s.I > 0.6 || s.Ib > 0.05)) { this.burn(c, `Transistor fried (${s.Ib > 0.05 ? 'base current too high — add a base resistor' : 'collector current too high'}).`); burned = true; }
      if (c.type === 'diode' && Math.abs(s.I) > 1) { this.burn(c, 'Diode burned out — too much current.'); burned = true; }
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

  burn(c, msg, quiet = false) {
    c.burnt = true;
    sfx.pop();
    toast(msg, quiet ? 'warn' : 'error', 3500);
    if (!quiet) { this.app.shake(); unlock('burn'); }
    if (c.type === 'fuse') { c.obj.userData.filament.visible = false; return; }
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
      if (c.type === 'cap' && u.glow) u.glow.emissiveIntensity = Math.min(2, Math.max(0, c.vc) / 4.5);
      if (c.type === 'timer' && u.led) u.led.emissiveIntensity = c.state && c.vcc >= 4.5 ? 2.5 : 0;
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
    // transient stepping for capacitors, 555 timers and push buttons
    if (!this.comps.some((c) => c.type === 'cap' || c.type === 'timer' || (c.type === 'button' && c.on))) return;
    this.acc += dt;
    if (this.acc < DT) return;
    this.acc = Math.min(this.acc - DT, DT);
    const now = performance.now();
    for (const c of this.comps) {
      if (c.type === 'timer') { c.t += DT; const half = 0.5 / TIMER_HZ[c.level % 4]; if (c.t >= half) { c.t = 0; c.state = !c.state; } }
      if (c.type === 'button' && c.on && now > c.pressedUntil) { c.on = false; c.obj.userData.setOn(false); }
    }
    this.simulate();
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
    confetti();
    addXp(30 + Math.round(this.mission.reward / 4));
    if (this.mission.id === 'c-blink') unlock('blink');
    if (MISSIONS.every((m) => !m.reward || s.completed[m.id])) unlock('circuits');
    const v = await modal('Project complete!', `<div class="verdict ok">${this.mission.goal.toUpperCase()}</div><p class="payout">Earned ${money(this.mission.reward)} · Reputation +1</p>`, [{ label: 'Keep tinkering', value: 'stay' }, { label: 'Back to menu', value: 'home', kind: 'primary' }]);
    if (v === 'home') this.app.home();
  }

  async exitPrompt() {
    const v = await modal('Leave the bench?', 'The board will be cleared.', [{ label: 'Stay', value: false }, { label: 'Leave', value: true, kind: 'danger' }]);
    if (v) this.app.home();
  }

  dispose() { buzz(false); if (this.baseExposure) this.stage.renderer.toneMappingExposure = this.baseExposure; }
}

export { M };
