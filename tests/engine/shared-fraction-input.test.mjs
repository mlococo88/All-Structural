// shared/fraction-input.js (FRAC, 2026-12-29): the parser (no DOM). The entry in the browser: tests/smoke/fraction-entry.mjs.
// Also: every tool page that has a number field loads the file, before its other scripts that read fields.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { loadShared, test, ROOT } from './harness.mjs';

const F = loadShared('fraction-input.js').SharedFraction;

test('parse: decimals and fractions; anything else is null, never a different number', () => {
  for (const [t, v] of [['3/4', 0.75], ['1/8', 0.125], ['1 3/4', 1.75], ['1-3/4', 1.75], ['1 - 3/4', 1.75], ['-1/2', -0.5], ['-1 1/2', -1.5], ['+3/4', 0.75], ['3/4"', 0.75], ['1 3/4 in', 1.75], ['3 / 4', 0.75],
    ['3⁄4', 0.75], ['−1/2', -0.5], ['1–3/4', 1.75], ['.75', 0.75], ['12.', 12], ['12', 12], ['1e-3', 0.001], ['−2.5', -2.5], [' 5 ', 5], [7.25, 7.25],
    ['3/', null], ['/4', null], ['1/0', null], ['1,5', null], ['5 5', null], ['1.5 3/4', null], ['3/4/5', null], ["6'-3/4", null], ['', null], [null, null], [undefined, null], ['abc', null], ['3x/4', null]]) assert.equal(F.parse(t), v, JSON.stringify(t));
});
test('toDecimal: a fraction as a decimal of at most 12 figures; any other text as it is', () => {
  for (const [t, v] of [['3/4', '0.75'], ['2/3', '0.666666666667'], ['13/16', '0.8125'], ['5', '5'], ['5.0', '5.0'], ['W14X90', 'W14X90'], ['', ''], ['3/', '3/']]) assert.equal(F.toDecimal(t), v, t);
});
test('a fraction pasted into a list table (shared/list-input.js) goes in as its decimal; without this file as text', () => {
  const src = fs.readFileSync(path.join(ROOT, 'shared/list-input.js'), 'utf8');
  assert.match(src, /W\.SharedFraction && isNumCol\(cols\[c \+ j\]\) \? W\.SharedFraction\.toDecimal\(v\) : v/);
});
test('every tool page with a number field loads shared/fraction-input.js', () => {
  const pages = fs.readdirSync(ROOT).filter(f => f.endsWith('.html')).concat(fs.readdirSync(path.join(ROOT, 'apps')).map(d => `apps/${d}/index.html`).filter(f => fs.existsSync(path.join(ROOT, f))));
  const files = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => (e.isDirectory() ? files(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []));
  const NUM = /type=\\?["']number\\?["']|type: ?'number'|\.type ?= ?'number'|inputmode=\\?["']decimal/i;
  let n = 0;
  for (const f of pages) {
    const t = fs.readFileSync(path.join(ROOT, f), 'utf8'), js = f.startsWith('apps/') ? files(path.dirname(path.join(ROOT, f))).map(p => fs.readFileSync(p, 'utf8')).join('\n') : '';
    if (!NUM.test(t + js)) continue;
    n++; assert.ok(t.includes('shared/fraction-input.js'), f + ' has number fields and does not load shared/fraction-input.js');
  }
  assert.ok(n >= 20, 'pages with number fields: ' + n);
  const cbc = fs.readFileSync(path.join(ROOT, 'Concrete Beam Capacity.html'), 'utf8');
  assert.equal(cbc.split('src=&quot;shared/fraction-input.js&quot;').length - 1, 3, 'Concrete Beam Capacity: the three embedded tabs');
});
