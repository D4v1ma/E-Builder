// The phone you just built, running E-OS Mobile: real test apps for the client checklist.
import { h } from '../ui/ui.js';
import { sfx, tone } from '../core/audio.js';
import { NeonDrift } from './neondrift.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class PhoneOS {
  /** ctx: { sel, stats, cam, port, speaker, sealed, tests, accent } */
  constructor(ctx) { this.c = ctx; this.session = 0; }

  run() {
    return new Promise((resolve) => {
      this.resolve = resolve;
      this.screen = h('div', { class: 'ph-screen' });
      this.wrap = h('div', { class: 'os-wrap phone-os' },
        h('div', { class: `ph-body ${this.c.sel.frame.size === 'L' ? 'big' : ''}` }, h('i', { class: 'ph-punch' }), this.screen),
        h('div', { class: 'os-side' }, h('button', { class: 'btn small danger', onClick: () => this.off() }, '⏻ Power off')));
      document.body.append(this.wrap);
      this.home();
    });
  }

  off() {
    if (!this.wrap) return;
    this.session++;
    if (this.game) { this.game.stop(); this.game = null; }
    this.wrap.remove(); this.wrap = null;
    this.resolve();
  }

  set(el, bg = '') { this.screen.className = 'ph-screen ' + bg; this.screen.innerHTML = ''; this.screen.append(el); }

  home() {
    this.session++;
    if (this.game) { this.game.stop(); this.game = null; }
    const { stats, sel } = this.c;
    const apps = [['bench', '📊', 'E-Bench'], ['camera', '📷', 'Camera'], ['speaker', '🔊', 'Speaker'], ['battery', '🔋', 'Battery'], ['gameApp', '🏎', 'Neon Drift'], ['report', '📋', 'Report']];
    const t = new Date();
    this.set(h('div', { class: 'ph-home', style: { background: `linear-gradient(160deg,#16263a,${this.c.accent})` } },
      h('div', { class: 'ph-status' }, h('span', {}, `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`), h('span', {}, `${sel.board.modem} ▮▮▮  ${this.c.port ? '⚡' : ''}${Math.min(100, Math.round(stats.hours * 6))}%`)),
      h('div', { class: 'ph-clock' }, `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`),
      h('div', { class: 'ph-apps' }, apps.map(([id, ic, l]) => h('button', { class: 'ph-app', onClick: () => { sfx.ui(); this[id](); } }, h('span', {}, ic), h('small', {}, l)))),
      h('div', { class: 'ph-bar' })));
  }

  page(title, body) {
    this.set(h('div', { class: 'ph-page' }, h('div', { class: 'ph-top' }, h('button', { onClick: () => this.home() }, '‹'), h('b', {}, title)), h('div', { class: 'ph-body-in' }, body)), 'light');
  }

  async bench() {
    const tok = ++this.session;
    const n = h('div', { class: 'big-score' }, '0');
    const st = h('small', {}, 'Running CPU · GPU · memory tests…');
    this.page('E-Bench', h('div', { class: 'app-pad center' }, n, st));
    const s = this.c.stats.score;
    for (let i = 0; i <= 30; i++) { if (tok !== this.session) return; n.textContent = Math.round(s * i / 30).toLocaleString(); await sleep(70); }
    this.c.tests.bench = s;
    st.textContent = `Done · CPU ${this.c.sel.board.perf} · display ${this.c.sel.display.hz} Hz`;
    sfx.success();
  }

  camera() {
    const { cam, sel } = this.c;
    if (!cam) { this.page('Camera', h('div', { class: 'app-pad center' }, h('p', { class: 'os-diag' }, '⚠ Camera failed to start.'), h('small', {}, 'Is the camera flex connected?'))); sfx.error(); return; }
    const cv = h('canvas', { class: 'ph-cam' });
    const info = h('small', {}, `${sel.camera.mp} MP · ${sel.camera.lenses} lens${sel.camera.lenses > 1 ? 'es' : ''}`);
    let zoom = 1;
    const zooms = sel.camera.lenses === 3 ? [0.5, 1, 5] : sel.camera.lenses === 2 ? [0.5, 1] : [1];
    this.page('Camera', h('div', { class: 'ph-cam-wrap' }, cv,
      h('div', { class: 'seg' }, zooms.map((z) => h('button', { class: `seg-b ${z === 1 ? 'on' : ''}`, onClick: (e) => { zoom = z; e.target.parentNode.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.target)); draw(); } }, `${z}×`))),
      h('button', { class: 'shutter', onClick: () => { sfx.click(); cv.classList.remove('flash'); void cv.offsetWidth; cv.classList.add('flash'); this.c.tests.camera = true; info.textContent = `Photo saved · quality ${sel.camera.camScore >= 150 ? 'excellent' : sel.camera.camScore >= 100 ? 'good' : 'ok'}`; } }), info));
    const draw = () => {
      const r = cv.getBoundingClientRect(); cv.width = r.width; cv.height = r.height;
      const g = cv.getContext('2d'), W = cv.width, H = cv.height;
      const s = zoom === 0.5 ? 0.6 : zoom;
      const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#2b5f9e'); sky.addColorStop(0.6, '#f3b37a'); sky.addColorStop(1, '#3d2a3a');
      g.fillStyle = sky; g.fillRect(0, 0, W, H);
      g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(W / 2, H * 0.55, 22 * s, 0, 7); g.fill();
      for (let l = 0; l < 3; l++) {
        g.fillStyle = ['#4a3550', '#33263d', '#1d1726'][l]; g.beginPath(); g.moveTo(0, H);
        for (let x = 0; x <= W; x += 8) g.lineTo(x, H * (0.6 + l * 0.1) - Math.sin((x - W / 2) / (60 * s) + l * 2) * 26 * s);
        g.lineTo(W, H); g.fill();
      }
      if (sel.camera.camScore < 100) { g.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < 600; i++) g.fillRect(Math.random() * W, Math.random() * H, 1, 1); }
    };
    requestAnimationFrame(draw);
  }

  async speaker() {
    const { speaker, sel } = this.c;
    const tok = ++this.session;
    const st = h('p', {}, '');
    this.page('Speaker test', h('div', { class: 'app-pad center' }, h('div', { class: 'big-ico' }, '🔊'), st));
    if (!speaker) { st.textContent = 'No sound… is a speaker installed?'; sfx.error(); return; }
    const chans = sel.speaker.stereo ? ['Left', 'Right'] : ['Mono'];
    for (const c of chans) {
      if (tok !== this.session) return;
      st.textContent = `Playing tone · ${c}`;
      tone && tone(c === 'Right' ? 660 : 440, 0.35);
      await sleep(700);
    }
    this.c.tests.speaker = true;
    st.textContent = sel.speaker.stereo ? 'Stereo ✔ both channels OK' : 'Mono speaker OK';
  }

  battery() {
    const { stats, port, sel } = this.c;
    this.c.tests.battery = true;
    this.page('Battery', h('div', { class: 'app-pad' },
      row('Capacity', `${sel.battery.mah} mAh`), row('Screen-on estimate', `${stats.hours} h`, stats.hours >= 10 ? 'ok' : ''),
      row('Charger', port ? `${sel.port.watts} W — charging ✔` : 'Not charging ✖ (port flex?)', port ? 'ok' : 'bad'),
      row('Display', `${sel.display.panel} · ${sel.display.hz} Hz`), row('Health', '100 %', 'ok')));
  }

  gameApp() {
    const { sel } = this.c;
    const cv = h('canvas', { class: 'game-cv ph-game' });
    const info = h('small', {}, '');
    const play = h('button', { class: 'btn primary small', onClick: () => start() }, '▶ Play');
    this.page('Neon Drift', h('div', { class: 'game' }, cv, info, play));
    const raw = Math.round(sel.board.perf * 0.45);
    const f = Math.min(sel.display.hz, raw);
    info.textContent = `~${f} FPS ${raw > sel.display.hz ? `(capped by the ${sel.display.hz} Hz display)` : ''}`;
    const start = () => {
      const r = cv.getBoundingClientRect(); cv.width = r.width; cv.height = r.height;
      play.disabled = true;
      this.game = new NeonDrift(cv, {
        fps: () => f * (0.93 + Math.random() * 0.1), glitch: false,
        onEnd: (score, avg) => {
          this.c.tests.gameFps = Math.max(this.c.tests.gameFps || 0, avg);
          this.c.tests.gameBest = Math.max(this.c.tests.gameBest || 0, score);
          this.c.onGame && this.c.onGame(score);
          play.disabled = false; play.textContent = '↻ Again';
          info.textContent = `Score ${score} · ${avg} FPS`;
        },
      });
      this.game.start();
    };
  }

  report() {
    const t = this.c.tests;
    this.page('Report', h('div', { class: 'app-pad' },
      row('Booted', 'yes', 'ok'), row('E-Bench', t.bench ? t.bench.toLocaleString() : 'not run', t.bench ? 'ok' : ''),
      row('Camera', t.camera ? 'photo taken ✔' : this.c.cam ? 'not tested' : 'FAILED', t.camera ? 'ok' : this.c.cam ? '' : 'bad'),
      row('Speaker', t.speaker ? 'OK' : 'not tested', t.speaker ? 'ok' : ''), row('Neon Drift', t.gameFps ? `${t.gameFps} FPS` : 'not played'),
      row('Sealed', this.c.sealed ? 'yes' : 'NO — back cover missing', this.c.sealed ? 'ok' : 'bad')));
  }
}

function row(k, v, cls = '') { return h('div', { class: `b-row ${cls}` }, h('span', {}, k), h('b', {}, v)); }
