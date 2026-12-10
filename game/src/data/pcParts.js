// PC component catalog. Names are fictional; specs reflect realistic ranges.
// `lvl` = workshop level needed to buy the part (see core/progress.js).
export const PC_CATEGORIES = [
  { id: 'case', name: 'Case', required: true },
  { id: 'mobo', name: 'Motherboard', required: true },
  { id: 'cpu', name: 'CPU', required: true },
  { id: 'cooler', name: 'CPU Cooler', required: true },
  { id: 'ram', name: 'Memory', required: true },
  { id: 'gpu', name: 'Graphics Card', required: false },
  { id: 'ssd', name: 'M.2 SSD', required: false },
  { id: 'storage', name: 'SATA Drive', required: false },
  { id: 'psu', name: 'Power Supply', required: true },
  { id: 'fans', name: 'Case Fans', required: false },
  { id: 'wifi', name: 'Wi-Fi Card', required: false },
];

export const PC_PARTS = [
  // ---- Cases: maxGpu / maxCooler in mm, maxRad = largest top radiator
  { id: 'case-air', cat: 'case', name: 'Aero M Mid-Tower', price: 69, color: 0x1b1d21, maxGpu: 330, maxCooler: 160, maxRad: 240, fans: 2, lvl: 1, desc: 'Mesh front, 2 fans, budget friendly.' },
  { id: 'case-flow', cat: 'case', name: 'Flowline 500 RGB', price: 119, color: 0x202226, maxGpu: 380, maxCooler: 170, maxRad: 360, fans: 3, rgb: true, lvl: 1, desc: '3 ARGB fans · 360 mm top rad.' },
  { id: 'case-snow', cat: 'case', name: 'Glacier White', price: 139, color: 0xdedfe2, maxGpu: 400, maxCooler: 175, maxRad: 360, fans: 3, rgb: true, lvl: 2, desc: 'White steel, high airflow.' },
  { id: 'case-silent', cat: 'case', name: 'Hush S8 Silent', price: 129, color: 0x2a2e33, maxGpu: 360, maxCooler: 168, maxRad: 240, fans: 2, quiet: true, lvl: 2, desc: 'Sound-dampened panels, quieter but warmer.' },
  { id: 'case-titan', cat: 'case', name: 'Titan XL Showcase', price: 219, color: 0x15161a, maxGpu: 450, maxCooler: 185, maxRad: 360, fans: 4, rgb: true, lvl: 4, desc: 'Huge airflow · 4 ARGB fans.' },

  // ---- Motherboards
  { id: 'mb-b550', cat: 'mobo', name: 'Volt B550 Tomahawk', price: 109, socket: 'AM4', ram: 'DDR4', sata: 4, oc: true, color: 0x22262a, lvl: 1, desc: 'AM4 · DDR4 · PCIe 4.0' },
  { id: 'mb-b650', cat: 'mobo', name: 'Volt B650M', price: 149, socket: 'AM5', ram: 'DDR5', sata: 4, oc: true, color: 0x1f2328, lvl: 1, desc: 'AM5 · DDR5 · PCIe 4.0' },
  { id: 'mb-x670', cat: 'mobo', name: 'Volt X670E Hero', price: 289, socket: 'AM5', ram: 'DDR5', sata: 6, oc: true, wifi: true, color: 0x111316, accent: 0xc23b3b, lvl: 3, desc: 'AM5 · DDR5 · Wi-Fi 7 · RGB' },
  { id: 'mb-h610', cat: 'mobo', name: 'Nexa H610 Basic', price: 89, socket: 'LGA1700', ram: 'DDR4', sata: 4, oc: false, color: 0x2a2f33, lvl: 1, desc: 'LGA1700 · DDR4 · no overclocking' },
  { id: 'mb-b760', cat: 'mobo', name: 'Nexa B760 WiFi', price: 129, socket: 'LGA1700', ram: 'DDR4', sata: 4, oc: false, wifi: true, color: 0x232a2e, lvl: 1, desc: 'LGA1700 · DDR4 · Wi-Fi 6' },
  { id: 'mb-z790', cat: 'mobo', name: 'Nexa Z790 Pro', price: 239, socket: 'LGA1700', ram: 'DDR5', sata: 6, oc: true, wifi: true, color: 0x15181b, accent: 0x3b7bc2, lvl: 3, desc: 'LGA1700 · DDR5 · Wi-Fi 6E · OC' },

  // ---- CPUs: perf = relative multi-thread score, tdp in W
  { id: 'cpu-r5-5600', cat: 'cpu', name: 'Ryzon 5 5600', price: 119, socket: 'AM4', cores: 6, ghz: 4.4, perf: 82, tdp: 65, igpu: false, unlocked: true, lvl: 1, desc: '6C/12T · 4.4 GHz · no iGPU' },
  { id: 'cpu-r7-5800x3d', cat: 'cpu', name: 'Ryzon 7 5800X3D', price: 279, socket: 'AM4', cores: 8, ghz: 4.5, perf: 125, tdp: 105, igpu: false, unlocked: false, game: 1.25, lvl: 2, desc: '8C · 3D cache · gaming king' },
  { id: 'cpu-r5', cat: 'cpu', name: 'Ryzon 5 7600', price: 199, socket: 'AM5', cores: 6, ghz: 5.1, perf: 100, tdp: 65, igpu: true, unlocked: true, lvl: 1, desc: '6C/12T · 5.1 GHz · 65 W' },
  { id: 'cpu-r7', cat: 'cpu', name: 'Ryzon 7 7800X', price: 369, socket: 'AM5', cores: 8, ghz: 5.0, perf: 140, tdp: 120, igpu: true, unlocked: true, game: 1.15, lvl: 2, desc: '8C/16T · 5.0 GHz · 120 W' },
  { id: 'cpu-r9', cat: 'cpu', name: 'Ryzon 9 7950X', price: 549, socket: 'AM5', cores: 16, ghz: 5.7, perf: 230, tdp: 170, igpu: true, unlocked: true, lvl: 3, desc: '16C/32T · 5.7 GHz · 170 W' },
  { id: 'cpu-i3', cat: 'cpu', name: 'Corex 3-12100', price: 109, socket: 'LGA1700', cores: 4, ghz: 4.3, perf: 62, tdp: 60, igpu: true, unlocked: false, lvl: 1, desc: '4C/8T · 4.3 GHz · iGPU' },
  { id: 'cpu-i5', cat: 'cpu', name: 'Corex 5-13400F', price: 189, socket: 'LGA1700', cores: 10, ghz: 4.6, perf: 105, tdp: 65, igpu: false, unlocked: false, lvl: 1, desc: '10C/16T · 4.6 GHz · no iGPU' },
  { id: 'cpu-i7', cat: 'cpu', name: 'Corex 7-14700K', price: 389, socket: 'LGA1700', cores: 20, ghz: 5.6, perf: 190, tdp: 190, igpu: true, unlocked: true, lvl: 2, desc: '20C/28T · 5.6 GHz · 190 W' },
  { id: 'cpu-i9', cat: 'cpu', name: 'Corex 9-14900K', price: 569, socket: 'LGA1700', cores: 24, ghz: 6.0, perf: 240, tdp: 253, igpu: true, unlocked: true, lvl: 4, desc: '24C/32T · 6.0 GHz · 253 W 🔥' },

  // ---- Coolers: capacity in W, height in mm, rad = radiator mm for AIOs
  { id: 'cool-stock', cat: 'cooler', name: 'Basic Spire', price: 19, kind: 'low', capacity: 95, height: 70, noise: 3, lvl: 1, desc: 'Low-profile, up to 95 W' },
  { id: 'cool-tower', cat: 'cooler', name: 'Frostbite T4', price: 45, kind: 'tower', capacity: 180, height: 155, noise: 2, lvl: 1, desc: 'Single tower, up to 180 W' },
  { id: 'cool-dual', cat: 'cooler', name: 'Frostbite D15', price: 99, kind: 'dual', capacity: 250, height: 165, noise: 1, lvl: 2, desc: 'Dual tower, up to 250 W, quiet' },
  { id: 'cool-aio240', cat: 'cooler', name: 'Hydra 240 AIO', price: 109, kind: 'aio', rad: 240, capacity: 260, height: 55, noise: 2, rgb: true, lvl: 2, desc: '240 mm liquid · pump + radiator' },
  { id: 'cool-aio360', cat: 'cooler', name: 'Hydra 360 AIO', price: 159, kind: 'aio', rad: 360, capacity: 330, height: 55, noise: 1, rgb: true, lvl: 3, desc: '360 mm liquid · up to 330 W' },

  // ---- Memory kits
  { id: 'ram-d4-16', cat: 'ram', name: 'Vector 16GB DDR4-3200', price: 39, type: 'DDR4', size: 16, speed: 3200, sticks: 2, color: 0x222428, lvl: 1, desc: '2×8 GB · CL16' },
  { id: 'ram-d4-32', cat: 'ram', name: 'Vector 32GB DDR4-3600 RGB', price: 75, type: 'DDR4', size: 32, speed: 3600, sticks: 2, rgb: true, color: 0x2a2c30, lvl: 1, desc: '2×16 GB · CL18 · RGB' },
  { id: 'ram-d4-64', cat: 'ram', name: 'Vector 64GB DDR4-3200 (4×16)', price: 129, type: 'DDR4', size: 64, speed: 3200, sticks: 4, color: 0x222428, lvl: 2, desc: '4×16 GB · fills all slots' },
  { id: 'ram-d5-16', cat: 'ram', name: 'Nova 16GB DDR5-5200', price: 55, type: 'DDR5', size: 16, speed: 5200, sticks: 2, color: 0x1b1c1f, lvl: 1, desc: '2×8 GB · CL40' },
  { id: 'ram-d5-32', cat: 'ram', name: 'Nova 32GB DDR5-6000', price: 99, type: 'DDR5', size: 32, speed: 6000, sticks: 2, color: 0x1b1c1f, lvl: 1, desc: '2×16 GB · CL30' },
  { id: 'ram-d5-64', cat: 'ram', name: 'Nova 64GB DDR5-6400 RGB', price: 199, type: 'DDR5', size: 64, speed: 6400, sticks: 2, rgb: true, color: 0xe5e5e5, lvl: 3, desc: '2×32 GB · CL32 · RGB' },
  { id: 'ram-d5-128', cat: 'ram', name: 'Nova 128GB DDR5-6400 (4×32)', price: 389, type: 'DDR5', size: 128, speed: 6400, sticks: 4, rgb: true, color: 0x1b1c1f, lvl: 4, desc: '4×32 GB · XMP may be unstable!' },

  // ---- GPUs: perf relative, length mm, slots thick, power W, pins 0 = slot-powered
  { id: 'gpu-g50', cat: 'gpu', name: 'GeoForce G50 Low', price: 169, perf: 55, length: 180, slots: 2, power: 70, vram: 6, fans: 1, pins: 0, lvl: 1, desc: '6 GB · 70 W · no power cable' },
  { id: 'gpu-4060', cat: 'gpu', name: 'GeoForce G60', price: 299, perf: 100, length: 240, slots: 2, power: 115, vram: 8, fans: 2, pins: 8, lvl: 1, desc: '8 GB · 115 W · 240 mm' },
  { id: 'gpu-rx66', cat: 'gpu', name: 'Radiant RX 66', price: 249, perf: 88, length: 220, slots: 2, power: 130, vram: 8, fans: 2, pins: 8, lvl: 1, desc: '8 GB · 130 W · value pick' },
  { id: 'gpu-4070', cat: 'gpu', name: 'GeoForce G70 Super', price: 599, perf: 190, length: 285, slots: 2.5, power: 220, vram: 12, fans: 3, pins: 8, lvl: 2, desc: '12 GB · 220 W · 285 mm' },
  { id: 'gpu-7800', cat: 'gpu', name: 'Radiant RX 78 XT', price: 499, perf: 175, length: 310, slots: 2.5, power: 263, vram: 16, fans: 3, pins: 8, lvl: 2, desc: '16 GB · 263 W · 310 mm' },
  { id: 'gpu-4080', cat: 'gpu', name: 'GeoForce G80 Super', price: 999, perf: 260, length: 336, slots: 3, power: 320, vram: 16, fans: 3, pins: 16, lvl: 3, desc: '16 GB · 320 W · 336 mm' },
  { id: 'gpu-rx90', cat: 'gpu', name: 'Radiant RX 90 XTX', price: 899, perf: 250, length: 287, slots: 2.5, power: 355, vram: 24, fans: 3, pins: 8, lvl: 3, desc: '24 GB · 355 W · 287 mm' },
  { id: 'gpu-4090', cat: 'gpu', name: 'GeoForce G90 Ultra', price: 1799, perf: 340, length: 357, slots: 3.5, power: 450, vram: 24, fans: 3, pins: 16, lvl: 4, desc: '24 GB · 450 W · 357 mm · beast' },

  // ---- M.2 SSDs
  { id: 'ssd-500', cat: 'ssd', name: 'Swift 500GB NVMe', price: 39, size: 500, read: 3500, lvl: 1, desc: 'PCIe 3.0 · 3500 MB/s' },
  { id: 'ssd-1t', cat: 'ssd', name: 'Swift Pro 1TB NVMe', price: 79, size: 1000, read: 7000, lvl: 1, desc: 'PCIe 4.0 · 7000 MB/s' },
  { id: 'ssd-2t', cat: 'ssd', name: 'Swift Pro 2TB NVMe', price: 139, size: 2000, read: 7400, lvl: 2, desc: 'PCIe 4.0 · 7400 MB/s' },
  { id: 'ssd-4t', cat: 'ssd', name: 'Swift X 4TB Gen5', price: 349, size: 4000, read: 12000, lvl: 4, desc: 'PCIe 5.0 · 12 000 MB/s' },

  // ---- SATA drives (go in the drive cage, need SATA data + power cables)
  { id: 'sata-1t', cat: 'storage', name: 'Crisp 1TB SATA SSD', price: 59, kind: 'sata', size: 1000, read: 550, lvl: 1, desc: '2.5" SSD · 550 MB/s' },
  { id: 'hdd-4t', cat: 'storage', name: 'Spindle 4TB HDD', price: 79, kind: 'hdd', size: 4000, read: 190, lvl: 1, desc: '3.5" 7200 rpm · 190 MB/s' },
  { id: 'hdd-12t', cat: 'storage', name: 'Spindle 12TB NAS HDD', price: 219, kind: 'hdd', size: 12000, read: 260, lvl: 3, desc: '3.5" 7200 rpm · huge archive' },

  // ---- PSUs
  { id: 'psu-450', cat: 'psu', name: 'Ampere 450W', price: 39, watts: 450, eff: 0.8, lvl: 1, desc: '80+ White · non-modular' },
  { id: 'psu-550', cat: 'psu', name: 'Ampere 550W Bronze', price: 55, watts: 550, eff: 0.85, lvl: 1, desc: '80+ Bronze · non-modular' },
  { id: 'psu-750', cat: 'psu', name: 'Ampere 750W Gold', price: 99, watts: 750, eff: 0.9, lvl: 1, desc: '80+ Gold · fully modular' },
  { id: 'psu-1000', cat: 'psu', name: 'Ampere 1000W Platinum', price: 189, watts: 1000, eff: 0.92, lvl: 2, desc: '80+ Platinum · ATX 3.0' },
  { id: 'psu-1300', cat: 'psu', name: 'Ampere 1300W Titanium', price: 289, watts: 1300, eff: 0.94, lvl: 4, desc: '80+ Titanium · for extreme rigs' },

  // ---- Extras
  { id: 'fans-2', cat: 'fans', name: 'Breeze 120 Fan ×2', price: 25, count: 2, rgb: false, lvl: 1, desc: 'Two extra 120 mm top fans' },
  { id: 'fans-2rgb', cat: 'fans', name: 'Prism 120 ARGB ×2', price: 45, count: 2, rgb: true, lvl: 1, desc: 'Two ARGB top fans · rainbow!' },
  { id: 'wifi-6', cat: 'wifi', name: 'AirLink Wi-Fi 6 PCIe', price: 29, lvl: 1, desc: 'PCIe ×1 card with antennas' },
];

export const partById = (id) => PC_PARTS.find((p) => p.id === id);

/** Estimated full-load system draw at stock settings. */
export function pcPowerDraw(sel) {
  const cpu = sel.cpu ? sel.cpu.tdp * 1.15 : 0;
  const gpu = sel.gpu ? sel.gpu.power : 0;
  return Math.round(cpu + gpu + 60 + (sel.fans ? 6 : 0) + (sel.storage ? 8 : 0));
}

/** Compatibility issues for a parts list (shown in the shop; installs also enforce them). */
export function pcCompat(sel) {
  const issues = [];
  const { mobo, cpu, ram, gpu, cooler, psu } = sel;
  const kase = sel.case;
  if (mobo && cpu && mobo.socket !== cpu.socket) issues.push(`CPU socket ${cpu.socket} does not fit ${mobo.socket} motherboard.`);
  if (mobo && ram && mobo.ram !== ram.type) issues.push(`${ram.type} memory is not compatible with a ${mobo.ram} motherboard.`);
  if (kase && gpu && gpu.length > kase.maxGpu) issues.push(`GPU is ${gpu.length} mm long; case fits ${kase.maxGpu} mm.`);
  if (kase && cooler && cooler.kind !== 'aio' && cooler.height > kase.maxCooler) issues.push(`Cooler is ${cooler.height} mm tall; case fits ${kase.maxCooler} mm.`);
  if (kase && cooler && cooler.kind === 'aio' && cooler.rad > kase.maxRad) issues.push(`${cooler.rad} mm radiator does not fit (case max ${kase.maxRad} mm).`);
  if (kase && cooler && cooler.kind === 'aio' && sel.fans) issues.push('Top fans and an AIO radiator share the same top mount — pick one.');
  if (psu) {
    const draw = pcPowerDraw(sel);
    if (draw > psu.watts) issues.push(`System draws ~${draw} W but PSU is ${psu.watts} W.`);
  }
  if (!sel.ssd && !sel.storage && (sel.mobo || sel.cpu)) issues.push('No storage drive — nowhere to install the OS.');
  return issues;
}

/** Soft warnings that don't stop the build. */
export function pcWarnings(sel) {
  const w = [];
  if (sel.cpu && sel.cooler && sel.cooler.capacity < sel.cpu.tdp) w.push(`Cooler (${sel.cooler.capacity} W) is weak for a ${sel.cpu.tdp} W CPU — expect throttling.`);
  if (sel.psu && pcPowerDraw(sel) > sel.psu.watts * 0.85 && pcPowerDraw(sel) <= sel.psu.watts) w.push('PSU will run near its limit; overclocking may trip it.');
  if (!sel.gpu && sel.cpu && !sel.cpu.igpu) w.push('This CPU has no integrated graphics — you need a GPU for display output.');
  if (sel.storage && sel.storage.kind === 'hdd' && !sel.ssd) w.push('Booting from a hard drive works, but it will be slow.');
  if (sel.wifi && sel.mobo && sel.mobo.wifi) w.push('Motherboard already has Wi-Fi.');
  if (sel.ram && sel.ram.sticks === 4 && sel.ram.type === 'DDR5' && sel.ram.speed > 5600) w.push('4 DDR5 sticks at high speed are often unstable with XMP on.');
  return w;
}
