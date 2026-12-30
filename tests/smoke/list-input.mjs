#!/usr/bin/env node
// shared/list-input.js in the browser (LIST, 2026-11-02), and the tools that load it: results unchanged, saved text unchanged.
//   node tests/smoke/list-input.mjs [--part widget,smd,sbeam,bsl,bgeo,gusset,secprop,index,stonearch,pbd,bpad,sbridge,secpropren] [--a <ref> | --orig] [--shots <dir>] [--out <dir>]
// widget: a test page with the table (typing, Enter, "," key, paste from Excel, remove, checks and labels), bindInput (hidden
//         <input> kept as the text, scripted value redraws the table) and the React wrapper (React 18.2.0 from tests/libs).
// smd (one key per tool in TOOLS): the tool from A (with its shared/ folder) and from the working tree, each on its default
//         project and on one project with custom stations: every computed result and the page text (table elements removed)
//         must be identical, the saved text the same, 0 console errors.
//         A = --a <ref>, else BASE (the recorded reference commit below), or with --orig the entry's `a` (the main commit before
//         its table landed, as the LIST PRs were checked). The values are typed into the table on a side that has it, else into the
//         old box (typeOld).
//         --shots: screenshots of the table at 1400 and 390 px. --out: the raw readouts of A and B per tool and case (JSON).
// Re-baseline (tests/README.md): when a later PR changes only display text of a tool (headers, Report tab, button labels), run
// with --out on main, check that every difference is display text (no result, input or saved-data field), then set BASE to that
// main commit. Never re-baseline a difference in a result, an input or saved data.
import fs from 'fs';
import os from 'os';
import path from 'path';
import { execSync } from 'child_process';
import { openPage, REPO, diff, hash } from '../lib.mjs';

const args = {}; const av = process.argv.slice(2);
for (let i = 0; i < av.length; i++) { if (!av[i].startsWith('--')) continue; const k = av[i].slice(2); args[k] = av[i + 1] && !av[i + 1].startsWith('--') ? av[++i] : true; }
const parts = String(args.part || 'widget,smd,sbeam,bsl,bgeo,gusset,secprop,index,stonearch,bpad,sbridge,secpropren').split(',');
const shots = args.shots ? path.resolve(String(args.shots)) : null; if (shots) fs.mkdirSync(shots, { recursive: true });
const outDir = args.out ? path.resolve(String(args.out)) : null; if (outDir) fs.mkdirSync(outDir, { recursive: true });   // raw readouts A / B per tool and case
// BASE: origin/main at the re-baseline of 2026-11-06 (RLI). Differences from the entries' `a` commits checked as display text only
// (smd, sbeam, bsl, secprop, index, pbd, sbridge, secpropren: the standard save card, headers, Report tab additions, labels).
// Re-baselined 2026-11-24 (RLI2) to origin/main 7c45638c9c (was 6c3b1bcc62; bsl f572c90, sbridge 89a12db). Every commit since the old
// base that touched a part's tool or a shared file it loads was run as A = the commit before, B = the commit (one at a time): each result,
// input or saved-data difference (in the readout fields or in the numbers of the result text) comes from a merged PR that meant it
// (§4 changes, new inputs and defaults: smd #1082 #1096 #1115 #1118; sbeam #1065; bsl #1436; bgeo #1116 #1119 #1122 #1126 #1131 #1135;
// gusset #1031-#1361; secprop #1070 #1086 #1098 #1107; stonearch #1064 #1072 #1075 #1114; index #1360; bpad #886 #906 #962-#978;
// sbridge #1644 #1648 #1674); every other difference is display text. Per commit: fixlog/shared-list-input.md (RLI2).
const BASE = '7c45638c9c';
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL ' + m); } else console.log('  ok   ' + m); };

// a git ref: the tool and shared/ written to a temp folder (the tools load shared/*.js by relative path)
function refDir(ref, tool, more) {   // more: other paths to take (e.g. a folder tool's whole folder)
  const sha = execSync(`git -C "${REPO}" rev-parse --short ${ref}`, { encoding: 'utf8' }).trim();
  const dir = path.join(os.tmpdir(), 'allstruct-tests', 'li-' + sha); fs.mkdirSync(dir, { recursive: true });
  execSync(`git -C "${REPO}" archive ${sha} -- "${tool}" shared ${(more || []).map(m => `"${m}"`).join(' ')} | tar -x -C "${dir}"`);
  return path.join(dir, tool);
}

/* ---------------- widget ---------------- */
async function widget() {
  console.log('widget (test page)');
  const dir = path.join(os.tmpdir(), 'allstruct-tests', 'li-widget'); fs.mkdirSync(dir, { recursive: true });
  const page = path.join(dir, 'w.html');
  fs.writeFileSync(page, `<!doctype html><meta charset="utf-8"><body style="font:14px sans-serif">
<script src="https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/umd/react.production.min.js"></script>
<script src="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.2.0/umd/react-dom.production.min.js"></script>
<script src="file://${path.join(REPO, 'shared', 'list-input.js')}"></script>
<div id="a"></div><input id="txt" value="2.5, 5"><div id="r"></div>
<script>
window.log=[];window.evs=0;
window.A=SharedListInput.mount(document.getElementById('a'),{label:'Stations',columns:[{label:'x',unit:'ft',min:0,max:36}],onChange:r=>log.push(JSON.stringify(r))});
const t=document.getElementById('txt');t.addEventListener('input',()=>evs++);
window.B=SharedListInput.bindInput(t,{label:'Bound',columns:[{label:'x',unit:'ft'}]});
const LT=SharedListInput.react(React);
function App(){const [v,setV]=React.useState([110,140]);window.setV=setV;window.stateV=v;
  return React.createElement(LT,{label:'Spans',rows:SharedListInput.fromNumbers(v),columns:[{label:'L',unit:'ft',min:0,minExclusive:true}],
    onChange:rows=>setV(SharedListInput.toNumbers(rows))});}
ReactDOM.createRoot(document.getElementById('r')).render(React.createElement(App));
</script>`);
  const { b, p, errs } = await openPage(page, { vw: 900, vh: 700 });
  try {
    await p.waitForTimeout(500);
    const cell = (host, r, c = 0) => `#${host} tr[data-sli-r="${r}"] input[data-sli-c="${c}"]`;
    await p.click(cell('a', 0)); await p.keyboard.type('5'); await p.keyboard.press('Enter');
    ok(await p.evaluate(() => document.activeElement.closest('tr').getAttribute('data-sli-r')) === '1', 'Enter in the last row adds a row and moves to it');
    await p.keyboard.type('12'); await p.keyboard.press(',');
    ok(await p.$$eval('#a tbody tr', e => e.length) === 3, '"," in a one-column number table adds a row');
    await p.evaluate(() => { const i = document.activeElement, dt = new DataTransfer(); dt.setData('text', '1\n2\r\n3\n');
      i.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
    ok(JSON.stringify(await p.evaluate(() => A.get())) === '[["5"],["12"],["1"],["2"],["3"]]', 'paste of an Excel column fills one row per value');
    await p.evaluate(() => { const i = document.querySelector('#a tr[data-sli-r="0"] input'), dt = new DataTransfer(); dt.setData('text', '7, 8; 9');
      i.focus(); i.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); });
    ok(JSON.stringify(await p.evaluate(() => A.get())) === '[["7"],["8"],["9"],["2"],["3"]]', 'paste of "7, 8; 9" overwrites from the cell down');
    await p.click('#a button[data-sli-del="1"]');
    ok(JSON.stringify(await p.evaluate(() => A.get())) === '[["7"],["9"],["2"],["3"]]', '× removes its row');
    await p.fill(cell('a', 0), 'abc');
    const inv = await p.evaluate(() => { const i = document.querySelector('#a tr[data-sli-r="0"] input');
      return { cls: i.classList.contains('sli-error'), aria: i.getAttribute('aria-invalid'), msg: document.getElementById(i.getAttribute('aria-describedby')).textContent, label: i.getAttribute('aria-label') }; });
    ok(inv.cls && inv.aria === 'true' && inv.msg === 'Not a number', 'a cell that is not a number is marked (class, aria-invalid, message)');
    ok(inv.label === 'x (ft), row 1 — Stations', 'cell label: ' + inv.label);
    await p.fill(cell('a', 0), '40');
    ok(await p.evaluate(() => document.querySelector('#a tr[data-sli-r="0"] .sli-msg').textContent) === 'Must be ≤ 36', 'range check shown in the cell');
    ok(await p.evaluate(() => JSON.parse(log[log.length - 1]).join()) === '40,9,2,3', 'onChange passes the rows as typed (a flagged value is not dropped)');
    ok(await p.$eval('#a caption', e => e.textContent) === 'Stations' && await p.$eval('#a button.sli-add', e => e.getAttribute('aria-label')) === 'Add a row — Stations', 'caption and button labels');
    // bindInput
    ok(await p.$$eval('#txt + div tbody tr', e => e.length) === 2 && await p.$eval('#txt', e => getComputedStyle(e).display) === 'none', 'bindInput: "2.5, 5" shows two rows, the input is hidden');
    await p.fill('[data-sli-r="1"] input >> nth=1', '7');
    ok(await p.evaluate(() => document.getElementById('txt').value) === '2.5, 7' && await p.evaluate(() => evs) > 0, 'bindInput: an edit writes "2.5, 7" and fires input');
    await p.evaluate(() => { document.getElementById('txt').value = '1, 2, 3'; });
    ok(JSON.stringify(await p.evaluate(() => B.get())) === '[["1"],["2"],["3"]]', 'bindInput: a scripted value redraws the table');
    const e0 = await p.evaluate(() => evs);
    await p.click('#txt + div button.sli-add');
    ok(await p.evaluate(() => evs) === e0 && await p.evaluate(() => document.getElementById('txt').value) === '1, 2, 3', 'bindInput: adding a blank row does not change the text');
    // React
    ok(JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('#r input.sli-in')].map(i => i.value))) === '["110","140"]', 'React: rows from state');
    await p.click('#r tr[data-sli-r="1"] input'); await p.keyboard.press('End'); await p.keyboard.type('.5');
    ok(JSON.stringify(await p.evaluate(() => stateV)) === '[110,140.5]', 'React: typing updates the parent state');
    await p.keyboard.press('Enter'); await p.keyboard.type('abc');
    ok(await p.evaluate(() => document.activeElement.value) === 'abc' && JSON.stringify(await p.evaluate(() => stateV)) === '[110,140.5]', 'React: an unreadable value being typed is not wiped by the parent echo');
    await p.evaluate(() => setV([50, 60, 70]));
    await p.waitForTimeout(100);
    ok(JSON.stringify(await p.evaluate(() => [...document.querySelectorAll('#r input.sli-in')].map(i => i.value))) === '["50","60","70"]', 'React: an outside change of state redraws the table');
    ok(errs.length === 0, 'no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  } finally { await b.close(); }
}

/* ---------------- tools ---------------- */
const TOOLS = {
  smd: {
    file: 'Shear and Moment Diagrams.html', values: '2.5, 5, 30', a: '5ec735f~1',
    setup: async p => { await p.waitForTimeout(1500); },
    template: async p => { await p.selectOption('#tplSel', '3s'); await p.waitForTimeout(1500); },
    typeOld: async (p, v) => { await p.evaluate(v => { const i = document.getElementById('iUX'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, v); },
    saved: p => p.evaluate(() => document.getElementById('iUX').value),
    read: p => p.evaluate(() => {
      const strip = () => { const c = document.body.cloneNode(true); c.querySelectorAll('[data-sli],.spPopBtn,.spPopBar,script,style').forEach(e => e.remove()); return c.innerText; };
      return { tabR, userX, shD, moD, deD, env, nodeR, saved: JSON.parse(localStorage.getItem('smd_auto_v1') || 'null'), text: strip() }; }),
    tableSel: '#iUX + [data-sli="host"]',
  },
  sbeam: {
    file: 'Steel Beam Design - AISC 15th.html', values: '5, 12.5, 31', a: '9a645e3~1',
    // base: re-baselined 2026-12-24 (after #2205, §4, approved by the engineer) to origin/main e46222b. Differences from BASE 7c45638c9c in the
    // default and custom case, field by field: AN.svc[].defl.d, perSpan dmax / ratio by at most 5.5e-6 relative (SBDI, exact integration); the
    // deflection check names LL at L/360 instead of DL + LL at L/240 (a tie: D/C 4.4e-6 apart); new fields of the checks (review, key), info and
    // j10.pairs; the letters of shearX.note (SBFMT); page text. Every other result and the saved data are identical.
    base: 'e46222b',
    setup: async p => { await p.waitForTimeout(3500);   // open the input tab that holds "Output Stations"
      await p.evaluate(() => { const pn = document.querySelector('[data-secid="inOpts"]').closest('.sbdInPane'); document.getElementById(pn.id.replace('sbdInPane_', 'sbdInTab_')).click(); });
      await p.waitForTimeout(300); },
    typeOld: async (p, v) => { await p.fill('[data-fkey="userX"]', v); },
    saved: p => p.evaluate(() => S.disp.userX),
    read: async p => {
      const out = await p.evaluate(() => ({ AN, userX: userXList(), S: JSON.parse(JSON.stringify(S)) }));
      const n = await p.$$eval('#tabBar button', e => e.length); out.tabs = [];
      for (let i = 0; i < n; i++) {
        await p.$$eval('#tabBar button', (e, i) => e[i].click(), i); await p.waitForTimeout(700);
        out.tabs.push(await p.evaluate(() => { const c = document.getElementById('outputPanel');   // the results (the input panel holds the changed field)
          const k = c.cloneNode(true); k.querySelectorAll('[data-sli],.spPopBtn,.spPopBar,script,style').forEach(e => e.remove()); return k.innerText.replace(/\d+(\.\d+)? ?ms\b/g, 'ms'); }));
      }
      out.inputText = await p.evaluate(() => { const k = document.getElementById('inputPanel').cloneNode(true);
        k.querySelectorAll('[data-sli],.spPopBtn,.spPopBar,script,style,.uxHost').forEach(e => e.remove());
        k.querySelectorAll('.fRow').forEach(r => { if (/Custom stations x/.test(r.textContent)) r.remove(); }); return k.innerText; });
      return out;
    },
    tableSel: '.uxHost',
  },
  bsl: {   // Bridge Substructure Loading: span lengths and girder spacings (arrays P.br.spans / P.br.bays), committed when the focus leaves
    file: 'Bridge Substructure Loading.html', a: 'f4a6996', values: { spans: '110, 150, 120, 95', bays: '9, 9.5, 10' },
    // base: re-baselined 2026-11-10 (OPN/ABNF PR) to origin/main 5d8eeba. Differences from BASE 6c3b1bc checked commit by commit
    // (default and custom case: combine() of every unit, P.br, the numbers of every output tab): results change only at the
    // three merged §4 PRs #1093 (K_Z = G = 1.0 for Strength V / Service I wind), #1123 (γEQ 0.5 for new projects, skew
    // correction of bearing LL: P.br.gEQ 0 -> 0.5, skCorr -> 'yes', skKg -> '') and #1127 (E_c per Eq. 5.4.2.4-1, wind Z per
    // 3.8.1.2.1); the other 14 commits change display text only (reworded Summary / Dead load notes, Report §1.4, labels).
    // re-baselined 2026-11-11 (SLPL PR) to origin/main f572c90: 5d8eeba → 8d82112 passed this test at each merge (SLAL, SLDW, ABX, SLLS:
    // display text only in these two cases, no approach slab); 8d82112 → f572c90 is SLFH #1410 alone (§4, engineer decision: TU / WS / WL at the
    // abutment seat; the abutment moments on the Summary and the Report subsection "Height of the superstructure horizontal forces")
    // re-baselined 2026-11-24 (RLI2) with BASE to origin/main 7c45638c9c: see the comment above BASE.
    base: '7c45638c9c',
    expect: '{"spans":[110,150,120,95],"bays":[9,9.5,10]}',
    setup: async p => { await p.waitForTimeout(2500); await p.click('.itab[data-pane="bridge"]'); await p.waitForTimeout(400); },
    typeOld: async (p, v) => { for (const k of ['spans', 'bays']) { await p.evaluate(([k, v]) => { const i = document.getElementById('f_' + k); i.value = v;
      i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }, [k, v[k]]); await p.waitForTimeout(500); } },
    typeNew: async (p, v) => { for (const k of ['spans', 'bays']) { await fillTable(p, `#f_${k} + [data-sli="host"]`, v[k]); await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(500); } },
    saved: p => p.evaluate(() => JSON.stringify({ spans: P.br.spans, bays: P.br.bays })),
    read: async p => {
      // SLAL (2026-11-11): the abutment-length note (Geometry tab, Report) and its two input-check ranges (Report §1.4) are display text
      // added after BASE; they are taken out of the page text here (every result, input and saved field is still compared)
      await p.evaluate(() => { window.slalStrip = t => t.replace(/\n?Abutment length: L[\s\S]*?as before this input was added\./g, '').replace(/Abutment length along the bearing line L_ab: blank or greater than 0 ft; (Footing length L_ftg: blank or greater than 0 ft; )?/g, '').replace(/Combined PAE height \/ H: blank or from 0\.4 to 0\.5; /g, ''); });   // SLPL: its input-check range (Report §1.4)
      const out = await p.evaluate(() => ({ P: JSON.parse(JSON.stringify(P)), C: JSON.parse(JSON.stringify(MODEL.C)),
        stored: JSON.parse(localStorage.getItem(KEY) || 'null') }));
      if (out.P.ui) delete out.P.ui.tab; if (out.stored && out.stored.ui) delete out.stored.ui.tab;
      // SLIT (2026-11-11): the load-factor table (now on the Factors and analysis input tab) adds empty br.lf.<id> = {} when it is drawn; the old
      // Bridge pane drew it at setup. Empty objects are no input (lfOf reads a missing cell as the default): left out on both sides
      const noEmptyLf = o => { if (o && o.br && o.br.lf) { Object.keys(o.br.lf).forEach(c => { if (o.br.lf[c] && typeof o.br.lf[c] === 'object' && !Object.keys(o.br.lf[c]).length) delete o.br.lf[c]; }); if (!Object.keys(o.br.lf).length) delete o.br.lf; } };
      noEmptyLf(out.P); noEmptyLf(out.stored);
      // SLDW (2026-11-11): the Drawings tab (new, display only; tests/smoke/bsl-drawings.mjs) and the Manual (static text; its drawings paragraphs were rewritten) are not compared
      const ids = await p.$$eval('.tab-btn', e => e.map(b => b.dataset.tab).filter(t => t !== 'v3d' && t !== 'drawings' && t !== 'manual')); out.tabs = {};
      for (const id of ids) { await p.click(`.tab-btn[data-tab="${id}"]`); await p.waitForTimeout(400);
        out.tabs[id] = await p.evaluate(id => { const e = document.getElementById('tab-' + id); if (!e) return null; const k = e.cloneNode(true);
          // SLWS (2026-11-11): the worked-steps card (display) left out; the Report labels' M_t … subscripts read as before
          k.querySelectorAll('[data-sli],.spPopBtn,.spPopBar,script,style,.slw-card,.slw-top').forEach(x => x.remove()); k.querySelectorAll('.slSubT sub').forEach(x => x.replaceWith('_' + x.textContent));
          // RLI11 (SLD16 / SLPDF, 2026-12-08): the tab graphics' dimension labels now read to 1/16 in (display only) and the Report tab's "Save PDF"
          // button is new; both are left out on both sides (every result, input, saved field and other text is still compared)
          k.querySelectorAll('[data-rpdf],.rp-pdfx').forEach(x => x.remove());
          k.querySelectorAll('svg text').forEach(x => { if (/^((Stem|Cap) )?\d+'-[\d./ ]+"$/.test(x.textContent.trim())) x.remove(); });
          return slalStrip(k.innerText).replace(/\n?Input ID:?\s*[0-9A-F]{8}-[0-9A-F]{4}/g, ''); }, id); }   // SLGP (2026-11-11): the Report title block's Input ID (display)
      // SLIT (2026-11-11): the Bridge pane is split into several input tabs (display only), so the input panel is read as the value of every
      // bridge-wide field (br.*, meta.*) over every input tab, not as the Bridge pane's text
      out.side = await p.evaluate(async () => { const v = {}; for (const b of [...document.querySelectorAll('.itab')]) { b.click(); await new Promise(r => setTimeout(r, 60));
          document.querySelectorAll('#sidebar [data-k^="br."], #sidebar [data-k^="meta."], #sidebar [data-list]').forEach(x => { const k = x.dataset.k || x.dataset.list; if (k === 'br.hEQmode' || k === 'br.hAEr') return; v[k] = x.value; }); }
        document.querySelector('.itab[data-pane="bridge"]').click(); return Object.fromEntries(Object.keys(v).sort().map(k => [k, v[k]])); });   // SLPL (2026-11-11): the new seismic earth pressure location fields left out
      return out;
    },
    tableSel: '#f_spans + [data-sli="host"]',
  },
};
TOOLS.bgeo = {   // Bridge Geometry: per-span girder offsets (SPAN_OV[s].girders, array or null), committed when the focus leaves
  file: 'Bridge Geometry.html', a: '01f3bee', values: '-15, -5, 5, 15', expect: '[-15,-5,5,15]',
  over: 78,   // 78 px at 390 on main before the table: the tab bar and the fieldsets
  setup: async p => { await p.waitForTimeout(2500); await p.click('.tabbtn[data-tab="bridge"]'); await p.waitForTimeout(400); },
  typeOld: async (p, v) => { await p.evaluate(v => { const i = document.querySelector('input[data-f="girders"][data-s="2"]'); i.value = v;
    i.dispatchEvent(new Event('change', { bubbles: true })); }, v); },
  typeNew: async (p, v) => { await fillTable(p, '[data-sli-slot="girders2"]', v); await p.evaluate(() => document.activeElement.blur()); },
  saved: p => p.evaluate(() => JSON.stringify((SPAN_OV[2] || {}).girders || null)),
  read: async p => {
    await p.waitForTimeout(1500);
    const out = await p.evaluate(() => { const st = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null'); if (st) { delete st.savedAt; delete st.t; }
      return { SPAN_OV: JSON.parse(JSON.stringify(SPAN_OV)), stored: st }; });
    out.panes = {};
    for (const id of ['output', 'seat', 'bridge']) { await p.click(`.tabbtn[data-tab="${id}"]`); await p.waitForTimeout(500);
      out.panes[id] = await p.evaluate(id => { const k = document.getElementById('pane-' + id).cloneNode(true);
        k.querySelectorAll('[data-sli],.spPopBtn,.spPopBar,script,style,#spantbl thead').forEach(x => x.remove()); return k.innerText; }, id); }
    await p.click('.tabbtn[data-tab="bridge"]'); await p.waitForTimeout(300);
    return out;
  },
  tableSel: '[data-sli-slot="girders2"]',
  // survey points: the paste box fills the table; a table edit rewrites the box; the flip relabels the columns
  extra: async p => {
    await p.click('.tabbtn[data-tab="map"]'); await p.waitForTimeout(300);
    await p.fill('#map_ptsbox', 'P1, 750123.45, 210987.65, control\nP2\t750200.10\t211050.30');
    const rows = await p.evaluate(() => PTS_TBL.get());
    ok(JSON.stringify(rows) === '[["P1","750123.45","210987.65","control"],["P2","750200.10","211050.30",""]]', 'survey points: the table shows the lines as read');
    await p.fill('#map_ptstbl tr[data-sli-r="1"] input[data-sli-c="1"]', '750201');
    ok(await p.$eval('#map_ptsbox', e => e.value) === 'P1, 750123.45, 210987.65, control\nP2, 750201, 211050.30', 'survey points: a table edit rewrites the box');
    await p.check('#map_flip');
    ok(await p.$eval('#map_ptstbl th[data-sli-h="1"]', e => e.textContent) === 'Easting', 'survey points: the flip relabels the columns');
    await p.click('#map_clrpts');
    ok(JSON.stringify(await p.evaluate(() => PTS_TBL.get())) === '[]', 'survey points: Clear points empties the table');
  },
};
TOOLS.gusset = {   // Gusset Plate Rating: members[i].fast.g, saved as text ("3.5, 4, 3.5"; one value = every gage); the hole paste is unchanged
  // re-baselined on its own 2026-12-14 (GLFR, #2070) to eace9ad729 (the #2070 branch with origin/main merged in; the PR is merged
  // with a merge commit so this commit stays in main's history): #2070 moves LFR to MBE 4th Ed. App. L6B.2.6 (§4, engineer
  // 2026-12-13), which changes the LFR results and the LFR wording on every tab by design; LRFR results were checked identical.
  base: 'eace9ad729',
  file: 'Gusset Plate Rating.html', a: '838ef81', values: '3.5, 4, 3.5',
  // LRIV (2026-12-22): the page with the LFR rivet shear source is run as a project saved before it (rivL 'std', the Std. Spec. values), so every result stays comparable with
  // the base; the lower of the two, the new default of a new project, is checked in tests/engine/gusset-published.test.mjs and tests/smoke/gusset-mbe4.mjs
  setup: async p => { await p.waitForTimeout(3000); await p.evaluate(() => { if ('rivL' in P) { P.rivL = 'std'; recompute(); } setITab('members'); P.ui.open.m0 = true; rebuild(['members']); }); await p.waitForTimeout(400); },
  typeOld: async (p, v) => { await p.evaluate(v => { const i = document.querySelector('input[data-k="members.0.fast.g"]'); i.value = v;
    i.dispatchEvent(new Event('input', { bubbles: true })); }, v); },
  typeNew: async (p, v) => { await fillTable(p, 'input[data-k="members.0.fast.g"] + [data-sli="host"]', v); await p.keyboard.press('Tab'); },
  saved: p => p.evaluate(() => P.members[0].fast.g),
  read: async p => {
    await p.waitForTimeout(1500);
    const out = await p.evaluate(() => ({ P: JSON.parse(JSON.stringify(P)), R: JSON.parse(JSON.stringify(R)), stored: JSON.parse(localStorage.getItem(KEY_AS) || 'null') }));
    for (const o of [out.P, out.stored && out.stored.data]) if (o && o.ui) delete o.ui.otab;
    const ids = await p.$$eval('.tab-btn', e => e.map(b => b.dataset.tab).filter(t => t && !['v3d', 'view3d', 'report', 'report2'].includes(t))); out.tabs = {};
    for (const id of ids) { await p.evaluate(id => setOTab(id), id); await p.waitForTimeout(400);
      out.tabs[id] = await p.evaluate(id => { const e = document.getElementById('tab-' + id); if (!e) return null; const k = e.cloneNode(true);
        k.querySelectorAll('[data-sli],.spPopBtn,.spPopBar,script,style').forEach(x => x.remove());
        /* LRIV (2026-12-22), wording only, taken out on both sides: the warning card and the card numbers it shifts (Summary), the "Not included" items it rewrote, the block with
           both rivet sources, the references and where-lists of the LFR resistances (the equations with every value stay), the rows of the parameters it added or re-described,
           and the two LFR paragraphs of the Method tab. Every result, demand, capacity and rating factor is still compared. */
        const rm = (sel, re) => k.querySelectorAll(sel).forEach(x => { if (!re || re.test(x.textContent.trim())) x.remove(); });
        rm('#sum-warn'); if (id === 'summary') rm('.sec-no'); rm('li', /^(LFR rivets: shear capacities from|A307 bolts, LRFR and LFR: no grade|Fatigue of bolted connections; bolt slip)/);
        k.querySelectorAll('p.note-p').forEach(x => { if (/^LFR rivet shear by both sources/.test(x.textContent)) { const t = x.nextElementSibling, w = t && t.nextElementSibling; if (w) w.remove(); if (t) t.remove(); x.remove(); } });
        k.querySelectorAll('.eq-block').forEach(x => { const t = x.querySelector('.eq-title span'); if (t && /^LFR resistance/.test(t.textContent)) x.querySelectorAll('.eq-ref,.eq-where').forEach(y => y.remove()); });
        ['FvR0L', 'FvM0L', 'FvM1L', 'FvM2L', 'R2cL', 'RjL', 'phiUL'].forEach(q => k.querySelectorAll(`[data-k="code.${q}"]`).forEach(x => { const r = x.closest('tr'); if (r) r.remove(); }));
        if (id === 'method') rm('li', /^(LFR \(MBE 4th Ed\. L6B\.2\.6\.1|LFR resistances \(MBE 4th Ed\. Appendix L6B\.2\.6)/);
        return k.innerText; }, id); }
    // LRIV: the new field and parameters, the two rivet capacities kept beside the one used, the new warning and the LFR reference / where wording, on both sides
    for (const o of [out.P, out.R && out.R.P, out.stored && out.stored.data]) if (o) delete o.rivL;
    if (out.R) { ['FvM0L', 'FvM1L', 'FvM2L', 'R2cL'].forEach(q => { if (out.R.p) delete out.R.p[q]; }); out.R.warnings = (out.R.warnings || []).filter(w => !/^LFR rivet shear, the MBE table gives less/.test(String(w)));
      const cap = (c, lfr) => { if (!c) return; delete c.rivC; (c.parts || []).forEach(z => delete z.riv); if (lfr) { delete c.ref; delete c.where; } };
      (out.R.checks || []).forEach(c => { if (c.ref) delete c.ref.lfr; Object.entries(c.cap || {}).forEach(([m, o]) => Object.values(o || {}).forEach(q => cap(q, m === 'lfr'))); (c.rf || []).forEach((r, j) => { if (r) cap(r.cap, out.R.cases[j].meth === 'lfr'); }); }); }
    // VERIFY (2026-12-08, #1929, display text only): the chord-splice Method section lost its stale "verify" badge, and φcs's
    // "(least certain; RIDOT: 0.65)" now cites "(MBE 4th Ed. 6A.6.3; RIDOT: 0.65)"; both sides are read in the new wording
    if (out.tabs.method) out.tabs.method = out.tabs.method.replace(/Chord spliced at the joint verify(?=Each chord member)/, 'Chord spliced at the joint')
      .replace(/the MBE rating value \(least certain; RIDOT: 0\.65\)/, 'the MBE rating value (MBE 4th Ed. 6A.6.3; RIDOT: 0.65)');
    out.side = await p.evaluate(() => { const k = document.getElementById('ipane-members').cloneNode(true);
      k.querySelectorAll('details').forEach(x => { const sm = x.querySelector('summary'); if (sm && /^Basic corner check/.test(sm.textContent.trim())) x.remove(); });   // GPR-1, below
      k.querySelectorAll('[data-sli],.spPopBtn,.spPopBar,script,style,.lbl-note').forEach(x => x.remove()); return k.innerText.replace(/\n[ \t]*(?=\n)/g, ''); });
    // GPR-1 (2026-12-13, basic corner check, MBE 4th Ed. 6A.6.12.6.7b): a new optional member input (members[].bcc, off by default), a new
    // code parameter (phiBCC, used only by that check), its input box in the member card, its row on the Code parameters tab and "BCC" in the
    // summary legend. They are additions only: with the check off (both sides here) every result is unchanged, so they are removed from
    // both readouts and everything else is still compared.
    for (const o of [out.P, out.R && out.R.P, out.stored && out.stored.data]) if (o && o.members) o.members.forEach(m => { delete m.bcc; });
    if (out.R && out.R.p) delete out.R.p.phiBCC;
    if (out.tabs.params) out.tabs.params = out.tabs.params.replace(/ϕbccGusset plate basic corner check \(compression member[\s\S]*?6A\.6\.12\.6\.7bverify/, '');
    if (out.tabs.summary) out.tabs.summary = out.tabs.summary.replace(', BCC basic corner check', '');
    // GPFEA (2026-12-24, finite element analysis option, off by default): three code parameters (used only by it), a hidden tab and a section
    // of the Method tab. Additions only, removed in the same way.
    if (out.R && out.R.p) for (const k of ['phiFE', 'phiFEL', 'feEps']) delete out.R.p[k];
    delete out.tabs.fea;
    if (out.tabs.method) out.tabs.method = out.tabs.method.replace(/Finite element analysis \(optional\)[\s\S]*?(?=RatingThe rating factor of each limit state)/, '');
    return out;
  },
  tableSel: 'input[data-k="members.0.fast.g"] + [data-sli="host"]',
};
TOOLS.secprop = {   // Section Property Calculator: library "Tags" (LIBF.tags text, split at commas into the entry's tags array on save)
  file: 'Section Property Calculator.html', a: 'ee4f542', values: 'crane, runway, W21', expect: '[["crane","runway","W21"]]',
  setup: async p => { await p.waitForTimeout(2500); await p.evaluate(() => { if ('fea' in M.settings) { delete M.settings.fea; delete M.settings.feaHoles; fullRebuild(); } showInTab('tpl'); }); await p.waitForTimeout(400); },   // SPFEA (2026-12-29): compared with the finite element option off, as the reference
  typeOld: async (p, v) => { await p.fill('[data-fkey="lib_tags"]', v); await p.click('#spcLib button.primary'); },
  typeNew: async (p, v) => { await fillTable(p, '.libTagsHost', v); await p.click('#spcLib button.primary'); },
  saved: p => p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem(LS_LIB) || '{"entries":[]}').entries.map(e => e.tags))),
  read: async p => {
    await p.waitForTimeout(800);
    return p.evaluate(() => {
      const lib = JSON.parse(localStorage.getItem(LS_LIB) || 'null'); if (lib) (lib.entries || []).forEach(e => { delete e.id; delete e.created; delete e.modified; (e.parts || []).forEach(q => delete q.id); }); if (lib) delete lib.exported;
      const strip = id => { const k = document.getElementById(id).cloneNode(true); k.querySelectorAll('[data-sli],.spPopBtn,.spPopBar,script,style,.libTagsHost,.hint').forEach(x => x.remove()); k.querySelectorAll('.chkRow, button').forEach(x => { if (/^(Finite element analysis|Copy table for Excel$|Save CSV$)/.test(x.textContent)) x.remove(); }); return k.innerText; };   // SPRV (2026-12-29): hints (.hint, help text) are not compared
      const noId = v => JSON.parse(JSON.stringify(v, (k, x) => (k === 'id' || k === 'created' || k === 'modified' ? undefined : x)));   // ids and times are made per run
      let t = JSON.stringify({ M, R }); (M.parts || []).forEach((pt, i) => { t = t.split(pt.id).join('PART' + i); });
      const mr = noId(JSON.parse(t));
      return { M: mr.M, R: mr.R, lib, input: strip('inputPanel'), output: strip('outputPanel') };
    });
  },
  tableSel: '.libTagsHost',
};
TOOLS.stonearch = {   // Stone Masonry Arch: SDL line items and depth overrides (paste boxes + their tables), track offsets (table); all saved as text
  file: 'Stone Masonry Arch Load Rating.html', a: 'd49d19a',
  values: { sdlItems: 'Sidewalks (2), 800\nRailings (2), 120', dOver: '18, 19', tracks: '-6\n6' },
  expect: JSON.stringify({ sdlItems: 'Sidewalks (2), 800\nRailings (2), 120', dOver: '18, 19', tracks: '-6\n6' }),
  setup: async p => { await p.waitForTimeout(3000); },
  template: async p => { await p.evaluate(() => { const s = document.getElementById('loadMode'); s.value = 'rail'; s.dispatchEvent(new Event('change', { bubbles: true })); }); await p.waitForTimeout(2500); },
  typeOld: async (p, v) => { await p.evaluate(v => { for (const k of ['sdlItems', 'dOver', 'tracks']) { const t = document.getElementById(k); t.value = v[k];
    t.dispatchEvent(new Event('input', { bubbles: true })); } }, v); },
  typeNew: async (p, v) => { await p.evaluate(v => {   // paste into the first cell of each table, as from Excel
    const paste = (sel, text) => { const i = document.querySelector(sel + ' tr[data-sli-r="0"] input[data-sli-c="0"]'), dt = new DataTransfer(); dt.setData('text', text);
      i.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); };
    paste('#sdlItems + .sliPaste', v.sdlItems); paste('#dOver + .sliPaste', v.dOver); paste('#tracks + [data-sli="host"]', v.tracks); }, v); },
  saved: p => p.evaluate(() => { const v = id => { const e = document.getElementById(id); return e ? e.value : null; };
    return JSON.stringify({ sdlItems: v('sdlItems'), dOver: v('dOver'), tracks: v('tracks') }); }),
  read: async p => {
    await p.waitForTimeout(2500);
    const out = await p.evaluate(() => { const st = JSON.parse(localStorage.getItem('stoneArchLR.autosave') || 'null'); if (st) { delete st.savedAt; delete st.t; delete st.ts; }
      return { stored: st }; });   // the tool's state is inside a closure: the results are read from every output tab's text
    const tabs = await p.$$eval('#outPanel button[data-tab]', e => e.map(b => b.getAttribute('data-tab'))); out.tabs = {};
    for (const t of tabs) { if (t === 'rpt') continue; await p.click(`#outPanel button[data-tab="${t}"]`); await p.waitForTimeout(800);
      out.tabs[t] = await p.evaluate(t => { const e = document.getElementById('pane_' + t); if (!e) return null; const k = e.cloneNode(true);
        k.querySelectorAll('[data-sli],.spPopBtn,.spPopBar,script,style,canvas,.js-plotly-plot').forEach(x => x.remove());
        return k.innerText.replace(/(Run time:\s*)? ?Computed in [\d.]+ s;[^.]*\./g, '')   // a timing note, shown only when the sweep was not cached
                                                                                     // or took > 400 ms (CI 2026-12-01: with its "Run time:" label)
          .replace(/\b(Computed|rated) in [\d.]+ s\b/g, '$1 in (time) s')   // run times of the rating (#1064 "rated in", #1188 "Run time: Computed in"): timing only
          // RLI12 (ARNW, 2026-12-08): the Nodal-tab note now names the shallow-fill width basis in use (display text); the width clause is read as one token on both sides
          .replace(/the width shown is the (?:Art\. 3\.24\.3\.2 distribution width E = 4 \+ 0\.06S|shallow-fill distribution width E \([^)]*\)) and/g, 'the width shown is (E) and')
          .replace(/Credited spread rows: ?A row marked 6\.4\.1 at rH[\s\S]*?as in Art\. 6\.4\.2\./g, '')   // RLI12: ARNW's new note line (display)
          .replace(/\s+/g, ' '); }, t); }
    return out;
  },
  tableSel: '#sdlItems + .sliPaste',
  shotPrep: async p => { await p.evaluate(() => { const pn = document.getElementById('sdlItems').closest('[id^="inPane_"]'); document.getElementById(pn.id.replace('inPane_', 'inTab_')).click(); }); await p.waitForTimeout(400); },
};
TOOLS.index = {   // index.html (MCT generator, React): GFS bay 1 floorbeam spacings and stringer offsets (arrays). The AREMA girder spacings
  // (text arema_spacings) are drawn only once MIDAS results are loaded, which the offline kit has no fixture for: Node round trip only.
  file: 'index.html', a: 'd49d19a', values: { bay1: '12, 18, 24, 18, 12', str: '2.5, 6, 9.5' },
  expect: '{"bay1":[12,18,24,18,12],"str":[2.5,6,9.5]}',
  ignore: /^\[BABEL\] Note/, serial: true, timeout: 120000,   // a 1.4 MB page compiled by Babel in the browser: one at a time, a longer load
  setup: async p => { await p.waitForTimeout(5000); await clickText(p, 'button', 'Geometry'); await clickText(p, 'button', 'Bridge System (GFS)'); await p.waitForTimeout(600); },
  typeOld: async (p, v) => { await p.fill('input[placeholder="e.g. 5, 12, 18, 12, 5"] >> nth=0', v.bay1); await p.waitForTimeout(300);
    await p.fill('input[placeholder="e.g. 2.5, 5.5"] >> nth=0', v.str); await p.waitForTimeout(300); },
  typeNew: async (p, v) => { await fillTable(p, '[data-sli="react"]:has(caption:text-is("Floorbeam spacing, bay 1"))', v.bay1); await p.keyboard.press('Tab'); await p.waitForTimeout(300);
    await fillTable(p, '[data-sli="react"]:has(caption:text-is("Stringer offsets from the left girder"))', v.str); await p.keyboard.press('Tab'); await p.waitForTimeout(300); },
  saved: p => p.evaluate(() => { const c = JSON.parse(localStorage.getItem('mct_cfg_v3') || '{}'), find = (o, k) => { if (!o || typeof o !== 'object') return undefined; if (k in o) return o[k];
    for (const x of Object.values(o)) { const r = find(x, k); if (r !== undefined) return r; } };
    return JSON.stringify({ bay1: find(c, 'bay1Stations'), str: find(c, 'stringerOffsets') }); }),
  read: async p => {
    await p.waitForTimeout(1200); const out = {};
    for (const t of ['Generate', 'Geometry']) { await clickText(p, 'button', t); await p.waitForTimeout(1500);
      out[t] = await p.evaluate(() => { const k = document.body.cloneNode(true); k.querySelectorAll('[data-sli],.spPopBtn,.spPopBar,script,style,input,select,textarea').forEach(x => x.remove());
        // MCNL (2026-12-01): the sidebar's "LL & DL Distribution" button (display, removed with the MCT / lldf disconnect) is taken out of the
        // page text on both sides; every result, input and saved field is still compared
        return k.innerText.replace(/\u24c1\s*LL & DL Distribution\n?/g, '').replace(/\d{1,2}:\d{2}(:\d{2})?\s*(AM|PM)?/g, 'TIME').replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/g, 'TS'); }); }
    out.cfg = await p.evaluate(() => JSON.parse(localStorage.getItem('mct_cfg_v3') || 'null'));
    return out;
  },
  tableSel: '[data-sli="react"]:has(caption:text-is("Floorbeam spacing, bay 1"))',
};
const BPAD_WORDING = [   // [text now, text at the baseline]
  // Manual 0.3.1 (rigid plate): the last sentence reworded, the example added
  ['a flexible plate moves the bearing towards the column, which shortens the lever arm, and its tension side pries on the concrete, so the anchors near the column can take more than this model predicts.',
    'a flexible plate redistributes load toward the stiffer anchors, and a very thin plate may deform enough that the outermost anchors never reach the force this model predicts.'],
  // Manual 0.35 (PFCK): the msa3a row done, a struct2v1 row added
  ["MSA3A group breakout — DONEValidationThe check case had taken one anchor's row of the PROFIS coordinate table (7/21/6/20, its distance to all four edges) as the edge distances of the group. The group is centred on the 28 × 26 in pedestal with 7/7/6/6: φNcbg, φVcpg and the front-row φVcbg then match PROFIS.CB Plaza Struct 2 (v1) loadsValidationφNcbg is 10% above PROFIS through ψec,N only, and the PROFIS stand-off bending value does not fit the n = 0.5 entered: the loads or settings of that PROFIS run differ from the entries. Needs the source report.",
    'MSA3A group breakoutValidationφNcbg and φVcpg differ by about 42% on that case, whose pedestal is reconstructed from asymmetric edge distances (7/21/6/20). Needs a case with known pedestal dimensions to resolve — see §0.3.5.'],
  ['Example (22 × 22 in A36 plate, W12X65, four 1 in F1554-36 anchors at ±8.5 in, hef = 12 in, P = −20 kip, Mx = 1200 kip-in): 27.7 kip per tension anchor with a rigid plate, 31.6 kip with a 1½ in plate, about 42 kip with a 1 in plate, which yields. To test the assumption for your own plate, turn on the plate finite element analysis (Input → Distribution → 7. Anchor Force Distribution): the higher anchor forces then govern. See 4A.7.', ''],
];
TOOLS.bpad = {   // BasePlateAnchorDesigner: stacked hairpin depths (S.vRebar.vDepths, text "3, 6.5, 10"), committed when the focus leaves
  file: 'BasePlateAnchorDesigner.html', a: '0cea448', values: '3, 6.5, 10',
  // base: re-baselined on its own 2026-12-24 (RLI20) to origin/main 745598c (#2207, BPTXT). 06d753e (the commit before) against 745598c: only the
  // text of the Manual tab differs (0.3.4, 0.5, 1.3, 1.5, 2.1, 2.2.4, 4C.3.4, 6.2), in both cases; every other tab, input and saved field identical.
  // re-baselined 2026-12-24 (RLI21, BPSM, CLAUDE.md §4) to 734969cfea, its code commit (merged with a merge commit, so it stays in main's history):
  // against 6ad9afd only the peak bearing pressure, the bearing D/C and the step that works them differ; saved data and every other text identical.
  // re-baselined 2026-12-24 (RLI22, GFX-E) to 8cc2b28c6e, its code commit (merged with a merge commit): against 6597cac only the texts of the new figures, the anchor
  // key and the corrected manual lines differ; the project, the saved data and every other text identical.
  // re-baselined 2026-12-24 (RLI23, GFX-H) to 75c2eeb3b6, its code commit (merged with a merge commit): against main only the text of the 3-D & Visuals tab and the
  // saved 3-D layer switches differ (S.ui.layers3d: breakout true -> false on a new project, breakoutV and forces added); every other text and field identical.
  // re-baselined 2026-12-24 (RLI24, GFX-I) to 06c5a5f23a, its code commit (merged with a merge commit): against main only the labels of the 2D drawings (subscripts, loads on
  // the plan, ledges, captions) and the note under the schematics differ; the project, the saved data and every other text identical.
  base: '06c5a5f23a',
  // RLI18 (BPDEF, 2026-12-22): the default column of a new project changed from W12X65 to W10X33: both sides are set to the new one, so the results compare
  setup: async p => { await p.waitForTimeout(3000); await p.evaluate(() => { S.col = { shapeType: 'W', shape: 'W10X33', custom: false, d: 9.73, b: 7.96 }; refreshAll(); }); await p.waitForTimeout(800); },
  template: async p => { await p.evaluate(() => { Object.assign(S.vRebar, { present: true, layoutMode: 'group', pieceType: 'hairpin', vStack: 3 }); refreshAll();
      const r = [...document.querySelectorAll('.fRow')].find(e => /Depths of the stacked pieces/.test(e.textContent));
      const pn = r.closest('.bpadInPane'); document.getElementById(pn.id.replace('bpadInPane_', 'bpadInTab_')).click(); }); await p.waitForTimeout(800); },
  typeOld: async (p, v) => { await p.evaluate(v => { const r = [...document.querySelectorAll('.fRow')].find(e => /Depths of the stacked pieces/.test(e.textContent));
    const i = r.querySelector('input[type=text]'); i.focus(); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); i.blur(); }, v); await p.waitForTimeout(800); },
  typeNew: async (p, v) => { await fillTable(p, '.fRow:has-text("Depths of the stacked pieces") [data-sli="host"]', v); await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(800); },
  saved: p => p.evaluate(() => S.vRebar.vDepths),
  read: async p => {
    await p.waitForTimeout(1000);
    const out = await p.evaluate(() => ({ S: JSON.parse(JSON.stringify(S)), stored: JSON.parse(localStorage.getItem(LS_AUTO) || 'null') }));
    const n = await p.$$eval('#tabBar button', e => e.length); out.tabs = [];
    for (let i = 0; i < n; i++) { await p.$$eval('#tabBar button', (e, i) => e[i].click(), i); await p.waitForTimeout(600);
      out.tabs.push(await p.evaluate(() => { const k = document.getElementById('outputPanel').cloneNode(true); k.querySelectorAll('[data-sli],.spPopBtn,.spPopBar,script,style').forEach(x => x.remove());
        // RLI10 (BPDW2 / BPPDF, 2026-12-08; display only): the Drawings tab's new controls (Print selected, Download DXF of selected, Section
        // fills, the selection bar and the index's checkbox column) and its four new note lines, and the Report tab's "Save PDF" button and
        // status line, are left out of the readout (each with the white space before it), so the page text reads as at the baseline
        const cut = x => { const t = x.previousSibling; if (t && t.nodeType === 3 && !t.textContent.trim()) t.remove(); x.remove(); };
        k.querySelectorAll('#bpdwPrintSel, #bpdwDxfSel, .bpdwSelBar, [data-rpdf], .rp-pdfx').forEach(cut);
        k.querySelectorAll('#bpdwFill').forEach(x => cut(x.closest('label') || x));
        k.querySelectorAll('.sdx-btns [data-dnav]').forEach(x => x.remove());   // SHNAV (2026-12-25, display only): the preview's previous / next sheet arrows; tests/smoke/drawings-nav.mjs checks them
        k.querySelectorAll('.bpdwIdx tr').forEach(tr => { if (tr.cells[0] && tr.cells[0].querySelector('input[type=checkbox]')) tr.cells[0].remove(); });
        k.querySelectorAll('.bpNLu li').forEach(li => { const h = li.querySelector('b.bpNLk'); if (h && /^(Dimensions|Leaders|Section fills|Selection):$/.test(h.textContent) && li.closest('#page_tabDrawings, .bpNL')) cut(li); });
        // RLI19 (PFCK, 2026-12-22; the Validation tab does not depend on the project): the corrected parts of the PROFIS check are left out of the
        // readout: the breakout and pryout rows of msa3a, the shear breakout row of each case, the notes, diagnostics and summary line under each
        // table, and the lines "Exact matches", "Pedestal check" and "May differ" of the box at the top. tests/smoke/bpad-profis-check.mjs checks them; every other row and text is compared
        k.querySelectorAll('[data-secid="val_msa3a"], [data-secid="val_struct2v1"], [data-secid="val_struct2v2"]').forEach(sec => { const msa = sec.dataset.secid === 'val_msa3a';
          sec.querySelectorAll('tr').forEach(tr => { if (/^Shear edge breakout/.test(tr.textContent) || (msa && /^(Concrete breakout|Pryout)/.test(tr.textContent))) tr.remove(); });
          let e = sec.querySelector('table').nextElementSibling; while (e) { const n = e.nextElementSibling; e.remove(); e = n; } });
        k.querySelectorAll('#page_tabValidation .bpNLu li').forEach(li => { const h = li.querySelector('b.bpNLk'); if (h && /^(Exact matches|Pedestal check|May differ):$/.test(h.textContent)) cut(li); });
        return k.innerText.replace(/\d+(\.\d+)? ?ms\b/g, 'ms'); })); }
    // RLI17 (BPFEA, 2026-12-22): wording changed on purpose, exact text only: read as at the baseline, every other character is compared
    out.tabs = out.tabs.map(t => BPAD_WORDING.reduce((t, [now, was]) => t.split(now).join(was), t));
    return out;
  },
  tableSel: '.fRow:has-text("Depths of the stacked pieces") [data-sli="host"]',
};
TOOLS.pbd = {   // (not in the default --part list since the switch-over, 2026-11-28: the file is a redirect page; a and b must name trees that hold the old page) Prestressed Bridge Design: the bridge bar's span lengths (bridge.spans, an array), committed when the focus leaves the table
  file: 'Prestressed Bridge Design.html', a: '0cea448', values: '100, 120, 100', expect: '[100,120,100]',
  over: 212,   // 212 px at 390 on main before the table: the title-block grid
  ignore: /^\[BABEL\] Note/, serial: true, timeout: 120000,
  setup: async p => { await p.waitForTimeout(5000); },
  typeOld: async (p, v) => { await p.fill('.pbd-bar label.pbd-f input:not([type])', v); await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(800); },
  typeNew: async (p, v) => { await fillTable(p, '.pbd-spans', v); await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(800); },
  saved: p => p.evaluate(() => { const find = (o, k) => { if (!o || typeof o !== 'object') return undefined; if (k in o) return o[k];
      for (const x of Object.values(o)) { const r = find(x, k); if (r !== undefined) return r; } };
    for (const k of Object.keys(localStorage)) if (/^psbeam/.test(k)) { try { const r = find(JSON.parse(localStorage.getItem(k)), 'spans'); if (r !== undefined) return JSON.stringify(r); } catch (e) {} }
    return 'none'; }),
  read: async p => {
    await p.waitForTimeout(1500); const out = {};
    out.ls = await p.evaluate(() => { const o = {}; for (const k of Object.keys(localStorage).sort()) if (/^psbeam/.test(k)) o[k] = JSON.parse(localStorage.getItem(k)
      .replace(/"(producedAt|savedAt|ts|t|at|updatedAt|modified|created|migrated)":"[^"]*"/g, '"$1":"T"').replace(/"(ts|t|at)":\d+/g, '"$1":0')); return o; });
    const tabs = await p.$$eval('button', e => e.map(b => b.textContent.trim()).filter(t => ['Section Props', 'Losses', 'Stresses', 'Flexure', 'Shear', 'Camber', 'Rating'].includes(t)));
    for (const t of tabs) { await p.locator('button', { hasText: t }).first().click(); await p.waitForTimeout(1200);
      out[t] = await p.evaluate(() => { const k = document.body.cloneNode(true); k.querySelectorAll('[data-sli],.spPopBtn,.spPopBar,script,style,input,select,textarea,.pbd-bar').forEach(x => x.remove());
        return k.innerText.replace(/\d{1,2}:\d{2}(:\d{2})?\s*(AM|PM)?/g, 'TIME'); }); }
    return out;
  },
  tableSel: '.pbd-spans',
};
TOOLS.sbridge = {   // apps/steel-bridge: spans, girder spacings, skews (arrays), pours a-b (text). The cross-frame x:P loads table (#an_l_xf) is
  // drawn only for a project that stored them and has no framing (ui/analysis.js xfShow), not for the built-in project: not typed here.
  file: 'apps/steel-bridge/index.html', archive: ['apps/steel-bridge'], a: '0cea448',
  // base: re-baselined 2026-11-15 (SBLI) to origin/main 89a12db: the input tabs were reorganised (#1255: 'spans' -> 'layout', 'xs' ->
  // 'xsec' / 'loads') and the analysis inputs (pours, cross-frame loads) moved from the Analysis output tab to the Loads input tab (AIN),
  // so the steps below no longer drive the app at BASE (the part timed out waiting for the old tab).
  // re-baselined 2026-11-24 (RLI2) with BASE to origin/main 7c45638c9c: see the comment above BASE.
  // re-baselined 2026-12-01 (RLI3) to origin/main 6a11c8e3: 7c45638c9c vs 6a11c8e3 had the saved project, saved text, Loads tab text and
  // error counts identical; the Section properties, Analysis and input-panel text differed by display text only (no number changed or
  // removed): the Settings window notes "In Settings › …" (#1733 and its follow-ups), "2587.50 < 3700.80, no" for "… = no" (NGREL #1712),
  // the analysis note naming the Settings group, the deck-edge labels by side, and the factored diagrams drawn where A still showed
  // "Calculating…" (fixlog/shared-list-input.md, RLI3).
  // re-baselined on its own 2026-12-17 (SHLL-1, CLAUDE.md §4, engineer 2026-12-17) to 8a2ea89bdd, the SHLL-1 commit (merged with a merge
  // commit, so it stays in main's history): against 6a11c8e3 the only differences were SHLL-1's own (fixlog/shared-list-input.md, RLI15):
  // the Analysis tab's M_LL+IM max and g_M in the pier-region rows, the interior LL+IM reactions of the skewed custom project, the g_M
  // max / min columns and the pier-region note. Every other result, input and saved field identical.
  // re-baselined on its own 2026-12-22 (SHLL-E, LLTW, CLAUDE.md §4) to 40a852127a, their code commit (merged with a merge commit, so it stays in main's
  // history): against 8a2ea89bdd the only differences were theirs (fixlog/shared-list-input.md, RLI17): M_LL+IM min and g_M min at the 6 stations
  // between the two pier regions, the new contraflexure steps and the notes. Every other result, input and saved field identical.
  // re-baselined on its own 2026-12-29 (SB2CASE #2279, display only) to c586e3ed07, its commit on main: against 40a852127a the only differences were
  // on the Loads tab: the result quoted beside the topic "Cross-section geometry and live-load faces" (the number of design lanes, before the sum of
  // the squared girder offsets) and one blank line. Every result, input and saved field identical (fixlog/shared-list-input.md, RLI25).
  // re-baselined on its own 2026-12-29 (SBPOS) to 8f29f1126a, its commit on main: against c586e3ed07 the only differences were the labels removed from the
  // Girder types card of the Girders & plates tab (Position, Design line). Every result, output text and saved field identical (RLI26).
  // re-baselined on its own 2026-12-29 (SBGXS) to 71cf1b4284, its commit on main: against 8f29f1126a the only difference was the text of the new "Plates and
  // dimensions" card on the Section properties tab. Every result, input and saved field identical (RLI27).
  // re-baselined on its own 2026-12-29 (SBJACK) to f23f04fe29, its commit on main: against 71cf1b4284 the only difference was the label of the new "Jacking
  // for bearing replacement" card on the Stiffeners input tab. Every result, input and saved field identical (RLI28).
  // re-baselined on its own 2026-12-30 (SBXMIN) to fd9da460f0, its commit on main: against f23f04fe29 the only differences were the label of the removed
  // setting "Exterior not less than interior" in the input text and the new note on the Loads & LLDF tab. Every number, input and saved field identical (RLI29).
  // re-baselined on its own 2026-12-30 (GRSB, #2306) to 00413943e7, its commit on main: the only difference is its row "Geometry and bearing loads / Send to
  // GRS-IBS Abutment Design" on the Project tab. fixlog/shared-list-input.md RLI30
  base: '00413943e7',
  values: { spans: '110, 140, 110', bays: '9, 9.5, 9, 9.5', skews: '10, 10, 10, 10', seq: '0-80, 140-220' },
  expect: '{"spans":[110,140,110],"bays":[9,9.5,9,9.5],"skews":[10,10,10,10],"seq":"0-80, 140-220"}',
  serial: true, timeout: 120000,
  setup: async p => { await p.waitForSelector('#tabBar [data-otab="an"]', { timeout: 120000 }); await p.waitForTimeout(2500);
    // SBLB (#1799, 2026-12-01, engineer decision: one input for the deck's longitudinal bars): a NEW project now holds bars (deckDesign) and
    // deck.longBars, so the two sides' new projects differ by design. Both sides open the same project saved before instead: the app's own
    // new project without those two fields (= BASE's new project, deck.rebar 6.6 / 3.2 in^2), stored and reopened; results and saved data
    // must then be identical (§5: a project saved before reads as before).
    // RLI9 (SBMD, engineer's decision 2026-12-03, CLAUDE.md §4 in its fixlog): an app with the MassDOT by-class rule (SBDLoads.DIST.md353)
    // distributes the MassDOT method's DC2 / PL rows that follow the method by beam class; on such an app (B only) every one of those rows is
    // set to "MassDOT pile-cap" by hand (an override of a cross-section row; an added row's rule), which is the rule of BASE, so the results
    // stay comparable with BASE. The §4 change itself (the by-class shares, the lldf I4 check case) is checked in
    // tests/engine/sb-massdot-class.test.mjs. The stored override entries this adds are left out of the saved-data comparison (read below).
    await p.evaluate(() => { const P = window.SBDModel.newProject(); delete P.deckDesign; if (P.deck) delete P.deck.longBars;
      const LD = window.SBDLoads; if (LD && LD.DIST && LD.DIST.md353) { const { b, p: q } = LD.fromModel(P, { girder: 0 }), R = LD.compute(b, q);
        (R.dead ? R.dead.per : []).filter(L => L.dist === 'md353').forEach(L => { const m = /^u(\d+)$/.exec(L.id);
          if (m) P.xs.extra[+m[1]].dist = 'pilecap'; else { P.xs.overrides = P.xs.overrides || {}; P.xs.overrides[L.id] = { ...(P.xs.overrides[L.id] || {}), dist: 'pilecap' }; } }); }
      localStorage.setItem('sbd2.project.current', JSON.stringify(P)); });
    await p.reload(); await p.waitForSelector('#tabBar [data-otab="an"]', { timeout: 120000 }); await p.waitForTimeout(2500); },
  typeOld: async (p, v) => {
    const put = async (itab, sel, val) => { if (itab) { await p.click(`#inTabs [data-itab="${itab}"]`); await p.waitForTimeout(400); }
      await p.evaluate(([sel, val]) => { const i = document.querySelector(sel); i.value = val; i.dispatchEvent(new Event('change', { bubbles: true })); }, [sel, val]); await p.waitForTimeout(800); };
    await put('layout', '#i_spans', v.spans); await put('xsec', '[id="i_xs.bays"]', v.bays); await put('layout', '[id="i_xs.skews"]', v.skews);
    await put('loads', '#an_a_seqCustom', v.seq);
  },
  typeNew: async (p, v) => {
    const host = sel => `${sel} + [data-sli="host"]`;
    const one = async (itab, sel, val) => { await p.click(`#inTabs [data-itab="${itab}"]`); await p.waitForTimeout(400); await fillTable(p, host(sel), val);
      await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(800); };
    const two = async (sel, val) => { await p.evaluate(([sel, val]) => { const i = document.querySelector(sel + ' tr[data-sli-r="0"] input[data-sli-c="0"]'), dt = new DataTransfer(); dt.setData('text', val);
      i.focus(); i.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }, [sel, val]); await p.waitForTimeout(200);
      await p.evaluate(() => document.activeElement.blur()); await p.waitForTimeout(800); };
    await one('layout', '#i_spans', v.spans); await one('xsec', '[id="i_xs.bays"]', v.bays); await one('layout', '[id="i_xs.skews"]', v.skews);
    await p.click('#inTabs [data-itab="loads"]'); await p.waitForTimeout(800);   // AIN: the pours are on the Loads input tab
    await two(host('#an_a_seqCustom'), v.seq.replace(/, /g, '\n').replace(/-/g, '\t'));
    // BEFF (#1731, engineer accepted 2026-12-01): an app with "Override b_eff" (Girders & plates, Selected type) gets it ticked on every girder
    // type, so each line takes the type's stored b_eff as before #1731 and the results stay comparable with BASE; the per-line b_eff of these
    // unequal bays (#1731's §4 change) is checked in tests/engine/sb-beff.test.mjs. An app without the box (BASE) is left as it is.
    await p.click('#inTabs [data-itab="gird"]'); await p.waitForTimeout(500);
    const sel0 = await p.evaluate(() => { const b = document.querySelector('tr.sel [data-gsel]'); return b ? b.dataset.gsel : null; });
    if (sel0 != null) for (let gi = 0; gi < 8; gi++) {   // the same clicks on both sides (the page draws alike); the box ticked where it exists
      const sel = p.locator(`[data-gsel="${gi}"]`); if (!(await sel.count())) break;
      const box = p.locator(`#i_beffOv[data-beffov="${gi}"]`);   // drawn for the selected type (none at BASE); a click during a redraw can be lost: up to 3 tries
      for (let k = 0; k < 3; k++) { await sel.first().click(); await p.waitForTimeout(400); if (await box.waitFor({ timeout: 1500 }).then(() => true, () => false)) break; }
      if ((await box.count()) && !(await box.isChecked())) { await box.check(); await p.waitForTimeout(800); } }
    if (sel0 != null) { await p.locator(`[data-gsel="${sel0}"]`).first().click(); await p.waitForTimeout(800); }   // the type selected before, as on BASE
  },
  saved: p => p.evaluate(() => { const j = JSON.parse(localStorage.getItem('sbd2.project.current') || 'null'); if (!j || !j.spans) return 'not saved';
    return JSON.stringify({ spans: j.spans.lengths, bays: j.xs.bays, skews: j.xs.skews, seq: (j.analysis || {}).seqCustom }); }),
  read: async p => {
    await p.waitForTimeout(1500); const out = {};
    out.stored = await p.evaluate(() => JSON.parse((localStorage.getItem('sbd2.project.current') || 'null').replace(/"(savedAt|ts|at|updatedAt|modified|created|producedAt)":"[^"]*"/g, '"$1":"T"')));
    // BEFF (#1731, engineer accepted 2026-12-01): girders[i].beffOv is the one saved field #1731 adds (absent at BASE): not compared
    if (out.stored && Array.isArray(out.stored.girders)) out.stored.girders.forEach(g => { delete g.beffOv; });
    // UWS (#1815, engineer request 2026-12-02): materials.wsUncoated is the one saved field #1815 adds (a new project writes 'auto'; absent at
    // BASE). The smoke project's owner is AASHTO (no ws.sac rule), so the setting is off and every result is compared as before: not compared
    if (out.stored && out.stored.materials) delete out.stored.materials.wsUncoated;
    // RLI9 (SBMD): the "MassDOT pile-cap" rules set on B in setup (an override entry { dist: 'pilecap' }, none at BASE): not compared
    if (out.stored && out.stored.xs && out.stored.xs.overrides) Object.keys(out.stored.xs.overrides).forEach(id => { if (JSON.stringify(out.stored.xs.overrides[id]) === '{"dist":"pilecap"}') delete out.stored.xs.overrides[id]; });
    for (const t of ['sec', 'loads', 'an']) { await p.click(`#tabBar [data-otab="${t}"]`); await p.waitForTimeout(1500);
      // LGSYNC (#2088, 2026-12-16): B's Loads tab opens on the girder bar's line (the interior type's design line G2), BASE's on G1: both read G2
      if (t === 'loads' && await p.$('#o_lg')) { await p.selectOption('#o_lg', '1'); await p.waitForTimeout(1500); }
      // SHLL-A, SHLL-C (2026-12-21): the two added basis notes, absent at BASE, left out with the line break before the new list item
      if (t === 'loads') await p.evaluate(() => { const c = document.querySelector('#ld-c1s'), n = document.querySelector('#ld-nl1'); if (c) c.remove(); if (n) { if (n.previousSibling && n.previousSibling.nodeType === 3) n.previousSibling.remove(); n.remove(); } });
      // INCL (2026-12-01, #1759): the "Includes:" lines (.an-incl) added under each Analysis table and graph and the Shears chart title made to
      // match the Moments one are display text only (fixlog/shared-list-input.md, RLI4): left out of the readout so that A (no such lines) and B compare
      out[t] = await p.evaluate(() => { const k = document.getElementById('out').cloneNode(true); k.querySelectorAll('[data-sli],.spPopBtn,.spPopBar,script,style,input,select,textarea,.unit,.an-incl').forEach(x => x.remove());
        k.querySelectorAll('.subTabs').forEach(x => x.remove());   // SUBT (2026-12-10): the sub-tab buttons of the output tabs (display; absent at BASE)
        k.querySelectorAll('#ld-md353-out, #ld-md353-note').forEach(x => x.remove());   // RLI9 (SBMD): the note of the MassDOT by-class rule (display; absent at BASE)
        k.querySelectorAll('li[id="st-sec.cr.Art"], li[id="st-sec.cr.Arb"]').forEach(x => x.remove());   // SBLB (#1799): the flagged "as saved (legacy)" steps of the deck reinforcement (display; absent at BASE)
        k.querySelectorAll('.kv > div').forEach(d => { if (d.querySelector('a[data-beffgo]')) d.remove(); });   // BEFF (#1731): the Section tab's "b_eff (G<j>) … § b_eff" row (display; absent at BASE)
        k.querySelectorAll('#beffWork').forEach(x => { const c = x.closest('section'); (c || x).remove(); });   // RLI8 (IOUT, 2026-12-04): the Section tab's card "Effective flange width", the worked b_eff moved there from the Girders & plates input tab (display; absent at BASE)
        // RHYB (2026-12-03, engineer decision, CLAUDE.md §4 in its PR): the R_h = 1.0 step of a homogeneous section now reads
        // "F_yw ≥ max(F_yt, F_yb)" (was "min"); display text only for this all-50 ksi project (R_h 1.0 on both sides): read as "min"
        return k.innerText.replace('Shears (unfactored, per girder; LL+IM with g; V = sum of forces to the left, up +)', 'Shears (V = sum of forces to the left, up +)')
          .split('MassDOT 3.5.3 (superimposed DC and pedestrian LL by beam class; wearing surface equally)').join('MassDOT 3.5.3 (pile-cap for superimposed DC; wearing surface equally)')   // RLI9 (SBMD): the method's new label (display text only)
          .replace(/\\max\(F_\{yt\}, F_\{yb\}\)/g, '\\min(F_{yt}, F_{yb})').replace(/max(⁡?)\(Fyt/g, 'min$1(Fyt')
          // RIPN (2026-12-04): the positive-flexure "not counted" step names where the setting is (display text only)
          .split('Not counted: "Deck rebar in positive M_p" is set to Exclude for this project (Cross-section tab, Deck card, or Settings › Section properties). Leaving the bars out is conservative.')
          .join('Not counted (option: deck rebar excluded from the positive-flexure plastic moment, conservative).'); }); }
    out.inputs = {};
    for (const t of ['layout', 'xsec', 'loads', 'fs', 'spl']) { await p.click(`#inTabs [data-itab="${t}"]`); await p.waitForTimeout(500);
      out.inputs[t] = await p.evaluate(() => { const k = document.getElementById('inPanes').cloneNode(true);
        // BEFF (#1731, engineer accepted 2026-12-01), display only, absent at BASE: the "Override b_eff" row, the worked b_eff of each line
        // (#beffWork), the "(override)" of the b_eff label, and the space before the "(type uses …, override)" note of the line-type table
        k.querySelectorAll('[id="i_deck.tOH"]').forEach(x => x.closest('.fRow').remove()); k.querySelectorAll('#xs-tohnote').forEach(x => x.remove());   // DKOH (2026-12-16): the optional thickened-overhang input and its note (display, absent at BASE; blank: no change)
        k.querySelectorAll('a[data-beffgo] + span.note').forEach(n => { const t = n.previousSibling; if (t && t.nodeType === 3 && !t.textContent.trim()) t.remove(); });
        k.querySelectorAll('section').forEach(x => { const t = x.querySelector('.secHead'); if (t && /^Plate segments of /.test(t.textContent)) x.querySelector('.secBody').remove(); });   // SEGV (2026-12-02): the plate segments' layout (a table at BASE, one vertical block per segment now): its labels only; every plate value is compared in the saved project
        k.querySelectorAll('section').forEach(x => { const t = x.querySelector('.secHead'); if (t && t.textContent === 'Drawings' && x.querySelector('[data-path="drawings.fill"]')) x.remove(); });   // SFIL (2026-12-02): the new Project-tab card of the section fills setting (display only, absent at BASE; drawings.fill is compared in out.stored)
        k.querySelectorAll('[data-ho="dgPull"]').forEach(x => { const r = x.closest('.hoRow'); if (r) r.remove(); });   // RLI13 (DKG, 2026-12-09): the Project tab's new Hand-offs row "Deck geometry from Bridge Geometry" (display only; absent at BASE; P.deckGeo absent here)
        k.querySelectorAll('#beffWork').forEach(x => x.remove()); const ov = k.querySelector('#i_beffOv'); if (ov && ov.closest('.fRow')) ov.closest('.fRow').remove();
        // SBLB (#1799): the Deck card's bar inputs (BASE: the four "A_r (per girder)" / centroid boxes; now the transverse and longitudinal bar pickers,
        // spacings, covers and the read-only "as saved (legacy)" rows) and the deck design switch, on both sides: the saved values are compared in out.stored
        k.querySelectorAll('.fRow').forEach(r => { if (r.querySelector('[data-path^="deck.rebar"], [data-dk]') || r.matches('[data-sblb]')) r.remove(); });
        k.querySelectorAll('label[for^="i_girders."][for$=".beff"]').forEach(l => l.childNodes.forEach(c => { if (c.nodeType === 3) c.textContent = c.textContent.replace(/ \(override\)$/, ''); }));
        k.querySelectorAll('[data-sli],.spPopBtn,.spPopBar,script,style,input,select,textarea,.unit,.note').forEach(x => x.remove());
        return k.innerText.replace(/\n\s*(Effective flange width beff)\n\s*/g, '$1')   // BEFF (#1731): the b_eff row's own line breaks (its new block); layout only
          .replace(/Flange lateral bending from skew \(C6\.10\.1 estimate\)(; )?/g, '')   // SKOFF (#1792, RLI4): the new setting's label, in the "In Settings › Detailing standards" line and on its own (hidden) row (display only; absent at BASE)
          .replace(/Sidewalk curb width \(owner width checks\)|Approach curb reveal \(CTDOT curb check\)/g, '')   // RLI5 (OGW #1758, 2026-12-01): the two new input labels of the owner geometry settings (display text only)
          .replace(/\s+/g, ' ').replace('In Settings › Deck design: Top clear cover; Bottom clear cover.', ''); }); }   // SBLB (#1799): white space only; the Settings line of the clear covers, now drawn on the Deck card whatever the deck design (display; absent at BASE, where the covers were drawn with the deck design on only)
    return out;
  },
  tableSel: '#i_spans + [data-sli="host"]',
  shotPrep: async p => { await p.click('#inTabs [data-itab="layout"]'); await p.waitForTimeout(500); },
};
TOOLS.secpropren = {   // Section Property Calculator: Rename = one dialog (name, description, tags table) in place of three prompts.
  // A: the prompts, each accepted with its default (the test kit accepts every dialog); B: the dialog saved unchanged -> the same library.
  file: 'Section Property Calculator.html', a: 'a325909', values: 'crane, runway, W21', expect: '[["crane","runway","W21"]]',
  setup: TOOLS.secprop.setup,
  typeOld: async (p, v) => { await TOOLS.secprop.typeNew(p, v); await p.waitForTimeout(500); await p.click('#spcLib .libRow button:has-text("Rename")'); await p.waitForTimeout(500); },
  typeNew: async (p, v) => { await TOOLS.secprop.typeNew(p, v); await p.waitForTimeout(500); await p.click('#spcLib .libRow button:has-text("Rename")'); await p.waitForTimeout(300);
    await p.click('#libRenSave'); await p.waitForTimeout(500); },
  saved: TOOLS.secprop.saved, read: TOOLS.secprop.read, tableSel: '.libTagsHost',
  extra: async p => {   // the dialog: prefilled, a tag added and one removed, a new name and description -> saved as an array; Cancel / Escape change nothing
    await TOOLS.secprop.typeNew(p, 'crane, runway'); await p.waitForTimeout(500);
    await p.click('#spcLib .libRow button:has-text("Rename")'); await p.waitForTimeout(300);
    const pre = await p.evaluate(() => [...document.querySelectorAll('#libRenOverlay input.sli-in')].map(i => i.value));
    ok(JSON.stringify(pre) === '["crane","runway"]', 'rename dialog: the tags are shown one per row');
    await p.keyboard.press('Escape'); await p.waitForTimeout(200);
    ok(!(await p.$('#libRenOverlay')), 'rename dialog: Escape closes it');
    await p.click('#spcLib .libRow button:has-text("Rename")'); await p.waitForTimeout(300);
    await p.fill('#libRenOverlay input[aria-label="Name"]', 'Runway girder'); await p.fill('#libRenOverlay input[aria-label="Description"]', ' W21 + C15 ');
    await p.click('#libRenOverlay button[data-sli-del="0"]'); await p.click('#libRenOverlay button.sli-add');
    await p.keyboard.type('W21 + C15'); await p.click('#libRenSave'); await p.waitForTimeout(500);
    const e = await p.evaluate(() => { const x = JSON.parse(localStorage.getItem(LS_LIB)).entries[0]; return { name: x.name, desc: x.desc, tags: x.tags }; });
    ok(JSON.stringify(e) === '{"name":"Runway girder","desc":"W21 + C15","tags":["runway","W21 + C15"]}', 'rename dialog: saved ' + JSON.stringify(e));
    await p.click('#spcLib .libRow button:has-text("Rename")'); await p.waitForTimeout(300);
    await p.fill('#libRenOverlay input[aria-label="Name"]', ''); await p.click('#libRenSave');
    ok(!!(await p.$('#libRenOverlay')) && /Enter a name/.test(await p.$eval('#libRenOverlay .errBox', x => x.textContent)), 'rename dialog: a blank name is refused in the dialog');
    await p.click('#libRenOverlay button:has-text("Cancel")');
  },
};
async function clickText(p, sel, text) { await p.locator(sel, { hasText: text }).first().click(); }
// replace the rows of a table with the values ("a, b, c"): row by row (Enter adds a row from the last one), extra rows removed
async function fillTable(p, sel, v) {
  const vals = String(v).split(',').map(s => s.trim());
  for (let i = 0; i < vals.length; i++) {
    if (i === 0) await p.click(`${sel} tr[data-sli-r="0"] input`); else await p.keyboard.press('Enter');
    await p.keyboard.press('Control+A'); await p.keyboard.type(vals[i]);
  }
  while (await p.$$eval(`${sel} tbody tr`, e => e.length) > vals.length) await p.click(`${sel} button[data-sli-del="${vals.length}"]`);
}
// type the stations into the table on B: click the first box, type, Enter between values
async function typeTable(p, sel, v) {
  const vals = v.split(',').map(s => s.trim());
  await p.click(`${sel} tr[data-sli-r="0"] input`);
  for (let i = 0; i < vals.length; i++) { await p.keyboard.type(vals[i]); if (i < vals.length - 1) await p.keyboard.press('Enter'); }
  await p.keyboard.press('Tab');
}
// two values for the log: for two strings, the text around the first difference
function showDiff(x, y) {
  if (typeof x === 'string' && typeof y === 'string') { let i = 0; while (i < x.length && x[i] === y[i]) i++;
    return `@${i}: ${JSON.stringify(x.slice(Math.max(0, i - 40), i + 80))} -> ${JSON.stringify(y.slice(Math.max(0, i - 40), i + 80))}`; }
  return `${String(JSON.stringify(x)).slice(0, 120)} -> ${String(JSON.stringify(y)).slice(0, 120)}`;
}
async function tool(key) {
  const T = TOOLS[key]; console.log(`${key}: ${T.file}`);
  const A = refDir(args.a || (args.orig ? T.a : (T.base || BASE)), T.file, T.archive), B = path.join(REPO, T.file);   // T.base: a part re-baselined on its own
  const run = async (file, side, kase) => {
    const { b, p, errs, blocked } = await openPage(file, { vw: 1400, vh: 1000, timeout: T.timeout });
    try {
      await T.setup(p);
      if (kase === 'custom') {
        if (T.template) await T.template(p);
        const table = side === 'B' || !!(await p.$(T.tableSel));   // A older than the tool's table: the old box
        if (!table) await T.typeOld(p, T.values); else if (T.typeNew) await T.typeNew(p, T.values); else await typeTable(p, T.tableSel, T.values);
        await p.waitForTimeout(1500);
      }
      const r = await T.read(p); r.savedText = await T.saved(p);
      // a library request the offline test kit blocks (not in tests/libs) logs "Failed to load resource": listed, not counted
      r.errs = errs.filter(e => !(blocked.size && /^Failed to load resource/.test(e)) && !(T.ignore && T.ignore.test(e))); r.blocked = [...blocked];
      if (r.saved && typeof r.saved === 'object') delete r.saved.t;   // autosave time stamp
      if (side === 'B' && shots && kase === 'custom') {
        if (T.shotPrep) await T.shotPrep(p);   // e.g. open the input tab that holds the table
        const box = p.locator(`${T.tableSel} [data-sli="box"], ${T.tableSel}[data-sli="box"]`).first();
        await box.scrollIntoViewIfNeeded();
        const bx = await box.boundingBox();
        await p.screenshot({ path: path.join(shots, `${key}-1400.png`), clip: { x: 0, y: Math.max(0, bx.y - 120), width: 1400, height: 360 } });
        await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(800);
        await box.scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
        await p.screenshot({ path: path.join(shots, `${key}-390.png`) });
        r.over = await p.evaluate(() => document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth);
      }
      return r;
    } finally { await b.close(); }
  };
  for (const kase of ['default', 'custom']) {
    const [ra, rb] = T.serial ? [await run(A, 'A', kase), await run(B, 'B', kase)] : await Promise.all([run(A, 'A', kase), run(B, 'B', kase)]);
    const sa = JSON.parse(JSON.stringify({ ...ra, errs: 0, over: 0, blocked: 0 })), sb = JSON.parse(JSON.stringify({ ...rb, errs: 0, over: 0, blocked: 0 }));
    if (rb.blocked.length) console.log('       (blocked offline: ' + rb.blocked.join(', ') + ')');
    const d = diff(sa, sb);
    if (outDir) { fs.writeFileSync(path.join(outDir, `${key}-${kase}-A.json`), JSON.stringify(sa, null, 1)); fs.writeFileSync(path.join(outDir, `${key}-${kase}-B.json`), JSON.stringify(sb, null, 1)); }
    ok(!d.length, `${kase}: results, page text and saved data identical (hash ${hash(sa)} / ${hash(sb)})` + (d.length ? '\n       ' + d.slice(0, 8).map(x => `${x[0]}: ` + showDiff(x[1], x[2])).join('\n       ') : ''));
    const want = T.expect || T.values;
    if (kase === 'custom') ok(ra.savedText === want && rb.savedText === want, `custom: saved text "${rb.savedText}" (A "${ra.savedText}")`);
    if (rb.over != null) ok(rb.over <= (T.over || 1), `390 px: page does not scroll sideways (${rb.over}` + (T.over ? `; ${T.over} px on main before the change` : '') + ')');
    ok(!ra.errs.length && !rb.errs.length, `${kase}: no console errors` + (ra.errs.length + rb.errs.length ? ': ' + [...ra.errs, ...rb.errs].join(' | ') : ''));
  }
  if (T.extra) {   // checks of the branch only (e.g. a paste box and its table)
    const { b, p, errs, blocked } = await openPage(B, { vw: 1400, vh: 1000, timeout: T.timeout });
    try { await T.setup(p); await T.extra(p);
      const e = errs.filter(e => !(blocked.size && /^Failed to load resource/.test(e)));
      ok(!e.length, 'extra checks: no console errors' + (e.length ? ': ' + e.join(' | ') : ''));
    } finally { await b.close(); }
  }
}

if (parts.includes('widget')) await widget();
for (const k of Object.keys(TOOLS)) if (parts.includes(k)) await tool(k);
console.log(fails ? `${fails} failure(s)` : 'all passed');
process.exit(fails ? 1 : 0);
