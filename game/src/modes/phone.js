// Phone Lab: assemble a smartphone layer by layer, connect the flex cables, seal it and boot it.
import * as THREE from 'three';
import { AssemblyMode, partsShop } from './assembly.js';
import { PHONE_CATEGORIES, PHONE_PARTS, phoneCompat, phoneStats } from '../data/phoneParts.js';
import * as PH from '../models/phoneModels.js';
import { M, colorMat, box, at } from '../core/kit.js';
import { sfx } from '../core/audio.js';
import { toast } from '../ui/ui.js';
import { PhoneOS } from '../os/phoneos.js';
import { unlock, isUnlocked } from '../core/progress.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const ICONS = { display: '▯', board: '▦', battery: '🔋', camera: '◎', speaker: '♪', port: '⌁', back: '▭' };
const FLEX = () => colorMat(0xc8862e, 0.45, 0.1);

export function openPhoneShop(app, job) {
  partsShop(app, {
    title: 'Phone Lab', categories: PHONE_CATEGORIES, parts: PHONE_PARTS, job, compat: phoneCompat, isUnlocked,
    onStart: (sel) => app.startMode(new PhoneMode(app, { job, selection: sel, title: 'Phone Lab' })),
  });
}

export class PhoneMode extends AssemblyMode {
  get autoOrder() { return ['display', 'board', 'camera', 'battery', 'speaker', 'port', 'back']; }
  get tools() { return ['hand', 'screwdriver', 'spudger', 'multimeter', 'strap']; }
  get esdCats() { return ['board', 'display', 'camera']; }

  // Connecting a flex while the battery is plugged in can short the board.
  beforeCable(def) {
    if (def.id === 'bat' || !this.cableConnected('bat')) return true;
    const b = this.firstInstalled('board');
    sfx.pop();
    toast('⚡ Spark! Always connect the battery LAST (and disconnect it first).', 'error', 4200);
    this.app.shake();
    if (b && Math.random() < 0.5) b.item.damaged = true;
    return true;
  }

  measure(inst) {
    const c = inst.part.cat;
    if (c === 'battery') return `Battery: ${(3.82 + Math.random() * 0.06).toFixed(2)} V — charged.`;
    if (c === 'board') return inst.item.damaged ? 'VBAT rail shorted to ground (0.2 Ω) — the board is fried.' : 'VBAT rail: no short. Board OK.';
    if (c === 'display' || c === 'camera') return inst.item.damaged ? 'Flex connector shows a short — this part is dead.' : 'Flex lines: no shorts.';
    return 'Nothing to measure here.';
  }

  canDeliver() { return !!this.tests.booted && !this.poweredOn; }

  reportLines() {
    const t = this.tests;
    return [['Booted', t.booted ? 'yes' : 'no', t.booted ? 'ok' : 'bad'], ['E-Bench', t.bench ? t.bench.toLocaleString() : 'not run'],
      ['Battery life', `${t.hours || 0} h`], ['Camera', t.camera ? 'tested ✔' : 'not tested'], ['Neon Drift', t.gameFps ? `${t.gameFps} FPS` : 'not played'],
      ['Sealed', t.sealed ? 'yes' : 'no', t.sealed ? 'ok' : 'bad']];
  }

  bonusQuality() { return !!(this.tests.sealed && this.tests.camera && this.tests.speaker); }

  buildBase() {
    const fr = this.sel.frame;
    this.size = fr.size;
    this.lay = PH.layout(fr.size);
    this.screen = PH.phoneScreen();
    this.phone = new THREE.Group();
    this.phone.position.y = 0.3;
    this.root.add(this.phone);
    this.frame = PH.frameModel(fr);
    this.phone.add(this.frame);
    // tools on the mat for atmosphere
    const driver = new THREE.Group();
    driver.add(at(box(0.9, 0.9, 7, colorMat(0xd23b3b, 0.45), 0.3), 0, 0.45, 0));
    driver.add(at(box(0.25, 0.25, 4, M.steelLight, 0.05), 0, 0.45, -5.4));
    driver.position.set(9, 0.3, 2); driver.rotation.y = 0.4;
    this.root.add(driver);
    const pick = at(box(1.2, 0.05, 6, colorMat(0x3fb6ff, 0.5, 0, { transparent: true, opacity: 0.85 }), 0.05), -8, 0.33, 3, 0, -0.3, 0);
    this.root.add(pick);

    const { w, l } = this.lay;
    this.addSlot(this.frame, {
      id: 'display', pos: [0, 0, 0], size: [w, 0.4, l], center: [0, 0.2, 0], approach: [0, 8, 0],
      accepts: (p) => p.cat === 'display',
      check: (p) => (p.size !== this.size ? `That ${p.size === 'L' ? '6.7"' : '6.1"'} display doesn't fit this ${this.size === 'L' ? '6.7"' : '6.1"'} frame.` : null),
    });
    this.addSlot(this.frame, {
      id: 'back', pos: [0, PH.T, 0], size: [w, 0.3, l], center: [0, 0.15, 0], approach: [0, 8, 0],
      accepts: (p) => p.cat === 'back',
      check: () => {
        const open = this.checklist().filter((c) => !c.done && !c.label.startsWith('Back'));
        return open.length ? `Finish inside first: ${open[0].label}` : null;
      },
    });
  }

  itemsFor(part) {
    if (part.cat === 'frame') return [];
    return [{ part, label: part.name, icon: ICONS[part.cat] }];
  }
  iconFor(p) { return ICONS[p.cat] || '■'; }

  noSlotHint(item) {
    if (item.part.cat !== 'display' && !this.firstInstalled('display')) return 'Fit the display into the frame first.';
    if (item.part.cat === 'camera' && !this.firstInstalled('board')) return 'The camera plugs into the logic board — install the board first.';
    return `No free spot for ${item.label}.`;
  }

  createModel(part) {
    switch (part.cat) {
      case 'display': return PH.displayModel(part, this.screen);
      case 'board': return PH.boardModel(part, this.size);
      case 'camera': return PH.cameraModel(part);
      case 'battery': return PH.batteryModel(part, this.size);
      case 'speaker': return PH.speakerModel(part);
      case 'port': return PH.portModel(part);
      case 'back': return PH.backModel(part, this.size, this.sel.camera);
      default: return new THREE.Group();
    }
  }

  onInstalled(inst) {
    const p = inst.part;
    const L = this.lay;
    const S = { r: 0.09, marker: 0.22 };
    if (p.cat === 'display') {
      this.addSlot(inst.obj, {
        id: 'board', owner: inst, pos: [L.board.x, 0.3, L.board.z], size: [L.board.w, 0.4, L.board.d], center: [0, 0.2, 0], approach: [0, 6, 0],
        accepts: (q) => q.cat === 'board',
      });
      this.addSlot(inst.obj, {
        id: 'battery', owner: inst, pos: [L.battery.x, 0.3, L.battery.z], size: [L.battery.w, 0.5, L.battery.d], center: [0, 0.25, 0], approach: [0, 6, 0],
        accepts: (q) => q.cat === 'battery',
        check: (q) => (q.size !== this.size ? `This battery is shaped for a ${q.size === 'L' ? '6.7"' : '6.1"'} phone — it won't fit the bay.` : null),
      });
      this.addSlot(inst.obj, { id: 'speaker', owner: inst, pos: [L.speaker.x, 0.3, L.speaker.z], size: [2.6, 0.5, 1.7], center: [0, 0.25, 0], approach: [0, 5, 0], accepts: (q) => q.cat === 'speaker' });
      this.addSlot(inst.obj, { id: 'port', owner: inst, pos: [L.port.x, 0.3, L.port.z], size: [1.8, 0.5, 1.6], center: [0, 0.25, 0], approach: [0, 5, 0], accepts: (q) => q.cat === 'port' });
    }
    if (p.cat === 'board') {
      const hw = L.board.w / 2 - 0.25, hd = L.board.d / 2 - 0.25;
      this.addScrews(inst, [[-hw, 0.1, -hd], [hw, 0.1, -hd], [-hw, 0.1, hd], [hw, 0.1, hd]], [0, 1, 0], S);
      this.addSlot(inst.obj, {
        id: 'camera', owner: inst, pos: [L.camera.x - L.board.x, 0.1, L.camera.z - L.board.z], size: [2.7, 0.8, 2.7], center: [0, 0.4, 0], approach: [0, 5, 0],
        accepts: (q) => q.cat === 'camera',
        check: (q) => (q.lenses === 3 && p.id === 'bd-lite' ? 'The Lite SoC has no free camera lanes for a triple module.' : null),
      });
    }
    if (p.cat === 'camera') this.addScrews(inst, [[p.lenses === 1 ? 1.0 : 1.5, 0.1, 0]], [0, 1, 0], S);
    if (p.cat === 'speaker') this.addScrews(inst, [[-1.15, 0.46, 0.6], [1.15, 0.46, -0.6]], [0, 1, 0], S);
    if (p.cat === 'port') this.addScrews(inst, [[-0.75, 0.15, -0.5], [0.75, 0.15, 0.3]], [0, 1, 0], S);
    if (p.cat === 'battery') toast('Battery placed — plug its connector into the board.', 'info', 2000);
  }

  onRemoved(inst) {
    if (inst.part.cat === 'board') { this.flags.shield = false; this.flags.adhesive = false; }
  }

  boardPt(name) {
    const [x, z] = this.lay.conn[name];
    return this.phone.localToWorld(V(x, 0.52, z));
  }

  cableDefs() {
    const defs = [];
    const board = this.firstInstalled('board');
    if (!board) return defs;
    const disp = this.firstInstalled('display');
    const bat = this.firstInstalled('battery');
    const cam = this.firstInstalled('camera');
    const port = this.firstInstalled('port');
    const common = { radius: 0.07, material: FLEX(), markerSize: 0.32, plug: PH.connectorPlug };
    if (disp) {
      const from = disp.obj.localToWorld(disp.obj.userData.flexEnd.clone());
      const to = this.boardPt('display');
      defs.push({ ...common, id: 'disp', label: 'Display flex', from, to, via: [from.clone().lerp(to, 0.5).add(V(0, 0.12, 0))] });
    }
    if (bat) {
      const from = bat.obj.localToWorld(V(1.2, 0.45, -this.lay.battery.d / 2 - 0.7));
      const to = this.boardPt('battery');
      defs.push({ ...common, id: 'bat', label: 'Battery connector', from, to, via: [from.clone().lerp(to, 0.5).add(V(0, 0.12, 0))] });
    }
    if (cam) {
      const from = cam.obj.localToWorld(V(0.7, 0.1, (cam.part.lenses === 1 ? 1.6 : 2.6) / 2 + 0.9));
      const to = this.boardPt('camera');
      defs.push({ ...common, id: 'cam', label: 'Camera flex', from, to, via: [from.clone().lerp(to, 0.5).add(V(0, 0.12, 0))] });
    }
    if (port) {
      const from = port.obj.localToWorld(V(0, 0.2, -0.7));
      const to = this.boardPt('port');
      const x = -this.lay.w / 2 + 0.45;
      defs.push({ ...common, id: 'port', label: 'Charge-port flex', from, to, via: [this.phone.localToWorld(V(x, 0.4, this.lay.l / 2 - 2.6)), this.phone.localToWorld(V(x, 0.4, this.lay.battery.z - this.lay.battery.d / 2 - 0.4))] });
    }
    return defs;
  }

  refresh() {
    super.refresh();
    // Once all four flexes are plugged, the connector shield and gasket tasks appear.
    const board = this.firstInstalled('board');
    const allFlex = ['disp', 'bat', 'cam', 'port'].every((id) => this.cableConnected(id));
    if (board && allFlex && !this.shieldAction && !this.flags.shield) {
      const [x, z] = this.lay.conn.battery;
      this.shieldAction = this.addAction(board.obj, [x - this.lay.board.x + 0.6, 0.7, z - this.lay.board.z], 'Fit connector shield', () => {
        this.flags.shield = true;
        this.shieldAction = null;
        const plate = at(box(4.2, 0.04, 1.0, M.steelLight, 0.02), 0.3, 0.5, z - this.lay.board.z + 0.05);
        board.obj.add(plate);
        board.locked = true;
        sfx.click();
        this.addScrews(board, [[-1.6, 0.52, z - this.lay.board.z + 0.05], [2.2, 0.52, z - this.lay.board.z + 0.05]], [0, 1, 0], { r: 0.09, marker: 0.22 });
        this.gasketAction = this.addAction(this.frame, [this.lay.w / 2 - 0.2, PH.T + 0.2, this.lay.l / 2 - 0.4], 'Apply adhesive gasket', () => {
          this.flags.adhesive = true;
          const gasket = new THREE.Group();
          const { w, l } = this.lay;
          const gm = colorMat(0x101010, 0.9);
          gasket.add(at(box(w - 0.4, 0.02, 0.12, gm), 0, PH.T + 0.01, -l / 2 + 0.25));
          gasket.add(at(box(w - 0.4, 0.02, 0.12, gm), 0, PH.T + 0.01, l / 2 - 0.25));
          gasket.add(at(box(0.12, 0.02, l - 0.4, gm), -w / 2 + 0.25, PH.T + 0.01, 0));
          gasket.add(at(box(0.12, 0.02, l - 0.4, gm), w / 2 - 0.25, PH.T + 0.01, 0));
          this.frame.add(gasket);
          sfx.select();
          toast('Adhesive gasket applied — ready for the back glass.', 'ok', 1800);
        }, { size: 0.3, color: 0xb0b8c0 });
      }, { owner: board, size: 0.32 });
    }
  }

  checklist() {
    const L = [];
    const i = (c) => this.firstInstalled(c);
    L.push({ label: 'Fit display into frame', done: !!i('display') });
    L.push({ label: 'Install & screw logic board', done: !!i('board') && this.secured(i('board')) && (!this.flags.shield || true) });
    L.push({ label: 'Mount & screw camera module', done: !!i('camera') && this.secured(i('camera')) });
    L.push({ label: 'Place battery', done: !!i('battery') });
    L.push({ label: 'Install & screw speaker', done: !!i('speaker') && this.secured(i('speaker')) });
    L.push({ label: 'Install & screw USB-C port', done: !!i('port') && this.secured(i('port')) });
    L.push({ label: 'Connect display flex', done: this.cableConnected('disp') });
    L.push({ label: 'Connect camera flex', done: this.cableConnected('cam') });
    L.push({ label: 'Connect charge-port flex', done: this.cableConnected('port') });
    L.push({ label: 'Connect battery (always LAST!)', done: this.cableConnected('bat') });
    L.push({ label: 'Fit & screw connector shield', done: !!this.flags.shield && this.secured(i('board')) });
    L.push({ label: 'Apply adhesive gasket', done: !!this.flags.adhesive });
    L.push({ label: 'Back glass', done: !!i('back') });
    return L;
  }

  resetView() {
    if (this.flipped) this.stage.focus(V(0, 1, 0), V(0, 24, 14), 0.8);
    else this.stage.focus(V(0, 0.5, 0.5), innerWidth < innerHeight ? V(0, 30, 20) : V(0, 21, 17), 0.8);
  }

  drawScreen(fn) {
    const { ctx, texture } = this.screen;
    fn(ctx, 512, 1024);
    texture.needsUpdate = true;
  }

  async powerOn() {
    const s = this.sel;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const has = (c) => this.firstInstalled(c);
    const disp = has('display');
    const stats = phoneStats(s);
    const board = has('board');
    if (!has('battery') || !this.cableConnected('bat') || !board || board.item.damaged) {
      await wait(700);
      sfx.error();
      toast(!has('battery') ? 'Nothing happens — no battery installed.' : !this.cableConnected('bat') ? 'Nothing happens — the battery connector is not plugged into the board.' : !board ? 'No logic board!' : 'Nothing happens… measure the board with the 📟 multimeter.', 'error', 4000);
      return;
    }
    // flip the phone over to look at the screen
    this.flipped = true;
    const ph = this.phone;
    await Promise.all([
      this.stage.tween(1.0, (k) => { ph.rotation.z = Math.PI * k; ph.position.y = 0.3 + PH.T * k + Math.sin(Math.PI * k) * 4; }),
      this.stage.focus(V(0, 1, 0), V(0, 24, 14), 1.0),
    ]);
    sfx.boot();
    const lines = [];
    const scr = disp && disp.obj.userData.screenMat;
    if (!this.cableConnected('disp') || disp.item.damaged) {
      await wait(1200);
      sfx.error();
      toast(disp.item.damaged ? 'The phone vibrates but the screen stays black. Is the display dead?' : 'The phone vibrates but the screen stays black — display flex not connected.', 'error', 4200);
      await wait(1500);
      return;
    }
    scr.emissiveIntensity = 1;
    const accent = '#' + (s.back ? s.back.color : 0x3fb6ff).toString(16).padStart(6, '0');
    this.drawScreen((c, W, H) => { c.fillStyle = '#000'; c.fillRect(0, 0, W, H); });
    await wait(400);
    this.drawScreen((c, W, H) => {
      c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#fff'; c.font = 'bold 120px sans-serif'; c.textAlign = 'center'; c.fillText('E', W / 2, H / 2 + 30);
      c.font = '28px sans-serif'; c.fillStyle = '#8899aa'; c.fillText('powered by E-OS', W / 2, H - 80);
    });
    await wait(1400);
    const camOk = this.cableConnected('cam') && !(has('camera') && has('camera').item.damaged);
    const portOk = this.cableConnected('port');
    const spk = has('speaker');
    const sealed = !!has('back');
    const t = this.tests;
    t.booted = true; t.hours = stats.hours; t.sealed = sealed; t.score = stats.score;
    unlock('phone');
    this.renderDeliver();
    const accentCss = accent;
    this.drawScreen((c, W, H) => { const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#16263a'); g.addColorStop(1, accentCss); c.fillStyle = g; c.fillRect(0, 0, W, H); });
    sfx.success();
    const os = new PhoneOS({ sel: s, stats, cam: camOk, port: portOk, speaker: !!spk, sealed, tests: t, accent, onGame: (sc) => { if (sc >= 1500) unlock('neon'); } });
    this.stage.setPaused(true);
    await os.run();
    this.stage.setPaused(false);
  }

  onPowerOff() {
    const disp = this.firstInstalled('display');
    if (disp) disp.obj.userData.screenMat.emissiveIntensity = 0;
    this.flipped = false;
    const ph = this.phone;
    this.stage.tween(0.8, (k) => { ph.rotation.z = Math.PI * (1 - k); ph.position.y = 0.3 + PH.T * (1 - k) + Math.sin(Math.PI * k) * 4; });
    this.resetView();
  }
}
