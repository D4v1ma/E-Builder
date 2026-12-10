// Small modelling kit: shared PBR materials and primitive helpers used by all part models.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { brushedTexture } from './textures.js';

const matCache = new Map();

export function mat(key, params) {
  if (matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshStandardMaterial(params);
  matCache.set(key, m);
  return m;
}

export const M = {
  get steel() { return mat('steel', { color: 0x202327, metalness: 0.7, roughness: 0.42 }); },
  get steelLight() { return mat('steelLight', { color: 0xc9ccd1, metalness: 0.85, roughness: 0.32, roughnessMap: brushedTexture() }); },
  get alu() { return mat('alu', { color: 0xd6d8dc, metalness: 1.0, roughness: 0.28, roughnessMap: brushedTexture() }); },
  get aluDark() { return mat('aluDark', { color: 0x3a3d42, metalness: 0.9, roughness: 0.35 }); },
  get copper() { return mat('copper', { color: 0xd28b5a, metalness: 1.0, roughness: 0.3 }); },
  get gold() { return mat('gold', { color: 0xe0b550, metalness: 1.0, roughness: 0.25 }); },
  get plasticBlack() { return mat('plasticBlack', { color: 0x16171a, metalness: 0.0, roughness: 0.55 }); },
  get plasticGrey() { return mat('plasticGrey', { color: 0x55585e, metalness: 0.0, roughness: 0.5 }); },
  get plasticWhite() { return mat('plasticWhite', { color: 0xe6e6e6, metalness: 0.0, roughness: 0.45 }); },
  get rubber() { return mat('rubber', { color: 0x0e0e10, metalness: 0.0, roughness: 0.9 }); },
  get glassDark() { return mat('glassDark', { color: 0x0b0d10, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.35, depthWrite: false }); },
  get glossBlack() { return mat('glossBlack', { color: 0x050506, metalness: 0.3, roughness: 0.08 }); },
  get thermal() { return mat('thermal', { color: 0x9da1a6, metalness: 0.2, roughness: 0.6 }); },
  get cable() { return mat('cable', { color: 0x141414, metalness: 0.0, roughness: 0.7 }); },
  get pinWhite() { return mat('pinWhite', { color: 0xf0efe8, metalness: 0.0, roughness: 0.5 }); },
};

export function colorMat(color, rough = 0.5, metal = 0.0, extra = {}) {
  return mat(`c:${color}:${rough}:${metal}:${JSON.stringify(extra)}`, { color, roughness: rough, metalness: metal, ...extra });
}

const geoCache = new Map();
function sharedGeo(key, make) {
  if (!geoCache.has(key)) { const g = make(); g.userData.shared = true; geoCache.set(key, g); }
  return geoCache.get(key);
}

/** Box mesh; r > 0 gives softly bevelled edges, which sells realism under IBL. */
export function box(w, h, d, material, r = 0) {
  const key = `b:${w}:${h}:${d}:${r}`;
  const geo = sharedGeo(key, () => (r > 0 ? new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)) : new THREE.BoxGeometry(w, h, d)));
  const m = new THREE.Mesh(geo, material);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

export function cyl(rt, rb, h, material, seg = 24, open = false) {
  const key = `c:${rt}:${rb}:${h}:${seg}:${open}`;
  const m = new THREE.Mesh(sharedGeo(key, () => new THREE.CylinderGeometry(rt, rb, h, seg, 1, open)), material);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

export function plane(w, h, material) {
  const m = new THREE.Mesh(sharedGeo(`p:${w}:${h}`, () => new THREE.PlaneGeometry(w, h)), material);
  m.receiveShadow = true;
  return m;
}

export function torus(r, tube, material, seg = 32) {
  const m = new THREE.Mesh(sharedGeo(`t:${r}:${tube}:${seg}`, () => new THREE.TorusGeometry(r, tube, 8, seg)), material);
  m.castShadow = true;
  return m;
}

export function at(obj, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  obj.position.set(x, y, z);
  obj.rotation.set(rx, ry, rz);
  return obj;
}

export function group(...children) {
  const g = new THREE.Group();
  children.forEach((c) => c && g.add(c));
  return g;
}

/** A material whose texture is shown on one face (+y) only; other faces use `side`. */
export function topTextured(w, h, d, tex, sideMat, opts = {}) {
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: opts.roughness ?? 0.6, metalness: opts.metalness ?? 0.0 });
  const mats = [sideMat, sideMat, top, sideMat, sideMat, sideMat];
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
  m.castShadow = true; m.receiveShadow = true;
  return m;
}

/** Axial fan with spinning rotor. Returns group with userData.rotor. */
export function fan(size, depth, frameMat, bladeMat, rgbColor = null) {
  const g = new THREE.Group();
  const r = size / 2;
  // frame: four corner posts + ring
  const ring = new THREE.Mesh(sharedGeo(`fanring:${r}:${depth}`, () => new THREE.CylinderGeometry(r * 0.96, r * 0.96, depth, 32, 1, true)), frameMat);
  ring.material = frameMat; ring.rotation.x = Math.PI / 2;
  const side = new THREE.MeshStandardMaterial({ color: frameMat.color, roughness: frameMat.roughness, side: THREE.DoubleSide });
  ring.material = side;
  g.add(ring);
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    g.add(at(box(size * 0.16, size * 0.16, depth, frameMat), sx * r * 0.9, sy * r * 0.9, 0));
  }
  const rotor = new THREE.Group();
  const hub = cyl(r * 0.32, r * 0.32, depth * 0.8, bladeMat, 20);
  hub.rotation.x = Math.PI / 2;
  rotor.add(hub);
  const bladeGeo = sharedGeo(`blade:${r}:${depth}`, () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.quadraticCurveTo(r * 0.5, r * 0.2, r * 0.9, r * 0.05);
    s.quadraticCurveTo(r * 0.7, -r * 0.35, 0, -r * 0.25);
    return new THREE.ExtrudeGeometry(s, { depth: depth * 0.12, bevelEnabled: false });
  });
  for (let i = 0; i < 7; i++) {
    const b = new THREE.Mesh(bladeGeo, bladeMat);
    b.rotation.z = (i / 7) * Math.PI * 2;
    b.rotation.y = 0.35;
    b.castShadow = true;
    rotor.add(b);
  }
  g.add(rotor);
  g.userData.rotor = rotor;
  if (rgbColor !== null) {
    const glow = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: rgbColor, emissiveIntensity: 0 });
    const lr = torus(r * 0.93, size * 0.015, glow, 40);
    lr.position.z = depth * 0.5;
    g.add(lr);
    g.userData.rgb = glow;
  }
  return g;
}

/** Sleeved cable along a set of points. */
export function cableMesh(points, radius, material) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const m = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(16, points.length * 10), radius, 8, false), material);
  m.castShadow = true;
  return m;
}

/** Translucent pulsing highlight volume used to show valid slots/targets. */
export function highlightBox(w, h, d, color = 0x3fb6ff) {
  const m = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.28, depthWrite: false })
  );
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 }));
  m.add(edges);
  m.renderOrder = 10;
  return m;
}

export function marker(radius = 1, color = 0xffc23f) {
  const m = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 16, 12),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75, depthTest: false })
  );
  m.renderOrder = 20;
  return m;
}

/** Flat textured sticker facing `normal`, text running along `tangent`. */
export function decal(tex, w, h, pos, normal, tangent, opts = {}) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: opts.roughness ?? 0.55, metalness: opts.metalness ?? 0.1, transparent: !!opts.transparent, polygonOffset: true, polygonOffsetFactor: -2 }));
  const n = new THREE.Vector3(...normal).normalize();
  const t = new THREE.Vector3(...tangent).normalize();
  const b = n.clone().cross(t);
  m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(t, b, n));
  m.position.fromArray(pos);
  m.receiveShadow = true;
  return m;
}
