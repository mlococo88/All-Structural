// shared/nomen.js (PDNM 2026-12-31, the Nomenclature tab): which step names are symbols, the groups and uses collected from a report model, the
// article text, the search and the tables. The browser part (render): tests/smoke/pile-nomen-review.mjs.
import assert from 'node:assert/strict';
import { loadShared, test } from './harness.mjs';

const W = loadShared('steps.js', 'nomen.js'), N = W.SharedNomen;
const step = (sym, label, value, unit, d, ref) => ({ id: label, sym, label, eq: '', sub: '', value, unit, d, ref });
const M = { sections: [
  { title: 'Structural', grp: 'struct', subs: [
    { title: 'Axial (Module 03)', items: [{ type: 'text', text: 'x' }, { type: 'steps', steps: [step('A_{g}', 'Grout area', 12.345, 'in^{2}', 2), step('R_{n}', 'Nominal resistance, cased', 479.63, 'kip', 1), step('R_{n}', 'Nominal resistance, uncased', 119.5, 'kip', 1, 'AASHTO LRFD 10th Ed. Eq. 10.9.3.10.2b-2'),
      step('\\frac{STL}{\\phi R_{n}}', 'Check', 0.2, '', 2)], topics: [{ title: 'Cased', ref: 'AASHTO LRFD 10th Ed. Art. 10.9.3.10.2a', n: 2 }, { title: 'Uncased', ref: 'AASHTO LRFD 10th Ed. Art. 10.9.3.10.2b', n: 2 }] }] },
    { title: 'Buckling (Module 10)', items: [{ type: 'steps', steps: [step('KL/r', 'Slenderness', 86, '', 0), step('P_{e}', 'Euler load, $L_{f}$ used', NaN, 'kip', 0), step('', 'no symbol', 1, '', 0)] }] }] },
  { title: 'Inputs', grp: 'inputs', subs: [{ title: 'left out', items: [{ type: 'steps', steps: [step('x', 'x', 1, '', 0)] }] }] }] };
const group = (sc, sub) => sc.grp === 'inputs' ? null : { id: sub.title, title: sub.title.replace(/ \(.*/, ''), go: { m: sub.title }, goText: 'Module' };

test('loads without a page', () => { assert.deepEqual(Object.keys(N).sort(), ['arts', 'collect', 'html', 'isSym', 'match', 'render']); });

test('isSym: names of quantities; a comparison, ratio or sum is a check', () => {
  for (const s of ['M_{n}', '\\phi M_{n}', 'f^{\\prime}_{c}', '\\ell_{d,t}', 'z_{M \\to 0}', '\\Sigma R_{s}', 'STL', 'P_{r,L_{c}}', '\\lambda']) assert.equal(N.isSym(s), true, s);
  for (const s of ['', null, '\\frac{M_{u}}{\\phi M_{n}}', 'P_{u}/P_{r}', 'D/C', 'M_{r} \\ge M_{u}', 'a = b', 'P + V', '\\max(a, b)', '\\sum F', 'x'.repeat(41), '2A']) assert.equal(N.isSym(s), false, String(s));
  assert.equal(N.isSym('KL/r'), false); assert.equal(N.isSym('KL/r', ['KL/r']), true, 'a ratio the tool keeps');
});

test('collect: one row per symbol and group, its uses with the topic\'s article; checks, blanks and left-out subsections are not listed', () => {
  const G = JSON.parse(JSON.stringify(N.collect(M, { group, keep: ['KL/r'] })));
  assert.deepEqual(G.map(g => [g.title, g.go, g.goText, g.rows.map(r => r.sym)]), [['Axial', { m: 'Axial (Module 03)' }, 'Module', ['A_{g}', 'R_{n}']], ['Buckling', { m: 'Buckling (Module 10)' }, 'Module', ['KL/r', 'P_{e}']]]);
  const Rn = G[0].rows[1].uses; assert.equal(Rn.length, 2);
  assert.deepEqual(Rn.map(u => [u.value, u.where, N.arts(u.ref)]), [[479.63, 'Cased', '10.9.3.10.2a'], [119.5, 'Uncased', 'Eq. 10.9.3.10.2b-2']], 'the step\'s own article, else its topic\'s');
  assert.deepEqual([...N.collect(null, {})], []); assert.equal(N.collect(M).length, 3, 'without group(): by subsection title');
});

test('arts: the specification\'s name shortened, other sources kept', () => {
  assert.equal(N.arts('AASHTO LRFD 10th Ed. (2024) Art. 6.9.4.1'), '6.9.4.1'); assert.equal(N.arts('AASHTO LRFD 10th Ed. Arts. 6.12, 6.9.2.2.1'), '6.12, 6.9.2.2.1');
  assert.equal(N.arts('FHWA NHI-05-039'), 'FHWA NHI-05-039'); assert.equal(N.arts(null), '');
});

test('search: every word, in the symbol, description, unit, article, topic or group', () => {
  const G = N.collect(M, { group, keep: ['KL/r'] }), n = q => N.html(G, q).shown;
  assert.equal(n(''), 4); assert.equal(N.html(G, '').n, 4);
  assert.equal(n('R_n'), 1, 'as typed'); assert.equal(n('uncased'), 1, 'a second use'); assert.equal(n('kip'), 2); assert.equal(n('10.9.3.10.2a'), 2); assert.equal(n('buckling euler'), 1); assert.equal(n('zzz'), 0);
  assert.match(N.html(G, '<b>').h, /No symbol matches “&lt;b&gt;”/, 'the search text is escaped');
});

test('html: the value at the step\'s decimals, a missing value as a dash, further uses in a list, the group\'s link', () => {
  const h = N.html(N.collect(M, { group, keep: ['KL/r'] }), '').h;
  assert.match(h, /<td class="nm-v">12\.35<\/td>|<td class="nm-v">12\.34<\/td>/); assert.match(h, /<td class="nm-v">479\.6<\/td>/); assert.match(h, /\+ 1 more here/); assert.match(h, /<b>119\.5<\/b>/);
  assert.doesNotMatch(h, /NaN|undefined/); assert.match(h, /<td class="nm-v">—<\/td>/); assert.equal((h.match(/data-nmgo=/g) || []).length, 2);
  assert.doesNotMatch(h, /\$/, 'symbols in a description are drawn');
});
