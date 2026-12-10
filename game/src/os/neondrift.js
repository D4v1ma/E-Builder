// "Neon Drift" — a small arcade racer that runs inside the built PC / phone.
// Game logic runs in real time, but frames are only presented at the build's
// simulated frame rate, so a weak build genuinely feels choppy.
export class NeonDrift {
  /**
   * @param canvas target canvas
   * @param opts { fps(): number, glitch: bool, onEnd(score, avgFps) }
   */
  constructor(canvas, opts) {
    this.c = canvas;
    this.g = canvas.getContext('2d');
    this.opts = opts;
    this.running = false;
    this.keys = {};
    this.lane = 1;
    this.x = 1;
    this.obs = [];
    this.orbs = [];
    this.t = 0;
    this.speed = 1;
    this.score = 0;
    this.dist = 0;
    this.lastDraw = 0;
    this.frames = 0;
    this.fpsShown = 0;
    this.fpsSamples = [];
    this.onKey = (e) => {
      if (!this.running) return;
      if (e.key === 'ArrowLeft' || e.key === 'a') this.move(-1);
      if (e.key === 'ArrowRight' || e.key === 'd') this.move(1);
    };
    this.onTouch = (e) => {
      if (!this.running) return;
      const r = this.c.getBoundingClientRect();
      const x = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
      this.move(x < r.width / 2 ? -1 : 1);
      e.preventDefault();
    };
  }

  move(d) { this.lane = Math.max(0, Math.min(2, this.lane + d)); }

  start() {
    this.running = true;
    this.obs = []; this.orbs = []; this.score = 0; this.dist = 0; this.speed = 1; this.lane = 1; this.x = 1; this.t = 0;
    this.fpsSamples = [];
    window.addEventListener('keydown', this.onKey);
    this.c.addEventListener('pointerdown', this.onTouch);
    this.prev = performance.now();
    this.lastDraw = 0;
    const loop = (now) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.prev) / 1000);
      this.prev = now;
      this.update(dt);
      const target = Math.max(1, this.opts.fps());
      if (now - this.lastDraw >= 1000 / target - 2) {
        const real = this.lastDraw ? 1000 / (now - this.lastDraw) : target;
        this.fpsSamples.push(target); // the build's simulated frame rate (the screen may show fewer)
        this.realFps = real;
        this.lastDraw = now;
        this.draw(target);
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('keydown', this.onKey);
    this.c.removeEventListener('pointerdown', this.onTouch);
  }

  avgFps() {
    if (!this.fpsSamples.length) return 0;
    return Math.round(this.fpsSamples.reduce((a, b) => a + b, 0) / this.fpsSamples.length);
  }

  update(dt) {
    this.t += dt;
    this.speed = 1 + this.t * 0.04;
    this.dist += dt * this.speed;
    this.x += (this.lane - this.x) * Math.min(1, dt * 14);
    // spawn
    if (Math.random() < dt * (0.9 + this.speed * 0.35)) this.obs.push({ lane: Math.floor(Math.random() * 3), z: 1 });
    if (Math.random() < dt * 1.2) this.orbs.push({ lane: Math.floor(Math.random() * 3), z: 1 });
    for (const o of this.obs) o.z -= dt * 0.55 * this.speed;
    for (const o of this.orbs) o.z -= dt * 0.55 * this.speed;
    // collisions near the player (z ~ 0.08)
    for (const o of this.orbs) if (!o.hit && o.z < 0.1 && o.z > 0.02 && Math.abs(o.lane - this.x) < 0.45) { o.hit = true; this.score += 50; }
    for (const o of this.obs) if (o.z < 0.09 && o.z > 0.03 && Math.abs(o.lane - this.x) < 0.42) { this.end(); return; }
    this.obs = this.obs.filter((o) => o.z > -0.05);
    this.orbs = this.orbs.filter((o) => o.z > -0.05 && !o.hit);
    this.score += dt * 10 * this.speed;
  }

  end() {
    this.stop();
    this.draw(0, true);
    this.opts.onEnd && this.opts.onEnd(Math.round(this.score), this.avgFps());
  }

  // perspective helpers
  proj(lane, z, W, H) {
    const horizon = H * 0.32;
    const p = 1 / (z * 6 + 1);
    const y = horizon + (H - horizon) * p;
    const roadW = W * 0.9 * p;
    const x = W / 2 + (lane - 1) * roadW / 3;
    return { x, y, s: p };
  }

  draw(targetFps, over = false) {
    const g = this.g, W = this.c.width, H = this.c.height;
    const hue = (this.t * 20) % 360;
    // sky
    const sky = g.createLinearGradient(0, 0, 0, H * 0.35);
    sky.addColorStop(0, '#05010f'); sky.addColorStop(1, `hsl(${(hue + 280) % 360},70%,22%)`);
    g.fillStyle = sky; g.fillRect(0, 0, W, H);
    // sun
    g.fillStyle = `hsl(${(hue + 330) % 360},90%,60%)`;
    g.beginPath(); g.arc(W / 2, H * 0.32, H * 0.12, Math.PI, 0); g.fill();
    // road
    g.fillStyle = '#0a0614';
    g.beginPath(); g.moveTo(W * 0.5 - 2, H * 0.32); g.lineTo(W * 0.5 + 2, H * 0.32); g.lineTo(W * 0.95, H); g.lineTo(W * 0.05, H); g.fill();
    g.strokeStyle = `hsl(${hue},100%,60%)`; g.lineWidth = Math.max(1, W / 400);
    for (const l of [-0.5, 0.5, 1.5, 2.5]) {
      const a = this.proj(l, 1, W, H), b = this.proj(l, 0, W, H);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    }
    // moving grid lines
    g.strokeStyle = `hsla(${hue},100%,60%,0.5)`;
    for (let i = 0; i < 12; i++) {
      const zz = i / 12 - ((this.dist * 0.9) % (1 / 12));
      if (zz < 0) continue;
      const a = this.proj(-0.5, zz, W, H), b = this.proj(2.5, zz, W, H);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    }
    // orbs & obstacles (far first)
    const items = [...this.orbs.map((o) => ({ ...o, orb: true })), ...this.obs].sort((a, b) => b.z - a.z);
    for (const o of items) {
      if (o.z < 0) continue;
      const p = this.proj(o.lane, o.z, W, H);
      const sz = W * 0.09 * p.s;
      if (o.orb) {
        g.fillStyle = '#7dfcff'; g.shadowColor = '#7dfcff'; g.shadowBlur = 12;
        g.beginPath(); g.arc(p.x, p.y - sz * 0.6, sz * 0.35, 0, 7); g.fill();
        g.shadowBlur = 0;
      } else {
        g.fillStyle = `hsl(${(hue + 180) % 360},90%,55%)`;
        g.fillRect(p.x - sz / 2, p.y - sz, sz, sz);
        g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(p.x - sz / 2, p.y - sz, sz, sz * 0.15);
      }
    }
    // player car
    const pc = this.proj(this.x, 0.06, W, H);
    const cw = W * 0.11, ch = cw * 0.45;
    g.fillStyle = '#ff2e88'; g.shadowColor = '#ff2e88'; g.shadowBlur = 16;
    g.beginPath(); g.moveTo(pc.x - cw / 2, pc.y); g.lineTo(pc.x - cw * 0.35, pc.y - ch); g.lineTo(pc.x + cw * 0.35, pc.y - ch); g.lineTo(pc.x + cw / 2, pc.y); g.fill();
    g.shadowBlur = 0;
    g.fillStyle = '#ffe14d'; g.fillRect(pc.x - cw * 0.42, pc.y - ch * 0.35, cw * 0.14, ch * 0.2); g.fillRect(pc.x + cw * 0.28, pc.y - ch * 0.35, cw * 0.14, ch * 0.2);
    // artifacts from a damaged GPU
    if (this.opts.glitch && Math.random() < 0.35) {
      for (let i = 0; i < 6; i++) { g.fillStyle = `hsl(${Math.random() * 360},100%,50%)`; g.fillRect(Math.random() * W, Math.random() * H, Math.random() * W * 0.3, 3 + Math.random() * 8); }
    }
    // HUD
    const fs = Math.max(12, Math.round(W / 34));
    g.font = `bold ${fs}px monospace`; g.textAlign = 'left';
    const fpsNow = Math.round(targetFps);
    g.fillStyle = fpsNow >= 60 ? '#4be08a' : fpsNow >= 30 ? '#ffc23f' : '#ff5d5d';
    g.fillText(`${fpsNow} FPS`, fs * 0.6, fs * 1.4);
    g.fillStyle = '#fff'; g.textAlign = 'right';
    g.fillText(`${Math.round(this.score)}`, W - fs * 0.6, fs * 1.4);
    if (over) {
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `bold ${fs * 2}px sans-serif`;
      g.fillText('CRASHED!', W / 2, H / 2);
      g.font = `${fs}px sans-serif`; g.fillText(`Score ${Math.round(this.score)} · avg ${this.avgFps()} FPS`, W / 2, H / 2 + fs * 1.8);
    }
  }
}
