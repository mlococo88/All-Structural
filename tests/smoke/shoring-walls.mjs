#!/usr/bin/env node
// Sheet Pile Wall and Soldier Pile Wall (apps/sheet-pile-wall, apps/soldier-pile-wall) in headless Chromium, file://, CDN libraries from tests/libs. ~40 s
//   1. opens with no console error; every input and output tab draws; every link of the summary and the check list lands on its step;
//   2. every choice of every list on the input tabs, and every support type, works and draws with no NaN;
//   3. a value that cannot be used: the reason under the field, the last good value stays in the design; Undo / Redo;
//   4. folds and sub-tabs, the hover readout of the diagrams, "Find sizes that pass" (Cancel, Apply, one Undo);
//   5. autosave, Save as, reload, Export and Import JSON; every key written starts with the app's own prefix;
//   6. Drawings: Download DXF gives a valid file; Report: no NaN; 3D view draws each stage; 390 px: no sideways scroll.
//   [SHOTS=<dir>] node tests/smoke/shoring-walls.mjs [sheet | soldier]
import path from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { loadShared } from '../engine/harness.mjs';

const SHOTS = process.env.SHOTS, S = loadShared('dxf.js'), BAD = /NaN|undefined|Infinity|\[object/;
async function one(kind) {
  const PRE = kind === 'sheet' ? 'spwall.' : 'soldierwall.', LS = { 'psb2.project.current': '{"x":1}' }; let n = 0; const ok = m => { n++; console.log(`  ok   ${kind}: ${m}`); };
  const { b, p, errs } = await openPage(path.join(REPO, `apps/${kind}-pile-wall/index.html`), { vw: 1500, vh: 950, ls: LS }); const J = (f, a) => p.evaluate(f, a), shot = f => (SHOTS ? p.screenshot({ path: path.join(SHOTS, `${kind}-${f}.png`) }) : null), inT = id => p.click(`[data-itab="${id}"]`), outT = id => p.click(`#tabBar [data-otab="${id}"]`);
  let reply = []; p.removeAllListeners('dialog'); p.on('dialog', async d => { const r = reply.shift(); await d.accept(typeof r === 'string' ? r : undefined); });
  try {
    await p.waitForFunction(() => window.SharedShoringApp && window.SharedShoringApp.res, null, { timeout: 15000 });
    const INS = await J(() => [...document.querySelectorAll('[data-itab]')].map(e => e.dataset.itab)), OUTS = await J(() => [...document.querySelectorAll('#tabBar [data-otab]')].map(e => e.dataset.otab)), lag = kind === 'sheet' ? [] : ['lag'];
    assert.deepEqual(INS, ['proj', 'basis', 'wall', 'soil', 'load', 'sup', ...lag, 'crit']); assert.deepEqual(OUTS, ['sum', 'press', 'wall', 'pile', 'sup', ...lag, 'stab', 'v3d', 'rpt', 'dwg', 'nom']);
    for (const t of INS) { await inT(t); const s = await p.innerText('#inPanes'); assert.ok(s.length > 60 && !BAD.test(s), t); }
    for (const t of OUTS) { await outT(t); if (t === 'v3d') await p.waitForSelector('#v3Host canvas', { timeout: 15000 }); await p.waitForTimeout(t === 'rpt' ? 300 : 30); const s = await p.innerText('#out'); assert.ok(s.length > 60 && !BAD.test(s) && !/\[\[tab|\\frac/.test(s), `${t}: ${(s.match(BAD) || [])[0]}`); await shot(t); }
    await outT('sum'); const go = await J(() => [...new Set([...document.querySelectorAll('#out [data-go], #dash [data-go]')].map(a => a.dataset.go))]); assert.ok(go.length > 15);
    const lost = await J(L => L.filter(g => { const [k, id, st] = g.split('|'); if (k === 'in') return !document.querySelector(`[data-itab="${id}"]`); SharedShoringApp.go(id, st); const e = st && document.getElementById('st-' + st); return !document.querySelector(`#tabBar [data-otab="${id}"][aria-selected="true"]`) || (st && !(e && e.offsetParent && e.classList.contains('hit'))); }), go); assert.deepEqual(lost, []); ok(`every tab draws; ${go.length} links land on their steps`);

    /* every choice, on a copy: the start is put back after each */
    const sweep = await J(kind => {
      const A = SharedShoringApp, M = A.M, base = JSON.stringify(A.P), bad = [], tabs = [...document.querySelectorAll('[data-itab]')].map(e => e.dataset.itab).slice(1); let k = 0;
      const look = at => { const r = A.res; if (!r) { bad.push(at + ': ' + A.resErr); return; } ['press', 'wall', 'pile', 'sup', 'lag', 'stab'].forEach(t => { if (!document.querySelector(`#tabBar [data-otab="${t}"]`)) return; A.showOTab(t); const s = document.getElementById('out').innerText; if (/NaN|undefined|Infinity|\[object/.test(s)) bad.push(`${at}, ${t}: ${s.match(/.{0,30}(NaN|undefined|Infinity|\[object).{0,20}/)[0]}`); }); tabs.forEach(t => { const s = document.querySelector(`[data-pane="${t}"]`).textContent; if (/NaN|undefined|Infinity/.test(s)) bad.push(`${at}, inputs ${t}`); }); };
      const starts = [() => {}, P => { P.use = 'perm'; P.eq.on = true; P.water.on = true; P.sur.local = [M.local(), M.local({ type: 'rail', S: 18, H1: 2 })]; P.rem = [M.step({ z: 17.5 })]; if (kind === 'soldier') P.lag.type = 'cip'; }, P => { P.basis = 'asd'; P.sup = ['strut', 'deadman', 'raker'].map((t, i) => M.support(t, { z: 4 + 5 * i, sx: 8 })); P.soil.layers[0].kind = 'clay'; }];
      starts.forEach((f, si) => { const P0 = JSON.parse(base); f(P0); A.loadProject(P0, ''); look('start ' + si); const now = JSON.stringify(A.P);
        tabs.forEach(t => { const pane = document.querySelector(`[data-pane="${t}"]`), sels = [...pane.querySelectorAll('select[data-path]')].map(s => [s.dataset.path, [...s.options].map(o => o.value)]);
          sels.forEach(([path, vals]) => { (vals.length > 8 ? [vals[0], vals[vals.length - 1]] : vals).forEach(v => { const e = pane.querySelector(`select[data-path="${path}"]`); if (!e) return; e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); k++; look(`${si} ${path}=${v}`); A.loadProject(JSON.parse(now), ''); }); });
          [...pane.querySelectorAll('input[type=checkbox][data-path]')].map(c => c.dataset.path).forEach(path => { const e = pane.querySelector(`input[data-path="${path}"]`); if (!e) return; e.click(); k++; look(`${si} ${path} switched`); A.loadProject(JSON.parse(now), ''); }); }); });
      A.loadProject(JSON.parse(base), ''); return { bad, k };
    }, kind); assert.deepEqual(sweep.bad.slice(0, 8), []); assert.ok(sweep.k > 40); ok(`${sweep.k} choices work`);

    await inT('wall'); const H = p.locator('[data-path="geom.H"]'); await H.fill('-3'); await H.press('Tab'); assert.equal(await H.getAttribute('aria-invalid'), 'true'); assert.match(await p.innerText('#' + await H.getAttribute('aria-describedby')), /above zero\. 18 is still used/); assert.equal(await J(() => SharedShoringApp.P.geom.H), 18);
    await H.fill('22'); await H.press('Tab'); assert.equal(await H.getAttribute('aria-invalid'), null); assert.equal(await p.locator('.fErr').count(), 0); assert.equal(await J(() => SharedShoringApp.res.P.geom.H), 22); assert.match(await p.innerText('#dash'), /not met/); ok('a bad value is explained, the last good one stays');
    const was = await J(() => JSON.stringify(SharedShoringApp.P)); await outT('sum'); await p.click('#out [data-size]'); await p.waitForSelector('#szDlg[open]'); assert.match(await p.innerText('#szDlg'), kind === 'sheet' ? /Embedment/ : /wale/); await shot('size'); await p.click('#szDlg [data-act="cancel"]'); assert.equal(await J(() => JSON.stringify(SharedShoringApp.P)), was);
    await p.click('#dash [data-size]'); await p.click('#szDlg [data-act="apply"]'); assert.ok(!/not met/.test(await p.innerText('#dash .verd'))); await p.click('#bUndo'); assert.equal(await J(() => JSON.stringify(SharedShoringApp.P)), was); await p.click('#bRedo'); ok('Find sizes that pass: cancelled, applied, one Undo');

    await inT('sup'); for (const t of ['strut', 'deadman', 'raker', 'tieback']) await p.click(`[data-sadd="${t}"]`); assert.equal(await J(() => SharedShoringApp.P.sup.length), 5); assert.ok(await J(() => SharedShoringApp.P.sup.every((s, i, L) => !i || s.z > L[i - 1].z))); while (await J(() => SharedShoringApp.P.sup.length) > 1) await p.click('[data-sdel="1"]');
    await p.click('[data-radd]'); assert.equal(await p.inputValue('[data-path="rem.0.z"]'), '21.5'); await outT('wall'); await p.click('#out button:has-text("Stage 3")'); assert.match(await p.innerText('#out'), /Base slab in place at 21\.5 ft, support 1 taken out/); await outT('sup'); await p.click('#out button:has-text("All supports")'); await p.click('#out td a[data-go$=".B1"]'); assert.ok(await p.locator('[id="st-w3S1.B1"].hit').isVisible()); await outT('sum'); await p.click('[data-rdel="0"]'); assert.equal(await J(() => SharedShoringApp.P.rem.length), 0);
    await inT('soil'); await p.click('[data-ladd]'); assert.equal(await J(() => SharedShoringApp.P.soil.layers.length), 3); await p.click('[data-ldel="2"]'); await inT('load'); await p.click('[data-qadd]'); await p.click('[data-qdel="0"]'); ok('supports, layers and loads are added and removed');

    await outT('wall'); await p.click('#out button:has-text("Stage 2")'); await p.waitForTimeout(50); const svg = p.locator('#out svg[data-vmd]:visible').first(), bx = await svg.boundingBox(); await p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); assert.match(await svg.locator('.vmdHair').innerHTML(), /kip/); await shot('hover');
    const hd = p.locator('#out section.sec:visible > .secHead').first(); await hd.click(); assert.equal(await hd.getAttribute('aria-expanded'), 'false'); await outT('sum'); await outT('wall'); assert.equal(await p.locator('#out section.sec.secCol:visible').count(), 1); await p.locator('#out section.sec:visible > .secHead').first().click(); ok('hover readout, folds, sub-tabs');

    await inT('proj'); await p.fill('#tb_name', 'Wall A'); await p.press('#tb_name', 'Tab'); reply = ['Wall A']; await p.click('#pbHost button:has-text("Save as")'); await p.waitForTimeout(200); const dlg = p.locator('dialog[open] button.primary, dialog[open] button:has-text("Save")'); if (await dlg.count()) await dlg.first().click(); await p.waitForTimeout(150);
    const sv = await J(pre => Object.keys(JSON.parse(localStorage.getItem(pre + 'projects.v1') || '{}')), PRE); assert.deepEqual(sv, ['Wall A']); await p.reload(); await p.waitForFunction(() => window.SharedShoringApp && window.SharedShoringApp.res); assert.equal(await J(() => SharedShoringApp.P.title.name), 'Wall A'); assert.match(await p.innerText('#hdr'), /Wall A/);
    await inT('proj'); const [ex] = await Promise.all([p.waitForEvent('download'), p.click('#pbHost button:has-text("Export JSON")')]), f = path.join(await fs.promises.mkdtemp('/tmp/shw-'), 'p.json'); await ex.saveAs(f); const at = await J(() => JSON.stringify(SharedShoringApp.P)); await J(() => SharedShoringApp.update(P => { P.geom.H = 11; })); reply = []; await p.setInputFiles('#fImport', f); await p.waitForFunction(q => JSON.stringify(SharedShoringApp.P) === q, at);
    const keys = await J(() => Object.keys(localStorage)); assert.deepEqual(keys.filter(k => !k.startsWith(PRE) && !['psb2.project.current'].includes(k) && !/^sharedSync|^bridgeSuite|^shared\./i.test(k)), []); assert.equal(await J(() => localStorage.getItem('psb2.project.current')), '{"x":1}'); ok(`saved, reloaded, exported, imported; keys ${PRE}*`);

    await outT('dwg'); const [dl] = await Promise.all([p.waitForEvent('download'), p.click('#dwX')]), g = path.join(path.dirname(f), 'd.dxf'); await dl.saveAs(g); const v = S.SharedDxf.validate(fs.readFileSync(g, 'latin1')); assert.ok(v.ok, v.errors[0]); await p.selectOption('#dwS', { index: 1 }); await p.selectOption('#dwP', 'B'); assert.equal(await J(() => SharedShoringApp.ui.dwg.paper), 'B');
    await outT('v3d'); await p.waitForSelector('#v3Host canvas'); const px = () => J(() => { const c = document.querySelector('#v3Host canvas'), t = document.createElement('canvas'); t.width = 60; t.height = 40; const x = t.getContext('2d'); x.drawImage(c, 0, 0, 60, 40); return new Set(Array.from(new Uint32Array(x.getImageData(0, 0, 60, 40).data.buffer))).size; }); await p.waitForTimeout(300); assert.ok(await px() > 25); await p.selectOption('#v3St', '0'); await p.waitForTimeout(100); assert.ok(await px() > 25); ok('DXF file, 3D view at two stages');
    await p.setViewportSize({ width: 390, height: 800 }); await p.waitForTimeout(150); for (const t of OUTS) { await outT(t); await p.waitForTimeout(40); assert.ok(await J(() => document.documentElement.scrollWidth <= 391), `${t}: sideways scroll at 390 px`); } await outT('sum'); for (const t of INS) { await inT(t); assert.ok(await J(() => document.documentElement.scrollWidth <= 391), `${t}: sideways scroll at 390 px`); } await shot('phone'); ok('390 px: no sideways scroll');
    assert.deepEqual(errs, []); console.log(`${kind}: ${n} groups passed`);
  } finally { await b.close(); }
}
const only = process.argv[2], R = await Promise.allSettled((only ? [only] : ['sheet', 'soldier']).map(one)); R.forEach(r => { if (r.status === 'rejected') console.error(r.reason); }); process.exit(R.some(r => r.status === 'rejected') ? 1 : 0);
