// Lightweight DOM effects (cheap on mobile: CSS transforms only).
export function confetti(n = 70) {
  const wrap = document.createElement('div');
  wrap.className = 'confetti';
  const colors = ['#3fb6ff', '#4be08a', '#ffc23f', '#ff5d8f', '#b07dff', '#ffffff'];
  for (let i = 0; i < n; i++) {
    const p = document.createElement('i');
    p.style.left = Math.random() * 100 + '%';
    p.style.background = colors[i % colors.length];
    p.style.animationDelay = Math.random() * 0.6 + 's';
    p.style.animationDuration = 1.8 + Math.random() * 1.6 + 's';
    p.style.transform = `rotate(${Math.random() * 360}deg)`;
    wrap.append(p);
  }
  document.body.append(wrap);
  setTimeout(() => wrap.remove(), 4200);
}

export function stars(n, max = 5) {
  return '★'.repeat(n) + '☆'.repeat(Math.max(0, max - n));
}
