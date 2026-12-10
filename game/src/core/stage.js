// Stage: renderer, scene, camera, lighting, quality management, tap picking and tweens.
// One Stage lives for the whole session; game modes add/remove content from `stage.world`.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { woodTexture, matTexture } from './textures.js';

export const QUALITY = {
  low: { dpr: 1.0, shadows: false, shadowSize: 512, bloom: false, antialias: false },
  medium: { dpr: 1.5, shadows: true, shadowSize: 1024, bloom: false, antialias: true },
  high: { dpr: 2.0, shadows: true, shadowSize: 2048, bloom: true, antialias: true },
};

export function detectQuality() {
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
  const cores = navigator.hardwareConcurrency || 4;
  if (mobile) return cores >= 8 ? 'medium' : 'low';
  return 'high';
}

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export class Stage {
  constructor(canvas, qualityName) {
    this.canvas = canvas;
    this.qualityName = qualityName;
    this.q = QUALITY[qualityName];
    this.tweens = [];
    this.updaters = new Set();
    this.pickables = [];
    this.onTap = null;
    this.clock = new THREE.Clock();
    this.fpsSamples = [];
    this.dprScale = 1;

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: this.q.antialias, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0d1117);
    this.scene.fog = new THREE.Fog(0x0d1117, 160, 420);

    // Image-based lighting gives PBR metals/plastics their realism at almost zero runtime cost.
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMap = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMap;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.5, 1000);
    this.camera.position.set(60, 50, 70);

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.09;
    this.controls.rotateSpeed = 0.7;
    this.controls.maxPolarAngle = Math.PI * 0.49;
    this.controls.minDistance = 8;
    this.controls.maxDistance = 160;

    this.hemi = new THREE.HemisphereLight(0xdfe8ff, 0x2a2018, 0.35);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff2e0, 2.2);
    this.sun.position.set(40, 90, 50);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.02;
    const sc = this.sun.shadow.camera;
    sc.left = -60; sc.right = 60; sc.top = 60; sc.bottom = -60; sc.near = 10; sc.far = 260;
    this.scene.add(this.sun);
    this.scene.add(this.sun.target);
    this.fill = new THREE.PointLight(0x9ec9ff, 900, 0, 2);
    this.fill.position.set(60, 50, 40);
    this.scene.add(this.fill);

    this.world = new THREE.Group();
    this.scene.add(this.world);

    this.buildDesk();
    this.applyQuality(qualityName);

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.installPointer();

    window.addEventListener('resize', () => this.resize());
    this.resize();
    this.renderer.setAnimationLoop(() => this.frame());
  }

  buildDesk() {
    const desk = new THREE.Mesh(
      new THREE.BoxGeometry(400, 4, 260),
      new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.55, metalness: 0.0 })
    );
    desk.position.y = -2;
    desk.receiveShadow = true;
    this.scene.add(desk);
    this.desk = desk;
    const mat = new THREE.Mesh(
      new THREE.BoxGeometry(110, 0.3, 80),
      new THREE.MeshStandardMaterial({ map: matTexture(), roughness: 0.9 })
    );
    mat.position.y = 0.15;
    mat.receiveShadow = true;
    this.scene.add(mat);
    this.mat = mat;
  }

  setMatVisible(v) { this.mat.visible = v; }

  applyQuality(name) {
    this.qualityName = name;
    this.q = QUALITY[name];
    this.renderer.shadowMap.enabled = this.q.shadows;
    this.sun.castShadow = this.q.shadows;
    this.sun.shadow.mapSize.set(this.q.shadowSize, this.q.shadowSize);
    if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; }
    this.scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
    this.dprScale = 1;
    if (this.q.bloom) {
      if (!this.composer) {
        this.composer = new EffectComposer(this.renderer);
        this.composer.addPass(new RenderPass(this.scene, this.camera));
        this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.4, 0.45, 1.0);
        this.composer.addPass(this.bloom);
        this.composer.addPass(new OutputPass());
      }
    }
    this.resize();
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, this.q.dpr) * this.dprScale;
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // Portrait phones need a wider vertical FOV so the build fits on screen.
    this.camera.fov = w < h ? 58 : 42;
    this.camera.updateProjectionMatrix();
    if (this.composer) {
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
    }
  }

  /** Stops rendering while the app is in the background (saves battery). */
  setPaused(p) {
    this.renderer.setAnimationLoop(p ? null : () => this.frame());
    if (!p) this.clock.getDelta();
  }

  /** Clears all mode content. */
  clearWorld() {
    this.tweens.length = 0;
    this.updaters.clear();
    this.pickables = [];
    this.onTap = null;
    const disposeObj = (o) => {
      if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    };
    this.world.traverse(disposeObj);
    this.world.clear();
  }

  /** Move camera/target smoothly. */
  focus(target, camPos, dur = 0.8) {
    const t0 = this.controls.target.clone();
    const c0 = this.camera.position.clone();
    const t1 = new THREE.Vector3().copy(target);
    const c1 = camPos ? new THREE.Vector3().copy(camPos) : c0.clone().sub(t0).add(t1);
    this.tween(dur, (k) => {
      this.controls.target.lerpVectors(t0, t1, k);
      this.camera.position.lerpVectors(c0, c1, k);
    });
  }

  tween(duration, fn, done) {
    return new Promise((resolve) => {
      this.tweens.push({ t: 0, duration, fn, done: () => { done && done(); resolve(); } });
    });
  }

  installPointer() {
    let down = null;
    this.canvas.addEventListener('pointerdown', (e) => {
      down = { x: e.clientX, y: e.clientY, t: performance.now() };
    });
    this.canvas.addEventListener('pointerup', (e) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      const dt = performance.now() - down.t;
      down = null;
      if (moved < 10 && dt < 600) this.pick(e.clientX, e.clientY);
    });
  }

  pick(x, y) {
    if (!this.onTap) return;
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets = this.pickables.filter((o) => o.visible && isVisibleChain(o));
    const hits = this.raycaster.intersectObjects(targets, true);
    let hit = null;
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.pick) o = o.parent;
      if (o) { hit = { obj: o, point: h.point, data: o.userData.pick, instanceId: h.instanceId }; break; }
    }
    this.onTap(hit);
  }

  addPickable(obj, data) {
    obj.userData.pick = data;
    this.pickables.push(obj);
  }

  removePickable(obj) {
    this.pickables = this.pickables.filter((o) => o !== obj);
  }

  frame() {
    const dt = Math.min(this.clock.getDelta(), 0.1);
    const now = this.clock.elapsedTime;
    for (let i = this.tweens.length - 1; i >= 0; i--) {
      const tw = this.tweens[i];
      tw.t += dt;
      const k = Math.min(tw.t / tw.duration, 1);
      tw.fn(ease(k));
      if (k >= 1) { this.tweens.splice(i, 1); tw.done(); }
    }
    for (const u of this.updaters) u(dt, now);
    this.controls.update();
    if (this.composer && this.q.bloom) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
    this.adapt(dt);
  }

  // Dynamic resolution: if the device can't hold ~40fps, shave pixel ratio.
  adapt(dt) {
    this.fpsSamples.push(dt);
    if (this.fpsSamples.length < 90) return;
    const avg = this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length;
    this.fpsSamples.length = 0;
    const fps = 1 / avg;
    if (fps < 38 && this.dprScale > 0.55) { this.dprScale -= 0.15; this.resize(); }
    else if (fps > 57 && this.dprScale < 1) { this.dprScale = Math.min(1, this.dprScale + 0.1); this.resize(); }
    this.fps = fps;
  }
}

function isVisibleChain(o) {
  while (o) { if (!o.visible) return false; o = o.parent; }
  return true;
}
