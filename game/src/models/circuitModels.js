// Electronics bench component models. Each component spans from point A (local origin) to
// point B at (len, 0, 0); leads go down into the board at both ends (y = 0 is board top).
import * as THREE from 'three';
import { M, box, cyl, at, colorMat, decal, torus } from '../core/kit.js';
import { labelTexture } from '../core/textures.js';

let haloTex = null;
/** Additive glow sprite: a cheap stand-in for a real light (no shader recompiles on mobile). */
function halo(color) {
  if (!haloTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    haloTex = new THREE.CanvasTexture(c);
  }
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, color, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }));
  s.scale.setScalar(4);
  // emulate PointLight.intensity API used by the bench
  Object.defineProperty(s, 'intensity', { get() { return s.material.opacity; }, set(v) { s.material.opacity = Math.min(1, v); s.visible = v > 0.01; } });
  s.visible = false;
  return s;
}

const BAND = ['#111', '#7a4a1e', '#d22', '#f80', '#ee0', '#1a1', '#22d', '#a3d', '#888', '#fff'];
const LEAD = () => M.steelLight;

function lead(g, x, h) {
  const l = cyl(0.05, 0.05, h, LEAD(), 6);
  l.position.set(x, h / 2, 0);
  g.add(l);
}

function bridge(g, x0, x1, y) {
  const len = Math.abs(x1 - x0);
  if (len < 0.01) return;
  const l = cyl(0.05, 0.05, len, LEAD(), 6);
  l.rotation.z = Math.PI / 2;
  l.position.set((x0 + x1) / 2, y, 0);
  g.add(l);
}

function legs(g, len, h, bodyHalf) {
  lead(g, 0, h); lead(g, len, h);
  bridge(g, 0, len / 2 - bodyHalf, h);
  bridge(g, len / 2 + bodyHalf, len, h);
}

export function resistorModel(len, ohms) {
  const g = new THREE.Group();
  const h = 0.55;
  legs(g, len, h, 0.7);
  const body = cyl(0.26, 0.26, 1.3, colorMat(0xd9c49a, 0.55), 16);
  body.rotation.z = Math.PI / 2; body.position.set(len / 2, h, 0);
  g.add(body);
  for (const s of [-1, 1]) { const cap = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), colorMat(0xd9c49a, 0.55)); cap.position.set(len / 2 + s * 0.62, h, 0); cap.scale.set(0.6, 1, 1); g.add(cap); }
  // colour code: 2 digits + multiplier + gold tolerance
  const exp = Math.floor(Math.log10(ohms)) - 1;
  const digits = Math.round(ohms / Math.pow(10, exp));
  const bands = [BAND[Math.floor(digits / 10)], BAND[digits % 10], BAND[exp], '#c9a23a'];
  bands.forEach((c, i) => {
    const b = cyl(0.275, 0.275, 0.12, colorMat(new THREE.Color(c).getHex(), 0.5), 16);
    b.rotation.z = Math.PI / 2; b.position.set(len / 2 - 0.45 + i * 0.27 + (i === 3 ? 0.12 : 0), h, 0);
    g.add(b);
  });
  return g;
}

export function ledModel(len, color) {
  const g = new THREE.Group();
  const h = 0.9;
  legs(g, len, h, 0.3);
  const lens = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0, roughness: 0.15, metalness: 0, transparent: true, opacity: 0.8 });
  const dome = new THREE.Group();
  dome.add(at(cyl(0.38, 0.38, 0.12, lens, 20), 0, 0, 0));
  dome.add(at(cyl(0.3, 0.3, 0.55, lens, 20), 0, 0.33, 0));
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.3, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), lens);
  top.position.y = 0.6;
  dome.add(top);
  dome.position.set(len / 2, h, 0);
  g.add(dome);
  // anode marker (+) at A
  g.add(decal(labelTexture('+', '#00000000', '#ff4040', 64, 64, 'bold 60px sans-serif'), 0.5, 0.5, [0.0, 0.02, 0.55], [0, 1, 0], [1, 0, 0], { transparent: true }));
  const light = halo(color);
  light.position.set(len / 2, h + 0.5, 0);
  g.add(light);
  g.userData.lens = lens;
  g.userData.light = light;
  g.userData.dome = dome;
  return g;
}

export function batteryModel(len, volts) {
  const g = new THREE.Group();
  lead(g, 0, 0.4); lead(g, len, 0.4);
  if (volts >= 9) {
    const body = box(Math.max(len - 1.2, 3.2), 1.6, 2.4, colorMat(0x1f5fbf, 0.4, 0.2), 0.15);
    body.position.set(len / 2, 1.2, 0);
    g.add(body);
    g.add(decal(labelTexture('9V  ALKALINE', '#1f5fbf', '#fff', 512, 128, 'bold 64px sans-serif'), Math.max(len - 1.4, 3), 0.7, [len / 2, 2.01, 0], [0, 1, 0], [1, 0, 0]));
    g.add(at(cyl(0.3, 0.3, 0.4, M.steelLight, 6), 0.9, 1.2, 0, 0, 0, Math.PI / 2));
    g.add(at(cyl(0.3, 0.3, 0.4, M.steelLight, 12), 0.9, 1.2, 0.7, 0, 0, Math.PI / 2));
  } else {
    const holder = box(Math.max(len - 0.8, 3.4), 1.4, 2.6, M.plasticBlack, 0.1);
    holder.position.set(len / 2, 0.75, 0);
    g.add(holder);
    for (const z of [-0.6, 0.6]) {
      const cell = cyl(0.55, 0.55, Math.max(len - 1.6, 2.8), colorMat(0xc9a43a, 0.3, 0.7), 18);
      cell.rotation.z = Math.PI / 2; cell.position.set(len / 2, 1.3, z);
      g.add(cell);
    }
  }
  g.add(decal(labelTexture('+', '#00000000', '#ff4040', 64, 64, 'bold 60px sans-serif'), 0.6, 0.6, [0, 0.02, 0.7], [0, 1, 0], [1, 0, 0], { transparent: true }));
  g.add(decal(labelTexture('−', '#00000000', '#4080ff', 64, 64, 'bold 60px sans-serif'), 0.6, 0.6, [len, 0.02, 0.7], [0, 1, 0], [1, 0, 0], { transparent: true }));
  return g;
}

export function switchModel(len) {
  const g = new THREE.Group();
  legs(g, len, 0.35, 0.8);
  g.add(at(box(1.8, 0.7, 0.9, M.plasticBlack, 0.08), len / 2, 0.6, 0));
  g.add(at(box(1.4, 0.05, 0.5, M.steelLight), len / 2, 0.97, 0));
  const knob = box(0.5, 0.45, 0.4, colorMat(0xe8e8e8, 0.4), 0.06);
  knob.position.set(len / 2 - 0.35, 1.15, 0);
  g.add(knob);
  g.userData.knob = knob;
  g.userData.setOn = (on) => { knob.position.x = len / 2 + (on ? 0.35 : -0.35); knob.material = on ? colorMat(0x4be08a, 0.4) : colorMat(0xe8e8e8, 0.4); };
  return g;
}

export function buzzerModel(len) {
  const g = new THREE.Group();
  legs(g, len, 0.3, 0.6);
  g.add(at(cyl(0.65, 0.65, 0.9, M.plasticBlack, 24), len / 2, 0.75, 0));
  g.add(at(cyl(0.12, 0.12, 0.02, colorMat(0x000000, 1), 12), len / 2, 1.21, 0));
  g.add(decal(labelTexture('+', '#00000000', '#ffffff', 64, 64, 'bold 60px sans-serif'), 0.35, 0.35, [len / 2 - 0.35, 1.215, 0], [0, 1, 0], [1, 0, 0], { transparent: true }));
  return g;
}

export function motorModel(len) {
  const g = new THREE.Group();
  legs(g, len, 0.4, 0.9);
  const can = cyl(0.75, 0.75, 1.8, M.steelLight, 20);
  can.rotation.x = Math.PI / 2; can.position.set(len / 2, 1.0, 0);
  g.add(can);
  g.add(at(cyl(0.78, 0.78, 0.25, colorMat(0x223355, 0.5), 20), len / 2, 1.0, -0.9, Math.PI / 2, 0, 0));
  g.add(at(cyl(0.06, 0.06, 0.8, M.steelLight, 6), len / 2, 1.0, 1.3, Math.PI / 2, 0, 0));
  const prop = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const blade = box(0.3, 1.5, 0.05, colorMat(0xff8a2a, 0.5), 0.02);
    blade.position.y = 0.8;
    const arm = new THREE.Group(); arm.rotation.z = (i / 3) * Math.PI * 2; arm.add(blade);
    prop.add(arm);
  }
  prop.position.set(len / 2, 1.0, 1.65);
  g.add(prop);
  g.userData.prop = prop;
  return g;
}

export function lampModel(len) {
  const g = new THREE.Group();
  legs(g, len, 0.3, 0.5);
  g.add(at(cyl(0.45, 0.5, 0.6, M.steelLight, 16), len / 2, 0.6, 0));
  const glass = new THREE.MeshStandardMaterial({ color: 0xfff6dd, emissive: 0xffc870, emissiveIntensity: 0, roughness: 0.05, transparent: true, opacity: 0.55 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 14), glass);
  bulb.position.set(len / 2, 1.45, 0);
  g.add(bulb);
  const light = halo(0xffc870);
  light.position.set(len / 2, 1.45, 0);
  g.add(light);
  g.userData.glass = glass;
  g.userData.light = light;
  return g;
}

export function potModel(len) {
  const g = new THREE.Group();
  legs(g, len, 0.35, 0.8);
  g.add(at(box(1.6, 0.6, 1.6, colorMat(0x2659b8, 0.45), 0.08), len / 2, 0.55, 0));
  const knob = new THREE.Group();
  knob.add(at(cyl(0.45, 0.5, 0.6, colorMat(0xf0f0f0, 0.4), 18), 0, 0.3, 0));
  knob.add(at(box(0.1, 0.05, 0.4, colorMat(0x222222, 0.5)), 0, 0.62, 0.18));
  knob.position.set(len / 2, 0.85, 0);
  g.add(knob);
  g.userData.knob = knob;
  return g;
}

export function wireModel(len, color) {
  const g = new THREE.Group();
  const arc = Math.min(2.4, 0.6 + len * 0.12);
  const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, arc * 0.7, 0), new THREE.Vector3(len / 2, arc, 0), new THREE.Vector3(len, arc * 0.7, 0), new THREE.Vector3(len, 0, 0)];
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.14, 8, false), colorMat(color, 0.45));
  m.castShadow = true;
  g.add(m);
  for (const x of [0, len]) g.add(at(cyl(0.16, 0.16, 0.35, M.steelLight, 8), x, 0.17, 0));
  return g;
}

export function smokePuff() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 8), new THREE.MeshBasicMaterial({ color: 0x777777, transparent: true, opacity: 0.6, depthWrite: false }));
  return m;
}

export { torus };

// ---------------- v2 components ----------------
export function diodeModel(len) {
  const g = new THREE.Group();
  const h = 0.45;
  legs(g, len, h, 0.5);
  const body = cyl(0.2, 0.2, 1.0, colorMat(0x151515, 0.45), 14);
  body.rotation.z = Math.PI / 2; body.position.set(len / 2, h, 0);
  g.add(body);
  const band = cyl(0.205, 0.205, 0.14, colorMat(0xcfcfcf, 0.4, 0.6), 14);
  band.rotation.z = Math.PI / 2; band.position.set(len / 2 + 0.36, h, 0); // cathode (−) toward B
  g.add(band);
  return g;
}

export function capacitorModel(len) {
  const g = new THREE.Group();
  const h = 0.35;
  legs(g, len, h, 0.55);
  const can = cyl(0.55, 0.55, 1.9, colorMat(0x1c3f7a, 0.35, 0.2), 24);
  can.position.set(len / 2, h + 0.95, 0);
  g.add(can);
  const sm = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.7, 24, 1, true, 0.3, 0.9), colorMat(0xd8dde6, 0.4));
  sm.position.copy(can.position); sm.rotation.y = Math.PI / 2;
  g.add(sm);
  g.add(at(cyl(0.5, 0.5, 0.04, M.alu, 24), len / 2, h + 1.92, 0));
  // charge glow ring shows stored energy
  const glow = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x3fb6ff, emissiveIntensity: 0 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 24), glow);
  ring.rotation.x = Math.PI / 2; ring.position.set(len / 2, h + 1.96, 0);
  g.add(ring);
  g.userData.glow = glow;
  return g;
}

/** 3-pin parts (transistor, 555 module): pins at 0, len/2, len. */
function pins3(g, len, h) { lead(g, 0, h); lead(g, len / 2, h); lead(g, len, h); }

export function transistorModel(len) {
  const g = new THREE.Group();
  const h = 0.6;
  pins3(g, len, h);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.1, 20, 1, false, 0, Math.PI), colorMat(0x111111, 0.4));
  body.position.set(len / 2, h + 0.55, 0); body.rotation.y = Math.PI / 2;
  g.add(body);
  g.add(at(box(1.1, 1.1, 0.04, colorMat(0x141414, 0.35)), len / 2, h + 0.55, 0));
  bridge(g, 0, len / 2 - 0.4, h); bridge(g, len / 2 + 0.4, len, h);
  g.add(decal(labelTexture('NPN', '#141414', '#cfcfcf', 128, 64, 'bold 40px sans-serif'), 0.9, 0.45, [len / 2, h + 0.7, -0.03], [0, 0, -1], [-1, 0, 0]));
  return g;
}

export function timerModel(len) {
  const g = new THREE.Group();
  const h = 0.4;
  pins3(g, len, h);
  g.add(at(box(len + 1.2, 0.12, 2.6, colorMat(0x1d4fa0, 0.5)), len / 2, h + 0.06, 0));
  g.add(at(box(1.6, 0.4, 1.0, colorMat(0x151515, 0.5)), len / 2, h + 0.32, -0.4));
  g.add(decal(labelTexture('NE555', '#151515', '#bbbbbb', 128, 64, 'bold 36px sans-serif'), 1.3, 0.55, [len / 2, h + 0.53, -0.4], [0, 1, 0], [1, 0, 0]));
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.add(at(box(0.12, 0.25, 0.2, M.steelLight), len / 2 - 0.6 + i * 0.4, h + 0.18, -0.4 + s * 0.55));
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x330000, emissive: 0xff2a2a, emissiveIntensity: 0 });
  g.add(at(box(0.3, 0.2, 0.3, ledMat), len / 2 + 0.9, h + 0.22, 0.7));
  g.add(at(box(0.5, 0.25, 0.5, colorMat(0x2266aa, 0.4)), len / 2 - 0.9, h + 0.24, 0.7)); // trimmer pot
  g.add(decal(labelTexture('+   OUT   −', '#1d4fa0', '#ffffff', 256, 48, 'bold 30px sans-serif'), len + 0.8, 0.3, [len / 2, h + 0.125, 1.05], [0, 1, 0], [1, 0, 0]));
  g.userData.led = ledMat;
  return g;
}

export function ldrModel(len) {
  const g = new THREE.Group();
  const h = 0.6;
  legs(g, len, h, 0.35);
  g.add(at(cyl(0.45, 0.45, 0.25, colorMat(0xd6a35a, 0.4), 20), len / 2, h + 0.12, 0));
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.02, 20), new THREE.MeshStandardMaterial({ color: 0xc2541f, roughness: 0.3, emissive: 0x000000 }));
  top.position.set(len / 2, h + 0.26, 0);
  g.add(top);
  for (let i = 0; i < 4; i++) g.add(at(box(0.6, 0.02, 0.05, M.alu), len / 2, h + 0.275, -0.25 + i * 0.17));
  return g;
}

export function solarModel(len) {
  const g = new THREE.Group();
  const h = 0.5;
  lead(g, 0, h); lead(g, len, h);
  const W = len + 1.2, D = 3.2;
  g.add(at(box(W, 0.15, D, M.alu), len / 2, h + 0.1, 0));
  const cell = colorMat(0x0e2a5c, 0.15, 0.6);
  const cols = Math.max(2, Math.round(W / 1.4));
  for (let i = 0; i < cols; i++) for (let j = 0; j < 2; j++) g.add(at(box(W / cols - 0.12, 0.04, D / 2 - 0.15, cell), -0.6 + (i + 0.5) * W / cols, h + 0.2, -D / 4 + j * D / 2));
  bridge(g, 0, 0, h);
  return g;
}

export function fuseModel(len) {
  const g = new THREE.Group();
  const h = 0.55;
  legs(g, len, h, 0.75);
  const glass = new THREE.MeshStandardMaterial({ color: 0xddeeff, transparent: true, opacity: 0.35, roughness: 0.05 });
  const t = cyl(0.25, 0.25, 1.1, glass, 16); t.rotation.z = Math.PI / 2; t.position.set(len / 2, h, 0); g.add(t);
  for (const s of [-1, 1]) { const c = cyl(0.27, 0.27, 0.22, M.steelLight, 16); c.rotation.z = Math.PI / 2; c.position.set(len / 2 + s * 0.62, h, 0); g.add(c); }
  const wire = cyl(0.025, 0.025, 1.1, colorMat(0xcccccc, 0.3, 0.8), 6); wire.rotation.z = Math.PI / 2; wire.position.set(len / 2, h, 0);
  g.add(wire);
  g.userData.filament = wire;
  return g;
}

export function buttonModel(len) {
  const g = new THREE.Group();
  const h = 0.3;
  legs(g, len, h, 0.6);
  g.add(at(box(1.2, 0.5, 1.2, colorMat(0x1a1a1a, 0.5), 0.05), len / 2, h + 0.25, 0));
  const cap = cyl(0.38, 0.38, 0.35, colorMat(0xd23b3b, 0.4), 20);
  cap.position.set(len / 2, h + 0.68, 0);
  g.add(cap);
  g.userData.cap = cap;
  g.userData.setOn = (on) => { cap.position.y = h + (on ? 0.55 : 0.68); };
  return g;
}
