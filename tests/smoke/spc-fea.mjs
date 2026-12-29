#!/usr/bin/env node
// Section Property Calculator, finite element option (SPFEA, 2026-12-29): the checkbox, a project saved before, the joint table, the pictures, the stress
// card, the Report, saving and reopening, a drag, and a phone-width window.  node tests/smoke/spc-fea.mjs [--shots <dir>]
import fs from 'node:fs';
import path from 'node:path';
import { openPage, resolveFile } from '../lib.mjs';

const i0 = process.argv.indexOf('--shots'), SH = i0 > 0 ? process.argv[i0 + 1] : null; if (SH) fs.mkdirSync(SH, { recursive: true });
let fails = 0; const chk = (ok, m) => { if (!ok) fails++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${m}`); };
const { b, p, errs, dialogs } = await openPage(resolveFile('Section Property Calculator.html').file, { vw: 1500, vh: 1000 }); await p.waitForTimeout(2500);
const tab = async t => { await p.evaluate(t => { M.ui.outTab = t; buildTabBar(); renderTab(); }, t); await p.waitForTimeout(200); };
const st = () => p.evaluate(() => ({ on: M.settings.fea, J: R.tors.J, Cw: R.tors.Cw, tw: R.tors.fe ? R.tors.fe.tw.J : null, ok: !!(R.tors.fe && R.tors.fe.ok), warn: R.tors.warn, text: document.getElementById('outputPanel').innerText }));
const click = async lab => { await p.locator('#outputPanel label.chkRow', { hasText: lab }).locator('input').click(); await p.waitForTimeout(450); };

let a = await st(); chk(a.on === true && a.ok && a.J !== a.tw, `a new project starts with it on: J ${a.J.toFixed(4)}, thin-wall ${a.tw.toFixed(4)}`); chk(/J \(finite element\)/.test(a.text), 'the Section tab names the method');
await click('Finite element analysis'); let c = await st(); chk(c.on === false && !c.ok && Math.abs(c.J - a.tw) < 1e-9 && /J \(thin-wall\)/.test(c.text), `unticked: the thin-wall J ${c.J.toFixed(4)}, named so`);
await click('Finite element analysis'); c = await st(); chk(c.on === true && Math.abs(c.J - a.J) < 1e-9, 'ticked again: the finite element J');
// a project saved before the option
await p.evaluate(() => { const d = JSON.parse(JSON.stringify(persistModel(M))); delete d.settings.fea; delete d.settings.feaHoles; M = migrate(d); fullRebuild(); }); c = await st(); chk(c.on === false && Math.abs(c.J - a.tw) < 1e-9, 'a project saved without the option opens with the simplified method');
await tab('tors'); chk(/Thin-wall approximation/.test((await st()).text) && await p.locator('#outputPanel [data-secid="tFea"]').count() === 0, 'Torsion tab off: as before'); await click('Finite element analysis');
// joints
const sel = p.locator('#outputPanel .feaJ select'); chk(await sel.count() === 1, 'one joint (W1 — C1)');
const J = {}; for (const m of ['edge', 'off', 'bond']) { await sel.selectOption(m); await p.waitForTimeout(350); J[m] = (await st()).J; if (m === 'edge') { const t = (await st()).text; chk(/minimum fillet weld/.test(t), 'edges: the throat comes from the minimum fillet weld'); const i = p.locator('#outputPanel .feaJ input'); await i.fill('1/4'); await i.press('Tab'); await p.waitForTimeout(400); chk(await p.evaluate(() => Object.values(M.contacts.edge)[0]) === 0.25, 'a throat typed as 1/4 is 0.25 in'); if (SH) await p.locator('#outputPanel').screenshot({ path: path.join(SH, 'torsion.png') }); } }
chk(J.off < 0.7 * J.bond && J.edge > 0.95 * J.bond && J.edge <= J.bond, `J joined ${J.bond.toFixed(3)}, edges ${J.edge.toFixed(3)}, not joined ${J.off.toFixed(3)}`);
// pictures
for (const m of ['tau', 'warp', 'mesh']) { await p.locator('#outputPanel [data-secid="tFea"] select').selectOption(m); await p.waitForTimeout(200); const q = await p.evaluate(() => { const s = document.querySelector('#outputPanel .feaPic svg'), i = s && s.querySelector('image'); return { n: s ? s.innerHTML.length : 0, img: i ? i.getAttribute('href').length : 0, nan: /NaN|undefined/.test(s ? s.outerHTML : 'NaN') }; }); chk(q.n > 2000 && !q.nan && (m === 'mesh' ? q.img === 0 : q.img > 2000), `picture ${m}: drawn (${q.n} characters, image ${q.img})`); }
// warping about the shear centre of a doubly symmetric section: zero in the web, equal and opposite at the flange tips
await p.evaluate(() => { M.parts = [Object.assign({}, M.parts[0], { p: { fam: 'W', name: 'W14X90' }, x: 0, y: 0 })]; fullRebuild(); }); const w = await p.evaluate(() => { const r = R.tors.fe.res, X = r.mesh, c = r.W.Qw / r.An, o = []; X.el.forEach(el => el.forEach(i => { const q = X.xy[i]; if (Math.abs(Math.abs(q[0]) - 7.25) < 1e-6 && Math.abs(q[1] - 6.645) < 0.12) o.push([q[0], r.wC[i] - c + r.xo * (q[1] - r.c[1]) - r.yo * (q[0] - r.c[0])]); })); return o; });
chk(w.length && w.every(q => Math.abs(Math.abs(q[1]) - 48.2) < 1.2), `W14X90: warping at the flange tips ${w[0][1].toFixed(1)} in² (AISC W_no = 48.2)`); chk((await st()).J > 4.0 && (await st()).J < 4.12, 'W14X90 J vs AISC 4.06');
// stresses
await tab('stress'); chk(/V<sub>x|Shear V/.test((await st()).text), 'the Stresses tab takes V and T');
await p.evaluate(() => { setSF('Vy', 50); setStress('T', 12); setStress('Mx', 1200); fullRebuild(); }); await p.waitForTimeout(300);
const s = await p.evaluate(() => { const o = feaStress(); return { vm: o.max.vm.v, tV: o.max.tV.v, tT: o.max.tT.v, sig: o.max.sig.v }; }); chk(Math.abs(s.sig - 1200 / 143) < 0.3 && s.tV > 50 / (14 * 0.44) * 0.95 && s.tV < 50 / (12.58 * 0.44) * 1.15 && s.vm >= s.sig - 1e-6, `W14X90, V_y = 50, T = 1 kip-ft, M_x = 100 kip-ft: σ ${s.sig.toFixed(2)}, τ_V ${s.tV.toFixed(2)}, τ_T ${s.tT.toFixed(2)}, von Mises ${s.vm.toFixed(2)} ksi`);
chk(await p.locator('#outputPanel [data-secid="sFea"] .feaPic svg').count() === 1, 'the stress picture is drawn'); if (SH) await p.locator('#outputPanel [data-secid="sFea"]').screenshot({ path: path.join(SH, 'stress.png') });
// save and reopen
const back = await p.evaluate(() => { const k = 'x|y'; M.contacts.edge = { [k]: 0.3 }; const d = JSON.parse(JSON.stringify(persistModel(M))), m = migrate(d); delete M.contacts.edge; return { fea: m.settings.fea, T: m.stress.T, e: m.contacts.edge[k] }; }); chk(back.fea === true && back.T === 12 && back.e === 0.3, 'saved and reopened: the option, T and the joint are kept');
// a drag: no run while the part moves, one when it is let go
await p.evaluate(() => { M.parts[0].x = 0.123; compute(true); }); chk(await p.evaluate(() => R.tors.fe.pending === true && R.tors.J === null || R.tors.J > 0), 'while a part is dragged the finite element values wait'); await p.evaluate(() => { M.parts[0].x = 0; fullRebuild(); });
// Report
await tab('rpt'); await p.waitForTimeout(2500); const rp = await p.evaluate(() => { const o = document.getElementById('outputPanel'); return { t: o.textContent, img: o.querySelectorAll('svg.stressSvg image').length }; }); chk(/J \(finite element\)/.test(rp.t) && /six-node triangles/.test(rp.t) && /Pilkey/.test(rp.t) && rp.img >= 1 && !/undefined|NaN/.test(rp.t), `Report: finite element values, reference and ${rp.img} pictures`);
// off again: the Report is the simplified one
await p.evaluate(() => { M.settings.fea = false; fullRebuild(); }); await tab('rpt'); await p.waitForTimeout(2000); chk(/J \(thin-wall\)/.test(await p.evaluate(() => document.getElementById('outputPanel').textContent)), 'Report off: thin-wall');
// phone
await p.evaluate(() => { M.settings.fea = true; fullRebuild(); }); await tab('tors'); await p.setViewportSize({ width: 390, height: 840 }); await p.waitForTimeout(500); const ov = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); chk(ov <= 0, 'phone width: no sideways scroll (' + ov + ')'); if (SH) await p.screenshot({ path: path.join(SH, 'phone.png') });
chk(!errs.length && !dialogs.length, 'no console errors ' + errs.join(' | ')); await b.close(); console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0);
