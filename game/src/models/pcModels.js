// Procedural PBR models of PC components. Units: 1 = 1 cm.
// Mobo-mounted parts are modelled in "board frame": +y out of the board, +x toward the
// board's bottom edge, +z toward the case front.
import * as THREE from 'three';
import { M, box, cyl, at, colorMat, fan, topTextured, plane, mat, decal } from '../core/kit.js';
import { pcbTexture, chipTexture, labelTexture, meshAlphaTexture, dynamicTexture } from '../core/textures.js';

const hex = (c) => '#' + c.toString(16).padStart(6, '0');

// ---------------- Case ----------------
export const CASE = { w: 21, h: 46, d: 45, trayX: -9.0 };

export function caseModel(part) {
  const g = new THREE.Group();
  const body = colorMat(part.color, 0.38, 0.55);
  const inner = colorMat(part.color === 0xdedfe2 ? 0xd4d5d8 : 0x16181b, 0.6, 0.4);
  const { w, h, d } = CASE;
  // tray / right panel
  g.add(at(box(0.4, h, d, body, 0.15), -w / 2 + 0.2, h / 2, 0));
  g.add(at(box(0.15, h - 2, d - 4, inner), CASE.trayX - 0.45, h / 2, -1));
  // grommets
  const grom = M.rubber;
  for (const y of [14, 24, 34]) g.add(at(box(0.3, 6, 1.6, grom, 0.3), CASE.trayX - 0.3, y, 5.8));
  g.add(at(box(0.3, 1.6, 8, grom, 0.3), CASE.trayX - 0.3, 44.6, -14));
  // top & bottom
  g.add(at(box(w, 0.4, d, body, 0.15), 0, h - 0.2, 0));
  g.add(at(box(w, 0.4, d, body, 0.15), 0, 0.2, 0));
  // top mesh
  const meshMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.6, metalness: 0.5, alphaMap: meshAlphaTexture(), transparent: false, alphaTest: 0.5, side: THREE.DoubleSide });
  const topMesh = plane(w - 4, d - 10, meshMat); topMesh.rotation.x = -Math.PI / 2; topMesh.position.set(0, h + 0.02, -2);
  g.add(topMesh);
  // rear panel with IO cutout and PCIe slot covers
  const rear = new THREE.Group();
  rear.add(at(box(w, 12, 0.4, body), 0, h - 6, -d / 2 + 0.2));
  rear.add(at(box(w, 20, 0.4, body), 0, 10, -d / 2 + 0.2));
  rear.add(at(box(4, 14, 0.4, body), -w / 2 + 2, 27, -d / 2 + 0.2));
  rear.add(at(box(6, 14, 0.4, body), w / 2 - 3, 27, -d / 2 + 0.2));
  for (let i = 0; i < 7; i++) rear.add(at(box(1.6, 0.15, 0.3, M.steel), 0, 20.5 - i * 2.03, -d / 2 + 0.05));
  const rearFan = fan(12, 2.5, M.plasticBlack, M.plasticBlack);
  rearFan.position.set(3, h - 9, -d / 2 + 1.7);
  g.userData.fans = [rearFan];
  rear.add(rearFan);
  g.add(rear);
  // front panel: mesh with fans behind
  const front = at(box(w, h, 0.5, body, 0.2), 0, h / 2, d / 2 - 0.25);
  g.add(front);
  const fm = plane(w - 3, h - 6, meshMat); fm.position.set(0, h / 2, d / 2 + 0.01);
  g.add(fm);
  front.visible = false; // mesh only
  const frameMat = body;
  g.add(at(box(1.5, h, 0.6, frameMat, 0.2), -w / 2 + 0.75, h / 2, d / 2 - 0.3));
  g.add(at(box(1.5, h, 0.6, frameMat, 0.2), w / 2 - 0.75, h / 2, d / 2 - 0.3));
  g.add(at(box(w, 3, 0.6, frameMat, 0.2), 0, 1.5, d / 2 - 0.3));
  g.add(at(box(w, 3, 0.6, frameMat, 0.2), 0, h - 1.5, d / 2 - 0.3));
  // front fans
  const fans = part.fans || 2;
  for (let i = 0; i < fans; i++) {
    const f = fan(12, 2.5, part.color === 0xdedfe2 ? M.plasticWhite : M.plasticBlack, part.color === 0xdedfe2 ? M.plasticWhite : M.plasticBlack, part.rgb ? 0x55aaff : null);
    f.rotation.y = Math.PI;
    f.position.set(0, 9 + i * 12.8 + (fans === 2 ? 6 : 0), d / 2 - 2);
    g.add(f);
    g.userData.fans.push(f);
  }
  // power button + front IO on top front
  const pbtn = cyl(0.55, 0.55, 0.3, M.alu, 20); pbtn.position.set(-5, h + 0.15, d / 2 - 3);
  g.add(pbtn);
  g.add(at(box(1.2, 0.2, 0.6, M.plasticBlack), -1, h + 0.1, d / 2 - 3));
  g.add(at(box(1.2, 0.2, 0.6, M.plasticBlack), 1, h + 0.1, d / 2 - 3));
  g.userData.powerButton = pbtn;
  // feet
  for (const [x, z] of [[-8, -18], [8, -18], [-8, 18], [8, 18]]) g.add(at(cyl(1.2, 1.4, 0.8, M.rubber, 16), x, -0.4, z));
  // motherboard standoffs
  for (const [y, z] of MOBO_HOLES) {
    g.add(at(cyl(0.3, 0.3, 0.7, M.gold, 6), CASE.trayX - 0.05, 28.75 + y, -8.3 + z, 0, 0, Math.PI / 2));
  }
  // PSU support rails
  g.add(at(box(14, 0.3, 1, inner), -1, 0.55, -10));
  g.add(at(box(14, 0.3, 1, inner), -1, 0.55, -20));
  // front panel cable bundle (loose) lies near the bottom front
  return g;
}

export function sidePanelModel() {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: 0x2a3440, metalness: 0.1, roughness: 0.03, transparent: true, opacity: 0.13, depthWrite: false, envMapIntensity: 1.6 });
  const pane = box(0.4, CASE.h - 0.8, CASE.d - 0.8, glass);
  pane.castShadow = false;
  g.add(pane);
  // dark tinted border (ceramic frit)
  const frit = M.glossBlack;
  g.add(at(box(0.42, 1.2, CASE.d - 0.8, frit), 0, CASE.h / 2 - 1, 0));
  g.add(at(box(0.42, 1.2, CASE.d - 0.8, frit), 0, -CASE.h / 2 + 1, 0));
  g.add(at(box(0.42, CASE.h - 0.8, 1.2, frit), 0, 0, CASE.d / 2 - 1));
  g.add(at(box(0.42, CASE.h - 0.8, 1.2, frit), 0, 0, -CASE.d / 2 + 1));
  return g;
}

// ---------------- Motherboard ----------------
export const MOBO = { h: 30.5, d: 24.4 };
export const MOBO_HOLES = [[14, -11], [14, 0], [14, 11.2], [-14, -11], [-14, 0], [-14, 11.2]];
// Board coordinates (y up, z front) of features
export const MB = {
  socket: [6, -3], ram: [[6, 5.0], [6, 5.9], [6, 6.8], [6, 7.7]], pcie: [-4, -5.5], m2: [-8.3, -6],
  atx24: [6, 11.6], eps: [14.4, -9], fanHdr: [14, 2.5], fpanel: [-14.6, 10],
};

export function moboModel(part) {
  const g = new THREE.Group(); // local: x = out of board
  const tex = pcbTexture(part.id, hex(part.color), '#3a4450', part.id.length * 7, 512, 640, part.name.toUpperCase());
  tex.rotation = 0;
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(0.16, MOBO.h, MOBO.d), [
    new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.15 }),
    colorMat(part.color, 0.6), colorMat(part.color, 0.6), colorMat(part.color, 0.6), colorMat(part.color, 0.6), colorMat(part.color, 0.6),
  ]);
  // rotate texture to face +x: BoxGeometry face 0 is +x, uv maps (z,y). fine.
  pcb.castShadow = pcb.receiveShadow = true;
  g.add(pcb);
  const out = 0.08;
  const B = (y, z, sx, sy, sz, m) => at(box(sx, sy, sz, m, Math.min(0.15, sx / 3, sy / 3, sz / 3)), out + sx / 2, y, z);
  const accent = part.accent ? colorMat(part.accent, 0.35, 0.6) : M.aluDark;
  // VRM heatsinks
  g.add(B(12.4, -3, 2.2, 2.4, 9, M.aluDark));
  g.add(B(5.5, -10.6, 2.6, 10, 2.4, M.aluDark));
  g.add(B(12.4, 1.8, 2.25, 2.4, 0.6, accent));
  // rear IO shroud
  g.add(B(6.5, -11.2, 3.2, 15, 1.8, accent));
  // chipset heatsink
  g.add(B(-10.5, 4.5, 0.9, 5, 5, M.aluDark));
  g.add(decal(labelTexture(part.name.split(' ')[0].toUpperCase(), '#2a2d31', '#d6d8dc', 256, 256, 'bold 46px sans-serif'), 4.6, 4.6, [out + 0.92, -10.5, 4.5], [1, 0, 0], [0, 0, -1]));
  // M.2 heatsink cover (purely visual frame around slot)
  // CPU socket frame
  const sock = new THREE.Group();
  sock.add(at(box(0.25, 5.4, 5.4, M.steelLight), 0.125, 0, 0));
  sock.add(at(box(0.3, 4.3, 4.3, colorMat(0x2d2a26, 0.7)), 0.2, 0, 0));
  const lever = at(cyl(0.12, 0.12, 5.6, M.steelLight, 8), 0.4, 0, 3.1);
  sock.add(lever);
  sock.position.set(out, MB.socket[0], MB.socket[1]);
  g.add(sock);
  g.userData.socketLever = lever;
  // RAM slots
  for (let i = 0; i < 4; i++) {
    const [y, z] = MB.ram[i];
    g.add(B(y, z, 0.75, 13.6, 0.55, i % 2 ? M.plasticGrey : M.plasticBlack));
    g.add(B(y + 7.1, z, 0.9, 0.7, 0.6, M.plasticWhite));
    g.add(B(y - 7.1, z, 0.9, 0.7, 0.6, M.plasticWhite));
  }
  // PCIe x16 slots
  for (const [y, armour] of [[MB.pcie[0], true], [-11.5, false]]) {
    g.add(B(y, MB.pcie[1], 0.85, 0.75, 8.9, armour ? M.steelLight : M.plasticBlack));
    g.add(B(y, MB.pcie[1] + 4.7, 0.95, 0.8, 0.5, M.plasticWhite));
  }
  // M.2 connector + standoff
  g.add(B(MB.m2[0], MB.m2[1], 0.5, 2.4, 0.6, M.plasticBlack));
  g.add(at(cyl(0.25, 0.25, 0.4, M.gold, 8), out + 0.2, MB.m2[0], MB.m2[1] + 8, 0, 0, Math.PI / 2));
  // 24 pin, EPS, fan header, front panel header
  g.add(B(MB.atx24[0], MB.atx24[1], 1.6, 5.6, 1, M.pinWhite));
  g.add(B(MB.eps[0], MB.eps[1], 1.4, 1, 2.2, M.plasticBlack));
  g.add(B(MB.fanHdr[0], MB.fanHdr[1], 0.7, 0.4, 1, M.plasticWhite));
  g.add(B(MB.fpanel[0], MB.fpanel[1], 0.8, 0.6, 1.4, M.plasticBlack));
  // capacitors and chips
  for (let i = 0; i < 8; i++) {
    const c = at(cyl(0.3, 0.3, 0.9, M.steelLight, 10), out + 0.45, 9.6, -6.5 + i * 0.8, 0, 0, Math.PI / 2);
    g.add(c);
  }
  g.add(at(topTextured(1.4, 0.15, 1.4, chipTexture('AUDIO', 'HD7.1'), M.plasticBlack), out + 0.08, -12.8, -8, 0, 0, -Math.PI / 2));
  g.add(at(topTextured(1.2, 0.15, 1.2, chipTexture('LAN', '2.5G'), M.plasticBlack), out + 0.08, -1, -9.5, 0, 0, -Math.PI / 2));
  // RGB strip under chipset on fancy boards
  if (part.accent) {
    const glow = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: part.accent, emissiveIntensity: 0 });
    g.add(B(-13.8, 4.5, 0.2, 0.2, 10, glow));
    g.userData.rgb = [glow];
  }
  return g;
}

// ---------------- CPU ----------------
export function cpuModel(part) {
  const g = new THREE.Group();
  const amd = part.socket === 'AM5';
  g.add(at(box(4.0, 0.12, 4.0, colorMat(0x1f5a35, 0.5)), 0, 0.06, 0));
  const ihs = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.35, 3.4), [M.steelLight, M.steelLight,
    new THREE.MeshStandardMaterial({ map: chipTexture(part.name.split(' ').slice(0, 2).join(' ').toUpperCase(), part.id.toUpperCase(), '#b9bdc3', '#4b4f56'), metalness: 0.9, roughness: 0.3 }),
    M.steelLight, M.steelLight, M.steelLight]);
  ihs.position.y = 0.3;
  ihs.castShadow = true;
  g.add(ihs);
  if (amd) for (const [x, z] of [[1.75, 0], [-1.75, 0]]) g.add(at(box(0.3, 0.3, 1.2, M.steelLight), x, 0.25, z));
  g.add(at(box(0.3, 0.02, 0.3, M.gold), -1.75, 0.14, -1.75)); // pin-1 triangle mark
  return g;
}

export function pasteModel() {
  const m = cyl(1.1, 1.3, 0.12, M.thermal, 20);
  m.position.y = 0.53;
  return m;
}

// ---------------- Coolers ----------------
export function coolerModel(part) {
  const g = new THREE.Group();
  const H = part.height / 10;
  g.add(at(box(4, 0.5, 4, M.copper, 0.1), 0, 0.75, 0)); // cold plate
  g.add(at(box(9, 0.3, 1.2, M.steel), 0, 0.9, 0)); // mounting bar
  if (part.kind === 'low') {
    const fins = new THREE.Group();
    for (let i = 0; i < 18; i++) fins.add(at(box(8.6, 3.5, 0.12, M.alu), 0, 2.8, -4.2 + i * 0.5));
    g.add(fins);
    const f = fan(8.6, 1.6, M.plasticBlack, M.plasticBlack);
    f.rotation.x = -Math.PI / 2; f.position.y = 5.4;
    g.add(f);
    g.userData.fans = [f];
    g.userData.fanPos = new THREE.Vector3(0, 5.4, 4.3);
  } else {
    const stacks = part.kind === 'dual' ? [-3.6, 3.6] : [0];
    const pipes = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const x = -1.2 + i * 0.8;
      pipes.add(at(cyl(0.3, 0.3, H - 1.5, M.copper, 10), x, H / 2 + 0.5, stacks.length > 1 ? -3.6 : -0.9));
      pipes.add(at(cyl(0.3, 0.3, H - 1.5, M.copper, 10), x, H / 2 + 0.5, stacks.length > 1 ? 3.6 : 0.9));
    }
    g.add(pipes);
    const finMat = part.kind === 'dual' ? colorMat(0x2a2c30, 0.35, 0.9) : M.alu;
    for (const z of stacks) {
      const st = new THREE.Group();
      const n = Math.round((H - 4) / 0.3);
      for (let i = 0; i < n; i++) st.add(at(box(12.4, 0.08, 5, finMat), 0, 3.6 + i * 0.3, z));
      st.add(at(box(12.4, 0.35, 5, part.kind === 'dual' ? colorMat(0x16171a, 0.4, 0.4) : M.alu, 0.1), 0, H - 0.2, z));
      g.add(st);
    }
    const fans = [];
    const fz = stacks.length > 1 ? 0 : 3.8;
    const f = fan(12, 2.5, M.plasticBlack, part.kind === 'dual' ? colorMat(0x6b4f3a, 0.6) : M.plasticGrey);
    f.position.set(0, H / 2 + 1.6, fz);
    g.add(f);
    fans.push(f);
    g.userData.fans = fans;
    g.userData.fanPos = new THREE.Vector3(-5.8, H / 2 + 1.6, fz);
  }
  return g;
}

// ---------------- RAM ----------------
export function ramModel(part) {
  const g = new THREE.Group(); // stick along x (board vertical), height +y, thin z
  const L = 13.3;
  g.add(at(box(L, 3.0, 0.1, colorMat(0x175a36, 0.5)), 0, 1.6, 0));
  for (let i = 0; i < 26; i++) g.add(at(box(0.32, 0.4, 0.105, M.gold), -L / 2 + 0.6 + i * 0.47, 0.3, 0));
  const spread = colorMat(part.color, 0.32, 0.75);
  g.add(at(box(L + 0.1, 3.0 + (part.rgb ? 0.3 : 0), 0.32, spread, 0.08), 0, 2.15, 0));
  g.add(decal(labelTexture(part.name.split(' ')[0].toUpperCase() + ' ' + part.type, hex(part.color), part.color > 0x888888 ? '#222' : '#ddd', 512, 64, 'bold 40px sans-serif'), L * 0.7, L * 0.7 / 8, [0, 2.3, 0.17], [0, 0, 1], [-1, 0, 0]));
  if (part.rgb) {
    const glow = new THREE.MeshStandardMaterial({ color: 0xeeeeee, emissive: 0xff3fd2, emissiveIntensity: 0, roughness: 0.3, transparent: true, opacity: 0.9 });
    g.add(at(box(L, 0.45, 0.3, glow, 0.05), 0, 3.85, 0));
    g.userData.rgb = [glow];
  }
  return g;
}

// ---------------- SSD ----------------
export function ssdModel(part) {
  const g = new THREE.Group(); // along +z from connector
  g.add(at(box(2.2, 0.08, 8, colorMat(0x1a1a1c, 0.5)), 0, 0.3, 4));
  g.add(at(topTextured(2.0, 0.12, 2.6, chipTexture('NAND', part.size + 'GB'), M.plasticBlack), 0, 0.4, 2.5));
  g.add(at(topTextured(2.0, 0.12, 1.4, chipTexture('CTRL', ''), M.plasticBlack), 0, 0.4, 5.2));
  g.add(decal(labelTexture(part.name.toUpperCase(), '#1c1d22', '#9fd3ff', 512, 128, 'bold 34px sans-serif'), 6, 1.5, [0, 0.47, 4.2], [0, 1, 0], [0, 0, -1]));
  return g;
}

// ---------------- GPU ----------------
export function gpuModel(part) {
  const g = new THREE.Group();
  // anchor frame: +y out of board (card height), +x = world down (fans), +z = length.
  const L = part.length / 10;
  const T = part.slots * 2.0 - 0.3;
  const z0 = -6.7;
  const zc = z0 + L / 2;
  const shroudMat = part.perf > 250 ? colorMat(0x2b2d31, 0.35, 0.8) : part.perf > 150 ? colorMat(0x3a3f47, 0.4, 0.6) : colorMat(0x1a1b1e, 0.5, 0.3);
  // PCB
  g.add(at(box(0.16, 11.2, L - 0.4, colorMat(0x111214, 0.6)), 0, 6.1, zc));
  // gold fingers
  g.add(at(box(0.18, 0.8, 8.9, M.gold), 0, 0.4, -5.5 + 4.45 - 4.45));
  // backplate (world top)
  const bp = box(0.25, 11.6, L - 0.2, colorMat(0x1d1e21, 0.4, 0.8), 0.1);
  g.add(at(bp, -0.4, 6.2, zc));
  g.add(decal(labelTexture(part.name.toUpperCase(), '#1d1e21', '#cfd3d9', 1024, 128, 'bold 64px sans-serif'), L * 0.5, L * 0.5 / 8, [-0.54, 8, zc], [-1, 0, 0], [0, 0, -1]));
  // heatsink fins
  const fins = new THREE.Group();
  const nf = Math.round((L - 2) / 0.45);
  for (let i = 0; i < nf; i++) fins.add(at(box(T * 0.55, 10.6, 0.08, M.alu), T * 0.32, 6.1, z0 + 1 + i * 0.45));
  g.add(fins);
  // shroud
  g.add(at(box(T * 0.35, 12, L, shroudMat, 0.4), T * 0.78, 6.2, zc));
  // fans on the bottom (facing +x)
  const fans = [];
  const n = part.fans;
  const fs = Math.min(9.4, (L - 1) / n);
  for (let i = 0; i < n; i++) {
    const f = fan(fs, 1.2, shroudMat, M.plasticBlack);
    f.rotation.y = Math.PI / 2;
    f.position.set(T + 0.05, 6.2, z0 + (L / n) * (i + 0.5));
    g.add(f);
    fans.push(f);
  }
  g.userData.fans = fans;
  // RGB accent strip along top edge
  const glow = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: part.perf > 250 ? 0x40ff9a : 0x4aa3ff, emissiveIntensity: 0 });
  g.add(at(box(T * 0.4, 0.3, L * 0.6, glow), T * 0.6, 12.25, zc));
  g.userData.rgb = [glow];
  // IO bracket (rear)
  const br = new THREE.Group();
  br.add(at(box(T + 1.2, 12, 0.12, M.steelLight), T / 2 - 0.4, 6, z0 - 0.2));
  br.add(at(box(0.12, 12, 1.6, M.steelLight), -0.65, 6, z0 - 0.95));
  for (let i = 0; i < 3; i++) br.add(at(box(0.6, 1.3, 0.14, M.plasticBlack), T * 0.5, 2 + i * 2, z0 - 0.25));
  g.add(br);
  // power connector socket on the top edge
  g.userData.powerPos = new THREE.Vector3(-0.2, 12.4, z0 + L * 0.68);
  g.add(at(box(1.2, 0.7, 2.0, M.plasticBlack), -0.1, 12.2, z0 + L * 0.68));
  g.userData.T = T;
  g.userData.z0 = z0;
  return g;
}

// ---------------- PSU ----------------
export function psuModel(part) {
  const g = new THREE.Group(); // 15 (x) × 8.6 (y) × 16 (z); rear at -z
  const D = part.watts >= 1000 ? 17 : 15;
  g.add(at(box(15, 8.6, D, colorMat(0x141517, 0.42, 0.6), 0.25), 0, 0, 0));
  // label
  g.add(decal(labelTexture(`${part.name.toUpperCase()}\n${part.watts} W`, '#1b1c1f', '#d7dade', 512, 256, 'bold 46px sans-serif'), 12, 6, [7.52, 0, 0], [1, 0, 0], [0, 0, -1]));
  // bottom fan grill
  const f = fan(12, 1.0, M.plasticBlack, M.plasticBlack);
  f.rotation.x = Math.PI / 2; f.position.set(0, -4.3, 0);
  g.add(f);
  g.userData.fans = [f];
  // rear: honeycomb + switch + IEC
  g.add(at(box(9, 6, 0.1, colorMat(0x070707, 0.8)), -2, 0, -D / 2 - 0.02));
  g.add(at(box(1.8, 2.4, 0.4, M.plasticBlack), 4.5, 1.6, -D / 2 - 0.1));
  g.add(at(box(0.7, 1.2, 0.3, colorMat(0x8b1d1d, 0.5)), 4.5, -1.8, -D / 2 - 0.15));
  // modular sockets on front
  for (let i = 0; i < 6; i++) g.add(at(box(1.8, 0.9, 0.2, M.plasticBlack), -5 + (i % 3) * 3.3, 2 - Math.floor(i / 3) * 1.8, D / 2 + 0.05));
  g.userData.D = D;
  return g;
}

// ---------------- Monitor ----------------
export function monitorModel() {
  const g = new THREE.Group();
  const screen = dynamicTexture(1024, 576);
  const W = 61, H = 34.5;
  g.add(at(box(W + 1.2, H + 1.2, 1.6, M.plasticBlack, 0.4), 0, 0, 0));
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffffff, emissiveMap: screen.texture, emissiveIntensity: 0.0, roughness: 0.15, metalness: 0.0 }));
  scr.position.z = 0.82;
  g.add(scr);
  g.add(at(box(5, 22, 2, M.aluDark, 0.5), 0, -17, -3, -0.1));
  g.add(at(box(22, 1, 16, M.aluDark, 0.4), 0, -27.6, -3));
  g.userData.screen = screen;
  g.userData.screenMat = scr.material;
  const ctx = screen.ctx;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 1024, 576);
  screen.texture.needsUpdate = true;
  return g;
}

export { mat };
