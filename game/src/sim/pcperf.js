// PC performance / thermal / power / stability model.
// Input `hw` is a snapshot of the physical build produced by PcMode.hwState():
// {
//   sel, ramSlots: [slotIdx], ramDamaged, cpuDamaged, gpuDamaged, psuDead,
//   gpu: { installed, powered, seated, secured, wifiBelow },
//   cooler: { installed, secured, fan, paste: 'fresh'|'dry'|'old'|'none' },
//   dust (0..1), cableManaged, extraFans, caseFans, storage: [{ kind, read, size }],
//   bios: { xmp, cpuOC, gpuOC, fan: 'silent'|'balanced'|'performance' }
// }

export const RES = { '1080p': 1.4, '1440p': 0.95, '4K': 0.48 };
export const QUALITY = { low: 1.7, medium: 1.3, high: 1.0, ultra: 0.8 };
const FAN = { silent: 0.82, balanced: 1, performance: 1.12 };

function hash(s) { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; }

/** Overclock headroom differs per chip ("silicon lottery"). */
export function siliconLimits(sel) {
  const c = sel.cpu ? hash(sel.cpu.id + (sel.mobo ? sel.mobo.id : '')) : 0;
  const g = sel.gpu ? hash(sel.gpu.id) : 0;
  return { cpu: 250 + (c % 5) * 50, gpu: 90 + (g % 4) * 30 };
}

export function stockRam(type) { return type === 'DDR5' ? 4800 : 2133; }

/** Full operating point for a given load (0 idle .. 1 full stress). */
export function operatingPoint(hw, load = 1) {
  const { sel, bios } = hw;
  const cpu = sel.cpu, gpuP = sel.gpu;
  const fan = FAN[bios.fan] || 1;
  const canOC = cpu && cpu.unlocked && sel.mobo && sel.mobo.oc;
  const cpuOC = canOC ? bios.cpuOC : 0;
  const clock = cpu ? cpu.ghz + cpuOC / 1000 : 0;
  const ratio = cpu ? clock / cpu.ghz : 1;
  const ramSpeed = sel.ram ? (bios.xmp ? sel.ram.speed : stockRam(sel.ram.type)) : 0;
  const sticks = hw.ramSlots.length;
  const dual = hw.ramSlots.some((x) => x < 2) && hw.ramSlots.some((x) => x >= 2);
  const ramFactor = (dual ? 1 : 0.86) * (0.86 + ramSpeed / 42000) * (sticks === 0 ? 0 : 1);

  const cpuPower = cpu ? cpu.tdp * Math.pow(ratio, 3) * (0.18 + 0.82 * load) : 0;
  const gpuOn = hw.gpu.installed && hw.gpu.powered && hw.gpu.seated;
  const gpuOC = gpuOn ? bios.gpuOC : 0;
  const gpuPower = gpuOn ? gpuP.power * Math.pow(1 + gpuOC / 1800, 2) * (0.12 + 0.88 * load) : 0;
  const misc = 45 + (hw.extraFans + hw.caseFans) * 2 + hw.storage.length * 6;
  const total = Math.round(cpuPower + gpuPower + misc);

  // airflow & case temperature
  let airflow = hw.caseFans + hw.extraFans + (hw.cableManaged ? 1 : 0) - hw.dust * 2.5 - (sel.case && sel.case.quiet ? 1 : 0);
  airflow = Math.max(0.5, airflow) * fan;
  const caseT = 24 + (cpuPower + gpuPower) / (30 + 14 * airflow);

  // CPU cooling capacity
  const pasteF = { fresh: 1, old: 0.8, dry: 0.55, none: 0.42 }[hw.cooler.paste] ?? 0.42;
  let cap = 0;
  if (hw.cooler.installed && sel.cooler) {
    cap = sel.cooler.capacity * fan * pasteF * (hw.cooler.fan ? 1 : sel.cooler.kind === 'aio' ? 0.12 : 0.32) * (hw.cooler.secured ? 1 : 0.65) * (1 - 0.4 * hw.dust);
  }
  let cpuT = cap > 0 ? caseT + 6 + 52 * cpuPower / cap : 130;
  let cpuThrottle = 1;
  if (cpuT > 95 && cap > 0) { cpuThrottle = Math.max(0.5, 1 - (cpuT - 95) / 70); cpuT = Math.min(100, 95 + (cpuT - 95) * 0.1); }

  // GPU cooling
  let gpuT = caseT, gpuThrottle = 1;
  if (gpuOn) {
    const gcap = gpuP.power * 1.3 * fan * (1 - 0.35 * hw.dust) * (hw.gpu.wifiBelow ? 0.86 : 1);
    gpuT = caseT + 46 * gpuPower / gcap;
    if (gpuT > 87) { gpuThrottle = Math.max(0.6, 1 - (gpuT - 87) / 60); gpuT = Math.min(90, 87 + (gpuT - 87) * 0.1); }
  }

  const cpuPerf = cpu ? cpu.perf * ratio * ramFactor * cpuThrottle * (hw.cpuDamaged ? 0.7 : 1) : 0;
  const gpuPerf = gpuOn ? gpuP.perf * (1 + gpuOC / 1500) * gpuThrottle : cpu && cpu.igpu ? 18 : 0;
  const cpuGame = cpu ? (70 + cpu.perf * 0.85) * (cpu.game || 1) * ratio * ramFactor * cpuThrottle : 0;
  const fanRpm = Math.round((700 + 900 * load * Math.min(1.4, cpuT / 75)) * fan);
  const noise = Math.round(24 + 10 * fan * (0.4 + load) + (gpuOn ? gpuPower / 45 : 0) + (sel.cooler ? sel.cooler.noise * 1.5 : 4) - (sel.case && sel.case.quiet ? 5 : 0));
  return { clock, ramSpeed, dual, ramFactor, cpuPower, gpuPower, total, caseT, cpuT, gpuT, cpuThrottle, gpuThrottle, cpuPerf, gpuPerf, cpuGame, gpuOn, fanRpm, noise, cap };
}

/** Frames per second in the Neon Drift game / benchmark. */
export function fps(hw, res = '1080p', quality = 'high', op = operatingPoint(hw, 0.85)) {
  if (!op.gpuPerf) return 0;
  let g = op.gpuPerf * RES[res] * QUALITY[quality];
  const vram = hw.gpu.installed && op.gpuOn ? hw.sel.gpu.vram : 2;
  if (res === '4K' && (quality === 'ultra' || quality === 'high') && vram < 10) g *= 0.6;
  const c = op.cpuGame * (quality === 'low' ? 1.1 : 1);
  return Math.max(1, Math.round(Math.min(g, c)));
}

export function scores(hw) {
  const op = operatingPoint(hw, 1);
  const boot = bootDrive(hw);
  const cpu = Math.round(op.cpuPerf * 110);
  const gpu = Math.round(op.gpuPerf * 140);
  const disk = boot ? Math.round(boot.read / 10) : 0;
  return { cpu, gpu, disk, total: Math.round(cpu * 0.4 + gpu * 0.6 + disk * 0.5), op };
}

export function bootDrive(hw) {
  return [...hw.storage].sort((a, b) => b.read - a.read)[0] || null;
}

/** Power-on self test. Returns { power, post, display, code, message, beeps }. */
export function post(hw) {
  const s = hw.sel;
  const r = (power, post, code, message, extra = {}) => ({ power, post, code, message, display: false, ...extra });
  if (!hw.psuInstalled) return r(false, false, '--', 'No power supply installed.');
  if (hw.psuDead) return r(false, false, '--', 'Nothing happens. The PSU might be dead — measure it with the multimeter.');
  if (!hw.frontPanel) return r(false, false, '--', 'Power button does nothing — the front-panel header is not connected.');
  if (!hw.moboInstalled) return r(false, false, '--', 'Fans twitch but there is no motherboard.');
  if (!hw.atx24) return r(false, false, '--', 'Motherboard has no power — 24-pin ATX cable not connected.');
  if (!hw.cpuInstalled) return r(true, false, '00', 'CPU debug LED: no CPU detected.', { led: 'CPU' });
  if (!hw.eps) return r(true, false, '00', 'CPU debug LED: the 8-pin EPS CPU power cable is not connected.', { led: 'CPU' });
  if (!hw.latched) return r(true, false, '00', 'CPU debug LED: CPU not making contact — socket lever open.', { led: 'CPU' });
  if (hw.cpuDamaged) return r(true, false, '00', 'CPU debug LED stays on. The CPU may be damaged (static discharge?).', { led: 'CPU' });
  if (hw.ramSlots.length === 0) return r(true, false, '55', 'DRAM LED + 3 long beeps: no memory detected.', { led: 'DRAM', beeps: 3 });
  if (hw.ramDamaged) return r(true, false, '55', 'DRAM LED + 3 long beeps: a memory stick is faulty. Test sticks one at a time.', { led: 'DRAM', beeps: 3 });
  if (!hw.cooler.installed) return r(true, false, 'A9', 'CPU overheated within seconds — no cooler! Emergency shutdown.', { led: 'CPU', hot: true });
  const display = hw.gpu.installed ? (hw.gpu.powered && hw.gpu.seated && !hw.gpuDamaged) : s.cpu.igpu;
  if (!display) {
    const why = hw.gpu.installed
      ? (!hw.gpu.seated ? 'the graphics card is not seated properly in its slot' : !hw.gpu.powered ? 'the graphics card has no power cable' : 'the graphics card is not responding')
      : 'this CPU has no integrated graphics and there is no GPU';
    return r(true, true, 'd6', `VGA LED: no display — ${why}.`, { led: 'VGA', beeps: 1 });
  }
  return r(true, true, 'A0', 'POST OK', { display: true });
}

/**
 * Stability during a stress test. Returns the simulated second at which the system
 * crashes (or null) plus the reason.
 */
export function stability(hw, op = operatingPoint(hw, 1)) {
  const lim = siliconLimits(hw.sel);
  const s = hw.sel;
  const canOC = s.cpu && s.cpu.unlocked && s.mobo && s.mobo.oc;
  if (op.total > s.psu.watts) return { at: 9, reason: 'PSU_OVERLOAD', text: `Power supply tripped its over-current protection (${op.total} W > ${s.psu.watts} W).`, kind: 'off' };
  if (op.cpuT >= 100 && op.cpuThrottle < 0.6) return { at: 22, reason: 'THERMAL_SHUTDOWN', text: 'CPU hit its thermal limit even while throttling — emergency shutdown.', kind: 'off' };
  if (canOC && hw.bios.cpuOC > lim.cpu + 100) return { at: 4, reason: 'CLOCK_WATCHDOG_TIMEOUT', text: 'CPU overclock is far beyond what this chip can do.', kind: 'bsod' };
  if (canOC && hw.bios.cpuOC > lim.cpu) return { at: 25 + (hw.bios.cpuOC % 17), reason: 'WHEA_UNCORRECTABLE_ERROR', text: 'CPU overclock is slightly unstable — back it off a little.', kind: 'bsod' };
  if (hw.gpu.installed && hw.bios.gpuOC > lim.gpu) return { at: 18, reason: 'VIDEO_TDR_FAILURE', text: 'GPU overclock unstable — the driver crashed.', kind: 'bsod' };
  if (hw.gpuDamaged) return { at: 12, reason: 'VIDEO_TDR_FAILURE', text: 'The GPU keeps crashing — it may be damaged.', kind: 'bsod' };
  if (hw.bios.xmp && s.ram.sticks === 4 && hw.ramSlots.length === 4 && s.ram.type === 'DDR5' && s.ram.speed > 5600) return { at: 31, reason: 'MEMORY_MANAGEMENT', text: '4 sticks of fast DDR5 can\'t hold the XMP speed. Disable XMP or use 2 sticks.', kind: 'bsod' };
  return null;
}

export const fmtW = (w) => `${Math.round(w)} W`;
