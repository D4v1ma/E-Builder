// Procedural smartphone parts. Units: 1 = 1 cm. Phone lies screen-down, back facing +y,
// top of the phone toward -z.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { M, box, cyl, at, colorMat, decal, torus } from '../core/kit.js';
import { pcbTexture, chipTexture, labelTexture, dynamicTexture } from '../core/textures.js';

export const SIZES = { S: { w: 7.15, l: 14.7 }, L: { w: 7.8, l: 16.1 } };
export const T = 0.82; // body thickness

/** Layout of internal parts for a frame size. */
export function layout(size) {
  const { w, l } = SIZES[size];
  const top = -l / 2;
  return {
    w, l,
    board: { x: 0, z: top + 0.45 + 2.5, w: w - 0.9, d: 5.0 },
    camera: { x: -w / 2 + 1.9, z: top + 1.75 },
    battery: { x: 0, z: (top + 5.9 + (l / 2 - 3.0)) / 2, w: size === 'S' ? 5.8 : 6.5, d: (l / 2 - 3.0) - (top + 5.9) },
    speaker: { x: w / 2 - 1.75, z: l / 2 - 1.45 },
    port: { x: -0.6, z: l / 2 - 1.3 },
    conn: { // connector positions on the board (x, z)
      battery: [1.2, top + 4.75], display: [2.5, top + 4.5], camera: [-0.6, top + 2.2], port: [-1.8, top + 4.8],
    },
  };
}

function roundedRect(w, l, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -l / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + l - r); s.quadraticCurveTo(x + w, y + l, x + w - r, y + l);
  s.lineTo(x + r, y + l); s.quadraticCurveTo(x, y + l, x, y + l - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

export function frameModel(part) {
  const { w, l } = SIZES[part.size];
  const g = new THREE.Group();
  const outer = roundedRect(w, l, 0.95);
  const hole = roundedRect(w - 0.36, l - 0.36, 0.8);
  outer.holes.push(new THREE.Path(hole.getPoints(24)));
  const geo = new THREE.ExtrudeGeometry(outer, { depth: T, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelSegments: 3, curveSegments: 16 });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, T, 0);
  const metal = part.id.includes('ti') ? colorMat(part.color, 0.35, 1.0) : colorMat(part.color, 0.25, 1.0);
  const band = new THREE.Mesh(geo, metal);
  band.castShadow = band.receiveShadow = true;
  g.add(band);
  // antenna lines
  const ant = colorMat(0x2a2a2a, 0.6);
  for (const z of [-l / 2 + 1.6, l / 2 - 1.6]) for (const sx of [-1, 1]) g.add(at(box(0.05, T * 0.9, 0.12, ant), sx * (w / 2 + 0.04), T / 2, z));
  // buttons
  g.add(at(box(0.12, 0.3, 1.8, metal, 0.05), w / 2 + 0.08, T / 2, -l / 2 + 4.2));
  g.add(at(box(0.12, 0.3, 1.2, metal, 0.05), -w / 2 - 0.08, T / 2, -l / 2 + 3.8));
  g.add(at(box(0.12, 0.3, 1.2, metal, 0.05), -w / 2 - 0.08, T / 2, -l / 2 + 5.3));
  // USB-C opening + speaker holes on the bottom edge
  g.add(at(box(0.9, 0.3, 0.1, M.glossBlack, 0.1), -0.6, T / 2, l / 2 + 0.02));
  for (let i = 0; i < 6; i++) g.add(at(cyl(0.06, 0.06, 0.1, M.glossBlack, 8), 1.2 + i * 0.25, T / 2, l / 2 + 0.02, Math.PI / 2, 0, 0));
  return g;
}

export function displayModel(part, screen) {
  const { w, l } = SIZES[part.size];
  const g = new THREE.Group();
  // cover glass (bottom, facing -y)
  const glassGeo = new RoundedBoxGeometry(w - 0.38, 0.12, l - 0.38, 2, 0.05);
  g.add(at(new THREE.Mesh(glassGeo, M.glossBlack), 0, 0.06, 0));
  // emissive screen visible from below once flipped
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.6, l - 0.6), new THREE.MeshStandardMaterial({
    color: 0x000000, emissive: 0xffffff, emissiveMap: screen.texture, emissiveIntensity: 0, roughness: 0.08, metalness: 0.2,
  }));
  scr.rotation.x = Math.PI / 2; // face -y
  scr.position.y = -0.002;
  g.add(scr);
  screen.texture.center.set(0.5, 0.5);
  screen.texture.rotation = Math.PI;
  g.userData.screenMat = scr.material;
  // panel stack + steel mid-plate on top
  g.add(at(box(w - 0.5, 0.08, l - 0.5, colorMat(0x1a1a1f, 0.4, 0.3)), 0, 0.16, 0));
  g.add(at(box(w - 0.5, 0.06, l - 0.5, M.steelLight), 0, 0.23, 0));
  g.add(decal(labelTexture(`${part.panel} ${part.hz}Hz`, '#c7cbd1', '#3d4148', 512, 128, 'bold 50px sans-serif'), 2.4, 0.6, [0, 0.262, l / 2 - 3.2], [0, 1, 0], [1, 0, 0]));
  // flex tail to the board
  const lay = layout(part.size);
  const [cx, cz] = lay.conn.display;
  g.add(at(box(0.7, 0.03, 1.3, colorMat(0xc8862e, 0.45)), cx, 0.28, cz + 0.6));
  g.userData.flexEnd = new THREE.Vector3(cx, 0.3, cz + 1.25);
  return g;
}

export function boardModel(part, size) {
  const lay = layout(size);
  const { w, d } = lay.board;
  const g = new THREE.Group();
  const pcb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, d), [
    colorMat(0x0d1a2a, 0.5), colorMat(0x0d1a2a, 0.5),
    new THREE.MeshStandardMaterial({ map: pcbTexture('phone-' + part.id, '#0e1c2e', '#1f3c5c', 21, 512, 420), roughness: 0.5, metalness: 0.2 }),
    colorMat(0x0d1a2a, 0.5), colorMat(0x0d1a2a, 0.5), colorMat(0x0d1a2a, 0.5)]);
  pcb.position.y = 0.05;
  pcb.castShadow = pcb.receiveShadow = true;
  g.add(pcb);
  // SoC with PoP memory, centred-right
  const soc = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 1.5), [M.plasticBlack, M.plasticBlack,
    new THREE.MeshStandardMaterial({ map: chipTexture(part.name.split(' ')[0].toUpperCase(), part.name.split(' ').slice(1).join(' '), '#16171a', '#b8bec8'), roughness: 0.35, metalness: 0.3 }),
    M.plasticBlack, M.plasticBlack, M.plasticBlack]);
  soc.position.set(1.2, 0.17, -0.6);
  soc.castShadow = true;
  g.add(soc);
  // shield cans
  g.add(at(box(2.2, 0.16, 1.2, M.steelLight, 0.03), -0.6, 0.18, 1.3));
  g.add(at(box(1.4, 0.16, 1.4, M.steelLight, 0.03), 2.3, 0.18, 1.2));
  g.add(at(box(1.0, 0.12, 0.8, M.steelLight, 0.03), -0.6, 0.16, -1.6));
  // modem + small parts
  g.add(at(box(0.9, 0.1, 0.9, M.plasticBlack), 0.3, 0.15, 0.3));
  for (let i = 0; i < 18; i++) g.add(at(box(0.12, 0.08, 0.07, i % 3 ? colorMat(0x8b6d45, 0.6) : M.plasticBlack), -2.4 + (i % 6) * 0.22, 0.14, -0.1 + Math.floor(i / 6) * 0.16));
  // board-to-board connectors (sockets)
  const top = -lay.l / 2;
  for (const [cx, cz] of Object.values(lay.conn)) g.add(at(box(0.6, 0.12, 0.35, M.plasticBlack), cx - lay.board.x, 0.16, cz - lay.board.z));
  g.userData.ram = part.ram;
  g.userData.top = top;
  return g;
}

export function cameraModel(part) {
  const g = new THREE.Group();
  const n = part.lenses;
  const bw = n === 1 ? 1.6 : 2.6;
  g.add(at(box(bw, 0.5, bw, M.plasticBlack, 0.05), 0, 0.25, 0));
  const pos = n === 1 ? [[0, 0]] : n === 2 ? [[-0.55, -0.55], [0.55, 0.55]] : [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.6]];
  const glass = new THREE.MeshStandardMaterial({ color: 0x0a0c14, metalness: 0.6, roughness: 0.05, emissive: 0x101830, emissiveIntensity: 0.2 });
  for (const [x, z] of pos) {
    g.add(at(cyl(0.48, 0.5, 0.22, M.aluDark, 24), x, 0.6, z));
    g.add(at(cyl(0.36, 0.36, 0.05, glass, 24), x, 0.72, z));
    const ring = torus(0.37, 0.025, colorMat(0x4466aa, 0.2, 0.8), 24);
    ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.735, z);
    g.add(ring);
  }
  if (n >= 2) g.add(at(cyl(0.12, 0.12, 0.12, colorMat(0xfff4d0, 0.3, 0, { emissive: 0x332200 }), 12), 0.6, 0.55, -0.6));
  g.add(at(box(0.5, 0.03, 1.3, colorMat(0xc8862e, 0.45)), 0.7, 0.04, bw / 2 + 0.4));
  return g;
}

export function batteryModel(part, size) {
  const lay = layout(size);
  const { w, d } = lay.battery;
  const g = new THREE.Group();
  const cell = box(w, 0.42, d, colorMat(0x1c1d21, 0.35, 0.6), 0.12);
  cell.position.y = 0.21;
  g.add(cell);
  g.add(decal(labelTexture(`Li-ion Polymer\n3.85V  ${part.mah} mAh\n${(part.mah * 3.85 / 1000).toFixed(1)} Wh`, '#202227', '#e6e8ec', 512, 384, 'bold 48px sans-serif'), w * 0.7, w * 0.52, [0, 0.425, 0], [0, 1, 0], [1, 0, 0]));
  // pull tabs
  g.add(at(box(0.7, 0.02, 0.9, colorMat(0xe8d24a, 0.6)), -w / 2 + 1, 0.02, d / 2 + 0.35));
  g.add(at(box(0.7, 0.02, 0.9, colorMat(0xe8d24a, 0.6)), w / 2 - 1, 0.02, d / 2 + 0.35));
  // flex lead toward board
  g.add(at(box(0.6, 0.03, 0.9, colorMat(0xc8862e, 0.45)), 1.2, 0.42, -d / 2 - 0.3));
  return g;
}

export function speakerModel(part) {
  const g = new THREE.Group();
  g.add(at(box(2.6, 0.45, 1.7, M.plasticBlack, 0.08), 0, 0.225, 0));
  g.add(at(box(2.0, 0.02, 1.1, M.steelLight), 0, 0.46, 0));
  if (part.stereo) g.add(decal(labelTexture('STEREO', '#bfc3c9', '#222', 256, 64, 'bold 40px sans-serif'), 1.4, 0.35, [0, 0.475, 0], [0, 1, 0], [1, 0, 0]));
  return g;
}

export function portModel(part) {
  const g = new THREE.Group();
  g.add(at(box(1.0, 0.35, 0.8, M.steelLight, 0.12), 0, 0.3, 0.4));
  g.add(at(box(1.8, 0.05, 1.1, colorMat(0xc8862e, 0.45)), 0, 0.12, -0.2));
  g.add(at(box(0.3, 0.2, 0.3, M.plasticBlack), 0.7, 0.2, -0.4));
  if (part.watts >= 65) g.add(at(box(0.4, 0.15, 0.4, M.steelLight), -0.6, 0.2, -0.4));
  return g;
}

export function backModel(part, size, camera) {
  const { w, l } = SIZES[size];
  const g = new THREE.Group();
  const shape = roundedRect(w - 0.05, l - 0.05, 0.92);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.03, bevelSegments: 2, curveSegments: 16 });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, 0.07, 0);
  const glass = new THREE.MeshPhysicalMaterial({ color: part.color, roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.08 });
  const back = new THREE.Mesh(geo, glass);
  back.castShadow = back.receiveShadow = true;
  g.add(back);
  // camera bump (square island with lens rings)
  const lay = layout(size);
  const n = camera ? camera.lenses : 1;
  const bw = n === 1 ? 1.9 : 3.0;
  g.add(at(box(bw, 0.12, bw, colorMat(part.color, 0.15, 0.3), 0.3), lay.camera.x, 0.12, lay.camera.z));
  g.add(decal(labelTexture('E', '#00000000', '#ffffff55', 128, 128, 'bold 110px sans-serif'), 0.9, 0.9, [0, 0.081, 0.6], [0, 1, 0], [1, 0, 0], { transparent: true }));
  return g;
}

export function phoneScreen() {
  return dynamicTexture(512, 1024);
}

export function connectorPlug() {
  return box(0.62, 0.1, 0.4, M.steelLight, 0.03);
}
