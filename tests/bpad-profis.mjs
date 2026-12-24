#!/usr/bin/env node
// Base Plate & Anchor Designer: "Export to Hilti PROFIS (.pe)" checks (added 2026-10-16).
//   node tests/bpad-profis.mjs                 results identity main vs working tree + export checks
//   node tests/bpad-profis.mjs --a <ref|file> --b <file> --out <dir>
// 1. results: origin/main and the working tree give identical computed results and report text on the
//    default project and on every built-in PROFIS validation case (VALIDATION_CASES).
// 2. reproduction: app inputs that reproduce tests/projects/bpad/profis-example.pe (the engineer's PROFIS
//    file) are exported and compared field by field with it. Expected differences are listed and explained.
// 3. unknown catalog items: a design with no known catalog IDs lists them as "Select in PROFIS".
// 4. the dialog's Download button writes a well-formed .pe.
// 5. with a torsion T in a combination, the dialog says MomentZ = T (sign not confirmed); without one, MomentZ = 0.
// Exit code 0 when results are identical, every unexpected field matches and every check passes.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execFileSync } from 'child_process';
import { HERE, REPO, openPage, resolveFile, hash, diff } from './lib.mjs';

const args = {}; const av = process.argv.slice(2);
for (let i = 0; i < av.length; i++) { if (!av[i].startsWith('--')) continue; const k = av[i].slice(2); args[k] = av[i + 1] && !av[i + 1].startsWith('--') ? av[++i] : true; }
const FILE = 'BasePlateAnchorDesigner.html';
const A = resolveFile(args.a || 'origin/main', FILE), B = resolveFile(args.b || FILE, FILE);
/* a page extracted from a git ref needs that ref's shared/ folder next to it (as bpad-circle.mjs) */
for (const [src, spec] of [[A, args.a || 'origin/main'], [B, args.b || FILE]]) { const ref = spec.split(':')[0];
  if (!/\.html$/.test(ref) && !fs.existsSync(path.join(path.dirname(src.file), 'shared', 'report.js')))
    execFileSync('sh', ['-c', `git -C "${REPO}" archive "${ref}" shared | tar -x -C "${path.dirname(src.file)}"`]); }
const OUT = args.out || path.join(os.tmpdir(), 'allstruct-tests', 'bpad'); fs.mkdirSync(OUT, { recursive: true });
const EXAMPLE = fs.readFileSync(path.join(HERE, 'projects', 'bpad', 'profis-example.pe'), 'utf8');
let fail = false;
const ready = p => p.waitForFunction(() => typeof S !== 'undefined' && typeof computeAll === 'function' && document.getElementById('tabBar') && document.getElementById('tabBar').children.length > 0, null, { timeout: 60000 });

/* ---------- 1. results identity ---------- */
async function results(src) {
  const { b, p, errs } = await openPage(src.file);
  try {
    await ready(p);
    const R = await p.evaluate(() => {
      const strip = o => JSON.parse(JSON.stringify(o, (k, v) => typeof v === 'function' ? undefined : (typeof v === 'number' && !isFinite(v) ? String(v) : v)));
      /* BPDEF (2026-12-22): the default column changed for new projects; the comparison keeps the old one on both sides. Its anchors stand on the flange
         tips, so the new overlap warning appears (display only): left out of the comparison, tested in tests/smoke/bpad-default.mjs */
      const dflt = () => { const s = defaultState(); s.col = { shapeType: 'W', shape: 'W12X65', custom: false, d: 12.1, b: 12.0 }; return s; };
      const cases = [['default', dflt]].concat(VALIDATION_CASES.map(c => [c.id, () => { const s = c.setup();
        /* PFCK (2026-12-22): msa3a's edges were corrected in the tool; the comparison keeps the entries it had (a project with edge overrides and a forced h_ef') */
        if (c.id === 'msa3a') Object.assign(s.conc,{plate_off_x:7,plate_off_y:7,ca_override:true,ca_x_pos:7,ca_x_neg:21,ca_y_pos:6,ca_y_neg:20,hefReduce:true}); return s; }]));
      /* BP-T1 (2026-10-21): torqued anchors add the §17.9 spacing / edge-distance rows; pedestal 22 in → edge DCR 1.20 */
      cases.push(['torqued', () => { const s = dflt(); s.anchor.torqued = true; s.conc.Bx = 22; return s; }]);
      const out = {};
      for (const [id, mk] of cases) {
        S = mergeState(mk()); S.proj.date = '2026-01-01';
        try { refreshAll(); } catch (e) { out[id + '.refreshErr'] = String(e); }
        CC = computeAll();
        const gi = governingComboIndex();
        const caps = CC.combos.map(c => { const cap = comboCapacities(CC, c); return strip(cap); });
        let rep = '';
        try { buildPrintReport(); const h = document.getElementById('printReport'); rep = h ? h.innerText : ''; if (h) h.innerHTML = ''; } catch (e) { rep = 'ERR ' + e; }
        const checks = strip(allChecks());
        /* the Installation Limits card (BP-T1) is a TOC line only; drop it so a ref older than BP-T1 can still be compared */
        rep = rep.split('\n').filter(l => !/^\d+\.\d+\. Installation Limits — Spacing & Edge Distance$/.test(l.trim())).join('\n');
        out[id] = { cc: strip(CC), gi, caps, checks, validation: strip(Object.assign({}, VALIDATION, { warns: (VALIDATION.warns || []).filter(t => !/ the column .* in plan/.test(t)) })), report: rep.replace(/\d{4}-\d\d-\d\d/g, '(date)') };
      }
      return out;
    });
    return { R, errs };
  } finally { await b.close(); }
}

/* ---------- 2-4. export checks (working tree) ---------- */
const EX_IDS = ['7c165881-4c70-4cfb-9bfa-98065fef8ea6', '876a09d9-1a47-816a-2be7-f4dc9ed5d974'];
async function exportChecks(src) {
  const { b, p, errs } = await openPage(src.file);
  try {
    await ready(p);
    const r = await p.evaluate(({ EXAMPLE, EX_IDS }) => {
      const flat = xml => { const d = new DOMParser().parseFromString(xml, 'application/xml');
        if (d.getElementsByTagName('parsererror').length) return null;
        const m = {}; const walk = (e, pth) => { const kids = [...e.children];
          if (!kids.length) { m[pth] = e.getAttributeNS('http://www.w3.org/2001/XMLSchema-instance', 'nil') === 'true' ? '(nil)' : e.textContent; return; }
          const cnt = {}; kids.forEach(k => cnt[k.localName] = (cnt[k.localName] || 0) + 1);
          const seen = {}; kids.forEach(k => { const i = seen[k.localName] = (seen[k.localName] || 0) + 1; walk(k, pth + '/' + k.localName + (cnt[k.localName] > 1 ? '[' + i + ']' : '')); }); };
        walk(d.documentElement, d.documentElement.localName); return { m, root: d.documentElement.localName, ns: d.documentElement.namespaceURI }; };
      const same = (a, b) => { if (a === b) return true; const x = +a, y = +b;
        return a !== '' && b !== '' && isFinite(x) && isFinite(y) && Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x), Math.abs(y)); };
      const out = {};
      /* 2. reproduce the example design */
      const s = defaultState();
      s.proj.name = 'Profis example';
      s.plate.B = 12; s.plate.N = 12; s.plate.t = 0.5; s.plate.grade = 'a36';
      s.col.custom = false; s.col.shapeType = 'HSS'; s.col.shape = 'HSS4X4';
      s.anchor.dia = 0.5; s.anchor.grade = 'f1554_36'; s.anchor.head = 'hvyhexhead'; s.anchor.hef = 10;
      s.anchor.nx = 2; s.anchor.ny = 2; s.anchor.edx = 1; s.anchor.edy = 2;          /* anchors at ±5, ±4 in */
      s.anchor.torqued = true;                                                       /* example: AnchorTorqueType Torqued (BP-T1) */
      s.conc.H = 420; s.conc.fc = 4; s.conc.cracked = true;                          /* 10668 mm = 420 in */
      s.conc.Bx = 18; s.conc.By = 18; s.conc.plate_off_x = 0; s.conc.plate_off_y = 0; /* Edge* 228.6 mm = 9 in from the plate centre */
      s.grout.present = false; s.standoff.type = 'none';
      s.combos = [{ name: 'Combination 1', P: 0, Vx: 10, Vy: 0, Mx: 0, My: 0 },
                  { name: 'Combo 2', P: -10, Vx: 10, Vy: 2, Mx: 60, My: 120 }];          /* 5 / 10 ft-kip = 60 / 120 kip-in */
      S = mergeState(s); refreshAll();
      const before = JSON.stringify(S);
      const res = profisBuildPe({ guid: i => EX_IDS[i] });
      out.stateUnchanged = JSON.stringify(S) === before;
      const fa = flat(res.xml), fe = flat(EXAMPLE);
      out.wellFormed = !!fa; out.root = fa && fa.root; out.ns = fa && fa.ns;
      out.govIndex = res.govIndex; out.verify = res.verify; out.rows = res.rows;
      const keys = [...new Set([...Object.keys(fe.m), ...Object.keys(fa.m)])];
      out.fieldCount = Object.keys(fe.m).length;
      out.diffs = keys.filter(k => !same(fe.m[k], fa.m[k])).map(k => [k, fe.m[k], fa.m[k]]);
      out.xmlHead = res.xml.slice(0, 200);
      /* 2b. same design, template concrete grade */
      const r2 = profisBuildPe({ guid: i => EX_IDS[i], concMode: 'template' }); const f2 = flat(r2.xml);
      out.diffsTemplateGrade = keys.filter(k => !same(fe.m[k], f2.m[k])).map(k => [k, fe.m[k], f2.m[k]]);
      /* 3. unknown catalog items */
      const u = defaultState();
      u.proj.name = 'Unknown items'; u.proj.num = '24-001';
      u.anchor.dia = 0.75; u.anchor.grade = 'f1554_55'; u.anchor.head = 'heavyhex'; u.anchor.nx = 3; u.anchor.ny = 2;
      u.plate.B = 20; u.plate.N = 16; u.plate.grade = 'a572_50'; u.plate.exc_x = 1;
      u.col.custom = false; u.col.shapeType = 'W'; u.col.shape = 'W12X65';
      u.conc.cracked = false; u.conc.edgeReinf = 'bar'; u.standoff.type = 'grout'; u.tRebar.present = true;
      u.serviceLoads.useSeismic = true;
      S = mergeState(u); refreshAll();
      const ru = profisBuildPe(); const fu = flat(ru.xml);
      out.unknown = { wellFormed: !!fu, verify: ru.verify, rows: ru.rows.map(r => [r.item, r.ok, r.written]), fileName: ru.fileName,
        nCombos: fu && Object.keys(fu.m).filter(k => /LoadCombinationEntity(\[\d+\])?\/Id$/.test(k)).length, nAppCombos: S.combos.length,
        nPts: fu && Object.keys(fu.m).filter(k => /^ProjectDesignConcreteEntity\/AnchorLayout\/AnchorLayoutPoints\/AnchorLayoutPointEntity(\[\d+\])?\/X$/.test(k)).length,
        fastener: fu && fu.m['ProjectDesignConcreteEntity/Anchor/FastenerId'],
        torque: fu && fu.m['ProjectDesignConcreteEntity/AnchorLayout/AnchorTorqueType'] };   /* untorqued design (default) */
      return out;
    }, { EXAMPLE, EX_IDS });
    /* 4. dialog + download */
    await p.evaluate(() => { S = mergeState(defaultState()); refreshAll(); });
    await p.evaluate(() => { if (typeof bpadSetInTab === 'function' && document.getElementById('bpadInTab_project')) bpadSetInTab('project', false); });   // BPHD (2026-11-05): the button is on the Project input tab
    await p.click('#btnExportProfis');
    await p.waitForSelector('.modalBox h4');
    const dlg = await p.evaluate(() => document.querySelector('.modalBox').innerText);
    const [dl] = await Promise.all([p.waitForEvent('download'), p.click('.modalBox .modalFoot button.primary')]);
    const f = path.join(OUT, dl.suggestedFilename()); await dl.saveAs(f);
    const txt = fs.readFileSync(f, 'utf8');
    r.download = { name: dl.suggestedFilename(), bytes: txt.length, wellFormed: await p.evaluate(x => !new DOMParser().parseFromString(x, 'application/xml').getElementsByTagName('parsererror').length, txt) };
    r.dialogText = dlg;
    await p.screenshot({ path: path.join(OUT, 'export-dialog.png'), fullPage: false });
    /* 5. BPTXT (2026-12-24): the same dialog with a torsion T in one combination */
    await p.click('.modalBox .modalFoot button:not(.primary)');
    await p.evaluate(() => { const s = defaultState(); s.combos[0].T = 60; S = mergeState(s); refreshAll(); });
    await p.evaluate(() => { if (typeof bpadSetInTab === 'function' && document.getElementById('bpadInTab_project')) bpadSetInTab('project', false); });
    await p.click('#btnExportProfis');
    await p.waitForSelector('.modalBox h4');
    r.dialogTextT = await p.evaluate(() => document.querySelector('.modalBox').innerText);
    r.momentZT = await p.evaluate(() => profisBuildPe().combos.map(c => c.MomentZ));
    return { r, errs };
  } finally { await b.close(); }
}

console.log(`A: ${A.label}\nB: ${B.label}\nreadouts in ${OUT}\n`);
const [ra, rb, ex] = await Promise.all([results(A), results(B), exportChecks(B)]);
fs.writeFileSync(path.join(OUT, 'results.A.json'), JSON.stringify(ra)); fs.writeFileSync(path.join(OUT, 'results.B.json'), JSON.stringify(rb));
console.log('== 1. results, origin/main vs working tree');
for (const k of Object.keys(ra.R)) {
  const d = diff(ra.R[k], rb.R[k]);
  console.log(`  ${k.padEnd(14)} ${hash(ra.R[k])} ${hash(rb.R[k])} ${d.length ? 'DIFFERENT' : 'same'}`);
  if (d.length) { fail = true; d.slice(0, 15).forEach(x => console.log('     ', JSON.stringify(x).slice(0, 300))); }
}
{ /* BP-T1: torqued, c_a,min = 5 in < 6dₐ = 6 in → Edge Distance row DCR 1.20 (FAIL); spacing 6/12 = 0.50 */
  const ck = (rb.R.torqued && rb.R.torqued.checks) || [];
  const e = ck.find(c => /^Edge Distance .*\(torqued\)$/.test(c.label)), s = ck.find(c => /^Anchor Spacing .*\(torqued\)$/.test(c.label));
  const ok = e && Math.abs(e.dcr - 1.2) < 1e-9 && s && Math.abs(s.dcr - 0.5) < 1e-9;
  console.log(`  torqued §17.9 rows (B): edge ${e ? e.dcr : '—'}, spacing ${s ? s.dcr : '—'} ${ok ? 'ok' : 'WRONG (expected 1.2 / 0.5)'}`);
  if (!ok) fail = true; }
const pe = x => x.filter(e => !/Failed to load resource|ERR_FAILED|net::/.test(e));
console.log(`  console errors A ${pe(ra.errs).length}, B ${pe(rb.errs).length}`); pe(rb.errs).slice(0, 5).forEach(e => console.log('    B: ' + e));

const r = ex.r;
fs.writeFileSync(path.join(OUT, 'export.json'), JSON.stringify(r, null, 1));
console.log('\n== 2. reproduction of the example .pe');
console.log(`  well-formed ${r.wellFormed}, root ${r.root}, ns ${r.ns}, state unchanged by export ${r.stateUnchanged}, governing combo index ${r.govIndex}`);
/* expected differences: what the tool cannot know or deliberately writes differently */
const EXPECT = [
  [/\/ProjectName$|\/DesignName$|\/Options\/ReportNotes$/, 'title block / export notes'],
  [/\/BaseMaterial\/ConcreteGradeId$/, "f'c 4 ksi written as Predefined grade 67 (engineer 2026-10-16; example grade 65, strength unknown)"],
  [/LoadCombinationEntity\[2\]\/MomentZ$|^ProjectDesignConcreteEntity\/Loads\/MomentZ$/, 'torsion: this tool has no Mz, written 0 (example 10 ft-kip)'],
  [/LoadCombinationEntity\[1\]\/Description$/, 'combination description: nil vs empty'],
];
let unexpected = 0;
console.log(`  ${r.fieldCount} leaf fields in the example; ${r.diffs.length} differ:`);
for (const [k, e, a] of r.diffs) {
  const why = EXPECT.find(([re]) => re.test(k));
  if (!why) unexpected++;
  console.log(`   ${why ? 'expected  ' : 'UNEXPECTED'} ${k}\n              example: ${String(e).slice(0, 120)}\n              export:  ${String(a).slice(0, 120)}${why ? '\n              (' + why[1] + ')' : ''}`);
}
if (unexpected || !r.wellFormed || !r.stateUnchanged || r.govIndex !== 1) fail = true;
console.log(`  with "Template grade": ${r.diffsTemplateGrade.length} differ (${r.diffsTemplateGrade.map(d => d[0].split('/').pop()).join(', ')})`);
console.log('  verify list:'); r.verify.forEach(v => console.log('   - ' + v));

console.log('\n== 3. unknown catalog items');
const u = r.unknown;
console.log(`  well-formed ${u.wellFormed}; file ${u.fileName}; combos ${u.nCombos}/${u.nAppCombos}; anchor points ${u.nPts}; FastenerId ${u.fastener}; AnchorTorqueType ${u.torque}`);
u.rows.forEach(x => console.log(`   [${x[1]}] ${x[0]}: ${x[2]}`));
console.log('  verify list:'); u.verify.forEach(v => console.log('   - ' + v));
const need = [/anchor 3\/4 in Hex head bolt, F1554 Gr\. 55/, /column profile W12X65/, /plate steel A572 Gr\. 50/, /no PROFIS layout ID is known for 3 × 2/, /Column orientation/, /Uncracked/, /Reinforcement (was written|is entered)/, /Seismic/, /Column offset/];
const miss = need.filter(re => !u.verify.some(v => re.test(v)));
if (miss.length || !u.wellFormed || u.nCombos !== u.nAppCombos || u.nPts !== 6 || u.torque !== 'Untorqued') { fail = true; console.log('  MISSING: ' + miss.map(String).join(', ')); }

console.log('\n== 4. dialog and download');
console.log(`  downloaded ${r.download.name} (${r.download.bytes} bytes), well-formed ${r.download.wellFormed}; screenshot ${path.join(OUT, 'export-dialog.png')}`);
if (!r.download.wellFormed || !/\.pe$/.test(r.download.name)) fail = true;
console.log('\n== 5. torsion in the dialog');   /* BPTXT */
{ const a = r.dialogText, t = r.dialogTextT, n = (s, q) => s.split(q).length - 1;
  const row = (t.split('Load signs')[1] || '').split('mapped')[0], after = (t.split('Load signs')[1] || '').split('mapped')[1] || '';
  const checks = [
    ['no torsion: the two lines say MomentZ = 0', n(a, 'MomentZ = 0') === 2 && n(a, 'MomentZ = T') === 0],
    ['torsion: the two lines say MomentZ = T, not 0', n(t, 'MomentZ = T') === 2 && n(t, 'MomentZ = 0') === 0],
    ['torsion: listed as "mapped — check", with the sign note', row.includes('My, T') && after.startsWith(' — check') && t.includes('sign of MomentZ is not confirmed')],
    ['torsion: MomentZ written = 60 kip-in x 112984.829 N·mm', Math.abs(r.momentZT[0] - 60 * 112984.829027617) < 0.01 && r.momentZT.slice(1).every(x => x === 0)]];
  for (const [name, ok] of checks) { console.log(`  ${ok ? 'ok   ' : 'WRONG'} ${name}`); if (!ok) fail = true; } }
console.log(`  console errors ${pe(ex.errs).length}`); pe(ex.errs).slice(0, 5).forEach(e => console.log('    ' + e));
if (pe(ex.errs).length || pe(rb.errs).length) fail = true;
console.log(fail ? '\nFAIL' : '\nPASS');
process.exit(fail ? 1 : 0);
