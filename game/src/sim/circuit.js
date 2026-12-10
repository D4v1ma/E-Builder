// DC circuit simulator using Modified Nodal Analysis with Norton-equivalent sources.
//
// Every element is reduced to a conductance G between nodes a and b plus an internal
// source term, so that the current flowing a -> b through the element is
//     I = G * (Va - Vb) - J
// Batteries (EMF E, internal resistance r): G = 1/r, J = E/r.
// LEDs (piecewise linear diode): ON  -> G = 1/Ron, J = Vf/Ron ;  OFF -> G = Goff, J = 0.
// Resistive loads (resistor, wire, closed switch, motor, lamp, buzzer, pot): J = 0.
// Non-linear elements are resolved by iterating their ON/OFF states until consistent.

export const G_OFF = 1e-9;
const G_LEAK = 1e-9;

/**
 * @param elements array of { a, b, kind: 'R'|'V'|'D', R, E, r, Vf, Ron, open }
 *                 a/b are arbitrary hashable node keys.
 * @returns { V: Map(node->volts), I: number[] current a->b per element, ok }
 */
export function solve(elements) {
  const nodes = new Map();
  for (const e of elements) {
    if (!nodes.has(e.a)) nodes.set(e.a, nodes.size);
    if (!nodes.has(e.b)) nodes.set(e.b, nodes.size);
  }
  const n = nodes.size;
  const I = new Array(elements.length).fill(0);
  const V = new Map();
  if (n === 0) return { V, I, ok: true };

  const on = elements.map((e) => e.kind === 'D' && false);
  let x = new Float64Array(n);
  let iter = 0;
  for (; iter < 40; iter++) {
    const A = Array.from({ length: n }, () => new Float64Array(n));
    const b = new Float64Array(n);
    for (let k = 0; k < n; k++) A[k][k] += G_LEAK;
    elements.forEach((e, i) => {
      const [G, J] = stamp(e, on[i]);
      const p = nodes.get(e.a), q = nodes.get(e.b);
      A[p][p] += G; A[q][q] += G; A[p][q] -= G; A[q][p] -= G;
      b[p] += J; b[q] -= J;
    });
    x = gauss(A, b);
    let changed = false;
    elements.forEach((e, i) => {
      if (e.kind !== 'D' || e.open) return;
      const vd = x[nodes.get(e.a)] - x[nodes.get(e.b)];
      const want = vd > e.Vf;
      if (want !== on[i]) { on[i] = want; changed = true; }
    });
    if (!changed) break;
  }
  elements.forEach((e, i) => {
    const [G, J] = stamp(e, on[i]);
    I[i] = G * (x[nodes.get(e.a)] - x[nodes.get(e.b)]) - J;
  });
  for (const [key, idx] of nodes) V.set(key, x[idx]);
  return { V, I, ok: iter < 40 };
}

function stamp(e, isOn) {
  if (e.open) return [G_OFF, 0];
  switch (e.kind) {
    case 'V': return [1 / e.r, e.E / e.r];
    case 'D': return isOn ? [1 / e.Ron, e.Vf / e.Ron] : [G_OFF, 0];
    default: return [1 / Math.max(e.R, 1e-4), 0];
  }
}

function gauss(A, b) {
  const n = b.length;
  for (let c = 0; c < n; c++) {
    let piv = c, best = Math.abs(A[c][c]);
    for (let r = c + 1; r < n; r++) { const v = Math.abs(A[r][c]); if (v > best) { best = v; piv = r; } }
    if (best < 1e-18) continue;
    if (piv !== c) { [A[c], A[piv]] = [A[piv], A[c]]; [b[c], b[piv]] = [b[piv], b[c]]; }
    const inv = 1 / A[c][c];
    for (let r = c + 1; r < n; r++) {
      const f = A[r][c] * inv;
      if (!f) continue;
      const Ar = A[r], Ac = A[c];
      for (let k = c; k < n; k++) Ar[k] -= f * Ac[k];
      b[r] -= f * b[c];
    }
  }
  const x = new Float64Array(n);
  for (let r = n - 1; r >= 0; r--) {
    let s = b[r];
    for (let k = r + 1; k < n; k++) s -= A[r][k] * x[k];
    x[r] = Math.abs(A[r][r]) < 1e-18 ? 0 : s / A[r][r];
  }
  return x;
}

export function fmtSI(v, unit) {
  const a = Math.abs(v);
  if (a >= 1) return `${v.toFixed(2)} ${unit}`;
  if (a >= 1e-3) return `${(v * 1e3).toFixed(1)} m${unit}`;
  if (a >= 1e-6) return `${(v * 1e6).toFixed(0)} µ${unit}`;
  return `0 ${unit}`;
}
