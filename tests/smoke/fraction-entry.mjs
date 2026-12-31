#!/usr/bin/env node
// Fractions typed in number fields (shared/fraction-input.js, FRAC, 2026-12-29), key by key in the browser.
// Part 1, a page of its own: every way in (typed, pasted, into the middle, over a selection), what the tool is told (no half-typed value, never 34 for 3/4), the look
// of the field, Enter / Tab / Ctrl+S, text that is not a number, a tool that rewrites the field while it is typed in, text fields, and plain decimals left alone; a list table (typed and pasted).
// Part 2, in the tools: "1 3/4" typed in up to --max number fields per view of a few tools (or --tool <file>[,<file>…]) reaches the tool as 1.75.
// Usage: node tests/smoke/fraction-entry.mjs [--tool <file>,…] [--max <n>] [--part 1|2]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { openPage, resolveFile, REPO } from '../lib.mjs';

const args = {}; const av = process.argv.slice(2);
for (let i = 0; i < av.length; i++) if (av[i].startsWith('--')) args[av[i].slice(2)] = av[i + 1] && !av[i + 1].startsWith('--') ? av[++i] : true;
let fails = 0; const chk = (ok, m) => { if (!ok) fails++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${m}`); };
const NV = "Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').get";   // the text on screen (while a fraction is typed, .value is the tool's last number)

async function part1() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'frac-')), file = path.join(dir, 'page.html');
  fs.writeFileSync(file, `<!DOCTYPE html><meta charset="utf-8"><style>input[type=number]{width:63px;height:27px;border:2px solid green;text-align:right;font:italic 15px serif}</style>
<script>${fs.readFileSync(path.join(REPO, 'shared/fraction-input.js'), 'utf8')}</script>
<input id="a" type="number" value="5" style="margin-left:7px" title="note"><input id="b" type="number" value="12"><input id="t" type="text" inputmode="decimal" value="2"><input id="own" type="text" inputmode="decimal" data-own value="2">
<input id="name" type="text" value="Span"><input id="ro" type="number" value="9" readonly><textarea id="clip"></textarea><button id="go">go</button>
<script>
window.LOG = []; window.model = {}; window.saved = null;
SharedFraction.fields({ not: '[data-own]' });
for (const e of document.querySelectorAll('input')) { model[e.id] = e.value;
  e.addEventListener('input', () => { model[e.id] = e.value; LOG.push('i' + e.value); }); e.addEventListener('change', () => { model[e.id] = e.value; LOG.push('c' + e.value); }); }
document.addEventListener('keydown', e => { if (e.ctrlKey && e.key === 's') { e.preventDefault(); saved = document.activeElement.value; } });
</script>`);
  const { b, p, errs } = await openPage(file, {});
  const at = () => p.evaluate(`(() => { const e = document.activeElement; return { id: e.id, text: e.tagName === 'INPUT' ? ${NV}.call(e) : '', type: e.type, w: e.offsetWidth, h: e.offsetHeight }; })()`);
  const st = id => p.evaluate(`(() => { const e = document.getElementById('${id}'); const L = LOG.splice(0).join(' '); return { log: L, v: e.value, text: ${NV}.call(e), type: e.type, style: e.getAttribute('style'), title: e.getAttribute('title'), own: Object.hasOwn(e, 'value'), outline: e.style.outline, model: model['${id}'] }; })()`);
  const into = async (id, all = true) => { await p.focus('#' + id); if (all) await p.keyboard.press('Control+A'); await p.evaluate(() => { LOG.length = 0; }); };
  const J = JSON.stringify, w0 = await p.evaluate(() => { const e = document.getElementById('a'); return [e.offsetWidth, e.offsetHeight]; });

  // the tool is told only the digits typed before the fraction began (3, 1, 13, -, -2), then the decimal
  const told = (typed, want, log) => { const pre = /^-?\d*/.exec(typed)[0], L = log.split(' '), end = L.splice(-2); return end.join(' ') === `i${want} c${want}` && L.every(x => x === 'i' || pre.startsWith(x.slice(1))); };
  for (const [typed, want] of [['3/4', '0.75'], ['1 3/4', '1.75'], ['1-3/4', '1.75'], ['-1/2', '-0.5'], ['-2 1/2', '-2.5'], ['13/16', '0.8125'], ['2/3', '0.666666666667'], ['3/4"', '0.75']]) {
    await into('a'); await p.keyboard.type(typed); const m = await at(); await p.keyboard.press('Tab'); const e = await st('a');
    chk(m.text === typed && m.w === w0[0] && m.h === w0[1], `number field, ${typed}: shown as typed, same size (${m.text}, ${m.w} × ${m.h})`);
    chk(e.text === want && e.model === want && e.type === 'number' && e.style === 'margin-left:7px' && e.title === 'note' && !e.own && told(typed, want, e.log), `  left: ${e.text}, the tool has ${e.model}; told ${J(e.log)}`);
  }
  await into('a'); await p.keyboard.type('9.6'); let r = await st('a'); chk(r.log === 'i9 i9 i9.6' || r.log === 'i9 i i9.6' || r.log === 'i9 i9. i9.6', `plain 9.6: the browser's own events (${r.log}), type ${r.type}`);
  await into('a'); await p.keyboard.type('-1.5'); r = await st('a'); chk(r.text === '-1.5' && r.type === 'number', 'plain -1.5 stays a number field');
  await into('a'); await p.keyboard.type('1e-3'); r = await st('a'); chk(r.model === '1e-3' && r.type === 'number', '1e-3 stays a number field');
  // caret and selection
  await into('a'); await p.keyboard.type('124'); await p.keyboard.press('ArrowLeft'); await p.keyboard.type('/'); let m = await at(); await p.keyboard.press('Tab'); r = await st('a'); chk(m.text === '12/4' && r.text === '3', `"/" typed inside 12|4: ${m.text} -> ${r.text}`);
  await into('a'); await p.keyboard.type('5678'); await p.keyboard.press('Shift+ArrowLeft'); await p.keyboard.press('Shift+ArrowLeft'); await p.keyboard.type('/8'); m = await at(); await p.keyboard.press('Tab'); r = await st('a'); chk(m.text === '56/8' && r.text === '7', `"/" over the selected 78 of 5678: ${m.text} -> ${r.text}`);
  // paste
  await p.evaluate(() => { document.getElementById('clip').value = '1 3/4'; }); await p.focus('#clip'); await p.keyboard.press('Control+A'); await p.keyboard.press('Control+C');
  await into('b'); await p.keyboard.press('Control+V'); m = await at(); await p.keyboard.press('Tab'); r = await st('b'); chk(m.text === '1 3/4' && r.model === '1.75' && r.log === 'i1.75 c1.75', `pasted 1 3/4 in a number field: ${r.text}; told ${r.log}`);
  await into('t'); await p.keyboard.press('Control+V'); await p.keyboard.press('Tab'); r = await st('t'); chk(r.text === '1.75' && r.model === '1.75' && !/\//.test(r.log), `pasted 1 3/4 in a decimal text field: ${r.text}; told ${r.log}`);
  // Enter, Ctrl+S, a click
  await into('a'); await p.keyboard.type('3/8'); await p.keyboard.press('Enter'); m = await at(); r = await st('a'); chk(m.id === 'a' && r.text === '0.375' && r.model === '0.375', `Enter: ${r.text}, the field keeps the focus`);
  await into('a'); await p.keyboard.type('5/8'); await p.keyboard.press('Control+s'); chk(await p.evaluate(() => saved) === '0.625', 'Ctrl+S: the tool reads 0.625 as it saves');
  await into('a'); await p.keyboard.type('7/8'); await p.click('#go'); r = await st('a'); chk(r.model === '0.875', 'a click elsewhere: ' + r.model);
  // not a number
  await into('b'); await p.keyboard.type('3/'); await p.keyboard.press('Tab'); r = await st('b'); chk(r.text === '3/' && /solid/.test(r.outline) && r.model === '3' && !/c/.test(r.log), `"3/" left: stays, outlined; the tool has ${r.model} (${r.log})`);
  await into('b', false); await p.keyboard.press('End'); await p.keyboard.type('4'); await p.keyboard.press('Tab'); r = await st('b'); chk(r.text === '0.75' && !r.outline && r.type === 'number' && r.title === null && !r.style, `then "4": ${r.text}, the outline is gone`);
  await into('b'); await p.keyboard.type('3/0'); await p.keyboard.press('Tab'); await p.evaluate(() => { document.getElementById('b').value = '8'; }); r = await st('b'); chk(r.text === '8' && r.type === 'number' && !r.outline, 'a field left in red takes the value the tool writes next (a project opened): ' + r.text);
  // the tool rewrites the field while it is typed in (React, a redraw after a delay)
  await into('a'); await p.keyboard.type('1 '); await p.evaluate(() => { const e = document.getElementById('a'); e.value = model.a; }); await p.keyboard.type('3/4'); m = await at(); await p.keyboard.press('Tab'); r = await st('a');
  chk(m.text === '1 3/4' && r.model === '1.75', `the tool writes the field between "1 " and "3/4": ${m.text} -> ${r.model} (before: 13/4 = 3.25)`);
  // text fields
  await into('t'); await p.keyboard.type('1-3/4'); m = await at(); await p.keyboard.press('Tab'); r = await st('t'); chk(m.text === '1-3/4' && r.text === '1.75' && r.model === '1.75' && !/\//.test(r.log), `decimal text field: ${r.text}; told ${r.log}`);
  await into('t'); await p.keyboard.type('1/2, 5/8'); await p.keyboard.press('Tab'); r = await st('t'); chk(r.text === '0.5, 0.625' && r.model === '0.5, 0.625', `a list in a decimal text field: ${r.text}`);
  await into('own'); await p.keyboard.type('3/4'); await p.keyboard.press('Tab'); r = await st('own'); chk(r.text === '3/4' && r.model === '3/4', 'a field left out with fields({ not }) is not touched');
  await into('name'); await p.keyboard.type('1/2'); await p.keyboard.press('Tab'); r = await st('name'); chk(r.text === '1/2' && r.model === '1/2', 'an ordinary text field is not touched');
  chk(!errs.length, 'no console errors ' + errs.join(' | ')); await b.close(); fs.rmSync(dir, { recursive: true });
}

// [file, embedded frame, tab buttons]
const TOOLS = [['Timber Beam Check.html'], ['Spread Footing.html'], ['apps/pile-designer/index.html'], ['Concrete Beam Capacity.html', '#suite-frame-capacity'], ['lldf.html'], ['Bridge Substructure Loading.html'], ['apps/steel-bridge/index.html', null, '#inTabs [data-itab]']];
async function part2([file, frame, tabs]) {
  const { b, p } = await openPage(resolveFile(file).file, {}); await p.waitForTimeout(3000); let F = p; if (frame) F = await (await p.$(frame)).contentFrame();
  const max = +args.max || 5, sel = tabs || '[role=tab], .tab-btn, .itab[data-pane], .tab, [data-tab]', bad = []; let n = 0;
  await F.evaluate(() => { window.__fr = []; window.addEventListener('input', e => { __fr.push(e.target.value); }); });
  const one = async i => {
    const v0 = await F.evaluate(k => { const e = document.querySelector(`[data-fr="${k}"]`); if (!e || !e.getClientRects().length) return null; e.scrollIntoView({ block: 'center' }); e.focus(); return document.activeElement === e ? e.value : null; }, i); if (v0 === null) return;
    n++; await p.keyboard.press('Control+A'); await F.evaluate(() => { __fr.length = 0; }); await p.keyboard.type('1 3/4'); const mid = await F.evaluate(`${NV}.call(document.activeElement)`); await p.keyboard.press('Tab'); await p.waitForTimeout(30);
    const told = await F.evaluate(() => __fr.slice()); if (mid !== '1 3/4' || !told.includes('1.75') || told.some(x => /134|13\/|\//.test(x))) bad.push(`field ${i}: shown ${mid}, told ${told.join(' ')}`);
    await F.evaluate(([k, v]) => { const e = document.querySelector(`[data-fr="${k}"]`); if (e) { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, v); for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true })); } }, [i, v0]);
  };
  const view = async () => { const L = await F.evaluate(m => { const L = [...document.querySelectorAll('input')].filter(e => (e.type === 'number' || (e.type === 'text' && e.inputMode === 'decimal')) && !e.disabled && !e.readOnly && !e.dataset.fr && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').slice(0, m);
    return L.map(e => (e.dataset.fr = window.__k = (window.__k || 0) + 1)); }, max); for (const i of L) await one(i); };
  await view(); const nt = Math.min(6, await F.$$eval(sel, e => e.length));
  for (let i = 0; i < nt; i++) { await F.evaluate(([s, i]) => { const e = document.querySelectorAll(s)[i]; if (e && e.getClientRects().length) e.click(); }, [sel, i]); await p.waitForTimeout(200); await view(); }
  chk(n > 0 && !bad.length, `${file}${frame ? ' ' + frame : ''}: 1 3/4 reaches the tool as 1.75 in ${n - bad.length} of ${n} fields`); bad.slice(0, 5).forEach(x => console.log('       ' + x)); await b.close();
}
// a list table (shared/list-input.js) in Shear and Moment Diagrams: "1/2" Enter "3/4" , "1 5/8", and a column pasted from Excel
async function part1b() {
  const { b, p } = await openPage(resolveFile('Shear and Moment Diagrams.html').file, {}); await p.waitForTimeout(2500); console.log('Shear and Moment Diagrams.html: list table');
  await p.evaluate(() => { for (let e = document.getElementById('iUX'); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; });
  const cell = p.locator('.sli:has(input.sli-in)').first().locator('input.sli-in').first(); await cell.scrollIntoViewIfNeeded(); await cell.focus(); await p.keyboard.press('Control+A');
  await p.keyboard.type('1/2'); await p.keyboard.press('Enter'); await p.keyboard.type('3/4,'); await p.keyboard.type('1 5/8'); await p.keyboard.press('Tab'); await p.waitForTimeout(100);
  const val = () => p.evaluate(() => document.getElementById('iUX').value); let v = await val(); chk(v === '0.5, 0.75, 1.625', `typed 1/2 Enter 3/4 , 1 5/8: the list is "${v}"`);
  await p.locator('.sli input.sli-in').first().focus(); await p.evaluate(() => { const d = new DataTransfer(); d.setData('text', '1/4\n2 1/2\n7'); document.activeElement.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
  v = await val(); chk(v === '0.25, 2.5, 7', `a column pasted: the list is "${v}"`); await b.close();
}
if (args.part !== '2' && !args.tool) { await part1(); await part1b(); }
if (args.part !== '1') { const L = args.tool ? String(args.tool).split(',').map(f => TOOLS.find(t => t[0] === f) || [f]) : TOOLS; for (const t of L) await part2(t); }
console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
