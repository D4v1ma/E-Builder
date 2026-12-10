// E-OS: the "computer" you just built, shown full-screen on its monitor.
// POST → (BIOS) → OS installer → desktop with real test apps.
import { h, toast } from '../ui/ui.js';
import { sfx } from '../core/audio.js';
import { operatingPoint, fps, scores, post, stability, bootDrive, siliconLimits, stockRam, RES, QUALITY } from '../sim/pcperf.js';
import { NeonDrift } from './neondrift.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class PcOS {
  constructor(mode) {
    this.mode = mode;
    this.session = 0;
  }

  /** Power on. Resolves when the machine is shut down (or crashes off). */
  run() {
    return new Promise((resolve) => {
      this.resolve = resolve;
      this.wrap = h('div', { class: 'os-wrap' },
        h('div', { class: 'monitor' },
          this.screen = h('div', { class: 'os-screen' }),
          h('div', { class: 'monitor-chin' }, h('span', {}, 'E-VIEW 27"'), h('i', { class: 'led' }))),
        h('div', { class: 'os-side' },
          h('button', { class: 'btn small danger', title: 'Hold the power button (force off)', onClick: () => this.powerOff('Forced power off') }, '⏻ Force off')),
      );
      document.body.append(this.wrap);
      this.boot();
    });
  }

  alive(token) { return token === this.session && this.wrap; }

  powerOff(reason = 'Shut down') {
    if (!this.wrap) return;
    this.session++;
    if (this.game) { this.game.stop(); this.game = null; }
    clearInterval(this.ticker);
    this.wrap.remove();
    this.wrap = null;
    this.resolve({ reason });
  }

  set(content, cls = '') {
    this.screen.className = 'os-screen ' + cls;
    this.screen.innerHTML = '';
    this.screen.append(content);
  }

  // ---------------- POST ----------------
  async boot() {
    const token = ++this.session;
    const m = this.mode;
    const hw = m.hwState();
    const p = post(hw);
    m.onPowerState('on', p);
    if (!p.power) {
      this.set(h('div', { class: 'os-off' }, h('p', {}, '(the screen stays black)'), h('div', { class: 'os-diag' }, p.message),
        h('button', { class: 'btn small', onClick: () => this.powerOff('No power') }, 'Turn off')), 'black');
      sfx.error();
      return;
    }
    if (!p.display) {
      if (p.beeps) for (let i = 0; i < p.beeps; i++) setTimeout(() => sfx.post(), i * 450);
      this.set(h('div', { class: 'os-off' }, h('p', {}, 'NO SIGNAL'), h('div', { class: 'os-led' }, `Motherboard debug LED: ${p.led || '—'}  ·  Q-code ${p.code}`),
        h('div', { class: 'os-diag' }, p.message), h('button', { class: 'btn small', onClick: () => this.powerOff('No display') }, 'Turn off')), 'black');
      if (p.hot) m.onPowerState('off');
      sfx.error();
      return;
    }
    m.tests.posted = true;
    sfx.post();
    const s = hw.sel;
    const op = operatingPoint(hw, 0.1);
    const lines = [
      'E-BIOS v3.10  (C) E-Builder Megatrends',
      '',
      `CPU : ${s.cpu.name} @ ${op.clock.toFixed(2)} GHz (${s.cpu.cores} cores)`,
      `RAM : ${s.ram.size * hw.ramSlots.length / s.ram.sticks} GB ${s.ram.type}-${op.ramSpeed} ${op.dual ? 'Dual' : 'Single'} channel`,
      `GPU : ${hw.gpu.installed ? s.gpu.name + ' ' + s.gpu.vram + ' GB' : 'Integrated graphics'}`,
      ...hw.storage.map((d) => `DISK: ${d.name}`),
      hw.usb ? 'USB : E-OS Installer' : '',
    ];
    const log = h('pre', { class: 'post-log' });
    const del = h('button', { class: 'btn small primary', onClick: () => { this.inBios = true; this.bios(); } }, 'DEL — Enter BIOS setup');
    this.set(h('div', { class: 'post' }, h('div', { class: 'post-logo' }, 'E-BIOS'), log, del), 'post-bg');
    this.inBios = false;
    for (const l of lines) { if (!this.alive(token) || this.inBios) return; log.textContent += l + '\n'; await sleep(220); }
    await sleep(1600);
    if (!this.alive(token) || this.inBios) return;
    this.startOS();
  }

  // ---------------- BIOS ----------------
  bios(tab = 'main') {
    this.session++;
    const m = this.mode, b = m.bios, hw = m.hwState(), s = hw.sel;
    const op = operatingPoint(hw, 0.1);
    const canOC = s.cpu.unlocked && s.mobo.oc;
    const tabs = [['main', 'Main'], ['tweak', 'Ai Tweaker'], ['monitor', 'Monitor'], ['boot', 'Boot']];
    const row = (k, v) => h('div', { class: 'b-row' }, h('span', {}, k), h('b', {}, v));
    let body;
    if (tab === 'main') {
      body = [row('Processor', s.cpu.name), row('CPU speed', `${op.clock.toFixed(2)} GHz`), row('Memory', `${s.ram.size * hw.ramSlots.length / s.ram.sticks} GB ${s.ram.type}`),
        row('Memory speed', `${op.ramSpeed} MT/s ${b.xmp ? '(XMP)' : '(JEDEC default)'}`), row('Slots used', hw.ramSlots.map((i) => ['A1', 'A2', 'B1', 'B2'][i]).join(', ') || '—'),
        row('Graphics', hw.gpu.installed ? s.gpu.name : 'iGPU'), row('BIOS date', '12/10/2026')];
    } else if (tab === 'tweak') {
      const slider = (label, key, max, step, enabled, note) => {
        const val = h('b', {}, `+${b[key]} MHz`);
        const inp = h('input', { type: 'range', min: 0, max, step, value: b[key], disabled: enabled ? null : true });
        inp.addEventListener('input', () => { b[key] = +inp.value; val.textContent = `+${b[key]} MHz`; });
        return h('div', { class: 'b-ctl' }, h('div', { class: 'b-row' }, h('span', {}, label), val), inp, note ? h('small', {}, note) : null);
      };
      const seg = (label, key, opts) => h('div', { class: 'b-ctl' }, h('span', {}, label), h('div', { class: 'seg' }, opts.map(([v, l]) => h('button', { class: `seg-b ${b[key] === v ? 'on' : ''}`, onClick: () => { b[key] = v; sfx.click(); this.bios('tweak'); } }, l))));
      body = [
        seg(`XMP memory profile (${s.ram.speed} MT/s)`, 'xmp', [[false, 'Disabled'], [true, 'Profile 1']]),
        slider('CPU core overclock', 'cpuOC', 800, 50, canOC, canOC ? 'Higher clocks = more FPS, heat and power. Too far = crashes.' : (!s.cpu.unlocked ? 'This CPU is multiplier-locked.' : 'This chipset does not support CPU overclocking.')),
        hw.gpu.installed ? slider('GPU core overclock', 'gpuOC', 300, 10, true, 'Applied by the E-OS GPU driver.') : null,
        seg('Fan curve', 'fan', [['silent', 'Silent'], ['balanced', 'Balanced'], ['performance', 'Performance']]),
        h('button', { class: 'btn small', onClick: () => { b.xmp = false; b.cpuOC = 0; b.gpuOC = 0; b.fan = 'balanced'; sfx.click(); this.bios('tweak'); } }, 'Load optimized defaults'),
      ];
    } else if (tab === 'monitor') {
      body = [row('CPU temperature', `${Math.round(op.cpuT)} °C`), row('Motherboard', `${Math.round(op.caseT)} °C`), row('CPU fan', `${op.fanRpm} RPM`),
        row('+12V', '12.096 V'), row('+5V', '5.040 V'), row('+3.3V', '3.312 V'), row('Vcore', `${(1.2 + b.cpuOC / 2000).toFixed(3)} V`)];
    } else {
      body = [row('Boot option #1', hw.usb ? 'UEFI: E-OS Installer (USB)' : (bootDrive(hw)?.name || '—')),
        ...hw.storage.map((d, i) => row(`Boot option #${i + 2}`, d.name)), row('Fast boot', 'Enabled')];
    }
    this.set(h('div', { class: 'bios' },
      h('div', { class: 'bios-top' }, h('b', {}, 'E-BIOS UTILITY'), h('span', {}, 'Advanced mode')),
      h('div', { class: 'bios-tabs' }, tabs.map(([id, l]) => h('button', { class: tab === id ? 'on' : '', onClick: () => this.bios(id) }, l))),
      h('div', { class: 'bios-body' }, body),
      h('div', { class: 'bios-foot' }, h('button', { class: 'btn small primary', onClick: () => { m.tests.bios = true; sfx.post(); toast('Settings saved. Rebooting…', 'ok', 1400); this.inBios = false; setTimeout(() => this.wrap && this.boot(), 600); } }, 'F10 Save & Exit')),
    ), 'bios-bg');
  }

  // ---------------- OS / installer ----------------
  async startOS() {
    const token = ++this.session;
    const m = this.mode, hw = m.hwState();
    const drive = hw.storage.find((d) => d.uid === m.osDrive);
    if (!drive) {
      if (!hw.usb) {
        this.set(h('div', { class: 'os-off' }, h('pre', {}, 'Reboot and Select proper Boot device\nor Insert Boot Media in selected Boot device and press a key_'),
          h('div', { class: 'os-diag' }, hw.storage.length ? 'The drive is empty. Plug the E-OS USB installer into the rear I/O to install an operating system.' : 'No storage drive installed.'),
          h('button', { class: 'btn small', onClick: () => this.powerOff('No OS') }, 'Turn off')), 'black');
        return;
      }
      return this.installer();
    }
    const bootTime = drive.kind === 'hdd' ? 4200 : drive.kind === 'sata' ? 1600 : 900;
    this.set(h('div', { class: 'os-loading' }, h('div', { class: 'eos-logo' }, 'E'), h('div', { class: 'spinner' }), h('small', {}, drive.kind === 'hdd' ? 'Starting E-OS… (hard drives are slow)' : 'Starting E-OS…')), 'boot-bg');
    await sleep(bootTime);
    if (!this.alive(token)) return;
    m.tests.booted = true;
    m.tests.bootTime = bootTime;
    m.onOsEvent('booted');
    this.desktop();
  }

  installer() {
    const m = this.mode, hw = m.hwState();
    const choose = hw.storage.map((d) => h('button', { class: 'inst-drive', onClick: () => this.install(d) }, h('b', {}, d.name), h('span', {}, `${d.size >= 1000 ? d.size / 1000 + ' TB' : d.size + ' GB'} · ${d.read} MB/s`)));
    this.set(h('div', { class: 'installer' },
      h('div', { class: 'eos-logo small' }, 'E'), h('h3', {}, 'E-OS Setup'), h('p', {}, 'Where do you want to install E-OS?'),
      choose.length ? choose : h('p', { class: 'os-diag' }, 'No drives found. Install an SSD or HDD.'),
      h('small', {}, 'Tip: install on your fastest drive.')), 'boot-bg');
  }

  async install(d) {
    const token = ++this.session;
    const bar = h('div', { class: 'bar' }, h('i'));
    const label = h('small', {}, 'Copying files…');
    this.set(h('div', { class: 'installer' }, h('div', { class: 'eos-logo small' }, 'E'), h('h3', {}, `Installing E-OS on ${d.name}`), bar, label), 'boot-bg');
    const secs = Math.max(2.5, Math.min(14, 2 + 2600 / d.read));
    const steps = ['Copying files…', 'Installing features…', 'Installing drivers…', 'Finishing up…'];
    const t0 = performance.now();
    while (performance.now() - t0 < secs * 1000) {
      if (!this.alive(token)) return;
      const k = (performance.now() - t0) / (secs * 1000);
      bar.firstChild.style.width = `${k * 100}%`;
      label.textContent = `${steps[Math.min(3, Math.floor(k * 4))]} ${Math.round(k * 100)}%`;
      await sleep(80);
    }
    this.mode.osDrive = d.uid;
    this.mode.tests.osInstalled = true;
    this.mode.onOsEvent('installed');
    sfx.success();
    toast('E-OS installed! Restarting…', 'ok');
    await sleep(900);
    if (this.alive(token)) this.startOS();
  }

  // ---------------- desktop ----------------
  desktop() {
    this.session++;
    const apps = [
      ['sysinfo', '🧾', 'System Info'], ['emark', '📊', 'E-Mark'], ['stress', '🔥', 'Stress Test'],
      ['game', '🏎', 'Neon Drift'], ['monitor', '🌡', 'HW Monitor'], ['report', '📋', 'Test Report'],
    ];
    const clock = h('span', {}, '12:00');
    const now = () => { const d = new Date(); clock.textContent = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
    now();
    this.win = h('div', { class: 'os-win-area' });
    const desk = h('div', { class: 'desktop' },
      h('div', { class: 'icons' }, apps.map(([id, ic, l]) => h('button', { class: 'd-icon', onClick: () => this.open(id) }, h('span', {}, ic), h('small', {}, l)))),
      this.win,
      h('div', { class: 'taskbar' },
        h('button', { class: 'start', onClick: () => this.shutdownMenu() }, 'E'),
        h('span', { class: 'tb-title' }, 'E-OS'),
        h('span', { class: 'tb-tray' }, this.mode.hwState().sel.mobo.wifi || this.mode.hwState().wifiCard ? '📶 ' : '🔌 ', clock)),
    );
    this.set(desk, 'desk-bg');
  }

  shutdownMenu() {
    this.window('Power', h('div', { class: 'app-pad' },
      h('button', { class: 'btn primary', onClick: async () => { this.set(h('div', { class: 'os-loading' }, h('div', { class: 'spinner' }), h('small', {}, 'Shutting down…')), 'boot-bg'); await sleep(900); this.powerOff('Shut down'); } }, '⏻ Shut down'),
      h('button', { class: 'btn', onClick: () => { this.boot(); } }, '↻ Restart (enter BIOS with DEL)')));
  }

  window(title, body, onClose) {
    if (this.game) { this.game.stop(); this.game = null; }
    clearInterval(this.ticker);
    this.win.innerHTML = '';
    const w = h('div', { class: 'os-window' },
      h('div', { class: 'ow-title' }, h('b', {}, title), h('button', { onClick: () => { if (this.game) { this.game.stop(); this.game = null; } clearInterval(this.ticker); this.session++; w.remove(); onClose && onClose(); } }, '✕')),
      h('div', { class: 'ow-body' }, body));
    this.win.append(w);
    return w;
  }

  open(id) {
    sfx.ui();
    this.session++;
    ({ sysinfo: () => this.sysinfo(), emark: () => this.emark(), stress: () => this.stress(), game: () => this.gameApp(), monitor: () => this.hwmon(), report: () => this.report() })[id]();
  }

  sysinfo() {
    const hw = this.mode.hwState(), s = hw.sel, op = operatingPoint(hw, 0.1);
    const row = (k, v) => h('tr', {}, h('td', {}, k), h('td', {}, v));
    this.window('System Info', h('table', { class: 'info' },
      row('Processor', `${s.cpu.name} · ${s.cpu.cores} cores @ ${op.clock.toFixed(2)} GHz`),
      row('Motherboard', `${s.mobo.name} (${s.mobo.socket})`),
      row('Memory', `${s.ram.size * hw.ramSlots.length / s.ram.sticks} GB ${s.ram.type} @ ${op.ramSpeed} MT/s · ${op.dual ? 'dual' : 'SINGLE'} channel`),
      row('Graphics', hw.gpu.installed ? `${s.gpu.name} · ${s.gpu.vram} GB` : 'Integrated graphics'),
      ...hw.storage.map((d) => row(d.uid === this.mode.osDrive ? 'System drive' : 'Drive', `${d.name} · ${d.read} MB/s`)),
      row('Power supply', `${s.psu.name}`),
      row('Network', s.mobo.wifi || hw.wifiCard ? 'Wi-Fi connected' : 'Ethernet only'),
      row('Cooling', `${s.cooler.name} · fan curve ${this.mode.bios.fan}`),
    ));
  }

  hwmon() {
    const hw = this.mode.hwState();
    const body = h('div', { class: 'hwmon' });
    const draw = () => {
      const op = operatingPoint(hw, 0.08 + Math.random() * 0.05);
      body.innerHTML = '';
      const row = (k, v) => h('div', { class: 'b-row' }, h('span', {}, k), h('b', {}, v));
      body.append(row('CPU package', `${op.cpuT.toFixed(1)} °C`), row('CPU clock', `${(op.clock * (0.7 + Math.random() * 0.1)).toFixed(2)} GHz (idle)`),
        row('GPU', op.gpuOn ? `${op.gpuT.toFixed(1)} °C` : 'n/a'), row('System power', `${op.total} W`), row('CPU fan', `${op.fanRpm} RPM`), row('Noise estimate', `${op.noise} dBA`),
        row('+12V rail', `${(12.05 + Math.random() * 0.05).toFixed(3)} V`));
    };
    draw();
    this.window('HW Monitor (idle)', body);
    this.ticker = setInterval(draw, 900);
  }

  // ---------------- E-Mark benchmark ----------------
  emark() {
    const hw = this.mode.hwState();
    const cv = h('canvas', { class: 'bench-cv' });
    const status = h('div', { class: 'bench-status' }, 'E-Mark measures CPU, GPU and storage performance.');
    const res = h('div', { class: 'bench-res' });
    const run = h('button', { class: 'btn primary small', onClick: () => go() }, '▶ Run E-Mark');
    this.window('E-Mark 2026', h('div', { class: 'bench' }, cv, status, res, run));
    const token = this.session;
    const go = async () => {
      run.disabled = true;
      const sc = scores(hw);
      const crash = stability(hw);
      const g = cv.getContext('2d');
      fitCanvas(cv);
      const W = cv.width, H = cv.height;
      // CPU test: tile renderer
      status.textContent = 'CPU test — rendering…';
      const tiles = 48, per = Math.max(20, 3000 / (sc.op.cpuPerf / 40 + 1));
      g.fillStyle = '#05080d'; g.fillRect(0, 0, W, H);
      for (let i = 0; i < tiles; i++) {
        if (!this.alive(token)) return;
        const tx = (i % 8) * W / 8, ty = Math.floor(i / 8) * H / 6;
        const gr = g.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W / 1.3);
        gr.addColorStop(0, '#ffcf6b'); gr.addColorStop(0.5, '#d2462e'); gr.addColorStop(1, '#1a0b2e');
        g.fillStyle = gr; g.fillRect(tx, ty, W / 8 + 1, H / 6 + 1);
        await sleep(per / 8);
      }
      // GPU test: neon tunnel at simulated FPS
      status.textContent = 'GPU test — 1440p high…';
      const f = fps(hw, '1440p', 'high');
      const t0 = performance.now();
      let last = 0;
      while (performance.now() - t0 < 4500) {
        if (!this.alive(token)) return;
        const now = performance.now();
        if (now - last >= 1000 / f) {
          last = now;
          const t = (now - t0) / 1000;
          g.fillStyle = '#04030a'; g.fillRect(0, 0, W, H);
          for (let r = 0; r < 18; r++) {
            const z = (r / 18 + t * 0.6) % 1;
            g.strokeStyle = `hsla(${(r * 20 + t * 90) % 360},100%,60%,${z})`;
            g.lineWidth = 1 + z * 4;
            const sz = z * z * W;
            g.strokeRect(W / 2 - sz / 2 + Math.sin(t + r) * 20 * z, H / 2 - sz / 3, sz, sz * 0.66);
          }
          if (hw.gpuDamaged && Math.random() < 0.4) { g.fillStyle = '#0f0'; g.fillRect(Math.random() * W, Math.random() * H, W * 0.4, 4); }
          g.fillStyle = f >= 60 ? '#4be08a' : f >= 30 ? '#ffc23f' : '#ff5d5d'; g.font = `bold ${Math.round(W / 22)}px monospace`;
          g.fillText(`${f} FPS`, 12, W / 18);
        }
        if (crash && crash.kind === 'bsod' && now - t0 > 2500) return this.bsod(crash);
        await sleep(4);
      }
      // disk test
      status.textContent = 'Storage test…';
      const d = bootDrive(hw);
      for (let i = 0; i <= 20; i++) {
        if (!this.alive(token)) return;
        g.fillStyle = '#05080d'; g.fillRect(0, 0, W, H);
        g.fillStyle = '#3fb6ff'; g.fillRect(W * 0.1, H * 0.45, W * 0.8 * (i / 20), H * 0.1);
        g.fillStyle = '#fff'; g.font = `${Math.round(W / 26)}px monospace`; g.fillText(`${Math.round((d ? d.read : 0) * (0.9 + Math.random() * 0.1))} MB/s`, W * 0.1, H * 0.4);
        await sleep(d && d.kind === 'hdd' ? 140 : 60);
      }
      const table = Object.keys(RES).map((r) => [r, fps(hw, r, 'high')]);
      this.mode.tests.emark = { score: sc.total, cpu: sc.cpu, gpu: sc.gpu, disk: sc.disk, fps: Object.fromEntries(table) };
      this.mode.onOsEvent('emark');
      sfx.success();
      status.textContent = 'Done!';
      res.innerHTML = '';
      res.append(h('div', { class: 'big-score' }, sc.total.toLocaleString()),
        h('div', { class: 'b-row' }, h('span', {}, 'CPU score'), h('b', {}, sc.cpu.toLocaleString())),
        h('div', { class: 'b-row' }, h('span', {}, 'Graphics score'), h('b', {}, sc.gpu.toLocaleString())),
        h('div', { class: 'b-row' }, h('span', {}, 'Storage score'), h('b', {}, sc.disk.toLocaleString())),
        ...table.map(([r, v]) => h('div', { class: 'b-row' }, h('span', {}, `Game FPS ${r} high`), h('b', {}, String(v)))));
      run.disabled = false;
    };
  }

  // ---------------- Stress test ----------------
  stress() {
    const hw = this.mode.hwState();
    const cv = h('canvas', { class: 'chart' });
    const stats = h('div', { class: 'stress-stats' });
    const btn = h('button', { class: 'btn primary small', onClick: () => go() }, '▶ Start 60 s stress test');
    this.window('Stress Test + Monitor', h('div', { class: 'stress' }, cv, stats, btn));
    const token = this.session;
    const go = async () => {
      btn.disabled = true;
      fitCanvas(cv);
      const g = cv.getContext('2d'), W = cv.width, H = cv.height;
      const op = operatingPoint(hw, 1), idle = operatingPoint(hw, 0.1);
      const crash = stability(hw, op);
      const hist = [];
      let maxC = 0, maxG = 0, throttled = false;
      const DUR = 60, SPEED = 4; // 60 simulated seconds in 15 real seconds
      const t0 = performance.now();
      this.mode.onOsEvent('stress-start');
      while (true) {
        if (!this.alive(token)) { this.mode.onOsEvent('stress-end'); return; }
        const t = Math.min(DUR, (performance.now() - t0) / 1000 * SPEED);
        const kc = 1 - Math.exp(-t / 7), kg = 1 - Math.exp(-t / 14);
        const cT = idle.cpuT + (op.cpuT - idle.cpuT) * kc + (Math.random() - 0.5);
        const gT = idle.gpuT + (op.gpuT - idle.gpuT) * kg + (Math.random() - 0.5) * 0.6;
        const pw = idle.total + (op.total - idle.total) * Math.min(1, t / 2);
        maxC = Math.max(maxC, cT); maxG = Math.max(maxG, gT);
        if (cT > 94.5) throttled = true;
        hist.push([t, cT, gT, pw]);
        drawChart(g, W, H, hist, DUR, hw.sel.psu.watts);
        stats.innerHTML = '';
        const clk = op.clock * (cT > 94.5 ? op.cpuThrottle : 1);
        stats.append(
          stat('CPU', `${cT.toFixed(0)} °C`, cT > 90 ? 'bad' : cT > 80 ? 'warn' : 'ok'),
          stat('GPU', op.gpuOn ? `${gT.toFixed(0)} °C` : '—', gT > 85 ? 'bad' : gT > 78 ? 'warn' : 'ok'),
          stat('Power', `${Math.round(pw)} W`, pw > hw.sel.psu.watts * 0.9 ? 'bad' : 'ok'),
          stat('Clock', `${clk.toFixed(2)} GHz${cT > 94.5 ? ' ⚠' : ''}`, cT > 94.5 ? 'bad' : 'ok'),
          stat('Fans', `${Math.round(op.fanRpm * Math.min(1, 0.5 + kc))} rpm`, 'ok'),
          stat('Time', `${Math.floor(t)} / ${DUR} s`, 'ok'));
        if (crash && t >= crash.at) {
          this.mode.tests.stress = { passed: false, maxCpu: Math.round(maxC), maxGpu: Math.round(maxG), reason: crash.reason };
          this.mode.onOsEvent('stress-end');
          if (crash.kind === 'off') {
            sfx.pop();
            this.mode.onPowerState('off');
            this.set(h('div', { class: 'os-off' }, h('p', {}, '*click* — the PC switched off'), h('div', { class: 'os-diag' }, crash.text), h('button', { class: 'btn small', onClick: () => this.powerOff('Crash') }, 'OK')), 'black');
            return;
          }
          return this.bsod(crash);
        }
        if (t >= DUR) break;
        await sleep(100);
      }
      this.mode.onOsEvent('stress-end');
      const passed = maxC < 100;
      this.mode.tests.stress = { passed, maxCpu: Math.round(maxC), maxGpu: Math.round(maxG), throttled, power: op.total };
      if (passed) sfx.success();
      stats.append(h('div', { class: `stress-verdict ${throttled ? 'warn' : 'ok'}` }, throttled ? `PASSED, but the CPU throttled at ${Math.round(maxC)} °C — improve cooling!` : `PASSED · max CPU ${Math.round(maxC)} °C · GPU ${Math.round(maxG)} °C`));
      btn.disabled = false;
    };
  }

  async bsod(crash) {
    const token = ++this.session;
    sfx.error();
    this.mode.tests.crashes = (this.mode.tests.crashes || 0) + 1;
    this.mode.onOsEvent('bsod');
    const pct = h('span', {}, '0');
    this.set(h('div', { class: 'bsod' }, h('div', { class: 'sad' }, ':('),
      h('p', {}, 'Your PC ran into a problem and needs to restart.'),
      h('p', {}, h('b', {}, pct), '% complete'),
      h('p', { class: 'code' }, `Stop code: ${crash.reason}`),
      h('p', { class: 'hint' }, `Technician's note: ${crash.text}`)), 'bsod-bg');
    for (let i = 0; i <= 100; i += 10) { if (!this.alive(token)) return; pct.textContent = i; await sleep(220); }
    if (this.alive(token)) this.boot();
  }

  // ---------------- Neon Drift ----------------
  gameApp() {
    const hw = this.mode.hwState();
    let res = '1080p', q = 'high';
    const cv = h('canvas', { class: 'game-cv' });
    const info = h('div', { class: 'game-info' });
    const pick = (label, opts, get, set) => h('div', { class: 'seg' }, opts.map((o) => h('button', { class: `seg-b ${get() === o ? 'on' : ''}`, onClick: (e) => { set(o); e.target.parentNode.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === e.target)); upd(); } }, o)));
    const upd = () => { const f = fps(hw, res, q); info.textContent = `Expected: ~${f} FPS at ${res} ${q}${f < 30 ? ' — this will be choppy!' : ''}`; };
    const start = h('button', { class: 'btn primary small', onClick: () => play() }, '▶ Play');
    this.window('Neon Drift', h('div', { class: 'game' },
      h('div', { class: 'game-opts' }, pick('res', Object.keys(RES), () => res, (v) => (res = v)), pick('q', Object.keys(QUALITY), () => q, (v) => (q = v))),
      cv, info, start, h('small', { class: 'muted' }, 'Tap left/right side (or ← →) to change lanes. Grab the orbs, dodge the blocks.')),
    () => {});
    upd();
    const crash = stability(hw);
    const play = () => {
      fitCanvas(cv);
      start.disabled = true;
      const f = fps(hw, res, q);
      const t0 = performance.now();
      this.game = new NeonDrift(cv, {
        fps: () => {
          if (crash && crash.kind === 'bsod' && performance.now() - t0 > 9000) { this.game.stop(); this.game = null; this.bsod(crash); return 1; }
          return f * (0.92 + Math.random() * 0.12);
        },
        glitch: hw.gpuDamaged,
        onEnd: (score, avg) => {
          start.disabled = false;
          start.textContent = '↻ Play again';
          const t = this.mode.tests;
          t.game = t.game || {};
          const key = `${res}-${q}`;
          t.game[key] = Math.max(t.game[key] || 0, avg);
          t.gameBest = Math.max(t.gameBest || 0, score);
          this.mode.onOsEvent('game', { score, avg, res, q });
          info.textContent = `Score ${score} · average ${avg} FPS at ${res} ${q}`;
        },
      });
      this.game.start();
    };
  }

  report() {
    const t = this.mode.tests;
    const row = (k, v, ok) => h('div', { class: `b-row ${ok === false ? 'bad' : ok ? 'ok' : ''}` }, h('span', {}, k), h('b', {}, v));
    this.window('Test Report', h('div', { class: 'app-pad' },
      row('Booted to desktop', t.booted ? 'yes' : 'no', !!t.booted),
      row('OS installed', t.osInstalled ? 'yes' : 'no', !!t.osInstalled),
      row('E-Mark score', t.emark ? t.emark.score.toLocaleString() : 'not run', t.emark ? true : undefined),
      row('Stress test', t.stress ? (t.stress.passed ? `passed · ${t.stress.maxCpu} °C` : `FAILED (${t.stress.reason})`) : 'not run', t.stress ? t.stress.passed : undefined),
      row('Neon Drift best', t.gameBest ? String(t.gameBest) : 'not played'),
      row('Crashes', String(t.crashes || 0), (t.crashes || 0) === 0),
      h('small', { class: 'muted' }, 'Clients check these results when you deliver the build.')));
  }
}

function stat(k, v, cls) { return h('div', { class: `st ${cls}` }, h('small', {}, k), h('b', {}, v)); }

function fitCanvas(cv) {
  const r = cv.getBoundingClientRect();
  const d = Math.min(1.5, window.devicePixelRatio || 1);
  cv.width = Math.max(200, Math.round(r.width * d));
  cv.height = Math.max(120, Math.round(r.height * d));
}

function drawChart(g, W, H, hist, dur, psuW) {
  g.fillStyle = '#060a10'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1;
  for (let i = 0; i <= 5; i++) { const y = H - (i / 5) * H; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
  const fs = Math.max(10, Math.round(W / 45));
  g.font = `${fs}px monospace`; g.fillStyle = 'rgba(255,255,255,0.4)';
  g.fillText('100°C', 4, fs + 2); g.fillText('50°C', 4, H / 2 + fs / 2);
  g.strokeStyle = 'rgba(255,93,93,0.35)'; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(0, H * 0.05); g.lineTo(W, H * 0.05); g.stroke(); g.setLineDash([]);
  const line = (idx, color, scale) => {
    g.strokeStyle = color; g.lineWidth = Math.max(2, W / 300); g.beginPath();
    hist.forEach((p, i) => { const x = p[0] / dur * W, y = H - Math.min(1, p[idx] / scale) * H; i ? g.lineTo(x, y) : g.moveTo(x, y); });
    g.stroke();
  };
  line(3, '#3fb6ff', psuW * 1.05);
  line(2, '#ffb03f', 105);
  line(1, '#ff4d6d', 105);
  g.fillStyle = '#ff4d6d'; g.fillText('CPU °C', W - fs * 22, fs + 2);
  g.fillStyle = '#ffb03f'; g.fillText('GPU °C', W - fs * 15, fs + 2);
  g.fillStyle = '#3fb6ff'; g.fillText('Power', W - fs * 8, fs + 2);
}

export { siliconLimits, stockRam };
