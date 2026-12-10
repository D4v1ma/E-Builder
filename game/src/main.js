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
import { levelProgress, level, ACHIEVEMENTS, LEVEL_NAMES } from './core/progress.js';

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
      (() => { const lp = levelProgress(); return h('button', { class: 'xpbar', onClick: () => this.profile() },
        h('span', { class: 'lvl' }, `Lv ${lp.level}`), h('span', { class: 'lvl-name' }, lp.name),
        h('div', { class: 'xp-track' }, h('i', { style: { width: `${Math.round(lp.pct * 100)}%` } })),
        h('small', {}, `${lp.into}/${lp.need} XP · 🏆 ${Object.keys(s.ach || {}).length}/${Object.keys(ACHIEVEMENTS).length}`)); })(),
      h('div', { class: 'mode-grid' },
        modeCard('🖥', 'PC Workshop', 'Build & repair PCs, then really test them: BIOS, OS install, benchmarks, stress tests & games.', () => this.jobs('pc')),
        modeCard('📱', 'Phone Lab', 'Build smartphones from frame to back glass, boot them and test camera, speakers & games.', () => this.jobs('phone')),
        modeCard('🔌', 'Electronics Bench', 'Wire LEDs, transistors, 555 timers, sensors and motors with a live circuit simulator.', () => this.circuits()),
      ),
      h('div', { class: 'menu-row' },
        h('button', { class: 'btn', onClick: () => this.profile() }, '🏆 Profile'),
        h('button', { class: 'btn', onClick: () => this.settings() }, '⚙ Settings'),
        h('button', { class: 'btn', onClick: () => this.about() }, 'ℹ How to play')),
      h('div', { class: 'ver' }, `v2.0 · ${PLATFORM}`),
    ));
  }

  jobs(kind) {
    this.screen = 'jobs';
    clearUI();
    const lv = level();
    const list = JOBS.filter((j) => j.mode === kind);
    const open = kind === 'pc' ? openPcShop : openPhoneShop;
    const card = (j) => {
      const locked = (j.lvl || 1) > lv;
      const st = this.save.completed[j.id];
      return h('button', { class: `job ${j.repair ? 'repair' : ''} ${locked ? 'locked' : ''}`, onClick: () => (locked ? modal('Locked', `Reach workshop level ${j.lvl} to take this contract. Earn XP by finishing jobs and unlocking achievements.`, [{ label: 'OK' }]) : open(this, j)) },
        h('div', { class: 'job-head' }, h('b', {}, (locked ? '🔒 ' : '') + j.title), st ? h('span', { class: 'badge' }, typeof st === 'number' ? '★'.repeat(st) : '✔ done') : null),
        h('div', { class: 'job-client' }, j.client),
        h('p', {}, j.brief),
        j.reqs.length ? h('div', { class: 'reqs' }, j.reqs.map((r) => h('span', {}, r))) : null,
        h('div', { class: 'job-foot' }, j.budget === Infinity ? h('span', {}, 'Sandbox · all parts free') : j.repair ? [h('span', {}, 'Spare parts from your wallet'), h('span', { class: 'fee' }, `Fee ${money(j.fee)}`)] : [h('span', {}, `Budget ${money(j.budget)}`), h('span', { class: 'fee' }, `Fee ${money(j.fee)}`)], locked ? h('span', { class: 'lock' }, `Level ${j.lvl}`) : null),
      );
    };
    const builds = list.filter((j) => !j.repair), repairs = list.filter((j) => j.repair);
    mount(h('div', { class: 'panel-screen' },
      h('div', { class: 'shop-top' },
        h('button', { class: 'icon-btn', onClick: () => this.home() }, '‹'),
        h('div', { class: 'title' }, h('b', {}, kind === 'pc' ? 'PC Workshop' : 'Phone Lab'), h('span', {}, `Choose a contract · Level ${lv}`)),
        h('div', { class: 'budget' }, money(this.save.money))),
      h('div', { class: 'job-list' },
        h('div', { class: 'job-sec' }, 'Build contracts'),
        [...builds, FREE_BUILD].map(card),
        repairs.length ? h('div', { class: 'job-sec' }, '🧰 Repair shop') : null,
        repairs.map(card)),
    ));
  }

  profile() {
    this.screen = 'jobs';
    clearUI();
    const s = this.save, lp = levelProgress();
    mount(h('div', { class: 'panel-screen' },
      h('div', { class: 'shop-top' },
        h('button', { class: 'icon-btn', onClick: () => this.home() }, '‹'),
        h('div', { class: 'title' }, h('b', {}, 'Workshop profile'), h('span', {}, `${lp.name} · Level ${lp.level}`)),
        h('div', { class: 'budget' }, money(s.money))),
      h('div', { class: 'job-list' },
        h('div', { class: 'profile-card' },
          h('div', { class: 'big-lvl' }, lp.level), h('div', {}, h('b', {}, lp.name), h('div', { class: 'xp-track' }, h('i', { style: { width: `${Math.round(lp.pct * 100)}%` } })), h('small', {}, `${s.xp || 0} XP total · next level in ${lp.need - lp.into} XP`)),
        ),
        h('div', { class: 'levels' }, LEVEL_NAMES.map((n, i) => h('span', { class: i < lp.level ? 'on' : '' }, `${i + 1}. ${n}`))),
        h('div', { class: 'job-sec' }, `Achievements ${Object.keys(s.ach || {}).length}/${Object.keys(ACHIEVEMENTS).length}`),
        h('div', { class: 'ach-grid' }, Object.entries(ACHIEVEMENTS).map(([id, [t, d]]) => h('div', { class: `ach ${s.ach && s.ach[id] ? 'on' : ''}` }, h('b', {}, (s.ach && s.ach[id] ? '🏆 ' : '🔒 ') + t), h('small', {}, d)))),
        h('div', { class: 'job-sec' }, 'Stats'),
        h('div', { class: 'reqs' }, h('span', {}, `Builds delivered: ${s.builds}`), h('span', {}, `Reputation ★ ${s.rep}`), h('span', {}, `Static zaps: ${(s.stats && s.stats.zaps) || 0}`), h('span', {}, `Jobs done: ${Object.keys(s.completed).length}`)),
      ),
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
      Pick tools from the <b>tool belt</b>: 🪛 for yellow screws, 🧴 thermal paste, 🎗 cable ties, 💨 air duster, 🧽 alcohol wipe, 📟 multimeter.
      Green dots are tasks, orange dots are cables. <b>Wear the ESD strap</b> 🔗 or static may silently kill chips!
      Tap a placed part to inspect, measure, remove or replace it.</p>
      <p><b>Testing:</b> press <b>POWER</b> to boot the machine for real. Press DEL for the BIOS (XMP, overclocking, fan curves),
      install E-OS from the USB stick, then run <b>E-Mark</b>, the <b>Stress Test</b> and the <b>Neon Drift</b> game — it runs at
      your build's actual frame rate. Clients check the results when you <b>Deliver</b>.</p>
      <p><b>Repairs:</b> broken PCs come in with a symptom. Read the debug LEDs, measure parts, test RAM sticks one at a time…</p>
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
  jobs: JOBS,
  open(job) { (job.mode === 'pc' ? openPcShop : openPhoneShop)(app, job); return app.mode; },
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
