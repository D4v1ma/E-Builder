// Client contracts. `check(sel, tests, mode)` returns a list of unmet requirements.
// PC jobs are judged on what the build actually did when you tested it in E-OS.

const fpsAt = (t, res) => Math.max(t.emark ? t.emark.fps[res] || 0 : 0, t.game ? t.game[`${res}-high`] || 0 : 0);
const ramGB = (hw) => (hw.sel.ram ? hw.sel.ram.size * hw.ramSlots.length / hw.sel.ram.sticks : 0);

/** Build a PC job from a compact spec of requirements. */
function pcJob(o) {
  const r = o.need;
  const reqs = ['Boots to the desktop'];
  if (r.stress) reqs.push('Passes the stress test');
  if (r.maxTemp) reqs.push(`CPU under ${r.maxTemp} °C in stress test`);
  if (r.emark) reqs.push(`E-Mark ${r.emark.toLocaleString()}+`);
  if (r.fps) reqs.push(`${r.fps[1]}+ FPS at ${r.fps[0]} (high)`);
  if (r.ram) reqs.push(`${r.ram} GB+ RAM`);
  if (r.cores) reqs.push(`${r.cores}+ CPU cores`);
  if (r.storage) reqs.push(`${r.storage >= 1000 ? r.storage / 1000 + ' TB' : r.storage + ' GB'}+ storage`);
  if (r.drives) reqs.push(`${r.drives}+ drives`);
  if (r.wifi) reqs.push('Wi-Fi');
  if (r.gpu) reqs.push('Dedicated GPU');
  if (r.quiet) reqs.push(`Under ${r.quiet} dBA under load`);
  if (r.oc) reqs.push(`CPU overclocked +${r.oc} MHz`);
  return {
    mode: 'pc', ...o, reqs,
    check: (sel, t, m) => {
      const hw = m.hwState();
      const out = [];
      if (!t.booted) out.push('It never booted to the desktop');
      if (r.stress && !(t.stress && t.stress.passed)) out.push(t.stress ? `Stress test failed (${t.stress.reason})` : 'You never ran the stress test');
      if (r.maxTemp && !(t.stress && t.stress.passed && t.stress.maxCpu < r.maxTemp)) out.push(t.stress ? `CPU reached ${t.stress.maxCpu} °C (max ${r.maxTemp})` : 'No stress test temperatures recorded');
      if (r.emark && !(t.emark && t.emark.score >= r.emark)) out.push(t.emark ? `E-Mark only ${t.emark.score.toLocaleString()}` : 'You never ran E-Mark');
      if (r.fps) { const f = fpsAt(t, r.fps[0]); if (f < r.fps[1]) out.push(f ? `Only ${f} FPS at ${r.fps[0]}` : `No ${r.fps[0]} FPS result (run E-Mark or Neon Drift)`); }
      if (r.ram && ramGB(hw) < r.ram) out.push(`Only ${ramGB(hw)} GB RAM`);
      if (r.cores && (!sel.cpu || sel.cpu.cores < r.cores)) out.push(`Fewer than ${r.cores} cores`);
      const total = hw.storage.reduce((a, d) => a + d.size, 0);
      if (r.storage && total < r.storage) out.push(`Only ${total} GB of working storage`);
      if (r.drives && hw.storage.length < r.drives) out.push(`Needs ${r.drives} working drives`);
      if (r.wifi && !(sel.mobo && sel.mobo.wifi) && !hw.wifiCard) out.push('No Wi-Fi');
      if (r.gpu && !hw.gpu.installed) out.push('No graphics card');
      if (r.quiet && m.loadNoise && m.loadNoise() > r.quiet) out.push(`Too loud: ${m.loadNoise()} dBA`);
      if (r.oc && !(m.bios.cpuOC >= r.oc && t.stress && t.stress.passed)) out.push(`Needs a stable +${r.oc} MHz overclock`);
      return out;
    },
  };
}

function repairJob(o) {
  return {
    mode: 'pc', repair: true, budget: 0, ...o,
    reqs: ['Find & fix the fault(s)', 'Boots to the desktop', 'Passes the stress test'],
    check: (sel, t) => [
      !t.booted && 'It still doesn\'t boot',
      !(t.stress && t.stress.passed) && (t.stress ? `Stress test failed (${t.stress.reason})` : 'Run the stress test to prove it\'s fixed'),
    ].filter(Boolean),
  };
}

export const JOBS = [
  pcJob({ id: 'pc-office', client: 'Maya — accountant', title: 'Office PC', lvl: 1, budget: 700, fee: 120,
    brief: 'A reliable office machine. Install the OS and prove it\'s stable.', need: { stress: true, ram: 16 } }),
  pcJob({ id: 'pc-1080', client: 'Leo — student gamer', title: '1080p gaming rig', lvl: 1, budget: 1100, fee: 180,
    brief: '100+ FPS at 1080p on a tight budget. Benchmark it before you hand it over!', need: { stress: true, gpu: true, fps: ['1080p', 100] } }),
  pcJob({ id: 'pc-nas', client: 'The Okoro family', title: 'Home media server', lvl: 1, budget: 900, fee: 150,
    brief: 'Stores all the family photos & movies. Needs two drives, 4 TB+ total and Wi-Fi.', need: { stress: true, storage: 4000, drives: 2, wifi: true } }),
  pcJob({ id: 'pc-quiet', client: 'Iris — music producer', title: 'Silent studio PC', lvl: 2, budget: 1500, fee: 230,
    brief: 'Microphones pick up every fan. Keep it cool and quiet under load, with a decent E-Mark.', need: { stress: true, maxTemp: 72, emark: 11000, quiet: 40, ram: 32 } }),
  pcJob({ id: 'pc-stream', client: 'Nova Streams', title: 'Streaming & editing beast', lvl: 2, budget: 2200, fee: 320,
    brief: 'Streams and edits 4K video. Lots of cores, RAM and fast storage.', need: { stress: true, cores: 8, ram: 32, storage: 1000, fps: ['1440p', 120] } }),
  pcJob({ id: 'pc-oc', client: 'Overclock League', title: 'Overclocking challenge', lvl: 3, budget: 1900, fee: 380, xp: 60,
    brief: 'Push the CPU +300 MHz in the BIOS and survive the stress test. Silicon lottery applies!', need: { stress: true, oc: 300, emark: 18000 } }),
  pcJob({ id: 'pc-ultra', client: 'Dr. Okafor — AI lab', title: 'Ultimate 4K workstation', lvl: 3, budget: 4200, fee: 600, xp: 80,
    brief: 'Money is no object. 4K at 100+ FPS, 64 GB RAM, rock-solid thermals.', need: { stress: true, fps: ['4K', 100], ram: 64, maxTemp: 85 } }),

  repairJob({ id: 'r-dead', client: 'Tom — gamer', title: 'REPAIR: Dead PC', lvl: 1, fee: 140,
    symptom: 'I pressed the power button and nothing happens. It worked yesterday!',
    brief: 'Pressing the power button does nothing. Use the multimeter on the PSU…',
    prebuilt: ['case-air', 'mb-b550', 'cpu-r5-5600', 'cool-tower', 'ram-d4-16', 'gpu-rx66', 'ssd-500', 'psu-550'], faults: ['psuDead', 'epsLoose'] }),
  repairJob({ id: 'r-hot', client: 'Priya — streamer', title: 'REPAIR: Overheating', lvl: 1, fee: 160,
    symptom: 'It shuts off in the middle of games and the fans scream.',
    brief: 'Shuts down under load, fans at full speed. Bring the air duster and fresh paste.',
    prebuilt: ['case-air', 'mb-b760', 'cpu-i7', 'cool-tower', 'ram-d4-32', 'gpu-4070', 'ssd-1t', 'psu-750'], faults: ['dust', 'pasteDry'] }),
  repairJob({ id: 'r-nosignal', client: 'Mr. Chen', title: 'REPAIR: No display', lvl: 2, fee: 180,
    symptom: 'Fans spin, but the monitor says “no signal”. I moved the PC last week.',
    brief: 'Powers on but no picture. Read the debug LEDs and beeps.',
    prebuilt: ['case-snow', 'mb-b650', 'cpu-r5', 'cool-tower', 'ram-d5-32', 'gpu-4060', 'ssd-1t', 'psu-750'], faults: ['ramDead', 'gpuUnseated'] }),
  repairJob({ id: 'r-bsod', client: 'Kai — "pro overclocker"', title: 'REPAIR: Blue screens', lvl: 2, fee: 220,
    symptom: 'Random blue screens! I only tweaked a "few" BIOS settings…',
    brief: 'Crashes under load. Check the BIOS (DEL during boot).',
    prebuilt: ['case-flow', 'mb-z790', 'cpu-i7', 'cool-aio360', 'ram-d5-128', 'gpu-4070', 'ssd-1t', 'psu-1000'], faults: [], bios: { xmp: true, cpuOC: 700 } }),

  {
    id: 'ph-budget', mode: 'phone', client: 'Grandpa Joe', title: 'Simple, long-lasting phone', lvl: 1,
    brief: 'Just calls, photos of the grandkids and a battery that lasts all day.',
    budget: 260, fee: 60,
    reqs: ['Boots successfully', '10+ hours screen-on time'],
    check: (sel, r) => [!r.booted && 'Phone did not boot', !r.sealed && 'Back cover is missing', !(r.hours >= 10) && `Only ${r.hours || 0} h battery life`].filter(Boolean),
  },
  {
    id: 'ph-camera', mode: 'phone', client: 'Ana — travel blogger', title: 'Camera-first phone', lvl: 1,
    brief: 'Needs a triple camera, an OLED display and 5G. Test the camera before delivery!',
    budget: 650, fee: 140,
    reqs: ['Boots successfully', 'Triple camera', 'OLED display', '5G modem', 'Camera tested'],
    check: (sel, r) => [
      !r.booted && 'Phone did not boot',
      !r.sealed && 'Back cover is missing',
      (!sel.camera || sel.camera.lenses < 3) && 'Not a triple camera',
      (!sel.display || sel.display.panel !== 'OLED') && 'Display is not OLED',
      (!sel.board || sel.board.modem !== '5G') && 'No 5G modem',
      !r.camera && 'You never tested the camera',
    ].filter(Boolean),
  },
  {
    id: 'ph-flagship', mode: 'phone', client: 'Pixelforge Studio', title: 'Flagship gaming phone', lvl: 2,
    brief: 'Top SoC, 120 Hz, stereo speakers, 65 W charging, large screen. Must run Neon Drift at 100+ FPS.',
    budget: 800, fee: 200,
    reqs: ['Boots successfully', 'Snapcore 8 Elite (or better)', '120 Hz 6.7" display', 'Stereo speakers', '65 W charging', '100+ FPS in Neon Drift'],
    check: (sel, r) => [
      !r.booted && 'Phone did not boot',
      !r.sealed && 'Back cover is missing',
      (!sel.board || sel.board.perf < 380) && 'Not a flagship SoC',
      (!sel.display || sel.display.hz < 120 || sel.display.size !== 'L') && 'Needs a 120 Hz 6.7" display',
      (!sel.speaker || !sel.speaker.stereo) && 'No stereo speakers',
      (!sel.port || sel.port.watts < 65) && 'No 65 W charging',
      !(r.gameFps >= 100) && (r.gameFps ? `Neon Drift only ran at ${r.gameFps} FPS` : 'You never played Neon Drift on it'),
    ].filter(Boolean),
  },
];

export const FREE_BUILD = { id: 'free', title: 'Free Build', client: 'Your own workshop', brief: 'No client, no deadline. Every part is free — experiment!', budget: Infinity, fee: 0, reqs: [], check: () => [] };
