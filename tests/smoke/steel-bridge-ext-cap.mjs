// Steel Bridge Design (apps/steel-bridge), SBEXC (engineer 2026-12-29): the exterior girder's capacity against the interior girder's, AASHTO LRFD 10th Ed.
// Art. 2.5.2.7.1 (ui/extcap.js). Made-up bridge: a 60 ft simple span, 5 girders at 8 ft, the exterior girders with a thinner web and a thicker bottom flange.
//   1. Flexure tab, exterior type: the card with M 1.082 and V 0.875 (the engine test's hand check), its § opens the worked step; no card on the interior type.
//   2. Summary tab: REVIEW, linked to the card; the left check summary has its chip. The Loads & LLDF help no longer says "not an AASHTO requirement".
//   3. The same steel outside: "same steel", no Summary card. 0 console errors.
//   node tests/smoke/steel-bridge-ext-cap.mjs [--shots <dir>]
import path from 'path';
import fs from 'fs';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { SBD_SUBALL, SBD_DEFAULT } from './sbd-seed.mjs';

const ai = process.argv.indexOf('--shots'), SHOTS = ai > 0 ? process.argv[ai + 1] : null; if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const seg = (tw, tb) => [{ x0: 0, x1: 60, D: 24, tw, topB: 14, topT: 1, botB: 14, botT: tb }];
const P = JSON.parse(JSON.stringify(SBD_DEFAULT)); P.spans = { ...P.spans, lengths: [60], continuity: 'simple' }; P.xs.bays = [8, 8, 8, 8]; P.xs.skews = [0, 0]; P.deck.ts = 8; P.deck.haunch = 2; P.materials.concrete.fc = 4;
P.framing = { ...(P.framing || {}), splices: [] }; P.stiffeners.layout.web = 'unstiffened';
P.girders = [{ ...P.girders[0], id: 'G1', label: 'Interior', position: 'interior', line: 1, lines: [1, 2, 3], beffOv: false, segments: seg(0.5, 1.25) }, { ...P.girders[0], id: 'G2', label: 'Exterior', position: 'exterior', line: 0, lines: [0, 4], beffOv: false, segments: seg(0.4375, 1.5) }];
const open = (Q, otab, g) => openPage(path.join(REPO, 'apps/steel-bridge/index.html'), { vw: 1500, vh: 1200, ls: { ...SBD_SUBALL, 'sbd2.project.current': JSON.stringify(Q), 'sbd2.ui': JSON.stringify({ itab: 'gird', otab, g }) } });
const shot = async (p, sel, f) => { if (!SHOTS) return; await p.waitForTimeout(400); await p.evaluate(s => document.querySelector(s).scrollIntoView({ block: 'start' }), sel); await p.screenshot({ path: path.join(SHOTS, f) }); };
const card = p => p.waitForFunction(() => { const s = document.querySelector('.alert.stale'); return document.querySelector('.fx-list') && !(s && !s.hidden && s.offsetParent); }, null, { timeout: 60000 });
{ const { b, p, errs } = await open(P, 'flex', 1);
  try {
    await card(p); await p.waitForSelector('#fx-xc table');
    const rows = await p.$$eval('#fx-xc .fx-xct tbody tr', q => q.map(r => [...r.cells].map(c => c.textContent.trim())));
    assert.equal(rows.length, 2); assert.deepEqual([rows[0][0], rows[0][2], rows[0][3]], ['Moment, positive', '3535.9 kip-ft', '3826.0 kip-ft']); assert.match(rows[0][4], /^1\.082/); assert.deepEqual([rows[1][2], rows[1][3]], ['348.0 kip', '304.5 kip']); assert.match(rows[1][4], /^0\.875/);
    assert.match(await p.textContent('#fx-xc'), /Exterior \(G1, G5\) against Interior \(G2\): REVIEW/);
    await p.click('#fx-xc .fx-xct tbody tr:first-child a.wk'); await p.waitForFunction(() => { const e = document.getElementById('st-xc.0.gp.k'); return e && e.closest('details').open; });
    const dup = await p.evaluate(() => { const L = [...document.querySelectorAll('[id^="st-"], #fx-xc [id]')].map(e => e.id); return L.filter((v, i) => L.indexOf(v) !== i); }); assert.deepEqual(dup, [], 'no step id twice');
    await shot(p, '#fx-xc', 'card.png');
    // 2. the Summary and the left check summary
    await p.click('#tabBar [data-otab="sum"]'); await p.waitForSelector('#sum-xcap', { timeout: 90000 }); assert.match(await p.textContent('#sum-xcap'), /REVIEW.*0\.875/s);
    await shot(p, '#sum-xcap', 'sum.png');
    await p.waitForSelector('.sdChip[data-sdgrp="Exterior"]'); assert.match(await p.textContent('.sdChip[data-sdgrp="Exterior"]'), /0\.875 < 1\.0 · Exterior/);
    await shot(p, '#sbDash', 'dash.png');
    await p.click('#sum-xcap [data-sumgo]'); await p.waitForFunction(() => { const e = document.getElementById('st-xc.0.gv.k'); return e && e.closest('details').open && e.offsetParent; }, null, { timeout: 30000 });
    assert.equal(await p.evaluate(() => /not an AASHTO requirement/.test(document.body.innerHTML)), false);
    // the interior type: no card
    await p.evaluate(() => { const s = [...document.querySelectorAll('select')].find(q => [...q.options].some(o => /Interior/.test(o.textContent)) && q.offsetParent); s.selectedIndex = [...s.options].findIndex(o => /Interior/.test(o.textContent)); s.dispatchEvent(new Event('change', { bubbles: true })); });
    await card(p); await p.waitForFunction(() => !document.getElementById('fx-xc'), null, { timeout: 30000 }); assert.deepEqual(errs, []);
  } finally { await b.close(); } }
{ const Q = JSON.parse(JSON.stringify(P)); Q.girders[1].segments = seg(0.5, 1.25); const { b, p, errs } = await open(Q, 'flex', 1);
  try { await card(p); assert.match(await p.textContent('#fx-xc-same'), /OK: Exterior \(G1, G5\) has the same steel as the interior girders/); await shot(p, '#fx-xc', 'same.png');
    await p.click('#tabBar [data-otab="sum"]'); await p.waitForSelector('#sum-table'); await p.waitForFunction(() => /Up to date/.test((document.querySelector('.sum-run') || {}).textContent || ''), null, { timeout: 90000 }); assert.equal(await p.$('#sum-xcap'), null); assert.equal(await p.$('.sdChip[data-sdgrp="Exterior"]'), null); assert.deepEqual(errs, []);
  } finally { await b.close(); } }
console.log('steel-bridge-ext-cap: OK');
