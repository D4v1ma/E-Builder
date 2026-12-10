// PC Workshop: pick parts, assemble them in a case, wire it up, then POST + benchmark.
import * as THREE from 'three';
import { AssemblyMode, partsShop } from './assembly.js';
import { PC_CATEGORIES, PC_PARTS, pcCompat, pcWarnings, pcPowerDraw } from '../data/pcParts.js';
import * as PM from '../models/pcModels.js';
import { M, colorMat, box, at } from '../core/kit.js';
import { sfx } from '../core/audio.js';
import { h, toast } from '../ui/ui.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BOARD_ROT = [0, 0, -Math.PI / 2];
const PANEL = { id: 'panel', cat: 'panel', name: 'Tempered glass side panel', price: 0, desc: 'Close up the case when everything inside is done.' };
const ICONS = { mobo: '▦', cpu: '◼', cooler: '❄', ram: '▮', gpu: '▬', ssd: '▭', psu: '⚡', panel: '▯' };

export function openPcShop(app, job) {
  partsShop(app, {
    title: 'PC Workshop', categories: PC_CATEGORIES, parts: PC_PARTS, job,
    compat: pcCompat, warnings: pcWarnings,
    extra: (sel) => (sel.cpu || sel.gpu ? h('div', { class: 'muted' }, `Estimated load: ~${pcPowerDraw(sel)} W${sel.psu ? ` of ${sel.psu.watts} W` : ''}`) : null),
    onStart: (sel) => app.startMode(new PcMode(app, { job, selection: sel, title: 'PC Workshop' })),
  });
}

export class PcMode extends AssemblyMode {
  get autoOrder() { return ['mobo', 'cpu', 'cooler', 'ram', 'ssd', 'gpu', 'psu', 'panel']; }

  buildBase() {
    const kase = this.sel.case;
    this.stage.setMatVisible(false);
    this.caseObj = PM.caseModel(kase);
    this.root.add(this.caseObj);
    this.monitor = PM.monitorModel();
    this.monitor.position.set(12, 29.4, -62);
    this.monitor.rotation.y = 0.52;
    this.root.add(this.monitor);
    // keyboard for scale & atmosphere
    const kb = at(box(36, 1.2, 12, colorMat(0x1a1b1e, 0.5), 0.4), 34, 0.6, -40, 0, 0.52, 0);
    this.root.add(kb);

    this.addSlot(this.caseObj, {
      id: 'mobo', accepts: (p) => p.cat === 'mobo', pos: [-8.6, 28.75, -8.3], size: [1, 30.5, 24.4], approach: [16, 0, 0], owner: null,
    });
    this.addSlot(this.caseObj, {
      id: 'psu', accepts: (p) => p.cat === 'psu', pos: [-1, 4.75, -21.9], size: [15, 8.6, 16], center: [0, 0, 8], approach: [24, 0, 0],
    });
    this.addSlot(this.caseObj, {
      id: 'panel', accepts: (p) => p.cat === 'panel', pos: [10.35, 23, 0], size: [1, 45, 44], approach: [18, 0, 0],
      check: () => {
        const open = this.checklist().filter((c) => !c.done && !c.label.startsWith('Glass'));
        return open.length ? `Finish inside first: ${open[0].label}` : null;
      },
    });
  }

  itemsFor(part) {
    if (part.cat === 'case') return [{ part: PANEL, label: 'Glass side panel', icon: ICONS.panel }];
    if (part.cat === 'ram') return Array.from({ length: part.sticks }, (_, i) => ({ part, label: `${part.type} stick ${i + 1}/${part.sticks}`, icon: ICONS.ram }));
    return [{ part, label: part.name, icon: ICONS[part.cat] }];
  }

  iconFor(p) { return ICONS[p.cat] || '■'; }

  noSlotHint(item) {
    const c = item.part.cat;
    if (['cpu', 'ram', 'ssd', 'gpu'].includes(c) && !this.firstInstalled('mobo')) return 'Install the motherboard first.';
    if (c === 'cooler' && !this.firstInstalled('cpu')) return 'Seat the CPU before mounting the cooler.';
    return `No free slot for ${item.label}.`;
  }

  createModel(part) {
    switch (part.cat) {
      case 'mobo': return PM.moboModel(part);
      case 'cpu': return PM.cpuModel(part);
      case 'cooler': return PM.coolerModel(part);
      case 'ram': return PM.ramModel(part);
      case 'ssd': return PM.ssdModel(part);
      case 'gpu': return PM.gpuModel(part);
      case 'psu': { const g = new THREE.Group(); const m = PM.psuModel(part); m.position.z = m.userData.D / 2; g.add(m); g.userData.fans = m.userData.fans; return g; }
      case 'panel': return PM.sidePanelModel();
      default: return new THREE.Group();
    }
  }

  boardSlot(inst, opts) {
    return this.addSlot(inst.obj, { ...opts, pos: [0.08, opts.at[0], opts.at[1]], rot: BOARD_ROT, owner: opts.owner || inst });
  }

  onInstalled(inst) {
    const p = inst.part;
    const kase = this.sel.case;
    if (p.cat === 'mobo') {
      this.addScrews(inst, PM.MOBO_HOLES.map(([y, z]) => [0.1, y, z]), [1, 0, 0], { r: 0.35 });
      this.boardSlot(inst, {
        id: 'cpu', at: PM.MB.socket, size: [5, 1.2, 5], center: [0, 0.5, 0], approach: [0, 9, 0],
        accepts: (q) => q.cat === 'cpu',
        check: (q) => (q.socket !== p.socket ? `The ${q.socket} CPU doesn't fit the ${p.socket} socket — pins won't line up!` : null),
      });
      PM.MB.ram.forEach((rz, i) => this.boardSlot(inst, {
        id: 'ram' + i, at: rz, size: [13.6, 4, 0.8], center: [0, 2, 0], approach: [0, 9, 0], ramIndex: i,
        accepts: (q) => q.cat === 'ram',
        check: (q) => (q.type !== p.ram ? `${q.type} stick won't go in — the notch doesn't match this ${p.ram} slot.` : null),
      }));
      this.boardSlot(inst, {
        id: 'm2', at: PM.MB.m2, size: [2.8, 1, 8.4], center: [0, 0.4, 4], approach: [0, 6, 0],
        accepts: (q) => q.cat === 'ssd',
        check: () => (this.firstInstalled('gpu') ? 'The graphics card is covering the M.2 slot — remove the GPU first.' : null),
      });
      this.boardSlot(inst, {
        id: 'pcie', at: PM.MB.pcie, size: [6, 12, 30], center: [3, 6, 8], approach: [0, 14, 0],
        accepts: (q) => q.cat === 'gpu',
        check: (q) => (q.length > kase.maxGpu ? `${q.length} mm card is too long for this case (max ${kase.maxGpu} mm). It hits the front fans.` : null),
      });
    }
    if (p.cat === 'cpu') {
      const mobo = this.firstInstalled('mobo');
      sfx.click();
      // socket lever
      const lever = mobo.obj.userData.socketLever;
      const lp = PM.MB.socket;
      this.addAction(mobo.obj, [1.2, lp[0] - 2.5, lp[1] + 3.1], 'Close socket lever', () => {
        this.flags.latched = true;
        sfx.click();
        this.stage.tween(0.35, (k) => { lever.rotation.x = -k * 0.08; });
        toast('Socket lever locked.', 'ok', 1400);
        this.addAction(inst.obj, [0, 1.1, 0], 'Apply thermal paste', () => {
          this.flags.paste = true;
          inst.obj.add(PM.pasteModel());
          sfx.select();
          toast('Thermal paste applied (pea-sized dot).', 'ok', 1500);
        }, { owner: inst, size: 0.9, color: 0xb0b8c0 });
      }, { owner: inst, size: 0.9 });
      this.addSlot(mobo.obj, {
        id: 'cooler', pos: [0.08, lp[0], lp[1]], rot: BOARD_ROT, size: [12, 10, 12], center: [0, 5, 0], approach: [0, 16, 0], owner: inst,
        accepts: (q) => q.cat === 'cooler',
        check: (q) => {
          if (!this.flags.latched) return 'Close the CPU socket lever before mounting a cooler.';
          if (q.height > kase.maxCooler) return `Cooler is ${q.height} mm tall but the case only fits ${kase.maxCooler} mm — the glass won't close.`;
          return null;
        },
      });
    }
    if (p.cat === 'cooler') {
      this.addScrews(inst, [[-3.6, 1.2, -3.6], [3.6, 1.2, -3.6], [-3.6, 1.2, 3.6], [3.6, 1.2, 3.6]], [0, 1, 0], { r: 0.3 });
      if (!this.flags.paste) toast('No thermal paste! The CPU will run very hot.', 'warn', 3500);
    }
    if (p.cat === 'ssd') this.addScrews(inst, [[0, 0.4, 7.9]], [0, 1, 0], { r: 0.25 });
    if (p.cat === 'gpu') {
      const z0 = inst.obj.userData.z0;
      this.addScrews(inst, [[-0.75, 3.5, z0 - 1.1], [-0.75, 9, z0 - 1.1]], [-1, 0, 0], { r: 0.3 });
    }
    if (p.cat === 'psu') this.addScrews(inst, [[-6, 3.4, -0.25], [6, 3.4, -0.25], [-6, -3.4, -0.25], [6, -3.4, -0.25]], [0, 0, -1], { r: 0.3 });
    if (p.cat === 'panel') this.addScrews(inst, [[0.25, 20.5, -21], [0.25, -20.5, -21]], [1, 0, 0], { r: 0.5 });
  }

  onRemoved(inst) {
    if (inst.part.cat === 'cpu') {
      this.flags.latched = false; this.flags.paste = false;
      const mobo = this.firstInstalled('mobo');
      if (mobo) mobo.obj.userData.socketLever.rotation.x = 0;
    }
  }

  boardWorld(y, z, out = 1.0) {
    const mobo = this.firstInstalled('mobo');
    return mobo.obj.localToWorld(V(out, y, z));
  }

  cableDefs() {
    const defs = [];
    const mobo = this.firstInstalled('mobo');
    const psu = this.firstInstalled('psu');
    const gpu = this.firstInstalled('gpu');
    const cooler = this.firstInstalled('cooler');
    const tray = PM.CASE.trayX;
    const psuTop = psu ? psu.obj.localToWorld(V(-3, 4.4, psu.obj.children[0].userData.D + 0.5)) : null;
    const sleeved = colorMat(0x111214, 0.65);
    if (mobo && psu) {
      const [y, z] = PM.MB.atx24;
      const to = this.boardWorld(y, z + 0.3, 1.8);
      defs.push({
        id: 'atx24', label: '24-pin ATX power', from: psuTop, to, radius: 0.9, material: sleeved,
        via: [V(-4, 11, 2), V(tray - 1.3, 14, 7), V(tray - 1.3, to.y - 3, 7), V(tray + 0.6, to.y, 7.5)],
      });
      const [ey, ez] = PM.MB.eps;
      const eto = this.boardWorld(ey, ez, 1.6);
      defs.push({
        id: 'eps', label: '8-pin CPU (EPS) power', from: psuTop.clone().add(V(-2, 0, 0)), to: eto, radius: 0.55, material: sleeved,
        via: [V(-6, 11, -2), V(tray - 1.3, 16, -8), V(tray - 1.3, 44.4, -14), V(tray + 0.5, 45, eto.z)],
      });
    }
    if (gpu && psu) {
      const to = gpu.obj.localToWorld(gpu.obj.userData.powerPos.clone());
      defs.push({ id: 'pcie', label: 'PCIe GPU power', from: psuTop.clone().add(V(4, 0, 0)), to: to.clone().add(V(0, 0.7, 0)), radius: 0.6, material: sleeved, via: [V(3, 12, to.z - 3), V(to.x, to.y + 3, to.z)] });
    }
    if (cooler && mobo) {
      const from = cooler.obj.localToWorld(cooler.obj.userData.fanPos.clone());
      const [fy, fz] = PM.MB.fanHdr;
      const to = this.boardWorld(fy, fz, 0.9);
      defs.push({ id: 'cpufan', label: 'CPU fan header', from, to, radius: 0.18, material: colorMat(0x1e1e1e, 0.6), via: [from.clone().lerp(to, 0.5).add(V(1, 1.5, 0))], markerSize: 0.8 });
    }
    if (mobo) {
      const [py, pz] = PM.MB.fpanel;
      const to = this.boardWorld(py, pz, 1.0);
      defs.push({ id: 'fpanel', label: 'Front panel (power switch)', from: V(-4, 1, 20), to, radius: 0.25, material: colorMat(0x2a2a2a, 0.6), via: [V(-6, 2, 14), V(to.x + 1, to.y - 1, to.z + 2)], markerSize: 0.9 });
    }
    return defs;
  }

  checklist() {
    const L = [];
    const mobo = this.firstInstalled('mobo');
    const cpu = this.firstInstalled('cpu');
    const cooler = this.firstInstalled('cooler');
    const gpu = this.firstInstalled('gpu');
    const psu = this.firstInstalled('psu');
    const ssd = this.firstInstalled('ssd');
    const panel = this.firstInstalled('panel');
    const ram = this.installed('ram');
    const sticks = this.sel.ram ? this.sel.ram.sticks : 2;
    L.push({ label: 'Mount motherboard', done: !!mobo });
    L.push({ label: 'Screw motherboard to standoffs', done: !!mobo && this.secured(mobo) });
    L.push({ label: 'Seat the CPU', done: !!cpu });
    L.push({ label: 'Close socket lever', done: !!this.flags.latched });
    L.push({ label: 'Apply thermal paste', done: !!this.flags.paste });
    L.push({ label: 'Mount & screw CPU cooler', done: !!cooler && this.secured(cooler) });
    L.push({ label: `Install RAM (${ram.length}/${sticks})`, done: ram.length >= sticks });
    L.push({ label: 'Install & screw M.2 SSD', done: !!ssd && this.secured(ssd) });
    if (this.sel.gpu) L.push({ label: 'Install GPU & bracket screws', done: !!gpu && this.secured(gpu) });
    L.push({ label: 'Install & screw PSU', done: !!psu && this.secured(psu) });
    L.push({ label: 'Connect 24-pin ATX', done: this.cableConnected('atx24') });
    L.push({ label: 'Connect 8-pin CPU power', done: this.cableConnected('eps') });
    if (this.sel.gpu) L.push({ label: 'Connect GPU power', done: this.cableConnected('pcie') });
    L.push({ label: 'Connect CPU fan', done: this.cableConnected('cpufan') });
    L.push({ label: 'Connect front panel header', done: this.cableConnected('fpanel') });
    L.push({ label: 'Glass panel & thumbscrews', done: !!panel && this.secured(panel) });
    return L;
  }

  resetView() {
    const portrait = innerWidth < innerHeight;
    this.stage.focus(V(0, 22, -2), portrait ? V(118, 62, 86) : V(78, 44, 58), 0.8);
  }

  // ---------------- power on / POST ----------------
  allFans() {
    const fans = [...(this.caseObj.userData.fans || [])];
    for (const i of this.installs) if (i.obj.userData.fans) fans.push(...i.obj.userData.fans);
    return fans;
  }
  allRgb() {
    const r = [];
    this.caseObj.traverse((o) => o.userData.rgb && !Array.isArray(o.userData.rgb) && r.push(o.userData.rgb));
    for (const i of this.installs) i.obj.traverse((o) => { if (o.userData.rgb) r.push(...[].concat(o.userData.rgb)); });
    return r;
  }

  diagnose() {
    const s = this.sel;
    const has = (c) => this.firstInstalled(c);
    const fail = [];
    const notes = [];
    if (!has('psu')) fail.push('No power supply installed.');
    else if (!this.cableConnected('fpanel')) fail.push('Power button does nothing — front panel header not connected.');
    else if (!has('mobo')) fail.push('No motherboard.');
    else if (!this.cableConnected('atx24')) fail.push('Motherboard has no power — 24-pin not connected.');
    else if (!has('cpu')) fail.push('No CPU detected (CPU debug LED).');
    else if (!this.cableConnected('eps')) fail.push('CPU has no power — 8-pin EPS not connected (CPU LED).');
    else if (!this.flags.latched) fail.push('CPU not making contact — socket lever left open.');
    else if (this.installed('ram').length === 0) fail.push('No memory detected (DRAM LED, 3 long beeps).');
    const gpuInst = has('gpu');
    if (!fail.length) {
      if (gpuInst && !this.cableConnected('pcie')) fail.push('No display — GPU has no power cable (VGA LED).');
      else if (!gpuInst && /F$/.test(s.cpu.name)) fail.push('No display — this CPU has no integrated graphics (VGA LED).');
    }
    const cooler = has('cooler');
    let cpuTemp = 0;
    if (!fail.length) {
      if (!cooler) { fail.push('CPU overheated within seconds — no cooler! Emergency shutdown.'); cpuTemp = 105; }
      else if (!this.cableConnected('cpufan')) notes.push(['CPU fan', 'not connected – BIOS warning', 'bad']);
    }
    // thermals
    const capacity = cooler ? s.cooler.capacity * (this.cableConnected('cpufan') ? 1 : 0.35) * (this.secured(cooler) ? 1 : 0.7) : 1;
    if (cooler) {
      const caseAir = (s.case.fans || 2) * 1.5;
      cpuTemp = Math.round(32 + 52 * (s.cpu.tdp / capacity) + (this.flags.paste ? 0 : 28) - caseAir);
    }
    const throttle = cpuTemp > 95 ? 0.72 : cpuTemp > 90 ? 0.88 : 1;
    // memory channels: A1,A2 = 0,1 · B1,B2 = 2,3
    const ramSlots = this.installed('ram').map((i) => i.slot.ramIndex);
    const dual = ramSlots.some((x) => x < 2) && ramSlots.some((x) => x >= 2);
    const ramFactor = (dual ? 1 : 0.88) * (s.ram ? 0.85 + s.ram.speed / 40000 : 1);
    if (ramSlots.length > 1 && !dual) notes.push(['Memory', 'single-channel! Use slots A2 + B2', 'bad']);
    if (ramSlots.length >= 2 && dual && !(ramSlots.includes(1) && ramSlots.includes(3)) && ramSlots.length === 2) notes.push(['Memory', 'dual-channel (A2/B2 is recommended)', '']);
    const draw = pcPowerDraw(s);
    const psuOk = draw <= s.psu.watts;
    const gpuPerf = gpuInst ? s.gpu.perf * (this.secured(gpuInst) ? 1 : 0.97) : 18;
    const cpuCap = s.cpu.perf * 1.75 * ramFactor * throttle;
    const fps1080 = Math.round(Math.min(gpuPerf * 1.4, cpuCap));
    const fps1440 = Math.round(Math.min(gpuPerf * 0.95, cpuCap));
    const fps4k = Math.round(Math.min(gpuPerf * 0.48, cpuCap));
    const ssd = has('ssd');
    if (!fail.length && !ssd) notes.push(['Boot', 'No bootable device — BIOS only', 'bad']);
    const score = Math.round(s.cpu.perf * ramFactor * throttle * 45 + gpuPerf * 65 + (ssd ? s.ssd.read / 8 : 0));
    return { fail, notes, cpuTemp, throttle, psuOk, draw, fps1080, fps1440, fps4k, score, ssd: !!ssd, dual };
  }

  drawScreen(lines, color = '#cfe3ff', bg = '#04070c', bar = null) {
    const { ctx, texture } = this.monitor.userData.screen;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 1024, 576);
    ctx.font = '26px monospace';
    lines.forEach((l, i) => { ctx.fillStyle = l.startsWith('!') ? '#ff6b6b' : l.startsWith('+') ? '#7dffa8' : color; ctx.fillText(l.replace(/^[!+]/, ''), 36, 56 + i * 36); });
    if (bar !== null) {
      ctx.strokeStyle = '#7dc4ff'; ctx.strokeRect(36, 500, 952, 30);
      ctx.fillStyle = '#7dc4ff'; ctx.fillRect(40, 504, 944 * bar, 22);
    }
    texture.needsUpdate = true;
  }

  async powerOn() {
    const s = this.sel;
    const d = this.diagnose();
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const fans = this.allFans();
    const rgb = this.allRgb();
    const scr = this.monitor.userData.screenMat;
    this.stage.focus(V(6, 24, -26), V(96, 50, 44), 1.0);
    const btn = this.caseObj.userData.powerButton;
    btn.position.y -= 0.12; setTimeout(() => (btn.position.y += 0.12), 200);
    let spin = 0;
    const runFans = (dt, t) => {
      for (const f of fans) f.userData.rotor && (f.userData.rotor.rotation.z += dt * spin);
      rgb.forEach((m, i) => { m.emissiveIntensity = Math.min(2.2, spin / 10); m.emissive.setHSL((t * 0.15 + i * 0.08) % 1, 0.9, 0.55); });
    };
    this.runFans = runFans;
    this.stage.updaters.add(runFans);

    const noPower = !this.firstInstalled('psu') || !this.cableConnected('fpanel');
    if (noPower) {
      await wait(900);
      sfx.error();
      return { booted: false, lines: [['Power button', 'nothing happens', 'bad'], ...d.fail.map((f) => ['Diagnosis', f, 'bad'])] };
    }
    sfx.boot();
    this.stage.tween(1.5, (k) => { spin = k * 40; });
    await wait(900);
    if (d.fail.length) {
      scr.emissiveIntensity = d.fail[0].startsWith('No display') ? 0 : 1;
      this.drawScreen(['E-BIOS v2.31', '', ...d.fail.map((f) => '!' + f), '', 'System halted.']);
      sfx.error();
      await wait(1500);
      if (d.cpuTemp >= 100) { spin = 0; this.stage.tween(1, (k) => { spin = 40 * (1 - k); }); }
      return { booted: false, cpuTemp: d.cpuTemp, fps1080: 0, fps1440: 0, fps4k: 0, lines: d.fail.map((f) => ['POST', f, 'bad']) };
    }
    scr.emissiveIntensity = 1;
    sfx.post();
    const post = ['E-BIOS v2.31  (C) E-Builder Megatrends', '', `CPU : ${s.cpu.name}  ${s.cpu.cores} cores @ ${s.cpu.ghz} GHz`,
      `RAM : ${s.ram.size} GB ${s.ram.type}-${s.ram.speed}  ${d.dual ? 'Dual' : 'Single'} channel`,
      `GPU : ${s.gpu && this.firstInstalled('gpu') ? s.gpu.name + ' ' + s.gpu.vram + ' GB' : 'Integrated graphics'}`,
      `NVMe: ${d.ssd ? s.ssd.name : '!none'}`];
    for (let i = 1; i <= post.length; i++) { this.drawScreen(post.slice(0, i)); await wait(260); }
    await wait(500);
    if (!d.ssd) {
      this.drawScreen([...post, '', '!No bootable device found.', 'Insert boot media and press any key']);
      await wait(1200);
      return { booted: false, cpuTemp: d.cpuTemp, fps1080: 0, fps1440: 0, fps4k: 0, lines: [['POST', 'OK', 'ok'], ['Boot', 'No bootable drive — install an SSD', 'bad']] };
    }
    this.drawScreen(['', '', '', '        E-OS', '', '        Starting…'], '#ffffff', '#0a3a6b');
    await wait(1100);
    // benchmark
    let shutdown = false;
    for (let i = 0; i <= 20; i++) {
      const k = i / 20;
      const temp = Math.round(40 + (d.cpuTemp - 40) * k);
      const lines = ['E-Mark 3D Benchmark', '', `Load: CPU + GPU stress`, `CPU temp: ${temp} °C${d.throttle < 1 && k > 0.6 ? '  (THROTTLING)' : ''}`, `Power draw: ${Math.round(d.draw * k)} W / ${s.psu.watts} W`, `FPS: ${Math.round(d.fps1440 * (0.6 + 0.4 * Math.random()))}`];
      this.drawScreen(lines, '#cfe3ff', '#04070c', k);
      if (!d.psuOk && k > 0.7) { shutdown = true; break; }
      await wait(120);
    }
    if (shutdown) {
      scr.emissiveIntensity = 0;
      sfx.pop();
      this.stage.tween(0.8, (k) => { spin = 40 * (1 - k); });
      return { booted: true, cpuTemp: d.cpuTemp, fps1080: 0, fps1440: 0, fps4k: 0, lines: [['POST', 'OK', 'ok'], ['Stress test', `PSU overload shutdown (${d.draw} W > ${s.psu.watts} W)`, 'bad']], unstable: true };
    }
    sfx.success();
    this.drawScreen(['E-Mark 3D — Results', '', `Score: ${d.score.toLocaleString()}`, `1080p: ${d.fps1080} FPS   1440p: ${d.fps1440} FPS   4K: ${d.fps4k} FPS`, `CPU peak: ${d.cpuTemp} °C`, `+System stable`]);
    const lines = [
      ['POST', 'OK', 'ok'],
      ['E-Mark score', d.score.toLocaleString(), 'big'],
      ['1080p / 1440p / 4K', `${d.fps1080} / ${d.fps1440} / ${d.fps4k} FPS`],
      ['CPU peak temp', `${d.cpuTemp} °C${d.throttle < 1 ? ' (throttling!)' : ''}`, d.cpuTemp >= 90 ? 'bad' : ''],
      ['Power draw', `${d.draw} W of ${s.psu.watts} W`],
      ...d.notes,
    ];
    return { booted: true, cpuTemp: d.cpuTemp, fps1080: d.fps1080, fps1440: d.fps1440, fps4k: d.fps4k, score: d.score, lines };
  }

  onPowerOff() {
    if (this.runFans) this.stage.updaters.delete(this.runFans);
    for (const m of this.allRgb()) m.emissiveIntensity = 0;
    this.monitor.userData.screenMat.emissiveIntensity = 0;
  }
}

export { M };
