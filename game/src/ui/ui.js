// Minimal DOM helpers for the HTML overlay UI.
import { sfx } from '../core/audio.js';

export const root = () => document.getElementById('ui');

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), (e) => { if (k === 'onClick') sfx.ui(); v(e); });
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function clearUI() { root().innerHTML = ''; }

export function mount(el) { root().append(el); return el; }

let toastTimer = null;
export function toast(msg, kind = 'info', ms = 2600) {
  let t = document.getElementById('toast');
  if (!t) { t = h('div', { id: 'toast' }); document.body.append(t); }
  t.className = `toast show ${kind}`;
  t.textContent = msg;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = 'toast'), ms);
}

export function modal(title, body, buttons = [{ label: 'OK' }]) {
  return new Promise((resolve) => {
    const wrap = h('div', { class: 'modal-wrap' });
    const close = (v) => { wrap.remove(); resolve(v); };
    wrap.append(h('div', { class: 'modal' },
      h('h2', {}, title),
      typeof body === 'string' ? h('div', { class: 'modal-body', html: body }) : h('div', { class: 'modal-body' }, body),
      h('div', { class: 'modal-btns' }, buttons.map((b) => h('button', { class: `btn ${b.kind || ''}`, onClick: () => close(b.value ?? b.label) }, b.label)))
    ));
    document.body.append(wrap);
  });
}

export const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
