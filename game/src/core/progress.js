// XP, workshop levels, part unlocks and achievements.
import { get, save } from './save.js';
import { toast } from '../ui/ui.js';
import { sfx } from './audio.js';

export const LEVELS = [0, 150, 400, 800, 1400, 2200, 3300, 4800];
export const LEVEL_NAMES = ['Apprentice', 'Hobbyist', 'Technician', 'Builder', 'Pro Builder', 'Master Tech', 'Hardware Guru', 'Legend'];

export const ACHIEVEMENTS = {
  first_boot: ['First POST', 'Boot a PC you built yourself.'],
  first_job: ['Open for Business', 'Complete your first client job.'],
  five_star: ['Five Stars', 'Earn a 5★ rating from a client.'],
  repair: ['Doctor PC', 'Fix a broken computer.'],
  bsod: ['Blue Screen of Death', 'Crash a PC. It happens to the best of us.'],
  overclock: ['Overclocker', 'Pass a stress test with a +300 MHz CPU overclock.'],
  cool: ['Cool Customer', 'Pass a stress test with the CPU under 60 °C.'],
  cables: ['Cable Master', 'Tie down every cable in a build.'],
  zap: ['Zapped!', 'Damage a part with static electricity. Wear the strap!'],
  emark30k: ['Speed Demon', 'Score 30,000+ in E-Mark.'],
  neon: ['Neon Pro', 'Score 1,500+ in Neon Drift.'],
  phone: ['Pocket Engineer', 'Boot a phone you built.'],
  burn: ['Magic Smoke', 'Burn out a component on the bench.'],
  blink: ['It Blinks!', 'Build a blinking circuit.'],
  circuits: ['Circuit Wizard', 'Complete every electronics project.'],
  rich: ['Big Spender', 'Have $5,000 in your wallet.'],
};

export function level(xp = get().xp || 0) {
  let l = 1;
  for (let i = 0; i < LEVELS.length; i++) if (xp >= LEVELS[i]) l = i + 1;
  return l;
}

export function levelProgress(xp = get().xp || 0) {
  const l = level(xp);
  const lo = LEVELS[l - 1], hi = LEVELS[l] ?? lo + 2000;
  return { level: l, name: LEVEL_NAMES[l - 1], into: xp - lo, need: hi - lo, pct: Math.min(1, (xp - lo) / (hi - lo)) };
}

export function addXp(n) {
  const s = get();
  const before = level(s.xp || 0);
  s.xp = (s.xp || 0) + n;
  const after = level(s.xp);
  save();
  if (after > before) {
    setTimeout(() => { sfx.success(); toast(`⬆ Level ${after}: ${LEVEL_NAMES[after - 1]}! New parts unlocked.`, 'ok', 4000); }, 900);
  }
  return after > before;
}

export function unlock(id) {
  const s = get();
  s.ach = s.ach || {};
  if (s.ach[id] || !ACHIEVEMENTS[id]) return false;
  s.ach[id] = Date.now();
  s.xp = (s.xp || 0) + 40;
  save();
  setTimeout(() => { sfx.coin(); toast(`🏆 ${ACHIEVEMENTS[id][0]} — ${ACHIEVEMENTS[id][1]}`, 'ok', 3800); }, 400);
  return true;
}

export function isUnlocked(part) { return (part.lvl || 1) <= level(); }

export function checkWallet() { if (get().money >= 5000) unlock('rich'); }
