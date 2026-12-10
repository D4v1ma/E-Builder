// PC component catalog. Names are generic/fictional; specs reflect realistic ranges.
export const PC_CATEGORIES = [
  { id: 'case', name: 'Case', required: true },
  { id: 'mobo', name: 'Motherboard', required: true },
  { id: 'cpu', name: 'CPU', required: true },
  { id: 'cooler', name: 'CPU Cooler', required: true },
  { id: 'ram', name: 'Memory', required: true },
  { id: 'gpu', name: 'Graphics Card', required: false },
  { id: 'ssd', name: 'M.2 SSD', required: true },
  { id: 'psu', name: 'Power Supply', required: true },
];

export const PC_PARTS = [
  // Cases: maxGpu (mm), maxCooler (mm)
  { id: 'case-air', cat: 'case', name: 'Aero M Mid-Tower', price: 79, color: 0x1b1d21, maxGpu: 330, maxCooler: 160, fans: 2, desc: 'Mesh front, 2 fans, budget friendly.' },
  { id: 'case-flow', cat: 'case', name: 'Flowline 500 RGB', price: 119, color: 0x202226, maxGpu: 380, maxCooler: 170, fans: 3, rgb: true, desc: '3 ARGB fans, tempered glass.' },
  { id: 'case-snow', cat: 'case', name: 'Glacier White', price: 139, color: 0xdedfe2, maxGpu: 400, maxCooler: 175, fans: 3, rgb: true, desc: 'White steel, high airflow.' },

  // Motherboards
  { id: 'mb-b650', cat: 'mobo', name: 'Volt B650M', price: 149, socket: 'AM5', ram: 'DDR5', ramSlots: 4, m2: true, color: 0x1f2328, desc: 'AM5 · DDR5 · PCIe 4.0' },
  { id: 'mb-x670', cat: 'mobo', name: 'Volt X670E Hero', price: 289, socket: 'AM5', ram: 'DDR5', ramSlots: 4, m2: true, color: 0x111316, accent: 0xc23b3b, desc: 'AM5 · DDR5 · PCIe 5.0 · overclock' },
  { id: 'mb-b760', cat: 'mobo', name: 'Nexa B760 WiFi', price: 129, socket: 'LGA1700', ram: 'DDR4', ramSlots: 4, m2: true, color: 0x232a2e, desc: 'LGA1700 · DDR4 · Wi-Fi' },
  { id: 'mb-z790', cat: 'mobo', name: 'Nexa Z790 Pro', price: 239, socket: 'LGA1700', ram: 'DDR5', ramSlots: 4, m2: true, color: 0x15181b, accent: 0x3b7bc2, desc: 'LGA1700 · DDR5 · overclock' },

  // CPUs: perf is a relative multi-thread score, tdp in W
  { id: 'cpu-r5', cat: 'cpu', name: 'Ryzon 5 7600', price: 199, socket: 'AM5', cores: 6, ghz: 5.1, perf: 100, tdp: 65, desc: '6C/12T · 5.1 GHz · 65 W' },
  { id: 'cpu-r7', cat: 'cpu', name: 'Ryzon 7 7800X', price: 369, socket: 'AM5', cores: 8, ghz: 5.0, perf: 140, tdp: 120, desc: '8C/16T · 5.0 GHz · 120 W' },
  { id: 'cpu-r9', cat: 'cpu', name: 'Ryzon 9 7950X', price: 549, socket: 'AM5', cores: 16, ghz: 5.7, perf: 230, tdp: 170, desc: '16C/32T · 5.7 GHz · 170 W' },
  { id: 'cpu-i5', cat: 'cpu', name: 'Corex 5-13400F', price: 189, socket: 'LGA1700', cores: 10, ghz: 4.6, perf: 105, tdp: 65, desc: '10C/16T · 4.6 GHz · 65 W' },
  { id: 'cpu-i7', cat: 'cpu', name: 'Corex 7-14700K', price: 389, socket: 'LGA1700', cores: 20, ghz: 5.6, perf: 190, tdp: 190, desc: '20C/28T · 5.6 GHz · 190 W' },

  // Coolers: capacity in W, height in mm
  { id: 'cool-stock', cat: 'cooler', name: 'Basic Spire', price: 19, kind: 'low', capacity: 95, height: 70, desc: 'Low-profile, up to 95 W' },
  { id: 'cool-tower', cat: 'cooler', name: 'Frostbite T4', price: 45, kind: 'tower', capacity: 180, height: 155, desc: 'Single tower, up to 180 W' },
  { id: 'cool-dual', cat: 'cooler', name: 'Frostbite D15', price: 99, kind: 'dual', capacity: 250, height: 165, desc: 'Dual tower, up to 250 W' },

  // Memory: per kit of 2 sticks
  { id: 'ram-d4-16', cat: 'ram', name: 'Vector 16GB DDR4-3200', price: 39, type: 'DDR4', size: 16, speed: 3200, sticks: 2, color: 0x222428, desc: '2×8 GB · CL16' },
  { id: 'ram-d4-32', cat: 'ram', name: 'Vector 32GB DDR4-3600 RGB', price: 75, type: 'DDR4', size: 32, speed: 3600, sticks: 2, rgb: true, color: 0x2a2c30, desc: '2×16 GB · CL18 · RGB' },
  { id: 'ram-d5-32', cat: 'ram', name: 'Nova 32GB DDR5-6000', price: 99, type: 'DDR5', size: 32, speed: 6000, sticks: 2, color: 0x1b1c1f, desc: '2×16 GB · CL30' },
  { id: 'ram-d5-64', cat: 'ram', name: 'Nova 64GB DDR5-6400 RGB', price: 199, type: 'DDR5', size: 64, speed: 6400, sticks: 2, rgb: true, color: 0xe5e5e5, desc: '2×32 GB · CL32 · RGB' },

  // GPUs: perf relative, length mm, slots thick, power W
  { id: 'gpu-4060', cat: 'gpu', name: 'GeoForce G60', price: 299, perf: 100, length: 240, slots: 2, power: 115, vram: 8, fans: 2, desc: '8 GB · 115 W · 240 mm' },
  { id: 'gpu-7800', cat: 'gpu', name: 'Radiant RX 78 XT', price: 499, perf: 175, length: 310, slots: 2.5, power: 263, vram: 16, fans: 3, desc: '16 GB · 263 W · 310 mm' },
  { id: 'gpu-4080', cat: 'gpu', name: 'GeoForce G80 Super', price: 999, perf: 260, length: 336, slots: 3, power: 320, vram: 16, fans: 3, desc: '16 GB · 320 W · 336 mm' },
  { id: 'gpu-4090', cat: 'gpu', name: 'GeoForce G90 Ultra', price: 1799, perf: 340, length: 357, slots: 3.5, power: 450, vram: 24, fans: 3, desc: '24 GB · 450 W · 357 mm' },

  // SSDs
  { id: 'ssd-500', cat: 'ssd', name: 'Swift 500GB NVMe', price: 39, size: 500, read: 3500, desc: 'PCIe 3.0 · 3500 MB/s' },
  { id: 'ssd-1t', cat: 'ssd', name: 'Swift Pro 1TB NVMe', price: 79, size: 1000, read: 7000, desc: 'PCIe 4.0 · 7000 MB/s' },
  { id: 'ssd-2t', cat: 'ssd', name: 'Swift Pro 2TB NVMe', price: 139, size: 2000, read: 7400, desc: 'PCIe 4.0 · 7400 MB/s' },

  // PSUs
  { id: 'psu-550', cat: 'psu', name: 'Ampere 550W Bronze', price: 55, watts: 550, eff: 0.85, desc: '80+ Bronze · non-modular' },
  { id: 'psu-750', cat: 'psu', name: 'Ampere 750W Gold', price: 99, watts: 750, eff: 0.9, desc: '80+ Gold · fully modular' },
  { id: 'psu-1000', cat: 'psu', name: 'Ampere 1000W Platinum', price: 189, watts: 1000, eff: 0.92, desc: '80+ Platinum · ATX 3.0' },
];

export const partById = (id) => PC_PARTS.find((p) => p.id === id);

/** Estimated full-load system draw. */
export function pcPowerDraw(sel) {
  const cpu = sel.cpu ? sel.cpu.tdp * 1.15 : 0;
  const gpu = sel.gpu ? sel.gpu.power : 0;
  return Math.round(cpu + gpu + 60);
}

/** Compatibility issues for a parts list (used in the shop and in POST). */
export function pcCompat(sel) {
  const issues = [];
  const { mobo, cpu, ram, gpu, cooler, psu } = sel;
  const kase = sel.case;
  if (mobo && cpu && mobo.socket !== cpu.socket) issues.push(`CPU socket ${cpu.socket} does not fit ${mobo.socket} motherboard.`);
  if (mobo && ram && mobo.ram !== ram.type) issues.push(`${ram.type} memory is not compatible with a ${mobo.ram} motherboard.`);
  if (kase && gpu && gpu.length > kase.maxGpu) issues.push(`GPU is ${gpu.length} mm long; case fits ${kase.maxGpu} mm.`);
  if (kase && cooler && cooler.height > kase.maxCooler) issues.push(`Cooler is ${cooler.height} mm tall; case fits ${kase.maxCooler} mm.`);
  if (psu) {
    const draw = pcPowerDraw(sel);
    if (draw > psu.watts) issues.push(`System draws ~${draw} W but PSU is ${psu.watts} W.`);
  }
  return issues;
}

/** Soft warnings that don't stop the build. */
export function pcWarnings(sel) {
  const w = [];
  if (sel.cpu && sel.cooler && sel.cooler.capacity < sel.cpu.tdp) w.push(`Cooler (${sel.cooler.capacity} W) is weak for a ${sel.cpu.tdp} W CPU — expect throttling.`);
  if (sel.psu && pcPowerDraw(sel) > sel.psu.watts * 0.85 && pcPowerDraw(sel) <= sel.psu.watts) w.push('PSU will run near its limit; consider more headroom.');
  if (!sel.gpu && sel.cpu && sel.cpu.socket === 'LGA1700' && /F$/.test(sel.cpu.name)) w.push('This CPU has no integrated graphics — you need a GPU for display output.');
  return w;
}
