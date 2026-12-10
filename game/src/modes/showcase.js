// Main-menu backdrop: a finished RGB build slowly turning on the desk.
import * as THREE from 'three';
import * as PM from '../models/pcModels.js';
import { partById } from '../data/pcParts.js';

export function showcase(stage) {
  const g = new THREE.Group();
  const kase = PM.caseModel(partById('case-flow'));
  g.add(kase);
  const mobo = PM.moboModel(partById('mb-x670'));
  mobo.position.set(-8.6, 28.75, -8.3);
  kase.add(mobo);
  const board = (model, y, z) => {
    const a = new THREE.Group();
    a.position.set(0.08, y, z);
    a.rotation.set(0, 0, -Math.PI / 2);
    a.add(model);
    mobo.add(a);
    return model;
  };
  board(PM.cpuModel(partById('cpu-r7')), ...PM.MB.socket);
  const cooler = board(PM.coolerModel(partById('cool-tower')), ...PM.MB.socket);
  const r1 = board(PM.ramModel(partById('ram-d5-64')), ...PM.MB.ram[1]);
  const r2 = board(PM.ramModel(partById('ram-d5-64')), ...PM.MB.ram[3]);
  const gpu = board(PM.gpuModel(partById('gpu-4080')), ...PM.MB.pcie);
  board(PM.ssdModel(partById('ssd-1t')), ...PM.MB.m2);
  const psuWrap = new THREE.Group();
  const psu = PM.psuModel(partById('psu-750'));
  psu.position.z = psu.userData.D / 2;
  psuWrap.add(psu);
  psuWrap.position.set(-1, 4.75, -21.9);
  kase.add(psuWrap);
  const fans = [...kase.userData.fans, ...cooler.userData.fans, ...gpu.userData.fans];
  const rgb = [];
  g.traverse((o) => { if (o.userData.rgb) rgb.push(...[].concat(o.userData.rgb)); });
  r1; r2;
  g.position.set(0, 0, 0);
  stage.world.add(g);
  stage.setMatVisible(false);
  const portrait = innerWidth < innerHeight;
  stage.focus(new THREE.Vector3(0, portrait ? 6 : 12, 0), portrait ? new THREE.Vector3(120, 70, 40) : new THREE.Vector3(112, 52, 34), 0.01);
  stage.updaters.add((dt, t) => {
    g.rotation.y = Math.sin(t * 0.2) * 0.45 + 0.15;
    for (const f of fans) f.userData.rotor.rotation.z += dt * 25;
    rgb.forEach((m, i) => { m.emissiveIntensity = 1.8; m.emissive.setHSL((t * 0.1 + i * 0.07) % 1, 0.9, 0.55); });
  });
}
