// E-Builder entry point: menus, settings, mode routing.
import './style.css';
import { Stage, detectQuality } from './core/stage.js';
import * as Save from './core/save.js';
import { setSound, buzz } from './core/audio.js';
import { h, clearUI, mount, modal, money } from './ui/ui.js';
import { JOBS, FREE_BUILD } from './data/jobs.js';
import { openPcShop, PcMode } from './modes/pc.js';
import { partById } from './data/pcParts.js';
import { openPhoneShop, PhoneMode } from './modes/phone.js';
import { phonePartById } from './data/phoneParts.js';
import { CircuitMode, MISSIONS } from './modes/circuit.js';
import { showcase } from './modes/showcase.js';

const PLATFORM = window.EBUILDER_PLATFORM || (/Android/i.test(navigator.userAgent) ? 'android' : 'web');

class App {
  constructor() {
    this.save = Save.load();
    if (!this.save.settings.quality) this.save.settings.quality = detectQuality();
    setSound(this.save.settings.sound);
    this.stage = new Stage(document.getElementById('gl'), this.save.settings.quality);
    this.mode = null;
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.mode) this.mode.exitPrompt?.(); });
    document.addEventListener('backbutton', () => (this.mode ? this.mode.exitPrompt?.() : null));
    window.ebuilderBack = () => { if (this.mode) { this.mode.exitPrompt?.(); return true; } if (document.querySelector('.modal-wrap')) return true; if (this.screen !== 'home') { this.home(); return true; } return false; };
  }

  persist() { Save.save(); }

  shake() {
    const el = document.getElementById('app');
    el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
  }

  resetScene() {
    if (this.mode && this.mode.dispose) this.mode.dispose();
    this.mode = null;
    this.stage.clearWorld();
    this.stage.setMatVisible(true);
  }

  startMode(mode) {
    this.resetScene();
    this.mode = mode;
    this.screen = 'build';
    mode.start();
  }

  home() {
    this.resetScene();
    this.screen = 'home';
    showcase(this.stage);
    clearUI();
    const s = this.save;
    mount(h('div', { class: 'menu' },
      h('div', { class: 'logo' }, h('span', { class: 'logo-e' }, 'E'), h('span', {}, '-BUILDER')),
      h('div', { class: 'tagline' }, 'PC · Phone · Electronics workshop simulator'),
      h('div', { class: 'stats' },
        h('div', {}, h('small', {}, 'Wallet'), h('b', {}, money(s.money))),
        h('div', {}, h('small', {}, 'Reputation'), h('b', {}, '★ ' + s.rep)),
        h('div', {}, h('small', {}, 'Builds'), h('b', {}, s.builds))),
      h('div', { class: 'mode-grid' },
        modeCard('🖥', 'PC Workshop', 'Assemble gaming rigs and workstations, wire them up and run the benchmark.', () => this.jobs('pc')),
        modeCard('📱', 'Phone Lab', 'Build smartphones from frame to back glass and boot them up.', () => this.jobs('phone')),
        modeCard('🔌', 'Electronics Bench', 'Wire LEDs, motors and buzzers on a module board with a live circuit simulator.', () => this.circuits()),
      ),
      h('div', { class: 'menu-row' },
        h('button', { class: 'btn', onClick: () => this.settings() }, '⚙ Settings'),
        h('button', { class: 'btn', onClick: () => this.about() }, 'ℹ How to play')),
      h('div', { class: 'ver' }, `v1.0 · ${PLATFORM}`),
    ));
  }

  jobs(kind) {
    this.screen = 'jobs';
    clearUI();
    const list = JOBS.filter((j) => j.mode === kind);
    const open = kind === 'pc' ? openPcShop : openPhoneShop;
    mount(h('div', { class: 'panel-screen' },
      h('div', { class: 'shop-top' },
        h('button', { class: 'icon-btn', onClick: () => this.home() }, '‹'),
        h('div', { class: 'title' }, h('b', {}, kind === 'pc' ? 'PC Workshop' : 'Phone Lab'), h('span', {}, 'Choose a contract')),
        h('div', { class: 'budget' }, money(this.save.money))),
      h('div', { class: 'job-list' },
        [...list, FREE_BUILD].map((j) => h('button', { class: 'job', onClick: () => open(this, j) },
          h('div', { class: 'job-head' }, h('b', {}, j.title), this.save.completed[j.id] ? h('span', { class: 'badge' }, '✔ done') : null),
          h('div', { class: 'job-client' }, j.client),
          h('p', {}, j.brief),
          j.reqs.length ? h('div', { class: 'reqs' }, j.reqs.map((r) => h('span', {}, r))) : null,
          h('div', { class: 'job-foot' }, j.budget === Infinity ? h('span', {}, 'Sandbox · all parts free') : [h('span', {}, `Budget ${money(j.budget)}`), h('span', { class: 'fee' }, `Fee ${money(j.fee)}`)]),
        ))),
    ));
  }

  circuits() {
    this.screen = 'jobs';
    clearUI();
    mount(h('div', { class: 'panel-screen' },
      h('div', { class: 'shop-top' },
        h('button', { class: 'icon-btn', onClick: () => this.home() }, '‹'),
        h('div', { class: 'title' }, h('b', {}, 'Electronics Bench'), h('span', {}, 'Pick a project')),
        h('div', { class: 'budget' }, money(this.save.money))),
      h('div', { class: 'job-list' }, MISSIONS.map((m) => h('button', { class: 'job', onClick: () => this.startMode(new CircuitMode(this, m)) },
        h('div', { class: 'job-head' }, h('b', {}, m.title), this.save.completed[m.id] ? h('span', { class: 'badge' }, '✔ done') : null),
        h('p', {}, m.brief),
        m.reward ? h('div', { class: 'job-foot' }, h('span', { class: 'fee' }, `Reward ${money(m.reward)}`)) : h('div', { class: 'job-foot' }, h('span', {}, 'Sandbox')),
      ))),
    ));
  }

  settings() {
    const s = this.save.settings;
    const body = h('div', { class: 'settings' },
      h('label', {}, 'Graphics quality'),
      h('div', { class: 'seg' }, ['low', 'medium', 'high'].map((q) => h('button', { class: `seg-b ${s.quality === q ? 'on' : ''}`, onClick: (e) => {
        s.quality = q; this.stage.applyQuality(q); this.persist();
        e.target.parentNode.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.target));
      } }, q[0].toUpperCase() + q.slice(1)))),
      h('small', { class: 'muted' }, 'Low: no shadows, 1× resolution (older phones). High: soft shadows + bloom glow.'),
      h('label', {}, 'Sound'),
      h('div', { class: 'seg' }, [['On', true], ['Off', false]].map(([l, v]) => h('button', { class: `seg-b ${s.sound === v ? 'on' : ''}`, onClick: (e) => {
        s.sound = v; setSound(v); this.persist();
        e.target.parentNode.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.target));
      } }, l))),
      h('label', {}, 'Progress'),
      h('button', { class: 'btn danger small', onClick: async () => {
        const ok = await modal('Reset progress?', 'Wallet, reputation and completed jobs will be cleared.', [{ label: 'Cancel', value: false }, { label: 'Reset', value: true, kind: 'danger' }]);
        if (ok) { Save.reset(); this.save = Save.get(); this.save.settings.quality = this.stage.qualityName; this.persist(); this.home(); }
      } }, 'Reset save'),
    );
    modal('Settings', body, [{ label: 'Done', kind: 'primary' }]).then(() => this.home());
  }

  about() {
    modal('How to play', `
      <p><b>Camera:</b> drag to orbit, pinch / scroll to zoom, two-finger drag (or right-drag) to pan.</p>
      <p><b>Building:</b> tap a part in the tray at the bottom. Valid places glow blue — tap one to install it.
      Yellow dots are <b>screws</b>, green dots are <b>tasks</b> (socket lever, thermal paste, connectors…),
      orange dots are <b>cables</b> to plug in. Tap a placed part to inspect or remove it.</p>
      <p><b>Power:</b> when the checklist is done press <b>POWER</b>. Mistakes show up just like in real life —
      missing cables, no thermal paste, wrong RAM slots, weak PSUs…</p>
      <p><b>Electronics:</b> pick a component, then tap two holes on the board to place it. Tap switches to toggle them and
      use the multimeter to measure voltage and current. Too much current burns LEDs — use resistors!</p>
      <p>Complete client jobs to earn money and reputation.</p>`, [{ label: 'Got it', kind: 'primary' }]);
  }
}

function modeCard(icon, title, text, fn) {
  return h('button', { class: 'mode-card', onClick: fn }, h('div', { class: 'mc-icon' }, icon), h('b', {}, title), h('span', {}, text));
}

const app = new App();
window.ebuilder = app;
window.ebuilderPause = (p) => { app.stage.setPaused(p); if (p) buzz(false); };
document.addEventListener('visibilitychange', () => window.ebuilderPause(document.hidden));
// Developer hooks (used by automated screenshot tests).
app.dev = {
  pc(ids, job = FREE_BUILD) {
    const sel = {};
    ids.map(partById).forEach((p) => (sel[p.cat] = p));
    const m = new PcMode(app, { job, selection: sel, title: 'PC Workshop' });
    app.startMode(m);
    return m;
  },
  circuit(i = 0) {
    const m = new CircuitMode(app, MISSIONS[i]);
    app.startMode(m);
    return m;
  },
  phone(ids, job = FREE_BUILD) {
    const sel = {};
    ids.map(phonePartById).forEach((p) => (sel[p.cat] = p));
    const m = new PhoneMode(app, { job, selection: sel, title: 'Phone Lab' });
    app.startMode(m);
    return m;
  },
};
app.home();
if (app.save.settings.tutorial) {
  app.save.settings.tutorial = false; app.persist();
  setTimeout(() => app.about(), 600);
}
