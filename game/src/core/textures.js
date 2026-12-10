// Procedural canvas textures. Everything is generated at runtime so the APK stays tiny
// and no external image assets are needed. Results are cached by key.
import * as THREE from 'three';

const cache = new Map();

function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function make(key, w, h, draw, opts = {}) {
  if (cache.has(key)) return cache.get(key);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = opts.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (opts.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(opts.repeat[0], opts.repeat[1]); }
  cache.set(key, t);
  return t;
}

export function woodTexture() {
  return make('wood', 512, 512, (g, w, h) => {
    const r = rng(7);
    g.fillStyle = '#5a3a22'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 1) {
      const v = Math.sin(y * 0.09 + Math.sin(y * 0.013) * 6) * 0.5 + 0.5;
      g.fillStyle = `rgba(${40 + v * 60},${24 + v * 36},${12 + v * 18},0.55)`;
      g.fillRect(0, y, w, 1);
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(20,10,4,${r() * 0.15})`;
      g.fillRect(r() * w, r() * h, r() * 120, 1);
    }
  }, { repeat: [3, 2] });
}

export function matTexture() {
  return make('mat', 512, 512, (g, w, h) => {
    g.fillStyle = '#26323f'; g.fillRect(0, 0, w, h);
    const r = rng(3);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.03})`; g.fillRect(r() * w, r() * h, 2, 2); }
    g.strokeStyle = 'rgba(160,190,220,0.18)'; g.lineWidth = 1;
    for (let i = 0; i <= w; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); }
    g.fillStyle = 'rgba(200,220,255,0.35)'; g.font = 'bold 22px sans-serif';
    g.fillText('ESD SAFE WORK AREA', 14, h - 16);
  });
}

/** Printed circuit board with traces, vias and silkscreen. */
export function pcbTexture(key, base = '#1d3b2a', trace = '#2f6b45', seed = 1, w = 512, h = 512, silk = '') {
  return make('pcb:' + key, w, h, (g) => {
    const r = rng(seed);
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.strokeStyle = trace; g.lineCap = 'round';
    for (let i = 0; i < 160; i++) {
      g.lineWidth = 1 + r() * 2.5;
      let x = r() * w, y = r() * h;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        const horiz = r() > 0.5;
        const d = (r() - 0.5) * 160;
        if (horiz) x += d; else y += d;
        if (r() > 0.6) { x += d * 0.5; y += d * 0.5; }
        g.lineTo(x, y);
      }
      g.stroke();
    }
    for (let i = 0; i < 300; i++) {
      const x = r() * w, y = r() * h;
      g.fillStyle = '#b89c55'; g.beginPath(); g.arc(x, y, 1.8, 0, 7); g.fill();
      g.fillStyle = base; g.beginPath(); g.arc(x, y, 0.7, 0, 7); g.fill();
    }
    if (silk) {
      g.fillStyle = 'rgba(240,240,240,0.85)'; g.font = `bold ${Math.round(w / 18)}px sans-serif`;
      g.fillText(silk, w * 0.06, h * 0.94);
    }
  });
}

/** Chip / package top with laser-etched marking. */
export function chipTexture(label, sub = '', bg = '#1b1c20', fg = '#c9ccd2', w = 256, h = 256) {
  return make(`chip:${label}:${sub}:${bg}`, w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    const grd = g.createLinearGradient(0, 0, w, h);
    grd.addColorStop(0, 'rgba(255,255,255,0.06)'); grd.addColorStop(1, 'rgba(0,0,0,0.15)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.textAlign = 'center';
    g.font = `bold ${Math.round(h / 7)}px sans-serif`;
    g.fillText(label, w / 2, h * 0.48);
    if (sub) { g.font = `${Math.round(h / 12)}px monospace`; g.fillText(sub, w / 2, h * 0.66); }
    g.beginPath(); g.arc(w * 0.12, h * 0.12, w * 0.03, 0, 7); g.fill();
  });
}

/** Simple sticker / label texture. */
export function labelTexture(text, bg = '#e8e8e8', fg = '#111', w = 512, h = 128, font = 'bold 54px sans-serif') {
  return make(`label:${text}:${bg}:${fg}:${w}x${h}`, w, h, (g) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    const lines = text.split('\n');
    lines.forEach((l, i) => g.fillText(l, w / 2, h / 2 + (i - (lines.length - 1) / 2) * h / (lines.length + 0.6)));
  });
}

/** Fine brushed-metal roughness map. */
export function brushedTexture() {
  return make('brushed', 256, 256, (g, w, h) => {
    const r = rng(11);
    g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2500; i++) {
      const v = 90 + r() * 90;
      g.fillStyle = `rgba(${v},${v},${v},0.25)`;
      g.fillRect(r() * w, r() * h, 20 + r() * 80, 1);
    }
  }, { linear: true, repeat: [2, 2] });
}

/** Perforated mesh for case front panels (alpha map). */
export function meshAlphaTexture() {
  return make('meshAlpha', 256, 256, (g, w, h) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#000';
    for (let y = 0; y < h; y += 8) for (let x = (y / 8) % 2 ? 4 : 0; x < w; x += 8) { g.beginPath(); g.arc(x + 4, y + 4, 2.7, 0, 7); g.fill(); }
  }, { linear: true, repeat: [6, 12] });
}

/** Breadboard-style module board with silkscreen grid. */
export function boardTexture(cols, rows) {
  return make(`board:${cols}x${rows}`, 1024, Math.round(1024 * rows / cols), (g, w, h) => {
    g.fillStyle = '#a9a391'; g.fillRect(0, 0, w, h);
    const r = rng(5);
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${r() * 0.025})`; g.fillRect(r() * w, r() * h, 3, 3); }
    const sx = w / cols, sy = h / rows;
    g.strokeStyle = 'rgba(120,110,90,0.35)'; g.lineWidth = 2;
    for (let c = 0; c < cols; c++) for (let rr = 0; rr < rows; rr++) {
      g.strokeRect(c * sx + sx * 0.2, rr * sy + sy * 0.2, sx * 0.6, sy * 0.6);
    }
    g.fillStyle = 'rgba(200,40,40,0.8)'; g.fillRect(0, 0, w, 6);
    g.fillStyle = 'rgba(40,60,200,0.8)'; g.fillRect(0, h - 6, w, 6);
    g.fillStyle = 'rgba(60,60,60,0.6)'; g.font = 'bold 20px monospace';
    for (let c = 0; c < cols; c++) g.fillText(String.fromCharCode(65 + c), c * sx + sx / 2 - 6, 24);
    for (let rr = 0; rr < rows; rr++) g.fillText(String(rr + 1), 6, rr * sy + sy / 2 + 7);
  });
}

/** A live canvas texture that callers can redraw (phone screens, monitors). */
export function dynamicTexture(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return { canvas: c, ctx: c.getContext('2d'), texture: t };
}
