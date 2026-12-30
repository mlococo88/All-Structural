#!/usr/bin/env node
// GRSB (2026-12-30): the girder apps -> GRS-IBS Abutment Design, end to end (HANDOFF.md §4.19). Headless Chromium, file://. ~40 s
//   For Steel Bridge Design and for Prestressed Bridge Design, a made-up bridge of one span:
//   1. only the bearing loads sent: the pull says that the geometry is missing and how to send it, Apply fills the span and the type only, and
//      says so; on a bridge with another girder count every output tab says that the inputs do not agree, until the geometry comes;
//   2. "Send to GRS-IBS Abutment Design" sends both channels; the open GRS-IBS page shows the notice; its pull fills every bridge input;
//   3. a bridge of more than one span sends nothing.
//   node tests/smoke/grs-ibs-send.mjs [steel|ps]        SHOTS=<dir> for screenshots
import path from 'node:path';
import assert from 'node:assert/strict';
import { openPage, REPO } from '../lib.mjs';

const NS = 'bridgeSuite.v1.', only = process.argv[2], SHOTS = process.env.SHOTS; let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const APPS = {
  steel: { file: 'apps/steel-bridge/index.html', by: 'steelbridge', key: 'sbd2.project.current', host: '#sbdHo', name: 'Steel Bridge Design', type: 'steel', make: () => { const P = SBDModel.defaultProject(); P.project.name = 'Mill Lane (made up)'; P.spans.lengths = [96]; P.xs.skews = [20, 20]; P.girders.forEach(g => { g.segments = [{ ...g.segments[0], x0: 0, x1: 96 }]; }); P.framing.splices = []; return [SBDModel.exportJSON(P), P.xs.nb, P.xs.bays, P.xs.ohL]; } },
  ps: { file: 'apps/ps-bridge/index.html', by: 'psbridge', key: 'psb2.project.current', host: '#psbHo', name: 'Prestressed Bridge Design', type: 'ps', make: () => { const P = PSBModel.newProject(); P.project.name = 'Mill Lane (made up)'; P.xs.skews = [20, 20]; return [PSBModel.exportJSON(P), P.xs.nb, P.xs.bays, P.xs.ohL]; } }
};
for (const [id, a] of Object.entries(APPS)) {
  if (only && only !== id) continue;
  const { b, ctx, p, errs, dialogs } = await openPage(path.join(REPO, a.file), { vw: 1400, vh: 1000 });
  try {
    const ready = () => p.waitForFunction(h => document.querySelector('#inTabs [data-itab="proj"]') && document.getElementById('out').innerText.length > 20, null, { timeout: 30000 });
    await ready(); const [json, nb, bays, ohL] = await p.evaluate(a.make); await p.evaluate(([k, v]) => { localStorage.clear(); localStorage.setItem(k, v); }, [a.key, json]); await p.reload(); await ready();
    await p.click('#inTabs [data-itab="proj"]'); await p.waitForSelector(`${a.host} [data-ho="grsSend"]`); const get = k => p.evaluate(q => JSON.parse(localStorage.getItem(q) || 'null'), NS + k);
    await p.click(`${a.host} [data-ho="brgSend"]`); await p.waitForFunction(k => !!localStorage.getItem(k), NS + 'bearingLoads', { timeout: 30000 }); assert.equal(await get('superGeometry'), null);

    const q = await ctx.newPage(), errs2 = []; q.on('console', m => { if (m.type() === 'error') errs2.push(m.text().slice(0, 300)); }); q.on('pageerror', e => errs2.push(e.message)); q.on('dialog', d => d.accept());
    await q.goto('file://' + path.join(REPO, 'apps/grs-ibs/index.html')); await q.waitForFunction(() => window.GRSApp && GRSApp.res); const br = () => q.evaluate(() => JSON.parse(JSON.stringify(GRSApp.P.bridge)));
    const pull = async () => { await q.click('[data-itab="proj"]'); await q.click('[data-ho="pull"]'); await q.waitForSelector('dialog[open]'); return q.innerText('#hoDlg'); };
    const iss = () => q.innerText('#issues'); assert.equal((await iss()).trim(), ''); if (id === 'steel') { await q.click('[data-itab="bridge"]'); const f = q.locator('[data-path="bridge.nG"]'); await f.fill('4'); await f.press('Tab'); const w = await br(); assert.deepEqual([w.nG, w.width, w.road], [4, 26.75, 23.42], 'the widths follow the girders'); }
    const b0 = await br(), t1 = await pull(); assert.match(t1, /Bridge geometry not sent for this project/); assert.match(t1, /Send to GRS-IBS Abutment Design/); assert.ok(t1.includes(`In ${a.name}`), a.name); if (SHOTS) await q.screenshot({ path: path.join(SHOTS, `grs-send-${id}-missing.png`) });
    await q.click('dialog[open] [data-act="apply"]'); const b1 = await br(), sp = (await get('bearingLoads')).spans[0]; assert.deepEqual([b1.span, b1.nG, b1.type], [sp, b0.nG, a.type]); assert.deepEqual([b1.skew, b1.S, b1.depth], [b0.skew, b0.S, b0.depth]); if (b0.nG === nb) assert.match(await q.innerText('#hoPart'), /geometry was not sent[^]*Send to GRS-IBS/); else for (const t of ['sum', 'v3d', 'rpt']) { await q.click(`[data-otab="${t}"]`); assert.match(await iss(), /not valid yet[^]*5 girders[^]*Mill Lane[^]*Send to GRS-IBS/, t); } if (SHOTS) await q.screenshot({ path: path.join(SHOTS, `grs-send-${id}-issue.png`) }); assert.match(await q.innerText('#hoCard'), /only the span and girder type/);
    ok(`${id}: loads only: the missing geometry is named, the span and type filled`);

    await p.click(`${a.host} [data-ho="grsSend"]`); await p.waitForFunction(k => !!localStorage.getItem(k), NS + 'superGeometry.by.' + a.by, { timeout: 30000 }); await p.waitForTimeout(600);
    const sg = await get('superGeometry'), bl = await get('bearingLoads'); assert.equal(sg.project.name, bl.project.name); assert.ok(Math.abs(new Date(sg.producedAt) - new Date(bl.producedAt)) < 60000); const msg = dialogs.at(-1); assert.match(msg, /Geometry sent/); assert.equal(dialogs.length, 2, 'one closing message per click: ' + dialogs.length); if (SHOTS) await p.locator(`${a.host} [data-ho="grsSend"]`).scrollIntoViewIfNeeded().then(() => p.screenshot({ path: path.join(SHOTS, `grs-send-${id}-card.png`) }));
    await q.waitForSelector('#hoStale', { timeout: 5000 }); assert.match(await q.innerText('#hoStale'), /bridge geometry/);
    const t2 = await pull(); assert.ok(!/not sent for this project/.test(t2)); if (SHOTS) await q.screenshot({ path: path.join(SHOTS, `grs-send-${id}-full.png`) }); await q.click('dialog[open] [data-act="apply"]'); const b2 = await br();
    assert.equal(b2.skew, 20); assert.equal(b2.nG, nb); assert.ok(Math.abs(b2.S - Math.max(...bays)) < 1e-3 && Math.abs(b2.ohL - ohL) < 1e-3); assert.ok(Math.abs(b2.depth - sg.section.atSupports[0]) < 1e-3 && Math.abs(b2.deckT - sg.deck.total) < 1e-3); assert.equal(await q.locator('#hoPart').count(), 0); assert.equal((await iss()).trim(), ''); assert.ok(!/only the span/.test(await q.innerText('#hoCard')));
    const DC = await q.evaluate(() => GRSApp.P.loads.DC), want = Math.max(...bl.lines.map(l => l.girders.reduce((s, g) => s + g.DC1 + g.DC2, 0))); assert.ok(Math.abs(DC - want) < 0.02); await q.click('[data-otab="sum"]'); assert.ok(!/NaN|undefined/.test(await q.innerText('#out')));
    ok(`${id}: one click sends both; the pull fills every bridge input (${sp} ft, ${nb} girders at ${b2.S} ft, ${b2.depth} in deep, DC ${DC} kip)`);

    const many = await p.evaluate(id => { const s = localStorage.getItem('bridgeSuite.v1.superGeometry'); const M = id === 'steel' ? SBDModel : PSBModel, P = (M.newProject || M.defaultProject)(); P.project.name = 'Two (made up)'; const L = P.spans.lengths[0]; P.spans.lengths = [L, L]; P.xs.skews = [0, 0, 0]; localStorage.setItem(id === 'steel' ? 'sbd2.project.current' : 'psb2.project.current', M.exportJSON(P)); return s; }, id);
    await p.reload(); await ready(); await p.click('#inTabs [data-itab="proj"]'); await p.click(`${a.host} [data-ho="grsSend"]`); await p.waitForTimeout(300); assert.match(dialogs.at(-1), /one span/); assert.equal(await p.evaluate(() => localStorage.getItem('bridgeSuite.v1.superGeometry')), many); ok(`${id}: a bridge of two spans sends nothing`);
    assert.deepEqual(errs, []); assert.deepEqual(errs2, []); ok(`${id}: no console errors`);
  } catch (e) { console.error('FAIL', id, e.message, e.stack.split('\n').find(l => /grs-ibs-send/.test(l)), errs, dialogs.slice(-2)); process.exitCode = 1; } finally { await b.close(); }
}
console.log(`\n${n} passed`);
