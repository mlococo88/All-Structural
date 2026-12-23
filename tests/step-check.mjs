// Checks the worked steps of a calculation report (shared/steps.js): the substituted line of a step is computed with its units and must
// give the value shown, in the unit shown. A number without its unit, a wrong unit or a wrong substitution is reported.
//   checkStep({ id, label, sub, value, unit, d }) -> '' (agrees), or what is wrong;  '' also for a step without a substituted line
//   'X \\ge Y' (or \\le): X is the value shown, Y is in the same unit
//   evalTeX(sub) -> { v, F, L } in lb and in (force and length exponents); throws on anything it cannot read
// Units are treated as algebra: 12 in/ft and 1000 lb/kip are 1; per foot of wall is "/ft". √f'c and f'c^0.25 are in the stress unit under the root.
const U = { in: [1, 0, 1], ft: [12, 0, 1], lb: [1, 1, 0], kip: [1000, 1, 0], kips: [1000, 1, 0], k: [1000, 1, 0], psi: [1, 1, -2], ksi: [1000, 1, -2], psf: [1 / 144, 1, -2], ksf: [1000 / 144, 1, -2], tsf: [2000 / 144, 1, -2], pcf: [1 / 1728, 1, -3], kcf: [1000 / 1728, 1, -3], pci: [1, 1, -3], plf: [1 / 12, 1, -1], klf: [1000 / 12, 1, -1], deg: [Math.PI / 180, 0, 0], degrees: [Math.PI / 180, 0, 0], bar: [1, 0, 0], bars: [1, 0, 0], pile: [1, 0, 0], piles: [1, 0, 0], row: [1, 0, 0], rows: [1, 0, 0] };
const q = (v, F = 0, L = 0, u = '') => ({ v, F, L, u });
const mul = (a, b) => q(a.v * b.v, a.F + b.F, a.L + b.L, a.u || b.u), div = (a, b) => q(a.v / b.v, a.F - b.F, a.L - b.L, a.u || b.u);
const pow = (a, n) => q(Math.pow(a.v, n), a.F * n, a.L * n, a.u), eqD = (a, b) => Math.abs(a.F - b.F) < 1e-9 && Math.abs(a.L - b.L) < 1e-9;
const dimS = a => (a.F || a.L ? `force^${a.F} length^${a.L}` : 'no unit');
// a unit as text: 'lb-ft/ft', 'in^{2}/ft', 'kip-in', 'lb/ft'
export function unit(t) {
  const s = String(t || '').replace(/\\text\{([^}]*)\}/g, '$1').replace(/\{|\}|\(|\)|\s|\\,/g, '').replace(/\u00b2/g, '^2').replace(/\u00b3/g, '^3').replace(/\.$/, ''); let r = q(1), sg = 1;
  if (!s) return r;
  for (const m of s.matchAll(/([-\/·]?)([A-Za-z]+)(?:\^(-?\d+))?/g)) { if (m[1] === '/') sg = -1; const d = U[m[2]]; if (!d) throw new Error(`unknown unit "${m[2]}" in "${t}"`); const n = sg * (m[3] ? +m[3] : 1); r = mul(r, q(Math.pow(d[0], n), d[1] * n, d[2] * n, m[2])); }
  return r;
}
const TOK = /\\left|\\right|\\text\{[^}]*\}|\\[A-Za-z]+|\\[,;:! ]|\d+(?:\{,\}\d{3})*(?:\.\d+)?|[^\s]/g;
export function evalTeX(src, bump) {   // bump: [index of the number literal to nudge, by how much]
  const T = String(src).replace(/~/g, ' ').match(TOK).filter(t => !/^\\([,;:! ]|left|right|displaystyle)$/.test(t)); let i = 0, nl = 0, abs = 0; const lits = [];
  const pk = () => T[i], eat = t => { if (T[i] !== t) throw new Error(`expected "${t}", got "${T[i]}" in ${src}`); i++; };
  const FN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, ln: Math.log, arctan: Math.atan };
  const group = () => { if (pk() === '{') { i++; const r = expr(); eat('}'); return r; } return primary(); };
  const starts = t => t !== undefined && (/^\d/.test(t) || /^[({[]$/.test(t) || (t === '|' && !abs) || /^\\(d?t?frac|sqrt|sin|cos|tan|arctan|ln|max|min|text)(?![A-Za-z])/.test(t));
  function primary() {
    const t = pk(); if (t === undefined) throw new Error('unexpected end of ' + src);
    if (/^\d/.test(t)) { i++; let v = parseFloat(t.replace(/\{,\}/g, '')); const k = nl++; const d = (t.split('.')[1] || '').length; if (bump && bump[0] === k) v += bump[1]; const un = pk() && /^\\text/.test(pk()) ? pk() : ''; lits.push({ d, exact: /in\/ft|ft\/in|lb\/kip/.test(un) || (!d && !un && !(pk() === '^' && T[i + 2] === '\\circ')) });
      if (pk() === '^' && T[i + 1] === '{' && T[i + 2] === '\\circ') { i += 4; return q(v * Math.PI / 180); } return q(v); }
    if (/^\\text/.test(t)) { i++; return unit(t.slice(6, -1)); }
    if (t === '(' || t === '[') { i++; const a0 = abs; abs = 0; const r = expr(); abs = a0; eat(t === '(' ? ')' : ']'); return r; }
    if (t === '{') return group();
    if (t === '|') { i++; abs++; const r = expr(); abs--; eat('|'); return q(Math.abs(r.v), r.F, r.L, r.u); }
    if (/^\\[dt]?frac$/.test(t)) { i++; const a0 = abs; abs = 0; const a = group(), b = group(); abs = a0; return div(a, b); }
    if (t === '\\sqrt') { i++; const a = group(); if (a.F === 1 && a.L === -2) { const s = U[a.u][0]; return q(Math.sqrt(a.v / s) * s, 1, -2, a.u); } return pow(a, 0.5); }
    if (t === '\\max' || t === '\\min') { i++; const op = T[i++], out = [expr()]; while (pk() === ',') { i++; out.push(expr()); } i++; if (!'({['.includes(op)) throw new Error('max/min without parentheses'); const z = out.find(o => o.F || o.L) || out[0]; out.forEach(o => { if (!eqD(o, z) && o.v !== 0) throw new Error(`units differ inside ${t}: ${dimS(o)} and ${dimS(z)}`); }); return q((t === '\\max' ? Math.max : Math.min)(...out.map(o => o.v)), z.F, z.L, z.u); }
    const f = FN[t.slice(1)]; if (f) { i++; let n = 1; if (pk() === '^') { i++; n = group().v; } const a = power(); if (a.F || a.L) throw new Error(`${t} of a quantity with ${dimS(a)}`); return q(n === -1 ? { sin: Math.asin, cos: Math.acos, tan: Math.atan }[t.slice(1)](a.v) : Math.pow(f(a.v), n)); }
    throw new Error(`cannot read "${t}" in ${src}`);
  }
  function power() { let r = primary(); while (pk() === '^') { i++; const n = group(); if (r.F === 1 && r.L === -2 && n.v > 0 && n.v < 1) { const s = U[r.u][0]; r = q(Math.pow(r.v / s, n.v) * s, 1, -2, r.u); } else r = pow(r, n.v); } return r; }
  function unary() { if (/^(-|−|\\minus)$/.test(pk())) { i++; const r = unary(); return q(-r.v, r.F, r.L, r.u); } return power(); }
  function term() { let r = unary(); for (;;) { const t = pk(); if (/^(\\cdot|\\times|×|·)$/.test(t || '')) { i++; r = mul(r, unary()); } else if (t === '/') { i++; r = div(r, unary()); } else if (starts(t)) r = mul(r, power()); else return r; } }
  function expr() { let r = term(); while (/^(\+|-|−|\\minus)$/.test(pk() || '')) { const s = T[i++] === '+' ? 1 : -1, b = term(); if (!eqD(r, b)) throw new Error(`units differ: ${dimS(r)} ${s > 0 ? '+' : '-'} ${dimS(b)} in ${src}`); r = q(r.v + s * b.v, r.F, r.L, r.u || b.u); } return r; }
  const r = expr(); if (i < T.length) throw new Error(`left over "${T.slice(i, i + 4).join(' ')}" in ${src}`); r.lits = lits; return r;
}
export function checkStep(s) {
  if (!s.sub || typeof s.value !== 'number' || !isFinite(s.value)) return '';
  const [sub, cmp] = String(s.sub).split(/\\(?:ge|le)(?![A-Za-z])/); let r, un; try { r = evalTeX(sub); un = unit(s.unit); if (cmp && !eqD(evalTeX(cmp), r)) return `units differ on the two sides of ${s.sub}`; } catch (e) { return e.message; }
  if (!eqD(r, un)) return `the substituted line gives ${dimS(r)}, the value is in "${s.unit || ''}" (${dimS(un)}): ${sub}`;
  const got = r.v / un.v, d = s.d == null ? 2 : s.d; let tol = 0.5 * Math.pow(10, -d) * 1.02 + 1e-9;
  r.lits.forEach((l, k) => { if (!l.exact) try { tol += Math.abs(evalTeX(sub, [k, 0.5 * Math.pow(10, -l.d)]).v / un.v - got); } catch (e) { /* the nudge left the domain */ } });
  return Math.abs(got - s.value) <= tol ? '' : `the substituted line gives ${got.toPrecision(6)}, the value shown is ${s.value.toPrecision(6)} ${s.unit || ''}: ${sub}`;
}
