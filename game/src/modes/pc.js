// PC Workshop: pick parts, assemble them in a case, wire it up, then actually power it on:
// POST → BIOS → install the OS from USB → benchmark, stress test and play a game on it.
// Repair jobs start with a pre-built, broken PC that has to be diagnosed and fixed.
import * as THREE from 'three';
import { AssemblyMode, partsShop } from './assembly.js';
import { PC_CATEGORIES, PC_PARTS, pcCompat, pcWarnings, pcPowerDraw, partById } from '../data/pcParts.js';
import * as PM from '../models/pcModels.js';
import { M, colorMat, box, at } from '../core/kit.js';
import { sfx } from '../core/audio.js';
import { h, toast } from '../ui/ui.js';
import { PcOS } from '../os/pcos.js';
import { unlock, isUnlocked } from '../core/progress.js';
import { operatingPoint } from '../sim/pcperf.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const BOARD_ROT = [0, 0, -Math.PI / 2];
const PANEL = { id: 'panel', cat: 'panel', name: 'Tempered glass side panel', price: 0, desc: 'Close up the case when everything inside is done.' };
const USB = { id: 'usb', cat: 'usb', name: 'E-OS USB installer', price: 0, desc: 'Bootable USB stick. Plug it into the rear I/O to install the operating system.' };
const ICONS = { mobo: '▦', cpu: '◼', cooler: '❄', rad: '≡', ram: '▮', gpu: '▬', ssd: '▭', storage: '🖴', psu: '⚡', panel: '▯', fans: '✣', wifi: '📶', usb: '🔑' };
const TOP_Y = 45.6;
const TOP_FAN_Z = [-11.6, 1.0, 13.6];
const MBX = { sata: [-11, 11.4], sysfan: [13.6, 8.6], pump: [14, 5.2], pcie2: [-12.2, -5.5] };

export function openPcShop(app, job) {
  if (job.repair) {
    const sel = {};
    job.prebuilt.map(partById).forEach((p) => (sel[p.cat] = p));
    app.startMode(new PcMode(app, { job, selection: sel, title: 'PC Repair' }));
    return;
  }
  partsShop(app, {
    title: 'PC Workshop', categories: PC_CATEGORIES, parts: PC_PARTS, job,
    compat: pcCompat, warnings: pcWarnings, isUnlocked,
    extra: (sel) => (sel.cpu || sel.gpu ? h('div', { class: 'muted' }, `Estimated load: ~${pcPowerDraw(sel)} W${sel.psu ? ` of ${sel.psu.watts} W` : ''}`) : null),
    onStart: (sel) => app.startMode(new PcMode(app, { job, selection: sel, title: 'PC Workshop' })),
  });
}

export class PcMode extends AssemblyMode {
  constructor(app, opts) {
    super(app, opts);
    this.bios = { xmp: false, cpuOC: 0, gpuOC: 0, fan: 'balanced' };
    this.osDrive = null;
    this.flags.paste = 'none';
    this.ties = [];
    this.dust = [];
  }

  get tools() { return ['hand', 'screwdriver', 'paste', 'alcohol', 'ties', 'duster', 'multimeter', 'strap']; }
  get esdCats() { return ['cpu', 'ram', 'gpu', 'mobo', 'ssd']; }
  get autoOrder() { return ['mobo', 'cpu', 'rad', 'cooler', 'ram', 'ssd', 'storage', 'gpu', 'wifi', 'psu', 'fans', 'usb', 'panel']; }

  buildBase() {
    const kase = this.sel.case;
    this.stage.setMatVisible(false);
    this.caseObj = PM.caseModel(kase);
    this.root.add(this.caseObj);
    this.caseObj.add(PM.driveCageModel(kase));
    this.monitor = PM.monitorModel();
    this.monitor.position.set(12, 29.4, -62);
    this.monitor.rotation.y = 0.52;
    this.root.add(this.monitor);
    this.root.add(at(box(36, 1.2, 12, colorMat(0x1a1b1e, 0.5), 0.4), 34, 0.6, -40, 0, 0.52, 0));

    this.addSlot(this.caseObj, { id: 'mobo', accepts: (p) => p.cat === 'mobo', pos: [-8.6, 28.75, -8.3], size: [1, 30.5, 24.4], approach: [16, 0, 0] });
    this.addSlot(this.caseObj, { id: 'psu', accepts: (p) => p.cat === 'psu', pos: [-1, 4.75, -21.9], size: [15, 8.6, 16], center: [0, 0, 8], approach: [24, 0, 0] });
    this.addSlot(this.caseObj, {
      id: 'panel', accepts: (p) => p.cat === 'panel', pos: [10.35, 23, 0], size: [1, 45, 44], approach: [18, 0, 0],
      check: () => {
        const open = this.checklist().filter((c) => !c.done && !c.optional && !c.label.startsWith('Glass'));
        return open.length ? `Finish inside first: ${open[0].label}` : null;
      },
    });
    // top: radiator OR up to 3 fans
    const kaseRad = kase.maxRad || 240;
    this.addSlot(this.caseObj, {
      id: 'rad', accepts: (p) => p.cat === 'rad', pos: [2.5, TOP_Y - 1.4, 1.0], size: [12.4, 5.5, 30], center: [0, -1.4, 0], approach: [0, 10, 0],
      check: (p) => (p.rad > kaseRad ? `A ${p.rad} mm radiator doesn't fit — this case takes up to ${kaseRad} mm on top.` : this.installed('fans').length ? 'Remove the top fans first — the radiator goes there.' : null),
    });
    TOP_FAN_Z.forEach((z, i) => this.addSlot(this.caseObj, {
      id: 'top' + i, accepts: (p) => p.cat === 'fans', pos: [2.5, TOP_Y, z], size: [12, 2.6, 12], center: [0, -1.3, 0], approach: [0, 8, 0],
      check: () => (this.firstInstalled('rad') ? 'The radiator is using the top mount.' : null),
    }));
    // drive cage bays
    PM.CAGE.bays.forEach((y, i) => this.addSlot(this.caseObj, {
      id: 'bay' + i, accepts: (p) => p.cat === 'storage', pos: [PM.CAGE.x, y, PM.CAGE.z], size: [14.8, 2.8, 10.4], approach: [0, 0, 14],
    }));
  }

  itemsFor(part) {
    const c = part.cat;
    if (c === 'case') return [{ part: PANEL, label: 'Glass side panel', icon: ICONS.panel }, { part: USB, label: 'E-OS USB installer', icon: ICONS.usb, optional: true, skipAuto: !!this.job.repair }];
    if (c === 'ram') return Array.from({ length: part.sticks }, (_, i) => ({ part, label: `${part.type} stick ${i + 1}/${part.sticks}`, icon: ICONS.ram }));
    if (c === 'fans') return Array.from({ length: part.count }, (_, i) => ({ part, label: `Top fan ${i + 1}/${part.count}`, icon: ICONS.fans }));
    if (c === 'cooler' && part.kind === 'aio') {
      const rad = { id: part.id + '-rad', cat: 'rad', name: `${part.name} radiator`, rad: part.rad, rgb: part.rgb, price: 0, desc: `${part.rad} mm radiator with fans. Mounts under the top panel.` };
      return [{ part: rad, label: `${part.rad} mm radiator`, icon: ICONS.rad }, { part, label: 'AIO pump block', icon: ICONS.cooler }];
    }
    return [{ part, label: part.name, icon: ICONS[c] }];
  }

  iconFor(p) { return ICONS[p.cat] || '■'; }

  noSlotHint(item) {
    const c = item.part.cat;
    if (['cpu', 'ram', 'ssd', 'gpu', 'wifi', 'usb'].includes(c) && !this.firstInstalled('mobo')) return 'Install the motherboard first.';
    if (c === 'cooler' && !this.firstInstalled('cpu')) return 'Seat the CPU before mounting the cooler.';
    if (c === 'fans' && this.firstInstalled('rad')) return 'The top mount is taken by the radiator.';
    return `No free slot for ${item.label}.`;
  }

  createModel(part) {
    switch (part.cat) {
      case 'mobo': return PM.moboModel(part);
      case 'cpu': return PM.cpuModel(part);
      case 'cooler': return part.kind === 'aio' ? PM.pumpModel(part) : PM.coolerModel(part);
      case 'rad': return PM.radiatorModel(part);
      case 'ram': return PM.ramModel(part);
      case 'ssd': return PM.ssdModel(part);
      case 'storage': return PM.hddModel(part);
      case 'gpu': return PM.gpuModel(part);
      case 'wifi': return PM.wifiCardModel(part);
      case 'fans': return PM.topFanModel(part);
      case 'usb': return PM.usbStickModel();
      case 'psu': { const g = new THREE.Group(); const m = PM.psuModel(part); m.position.z = m.userData.D / 2; g.add(m); g.userData.fans = m.userData.fans; g.userData.D = m.userData.D; return g; }
      case 'panel': return PM.sidePanelModel();
      default: return new THREE.Group();
    }
  }

  boardSlot(inst, opts) {
    return this.addSlot(inst.obj, { ...opts, pos: [0.08, opts.at[0], opts.at[1]], rot: BOARD_ROT, owner: opts.owner || inst });
  }

  onInstalled(inst, instant) {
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
      this.boardSlot(inst, {
        id: 'pcie2', at: MBX.pcie2, size: [1.5, 5.5, 6.5], center: [0, 2.6, -3.9], approach: [0, 8, 0],
        accepts: (q) => q.cat === 'wifi',
      });
      this.addSlot(inst.obj, { id: 'usbport', pos: [1.6, 1.5, -14.4], size: [2.2, 1.4, 5.4], center: [0, 0, -2.8], approach: [0, 0, -8], owner: inst, accepts: (q) => q.cat === 'usb' });
    }
    if (p.cat === 'cpu') {
      const mobo = this.firstInstalled('mobo');
      if (!instant) sfx.click();
      const lever = mobo.obj.userData.socketLever;
      const lp = PM.MB.socket;
      this.addAction(mobo.obj, [1.2, lp[0] - 2.5, lp[1] + 3.1], 'Close socket lever', (inst2) => {
        this.flags.latched = true;
        if (!inst2) { sfx.click(); toast('Socket lever locked.', 'ok', 1400); this.stage.tween(0.35, (k) => { lever.rotation.x = -k * 0.08; }); } else lever.rotation.x = -0.08;
        this.ensurePasteAction(inst);
      }, { owner: inst, size: 0.9 });
      this.addSlot(mobo.obj, {
        id: 'cooler', pos: [0.08, lp[0], lp[1]], rot: BOARD_ROT, size: [12, 10, 12], center: [0, 5, 0], approach: [0, 16, 0], owner: inst,
        accepts: (q) => q.cat === 'cooler',
        check: (q) => {
          if (!this.flags.latched) return 'Close the CPU socket lever before mounting a cooler.';
          if (this.flags.paste === 'old') return 'There is crusty old paste on the CPU — clean it with the 🧽 alcohol wipe, then re-apply.';
          if (q.kind === 'aio' && !this.firstInstalled('rad')) return 'Mount the radiator under the top panel first — the tubes are too short otherwise.';
          if (q.kind !== 'aio' && q.height > kase.maxCooler) return `Cooler is ${q.height} mm tall but the case only fits ${kase.maxCooler} mm — the glass won't close.`;
          return null;
        },
      });
    }
    if (p.cat === 'cooler') {
      const r = p.kind === 'aio' ? 2.6 : 3.6;
      this.addScrews(inst, [[-r, 1.2, -r], [r, 1.2, -r], [-r, 1.2, r], [r, 1.2, r]], [0, 1, 0], { r: 0.3 });
      if (this.flags.paste === 'none' && !instant) toast('No thermal paste! The CPU will run very hot.', 'warn', 3500);
      const cpu = this.firstInstalled('cpu');
      const pa = cpu && cpu.state.pasteAction;
      if (pa && !pa.done) { this.stage.removePickable(pa.marker); pa.marker.parent && pa.marker.parent.remove(pa.marker); this.actions = this.actions.filter((a) => a !== pa); }
    }
    if (p.cat === 'rad') this.addScrews(inst, [[5.5, 1.5, -p.rad / 20 + 1], [-5.5, 1.5, -p.rad / 20 + 1], [5.5, 1.5, p.rad / 20 - 1], [-5.5, 1.5, p.rad / 20 - 1]], [0, 1, 0], { r: 0.3 });
    if (p.cat === 'fans') this.addScrews(inst, [[5, 0.1, -5], [-5, 0.1, 5]], [0, 1, 0], { r: 0.28 });
    if (p.cat === 'ssd') this.addScrews(inst, [[0, 0.4, 7.9]], [0, 1, 0], { r: 0.25 });
    if (p.cat === 'storage') this.addScrews(inst, [[6.8, 1.3, 4.6], [6.8, 1.3, -4.6]], [0, 1, 0], { r: 0.25 });
    if (p.cat === 'gpu') {
      const z0 = inst.obj.userData.z0;
      this.addScrews(inst, [[-0.75, 3.5, z0 - 1.1], [-0.75, 9, z0 - 1.1]], [-1, 0, 0], { r: 0.3 });
    }
    if (p.cat === 'wifi') this.addScrews(inst, [[-0.4, 5.4, -7.1]], [-1, 0, 0], { r: 0.28 });
    if (p.cat === 'psu') this.addScrews(inst, [[-6, 3.4, -0.25], [6, 3.4, -0.25], [-6, -3.4, -0.25], [6, -3.4, -0.25]], [0, 0, -1], { r: 0.3 });
    if (p.cat === 'panel') this.addScrews(inst, [[0.25, 20.5, -21], [0.25, -20.5, -21]], [1, 0, 0], { r: 0.5 });
    if (p.cat === 'usb' && !instant) toast('USB installer plugged in — boot the PC to install E-OS.', 'ok', 2200);
  }

  ensurePasteAction(cpu) {
    if (this.firstInstalled('cooler')) return;
    if (this.flags.paste === 'old') {
      this.addAction(cpu.obj, [0, 1.1, 0], 'Clean old thermal paste', () => {
        this.flags.paste = 'none';
        if (cpu.state.pasteMesh) { cpu.obj.remove(cpu.state.pasteMesh); cpu.state.pasteMesh = null; }
        sfx.select(); toast('Old paste wiped off with isopropyl alcohol. Shiny!', 'ok', 1600);
        this.ensurePasteAction(cpu);
      }, { owner: cpu, size: 0.9, tool: 'alcohol' });
      return;
    }
    if (this.flags.paste !== 'none') return;
    cpu.state.pasteAction = this.addAction(cpu.obj, [0, 1.1, 0], 'Apply thermal paste', (instant) => {
      this.flags.paste = 'fresh';
      cpu.state.pasteMesh = PM.pasteModel();
      cpu.obj.add(cpu.state.pasteMesh);
      if (!instant) { sfx.select(); toast('Thermal paste applied (pea-sized dot).', 'ok', 1500); }
    }, { owner: cpu, size: 0.9, tool: 'paste' });
  }

  onRemoved(inst) {
    const c = inst.part.cat;
    if (c === 'cpu') {
      this.flags.latched = false; this.flags.paste = 'none';
      const mobo = this.firstInstalled('mobo');
      if (mobo) mobo.obj.userData.socketLever.rotation.x = 0;
    }
    if (c === 'cooler') {
      if (this.flags.paste !== 'none') this.flags.paste = 'old';
      const cpu = this.firstInstalled('cpu');
      if (cpu) {
        this.actions.filter((a) => a.owner === cpu && !a.done && /paste/.test(a.label)).forEach((a) => { this.stage.removePickable(a.marker); a.marker.parent && a.marker.parent.remove(a.marker); });
        this.actions = this.actions.filter((a) => !(a.owner === cpu && !a.done && /paste/.test(a.label)));
        setTimeout(() => { if (this.flags.latched) { this.ensurePasteAction(cpu); this.refresh(); } }, 0);
      }
      if (this.flags.paste === 'old') toast('The old paste is smeared now — clean it before remounting.', 'info', 2600);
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
    const rad = this.firstInstalled('rad');
    const tray = PM.CASE.trayX;
    const psuTop = psu ? psu.obj.localToWorld(V(-3, 4.4, psu.obj.userData.D + 0.5)) : null;
    const sleeved = colorMat(0x111214, 0.65);
    const thin = colorMat(0x1e1e1e, 0.6);
    if (mobo && psu) {
      const [y, z] = PM.MB.atx24;
      const to = this.boardWorld(y, z + 0.3, 1.8);
      defs.push({ id: 'atx24', label: '24-pin ATX power', from: psuTop, to, radius: 0.9, material: sleeved, via: [V(-4, 11, 2), V(tray - 1.3, 14, 7), V(tray - 1.3, to.y - 3, 7), V(tray + 0.6, to.y, 7.5)] });
      const [ey, ez] = PM.MB.eps;
      const eto = this.boardWorld(ey, ez, 1.6);
      defs.push({ id: 'eps', label: '8-pin CPU (EPS) power', from: psuTop.clone().add(V(-2, 0, 0)), to: eto, radius: 0.55, material: sleeved, via: [V(-6, 11, -2), V(tray - 1.3, 16, -8), V(tray - 1.3, 44.4, -14), V(tray + 0.5, 45, eto.z)] });
    }
    if (gpu && psu && this.sel.gpu.pins > 0) {
      const to = gpu.obj.localToWorld(gpu.obj.userData.powerPos.clone());
      defs.push({ id: 'pcie', label: `PCIe GPU power (${this.sel.gpu.pins === 16 ? '16-pin' : '8-pin'})`, from: psuTop.clone().add(V(4, 0, 0)), to: to.clone().add(V(0, 0.7, 0)), radius: 0.6, material: sleeved, via: [V(3, 12, to.z - 3), V(to.x, to.y + 3, to.z)] });
    }
    if (mobo && cooler) {
      const [fy, fz] = PM.MB.fanHdr;
      const to = this.boardWorld(fy, fz, 0.9);
      if (cooler.part.kind === 'aio') {
        const pumpFrom = cooler.obj.localToWorld(cooler.obj.userData.fanPos.clone());
        const [py, pz] = MBX.pump;
        const pto = this.boardWorld(py, pz, 0.9);
        defs.push({ id: 'pump', label: 'AIO pump header', from: pumpFrom, to: pto, radius: 0.18, material: thin, via: [pumpFrom.clone().lerp(pto, 0.5).add(V(1.2, 0.5, 0))], markerSize: 0.8 });
        if (rad) {
          const rf = rad.obj.localToWorld(rad.obj.userData.fanPlug.clone());
          defs.push({ id: 'cpufan', label: 'Radiator fans → CPU_FAN', from: rf, to, radius: 0.18, material: thin, via: [V(rf.x - 2, rf.y - 1, rf.z - 6), to.clone().add(V(1.5, 1.5, 0))], markerSize: 0.8 });
          const [t1, t2] = cooler.obj.userData.tubes.map((v) => cooler.obj.localToWorld(v.clone()));
          const [r1, r2] = rad.obj.userData.tubes.map((v) => rad.obj.localToWorld(v.clone()));
          const tubeMat = colorMat(0x0d0d0f, 0.55);
          defs.push({ id: 'tube1', auto: true, label: 'Tube', from: t1, to: r1, radius: 0.55, material: tubeMat, via: [t1.clone().add(V(2.5, 3, 0)), r1.clone().add(V(1.5, -5, 0))] });
          defs.push({ id: 'tube2', auto: true, label: 'Tube', from: t2, to: r2, radius: 0.55, material: tubeMat, via: [t2.clone().add(V(3.5, 3, 0)), r2.clone().add(V(2.5, -5, 0))] });
        }
      } else {
        const from = cooler.obj.localToWorld(cooler.obj.userData.fanPos.clone());
        defs.push({ id: 'cpufan', label: 'CPU fan header', from, to, radius: 0.18, material: thin, via: [from.clone().lerp(to, 0.5).add(V(1, 1.5, 0))], markerSize: 0.8 });
      }
    }
    if (mobo) {
      const [py, pz] = PM.MB.fpanel;
      const to = this.boardWorld(py, pz, 1.0);
      defs.push({ id: 'fpanel', label: 'Front panel (power switch)', from: V(-4, 1, 20), to, radius: 0.25, material: colorMat(0x2a2a2a, 0.6), via: [V(-6, 2, 14), V(to.x + 1, to.y - 1, to.z + 2)], markerSize: 0.9 });
      const tops = this.installed('fans');
      if (tops.length) {
        const f = tops[0].obj.localToWorld(V(-5.5, -2.6, 0));
        const [sy, sz] = MBX.sysfan;
        const sto = this.boardWorld(sy, sz, 0.9);
        defs.push({ id: 'sysfan', label: 'Top fans → SYS_FAN (splitter)', from: f, to: sto, radius: 0.18, material: thin, via: [f.clone().add(V(-3, -1, 0)), sto.clone().add(V(1.5, 1.5, 0))], markerSize: 0.8 });
      }
      for (const d of this.installed('storage')) {
        const sk = d.obj.userData.sockets;
        const data = d.obj.localToWorld(sk.data.clone());
        const pw = d.obj.localToWorld(sk.power.clone());
        const [sy, sz] = MBX.sata;
        const sto = this.boardWorld(sy, sz, 0.8);
        defs.push({ id: 'satad-' + d.item.uid, label: 'SATA data cable', from: sto, to: data, radius: 0.2, material: colorMat(0xc23b3b, 0.5), via: [V(tray - 1, sto.y, sto.z + 1), V(tray - 1, data.y + 1, data.z)], markerSize: 0.8 });
        if (psu) defs.push({ id: 'satap-' + d.item.uid, label: 'SATA power cable', from: psuTop.clone().add(V(-5, -2, 0)), to: pw, radius: 0.3, material: sleeved, via: [V(tray - 1, 8, psuTop.z + 2), V(tray - 1, pw.y + 1, pw.z)], markerSize: 0.8 });
      }
    }
    return defs;
  }

  refresh() {
    super.refresh();
    // cable ties appear once the main power cables are routed
    if (!this.ties.length && this.cableConnected('atx24') && this.cableConnected('eps')) {
      for (const y of [14, 24, 34]) {
        const a = this.addAction(this.root, [PM.CASE.trayX - 0.9, y, 5.8], 'Tie cables', (instant) => {
          const t = PM.cableTieModel(); t.position.set(PM.CASE.trayX - 1.2, y + 2.5, 7); this.root.add(t);
          if (!instant) sfx.click();
          if (this.ties.every((x) => x.done)) { if (!instant) toast('Clean cable management — better airflow (and a happier client).', 'ok', 2400); if (!this.job.repair) unlock('cables'); }
        }, { tool: 'ties', size: 1 });
        this.ties.push(a);
      }
      super.refresh();
    }
  }

  checklist() {
    const L = [];
    const one = (c) => this.firstInstalled(c);
    const mobo = one('mobo'), cpu = one('cpu'), cooler = one('cooler'), gpu = one('gpu'), psu = one('psu');
    const ssd = one('ssd'), panel = one('panel'), rad = one('rad'), wifi = one('wifi');
    const ram = this.installed('ram');
    const sticks = this.sel.ram ? this.sel.ram.sticks : 2;
    const aio = this.sel.cooler && this.sel.cooler.kind === 'aio';
    L.push({ label: 'Mount & screw motherboard', done: !!mobo && this.secured(mobo), tool: 'screwdriver' });
    L.push({ label: 'Seat the CPU & close lever', done: !!cpu && !!this.flags.latched });
    L.push({ label: 'Apply thermal paste', done: this.flags.paste === 'fresh' || (this.flags.paste === 'dry' && !!cooler), tool: 'paste' });
    if (aio) L.push({ label: 'Mount & screw radiator', done: !!rad && this.secured(rad), tool: 'screwdriver' });
    L.push({ label: aio ? 'Mount & screw pump block' : 'Mount & screw CPU cooler', done: !!cooler && this.secured(cooler), tool: 'screwdriver' });
    L.push({ label: `Install RAM (${ram.length}/${sticks})`, done: ram.length >= sticks });
    if (this.sel.ssd) L.push({ label: 'Install & screw M.2 SSD', done: !!ssd && this.secured(ssd) });
    if (this.sel.storage) {
      const d = one('storage');
      L.push({ label: 'Mount SATA drive + data & power', done: !!d && this.secured(d) && this.cableConnected('satad-' + d.item.uid) && this.cableConnected('satap-' + d.item.uid) });
    }
    if (this.sel.gpu) L.push({ label: 'Install GPU & bracket screws', done: !!gpu && this.secured(gpu) });
    if (this.sel.wifi) L.push({ label: 'Install Wi-Fi card', done: !!wifi && this.secured(wifi) });
    L.push({ label: 'Install & screw PSU', done: !!psu && this.secured(psu) });
    L.push({ label: 'Connect 24-pin ATX', done: this.cableConnected('atx24') });
    L.push({ label: 'Connect 8-pin CPU power', done: this.cableConnected('eps') });
    if (this.sel.gpu && this.sel.gpu.pins > 0) L.push({ label: 'Connect GPU power', done: this.cableConnected('pcie') });
    if (aio) L.push({ label: 'Connect AIO pump header', done: this.cableConnected('pump') });
    L.push({ label: aio ? 'Connect radiator fans' : 'Connect CPU fan', done: this.cableConnected('cpufan') });
    if (this.sel.fans) {
      const tf = this.installed('fans');
      L.push({ label: `Top fans (${tf.length}/${this.sel.fans.count}) + header`, done: tf.length >= this.sel.fans.count && tf.every((f) => this.secured(f)) && this.cableConnected('sysfan') });
    }
    L.push({ label: 'Connect front panel header', done: this.cableConnected('fpanel') });
    if (this.ties.length) L.push({ label: 'Cable management (ties)', done: this.ties.every((t) => t.done), optional: true, tool: 'ties' });
    if (this.dust.length) L.push({ label: 'Blow out the dust', done: this.dustLeft() === 0, optional: true, tool: 'duster' });
    L.push({ label: 'Plug in the USB installer', done: !!one('usb') || !!this.osDrive, optional: true });
    L.push({ label: 'Glass panel & thumbscrews', done: !!panel && this.secured(panel) });
    return L;
  }

  dustLeft() { return this.dust.filter((a) => !a.done && this.actions.includes(a)).length; }

  resetView() {
    const portrait = innerWidth < innerHeight;
    this.stage.focus(V(0, 22, -2), portrait ? V(118, 62, 86) : V(78, 44, 58), 0.8);
  }

  // ---------------- multimeter ----------------
  measure(inst) {
    const c = inst.part.cat;
    const d = inst.item.damaged;
    if (c === 'psu') return d ? '+12 V: 0.00 V · +5 V: 0.00 V · +3.3 V: 0.00 V — this PSU is dead. Replace it.' : `+12 V: ${(12.02 + Math.random() * 0.08).toFixed(2)} V · +5 V: ${(5.0 + Math.random() * 0.04).toFixed(2)} V · +3.3 V: ${(3.3 + Math.random() * 0.03).toFixed(2)} V — healthy.`;
    if (c === 'mobo') return d ? 'Short circuit between 12 V and ground on the board! (static damage)' : `CMOS battery: ${(3.0 + Math.random() * 0.05).toFixed(2)} V · no shorts on the 12 V rail.`;
    if (['cpu', 'gpu', 'ssd'].includes(c)) return d ? 'Resistance to ground: 0.3 Ω — SHORTED. This part is dead.' : 'Resistance to ground looks normal.';
    if (c === 'ram') return 'A multimeter can\'t test RAM. Boot with one stick at a time to find a bad one.';
    if (c === 'fans' || c === 'cooler' || c === 'rad') return 'Fan motor coil: 11.8 Ω — OK.';
    if (c === 'storage') return '+5 V / +12 V pins: no short. Drive electronics OK.';
    return 'Nothing to measure here.';
  }

  // ---------------- hardware snapshot for the simulator ----------------
  hwState() {
    const one = (c) => this.firstInstalled(c);
    const mobo = one('mobo'), cpu = one('cpu'), cooler = one('cooler'), gpu = one('gpu'), psu = one('psu'), rad = one('rad'), wifi = one('wifi');
    const ramI = this.installed('ram');
    const sel = { ...this.sel };
    const aio = cooler && cooler.part.kind === 'aio';
    const storage = [];
    const ssd = one('ssd');
    if (ssd && !ssd.item.damaged) storage.push({ uid: ssd.item.uid, name: ssd.part.name, kind: 'nvme', read: ssd.part.read, size: ssd.part.size });
    for (const d of this.installed('storage')) {
      if (this.cableConnected('satad-' + d.item.uid) && this.cableConnected('satap-' + d.item.uid)) storage.push({ uid: d.item.uid, name: d.part.name, kind: d.part.kind, read: d.part.read, size: d.part.size });
    }
    const caseFans = (this.sel.case.fans || 2) + 1;
    const topFans = this.cableConnected('sysfan') ? this.installed('fans').length : 0;
    const gpuInst = !!gpu;
    return {
      sel, ramSlots: ramI.map((i) => i.slot.ramIndex),
      ramDamaged: ramI.some((i) => i.item.damaged),
      cpuDamaged: !!(cpu && cpu.item.damaged) || !!(mobo && mobo.item.damaged),
      gpuDamaged: !!(gpu && gpu.item.damaged),
      psuDead: !!(psu && psu.item.damaged), psuInstalled: !!psu,
      frontPanel: this.cableConnected('fpanel'), moboInstalled: !!mobo,
      atx24: this.cableConnected('atx24'), eps: this.cableConnected('eps'),
      cpuInstalled: !!cpu, latched: !!this.flags.latched,
      gpu: { installed: gpuInst, powered: gpuInst && (this.sel.gpu.pins === 0 || this.cableConnected('pcie')), seated: gpuInst && !gpu.state.unseated, secured: this.secured(gpu), wifiBelow: gpuInst && !!wifi && this.sel.gpu.slots >= 2.5 },
      cooler: {
        installed: !!cooler && (!aio || !!rad),
        secured: this.secured(cooler) && (!aio || this.secured(rad)),
        fan: this.cableConnected('cpufan') && (!aio || this.cableConnected('pump')),
        paste: this.flags.paste === 'fresh' ? 'fresh' : this.flags.paste,
      },
      dust: this.dust.length ? 0.9 * this.dustLeft() / this.dust.length : 0,
      cableManaged: this.ties.length > 0 && this.ties.every((t) => t.done),
      extraFans: topFans + (aio && this.cableConnected('cpufan') ? 1 : 0), caseFans,
      storage, usb: !!one('usb'), wifiCard: !!wifi && this.secured(wifi),
      bios: this.bios,
    };
  }

  // ---------------- power on: the real computer ----------------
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

  onPowerState(state, p) {
    if (state === 'on' && p && p.power) {
      this.spin = 40;
      sfx.boot();
      if (p.display) { this.monitor.userData.screenMat.emissiveIntensity = 0.8; this.drawMonitor('#0a3a6b'); }
    } else if (state === 'off') {
      this.spin = 0;
      this.monitor.userData.screenMat.emissiveIntensity = 0;
    }
  }

  drawMonitor(bg) {
    const { ctx, texture } = this.monitor.userData.screen;
    ctx.fillStyle = bg; ctx.fillRect(0, 0, 1024, 576);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 90px sans-serif'; ctx.fillText('E-OS', 400, 310);
    texture.needsUpdate = true;
  }

  onOsEvent(kind, data) {
    const t = this.tests;
    if (kind === 'booted') { unlock('first_boot'); this.renderDeliver(); }
    if (kind === 'installed') this.renderDeliver();
    if (kind === 'emark' && t.emark && t.emark.score >= 30000) unlock('emark30k');
    if (kind === 'bsod') unlock('bsod');
    if (kind === 'game' && data && data.score >= 1500) unlock('neon');
    if (kind === 'stress-end' && t.stress && t.stress.passed) {
      const canOC = this.sel.cpu.unlocked && this.sel.mobo.oc;
      if (canOC && this.bios.cpuOC >= 300) unlock('overclock');
      if (t.stress.maxCpu < 60) unlock('cool');
    }
  }

  async powerOn() {
    const btn = this.caseObj.userData.powerButton;
    btn.position.y -= 0.12; setTimeout(() => (btn.position.y += 0.12), 200);
    const fans = this.allFans();
    const rgb = this.allRgb();
    this.spin = 0;
    let cur = 0;
    const runFans = (dt, t) => {
      cur += (this.spin - cur) * Math.min(1, dt * 1.5);
      for (const f of fans) f.userData.rotor && (f.userData.rotor.rotation.z += dt * cur);
      rgb.forEach((m, i) => { m.emissiveIntensity = Math.min(2.2, cur / 10); m.emissive.setHSL((t * 0.15 + i * 0.08) % 1, 0.9, 0.55); });
    };
    this.stage.updaters.add(runFans);
    this.runFans = runFans;
    this.stage.focus(V(6, 24, -26), V(96, 50, 44), 0.8);
    await new Promise((r) => setTimeout(r, 900));
    this.os = new PcOS(this);
    this.stage.setPaused(true);
    await this.os.run();
    this.stage.setPaused(false);
    this.os = null;
  }

  onPowerOff() {
    this.spin = 0;
    if (this.runFans) { const f = this.runFans; setTimeout(() => this.stage.updaters.delete(f), 1500); }
    for (const m of this.allRgb()) m.emissiveIntensity = 0;
    this.monitor.userData.screenMat.emissiveIntensity = 0;
    if (this.tests.booted && !this.tests.delivered) toast('Tested! Deliver the PC when you\'re happy with the results.', 'info', 2600);
  }

  canDeliver() { return !!this.tests.booted && !this.poweredOn; }

  loadNoise() { const hw = this.hwState(); return hw.cpuInstalled && hw.ramSlots.length ? operatingPoint(hw, 1).noise : 0; }

  bonusQuality() {
    const st = this.tests.stress;
    return !!st && st.passed && !st.throttled && (this.ties.length === 0 || this.ties.every((t) => t.done));
  }

  reportLines() {
    const t = this.tests;
    const L = [];
    L.push(['Booted', t.booted ? 'yes' : 'no', t.booted ? 'ok' : 'bad']);
    if (t.emark) L.push(['E-Mark', t.emark.score.toLocaleString(), 'big'], ['FPS 1080p / 1440p / 4K', `${t.emark.fps['1080p']} / ${t.emark.fps['1440p']} / ${t.emark.fps['4K']}`]);
    L.push(['Stress test', t.stress ? (t.stress.passed ? `passed · ${t.stress.maxCpu} °C${t.stress.throttled ? ' (throttled)' : ''}` : `failed (${t.stress.reason})`) : 'not run', t.stress ? (t.stress.passed ? 'ok' : 'bad') : '']);
    if (t.gameBest) L.push(['Neon Drift best', String(t.gameBest)]);
    if (t.crashes) L.push(['Crashes during testing', String(t.crashes), 'bad']);
    const hw = this.hwState();
    if (hw.cpuInstalled && hw.ramSlots.length) {
      const op = operatingPoint(hw, 0.6);
      L.push(['Noise under load', `${op.noise} dBA`]);
    }
    if (this.ties.length) L.push(['Cable management', this.ties.every((x) => x.done) ? 'tidy ✔' : 'messy', this.ties.every((x) => x.done) ? 'ok' : '']);
    return L;
  }

  // ---------------- repair jobs ----------------
  async afterStart() {
    if (!this.job.repair) return;
    await this.autoBuild({ instant: true });
    for (const t of this.ties) if (!t.done && Math.random() < 0.5) this.runAction(t, true);
    const boot = this.hwState().storage[0];
    this.osDrive = boot ? boot.uid : null;
    Object.assign(this.bios, this.job.bios || {});
    for (const f of this.job.faults) this.applyFault(f);
    this.refresh();
    toast(`🧰 “${this.job.symptom}” — take the glass panel off to work inside.`, 'info', 6500);
  }

  applyFault(f) {
    const one = (c) => this.firstInstalled(c);
    if (f === 'ramDead') { const r = this.installed('ram'); r[r.length - 1].item.damaged = true; }
    if (f === 'psuDead') one('psu').item.damaged = true;
    if (f === 'epsLoose') this.disconnectCable('eps');
    if (f === 'pasteDry') this.flags.paste = 'dry';
    if (f === 'fanUnplugged') this.disconnectCable('cpufan');
    if (f === 'gpuUnseated') {
      const g = one('gpu');
      g.state.unseated = true;
      g.obj.position.y += 0.45; g.obj.rotation.x = 0.035;
    }
    if (f === 'dust') {
      const spots = [];
      spots.push([this.root, [0, 15, 18.6], [Math.PI / 2, 0, 0], 14, 3]);
      spots.push([this.root, [0, 32, 18.6], [Math.PI / 2, 0, 0], 14, 3]);
      spots.push([this.root, [-1, 0.6, 0], [0, 0, 0], 14, 20]);
      const c = one('cooler');
      if (c && c.part.kind !== 'aio') spots.push([c.obj, [0, c.part.height / 10 + 0.1, 0], [0, 0, 0], 10, 5, c]);
      const g = one('gpu');
      if (g) spots.push([g.obj, [g.obj.userData.T + 0.4, 6.2, -1], [0, 0, Math.PI / 2], 8, 14, g]);
      spots.forEach(([parent, pos, rot, w, d, owner], i) => {
        const m = PM.dustModel(w, d, i + 1);
        m.position.fromArray(pos); m.rotation.set(...rot);
        parent.add(m);
        const mp = [...pos]; if (parent === this.root) mp[0] += 4; else mp[1] += 0.8;
        const a = this.addAction(parent, mp, 'Blow out dust', (instant) => {
          if (!instant) { sfx.pop(); this.stage.tween(0.5, (k) => { m.scale.setScalar(1 + k); m.children[0].material.opacity = 0.85 * (1 - k); }, () => m.parent && m.parent.remove(m)); }
          else m.parent && m.parent.remove(m);
        }, { tool: 'duster', owner, size: 1.2 });
        this.dust.push(a);
      });
    }
  }
}

export { M };
