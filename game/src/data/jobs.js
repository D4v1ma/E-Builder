// Client contracts. `check(sel, result)` returns a list of unmet requirements.
export const JOBS = [
  {
    id: 'pc-office', mode: 'pc', client: 'Maya — accountant', title: 'Quiet office PC',
    brief: 'Needs a reliable office machine. Any GPU is optional. Must boot and stay cool.',
    budget: 700, fee: 120,
    reqs: ['Boots successfully', 'CPU temp under 80 °C', 'At least 16 GB RAM'],
    check: (sel, r) => [
      !r.booted && 'System did not boot',
      r.cpuTemp >= 80 && `CPU reached ${r.cpuTemp} °C`,
      (!sel.ram || sel.ram.size < 16) && 'Less than 16 GB RAM',
    ].filter(Boolean),
  },
  {
    id: 'pc-1080', mode: 'pc', client: 'Leo — student gamer', title: '1080p gaming rig',
    brief: 'Wants 100+ FPS in competitive games at 1080p on a tight budget.',
    budget: 1100, fee: 180,
    reqs: ['Boots successfully', '100+ FPS at 1080p', 'Has a dedicated GPU'],
    check: (sel, r) => [
      !r.booted && 'System did not boot',
      !sel.gpu && 'No graphics card',
      r.fps1080 < 100 && `Only ${r.fps1080} FPS at 1080p`,
    ].filter(Boolean),
  },
  {
    id: 'pc-stream', mode: 'pc', client: 'Nova Streams', title: 'Streaming & editing beast',
    brief: 'Streams and edits 4K video. Needs lots of cores, 32 GB+ RAM and a 1 TB+ SSD.',
    budget: 2200, fee: 320,
    reqs: ['Boots successfully', '8+ CPU cores', '32 GB+ RAM', '1 TB+ SSD', '120+ FPS at 1440p'],
    check: (sel, r) => [
      !r.booted && 'System did not boot',
      (!sel.cpu || sel.cpu.cores < 8) && 'Fewer than 8 cores',
      (!sel.ram || sel.ram.size < 32) && 'Less than 32 GB RAM',
      (!sel.ssd || sel.ssd.size < 1000) && 'SSD smaller than 1 TB',
      r.fps1440 < 120 && `Only ${r.fps1440} FPS at 1440p`,
    ].filter(Boolean),
  },
  {
    id: 'pc-ultra', mode: 'pc', client: 'Dr. Okafor — AI lab', title: 'Ultimate 4K workstation',
    brief: 'Money is no object. 4K at 100+ FPS, 64 GB RAM, rock-solid thermals.',
    budget: 4200, fee: 600,
    reqs: ['Boots successfully', '100+ FPS at 4K', '64 GB RAM', 'CPU temp under 85 °C'],
    check: (sel, r) => [
      !r.booted && 'System did not boot',
      r.fps4k < 100 && `Only ${r.fps4k} FPS at 4K`,
      (!sel.ram || sel.ram.size < 64) && 'Less than 64 GB RAM',
      r.cpuTemp >= 85 && `CPU reached ${r.cpuTemp} °C`,
    ].filter(Boolean),
  },

  {
    id: 'ph-budget', mode: 'phone', client: 'Grandpa Joe', title: 'Simple, long-lasting phone',
    brief: 'Just calls, photos of the grandkids and a battery that lasts all day.',
    budget: 260, fee: 60,
    reqs: ['Boots successfully', '10+ hours screen-on time'],
    check: (sel, r) => [!r.booted && 'Phone did not boot', r.hours < 10 && `Only ${r.hours} h battery life`].filter(Boolean),
  },
  {
    id: 'ph-camera', mode: 'phone', client: 'Ana — travel blogger', title: 'Camera-first phone',
    brief: 'Needs a triple camera, an OLED display and 5G.',
    budget: 650, fee: 140,
    reqs: ['Boots successfully', 'Triple camera', 'OLED display', '5G modem'],
    check: (sel, r) => [
      !r.booted && 'Phone did not boot',
      (!sel.camera || sel.camera.lenses < 3) && 'Not a triple camera',
      (!sel.display || sel.display.panel !== 'OLED') && 'Display is not OLED',
      (!sel.board || sel.board.modem !== '5G') && 'No 5G modem',
    ].filter(Boolean),
  },
  {
    id: 'ph-flagship', mode: 'phone', client: 'Pixelforge Studio', title: 'Flagship gaming phone',
    brief: 'Top SoC, 120 Hz, stereo speakers, 65 W charging, large screen.',
    budget: 800, fee: 200,
    reqs: ['Boots successfully', 'Snapcore 8 Elite', '120 Hz 6.7" display', 'Stereo speakers', '65 W charging'],
    check: (sel, r) => [
      !r.booted && 'Phone did not boot',
      (!sel.board || sel.board.id !== 'bd-flag') && 'Not the flagship SoC',
      (!sel.display || sel.display.hz < 120 || sel.display.size !== 'L') && 'Needs a 120 Hz 6.7" display',
      (!sel.speaker || !sel.speaker.stereo) && 'No stereo speakers',
      (!sel.port || sel.port.watts < 65) && 'No 65 W charging',
    ].filter(Boolean),
  },
];

export const FREE_BUILD = { id: 'free', title: 'Free Build', client: 'Your own workshop', brief: 'No client, no deadline. Build whatever you like with your own money.', budget: Infinity, fee: 0, reqs: [], check: () => [] };
