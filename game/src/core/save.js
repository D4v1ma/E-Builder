// Persistent progress (localStorage works in Android WebView and Electron).
const KEY = 'ebuilder.save.v1';

const defaults = () => ({
  money: 1500,
  rep: 0,
  completed: {},
  builds: 0,
  xp: 0,
  ach: {},
  stats: {},
  settings: { quality: null, sound: true, tutorial: true },
});

let state = null;

export function load() {
  try { state = { ...defaults(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { state = defaults(); }
  state.settings = { ...defaults().settings, ...state.settings };
  return state;
}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage full / disabled */ }
}

export function get() { return state || load(); }

export function reset() { state = defaults(); save(); return state; }
