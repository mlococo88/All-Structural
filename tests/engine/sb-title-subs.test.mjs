// Steel Bridge (apps/steel-bridge), SBTT (2026-12-29, display only): a subscript written "_x" ends before the letter that starts the next symbol, so
// "φ_fM_n" is φ_f M_n (was φ with the subscript "fM"). The same rule in every place that shows a title or label: the tabs' tt(), SBDSub.html, the
// Summary, the graphics' texts, the nomenclature and the report. Every pattern is read from the source and applied to real check titles.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test, ROOT } from './harness.mjs';

const A = path.join(ROOT, 'apps/steel-bridge');
const CASES = [['Compact section, M_u + f_ℓS_xt/3 ≤ φ_fM_n', ['u', 'ℓ', 'xt', 'f', 'n']], ['f_bu + f_ℓ ≤ φ_fR_hF_yc', ['bu', 'ℓ', 'f', 'h', 'yc']], ['M_u ≤ φ_fR_ptM_yt', ['u', 'f', 'pt', 'yt']], ['V_u ≤ φ_vV_cr', ['u', 'v', 'cr']],
  ['p ≤ nZ_r/V_sr', ['r', 'sr']], ['P_fy, inner', ['fy']], ['x_{max}A_b', ['max', 'b']]];

test('subscripts end at the next symbol, in every file that writes them', () => {
  const files = ['ui', 'report'].flatMap(d => fs.readdirSync(path.join(A, d)).filter(f => f.endsWith('.js')).map(f => path.join(d, f))); let n = 0;
  for (const f of files) for (const m of fs.readFileSync(path.join(A, f), 'utf8').matchAll(/replace\(\/(.*?_\\\{\?.*?\\\}\?)\/g|RE = \/(.*?_\\\{\?.*?\\\}\?)\/g/g)) { n++;
    const src = (m[1] || m[2]).replace(/^.*replace\(\//, ''), re = new RegExp(src, 'g'), g = src.startsWith('(') ? 2 : 1;
    for (const [t, want] of CASES) { const got = [...t.matchAll(re)].map(q => q[g].replace(/,$/, '')); assert.deepEqual(got, want, `${f}: ${t}`); } }
  assert.equal(n, 10, 'the ten places (ui/sub, splices, vizkit, shear, vizalong, flexure, constructibility, nomen, summary; report/builders)');
});
