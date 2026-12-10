// Smartphone component catalog (fictional brands, realistic specs).
export const PHONE_CATEGORIES = [
  { id: 'frame', name: 'Frame', required: true },
  { id: 'display', name: 'Display', required: true },
  { id: 'board', name: 'Logic Board / SoC', required: true },
  { id: 'battery', name: 'Battery', required: true },
  { id: 'camera', name: 'Camera Module', required: true },
  { id: 'speaker', name: 'Speaker', required: true },
  { id: 'port', name: 'USB-C Port Flex', required: true },
  { id: 'back', name: 'Back Cover', required: true },
];

// size: 'S' 6.1", 'L' 6.7"
export const PHONE_PARTS = [
  { id: 'fr-s-alu', cat: 'frame', name: 'Aluminium Frame 6.1"', price: 35, size: 'S', color: 0x9aa3ad, desc: 'Compact 6.1" chassis' },
  { id: 'fr-s-ti', cat: 'frame', name: 'Titanium Frame 6.1"', price: 85, size: 'S', color: 0x8a8378, desc: 'Lightweight titanium' },
  { id: 'fr-l-alu', cat: 'frame', name: 'Aluminium Frame 6.7"', price: 45, size: 'L', color: 0x2b3038, desc: 'Large 6.7" chassis' },

  { id: 'dp-s-lcd', cat: 'display', name: '6.1" IPS LCD 60Hz', price: 39, size: 'S', panel: 'LCD', hz: 60, nits: 600, power: 1.1, desc: '1080p · 60 Hz' },
  { id: 'dp-s-oled', cat: 'display', name: '6.1" OLED 120Hz', price: 99, size: 'S', panel: 'OLED', hz: 120, nits: 1600, power: 0.9, desc: '1170p · 120 Hz · HDR' },
  { id: 'dp-l-oled', cat: 'display', name: '6.7" LTPO OLED 120Hz', price: 139, size: 'L', panel: 'OLED', hz: 120, nits: 2000, power: 1.0, desc: '1290p · 1–120 Hz LTPO' },
  { id: 'dp-l-144', cat: 'display', name: '6.7" Gaming OLED 144Hz', price: 159, size: 'L', panel: 'OLED', hz: 144, nits: 1800, power: 1.15, lvl: 2, desc: '1440p · 144 Hz · 720 Hz touch' },
  { id: 'dp-l-lcd', cat: 'display', name: '6.7" IPS LCD 90Hz', price: 49, size: 'L', panel: 'LCD', hz: 90, nits: 550, power: 1.3, desc: '1080p · 90 Hz' },

  { id: 'bd-lite', cat: 'board', name: 'Snapcore 4 Lite', price: 59, perf: 100, power: 1.6, ram: 4, storage: 64, modem: '4G', desc: '4 GB RAM · 64 GB · 4G' },
  { id: 'bd-mid', cat: 'board', name: 'Dimension 8050', price: 129, perf: 210, power: 1.9, ram: 8, storage: 256, modem: '5G', desc: '8 GB RAM · 256 GB · 5G' },
  { id: 'bd-game', cat: 'board', name: 'Snapcore 8 Elite Gaming', price: 299, perf: 420, power: 2.6, ram: 24, storage: 1024, modem: '5G', lvl: 3, desc: '24 GB · 1 TB · vapour chamber' },
  { id: 'bd-flag', cat: 'board', name: 'Snapcore 8 Elite', price: 249, perf: 380, power: 2.3, ram: 16, storage: 512, modem: '5G', desc: '16 GB RAM · 512 GB · 5G' },

  { id: 'bt-s-3200', cat: 'battery', name: 'Li-ion 3200 mAh', price: 15, size: 'S', mah: 3200, desc: 'Fits 6.1" frames' },
  { id: 'bt-s-4000', cat: 'battery', name: 'Si-C 4000 mAh', price: 32, size: 'S', mah: 4000, desc: 'High density · fits 6.1"' },
  { id: 'bt-l-5000', cat: 'battery', name: 'Li-ion 5000 mAh', price: 25, size: 'L', mah: 5000, desc: 'Fits 6.7" frames' },
  { id: 'bt-l-6000', cat: 'battery', name: 'Si-C 6000 mAh', price: 59, size: 'L', mah: 6000, lvl: 2, desc: 'Huge capacity · fits 6.7"' },
  { id: 'bt-l-5500', cat: 'battery', name: 'Si-C 5500 mAh', price: 45, size: 'L', mah: 5500, desc: 'High density · fits 6.7"' },

  { id: 'cam-single', cat: 'camera', name: 'Single 50MP', price: 25, lenses: 1, mp: 50, camScore: 70, desc: '50 MP main' },
  { id: 'cam-dual', cat: 'camera', name: 'Dual 50MP + UW', price: 59, lenses: 2, mp: 50, camScore: 110, desc: 'Main + ultra-wide' },
  { id: 'cam-triple', cat: 'camera', name: 'Triple Pro 200MP', price: 129, lenses: 3, mp: 200, camScore: 160, desc: 'Main + UW + 5× periscope' },

  { id: 'spk-mono', cat: 'speaker', name: 'Mono Speaker', price: 6, stereo: false, desc: 'Bottom-firing' },
  { id: 'spk-stereo', cat: 'speaker', name: 'Stereo Speaker Kit', price: 18, stereo: true, desc: 'Stereo with earpiece' },

  { id: 'port-usb2', cat: 'port', name: 'USB-C 2.0 Flex (18W)', price: 5, watts: 18, desc: '18 W charging' },
  { id: 'port-usb3', cat: 'port', name: 'USB-C 3.2 Flex (65W)', price: 14, watts: 65, desc: '65 W fast charging' },

  { id: 'bk-glass-blk', cat: 'back', name: 'Glass Back – Obsidian', price: 19, color: 0x111316, desc: 'Frosted glass' },
  { id: 'bk-glass-blue', cat: 'back', name: 'Glass Back – Ocean', price: 19, color: 0x23466e, desc: 'Frosted glass' },
  { id: 'bk-glass-sand', cat: 'back', name: 'Glass Back – Sand', price: 19, color: 0xcdbb9b, desc: 'Frosted glass' },
  { id: 'bk-carbon', cat: 'back', name: 'Carbon Fibre Back', price: 39, color: 0x1d1f22, lvl: 2, desc: 'Woven carbon · premium' },
  { id: 'bk-glass-mint', cat: 'back', name: 'Glass Back – Mint', price: 19, color: 0x8fc9b0, desc: 'Frosted glass' },
];

export const phonePartById = (id) => PHONE_PARTS.find((p) => p.id === id);

export function phoneCompat(sel) {
  const issues = [];
  const fr = sel.frame;
  if (fr && sel.display && sel.display.size !== fr.size) issues.push(`Display size does not match the ${fr.size === 'S' ? '6.1"' : '6.7"'} frame.`);
  if (fr && sel.battery && sel.battery.size !== fr.size) issues.push(`Battery is shaped for a ${sel.battery.size === 'S' ? '6.1"' : '6.7"'} frame.`);
  if (fr && sel.camera && fr.size === 'S' && sel.camera.lenses === 3 && sel.board && sel.board.id === 'bd-lite') issues.push('The Lite SoC has no ISP lanes for a triple camera.');
  return issues;
}

export function phoneStats(sel) {
  const b = sel.board, d = sel.display, bat = sel.battery;
  const perf = b ? b.perf : 0;
  const power = ((b ? b.power : 2) + (d ? d.power * (d.hz / 90) : 1)) * 0.5;
  const hours = bat ? Math.round((bat.mah * 3.85) / 1000 / power * 10) / 10 : 0;
  const cam = sel.camera ? sel.camera.camScore : 0;
  const disp = d ? (d.panel === 'OLED' ? 60 : 30) + d.hz / 3 + d.nits / 100 : 0;
  const score = Math.round(perf * 1200 + cam * 900 + disp * 800 + hours * 4000);
  return { perf, hours, cam, disp: Math.round(disp), score };
}
