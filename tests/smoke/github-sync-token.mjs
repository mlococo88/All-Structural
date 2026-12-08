#!/usr/bin/env node
// TOKX (shared/github-sync.js token expiry warning) in a real page (Spread Footing), api.github.com routed to the in-memory GitHub of
// tests/engine/gh-mock.mjs (nothing reaches the network). Steps:
//   1. old settings (bridgeSuite.v1.githubSync as written before TOKX, no date, no tokenExpiry key): no banner, a Save uploads as
//      before, the dialog's "Token expires on" is empty, and no tokenExpiry key is written;
//   2. GitHub's github-authentication-token-expiration header (exposed to the page): the date fills itself in (src github) and shows in
//      the dialog; a date the engineer enters wins over a later header;
//   3. a date 9 days out: yellow banner ("in 9 days"), at the top of the page, beside main's live banners without covering them;
//      Remind me tomorrow hides it for today;
//   4. a date that has passed: red banner, no Remind me tomorrow, the reset steps (structural-projects, Structural_References for the
//      crane library, Contents: Read and write, paste into each browser);
//   5. a 401 (the saved token no longer works): red "refused" banner while the save waits; a new token pasted in the dialog clears it
//      and the waiting save uploads;
//   6. no console errors; the token only in the Authorization header (never in a URL, a body, a file, the banner or the tokenExpiry key).
//   node tests/smoke/github-sync-token.mjs [--shots <dir>]
import fs from 'fs';
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';
import { makeGitHubMock } from '../engine/gh-mock.mjs';
import { stdSave } from './project-library.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const SHOTS = arg('shots', process.env.SHOTS); if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const TOKEN = 'github_pat_TOKX0000000000000000000wxyz', NEWTOK = 'github_pat_TOKXNEW00000000000000000abcd';
const FILE = path.join(REPO, 'Spread Footing.html'), FOLDER = 'spread-footing', EXP = 'bridgeSuite.v1.githubSync.tokenExpiry';
const OLD = { owner: 'mlococo88', repo: 'structural-projects', branch: 'main', token: TOKEN, device: 'Laptop' };   // the pre-TOKX settings object
const until = async (f, ms = 20000, what = '') => { const t0 = Date.now(); for (;;) { const v = await f(); if (v) return v; if (Date.now() - t0 > ms) throw new Error('timeout: ' + what); await new Promise(r => setTimeout(r, 200)); } };
let n = 0; const ok = m => { n++; console.log('  ok  ', m); };
const ymd = d => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
const inDays = k => ymd(new Date(Date.now() + k * 86400000));
const pages = [];

async function open(gh, { ls, header } = {}) {
  const o = await openPage(FILE, { ls: Object.assign({ 'bridgeSuite.v1.githubSync': JSON.stringify(OLD) }, ls || {}) });
  o.log = []; o.header = header || null;
  await o.ctx.route('https://api.github.com/**', async route => {
    const r = route.request(); o.log.push({ m: r.method(), u: r.url() });
    const res = gh.handle(r.method(), r.url(), await r.allHeaders(), r.postData());
    const headers = Object.assign({}, res.headers);
    if (o.header && r.method() !== 'OPTIONS') {   // as GitHub sends it; exposed here so the page may read it (real GitHub may not)
      headers['github-authentication-token-expiration'] = o.header;
      headers['access-control-expose-headers'] = (headers['access-control-expose-headers'] ? headers['access-control-expose-headers'] + ', ' : '') + 'github-authentication-token-expiration';
    }
    return route.fulfill({ status: res.status, headers, body: res.body });
  });
  await o.p.waitForFunction(() => typeof R !== 'undefined' && R && window.SharedProjectsUI && SharedProjectsUI.bars.length);
  pages.push(o); return o;
}
const tok = p => p.evaluate(() => { const b = document.getElementById('spGhTok'); if (!b) return null; const r = b.getBoundingClientRect();
  return { cls: b.className, text: b.textContent.replace(/\s+/g, ' ').trim(), first: document.body.firstElementChild === b, top: r.top, bottom: r.bottom, h: r.height,
    later: !!b.querySelector('[data-tok=later]'), open: !!b.querySelector('[data-tok=open]'), html: b.innerHTML }; });
const expKey = p => p.evaluate(k => { const v = localStorage.getItem(k); return v == null ? null : JSON.parse(v); }, EXP);
const shot = async (p, f) => { if (SHOTS) await p.screenshot({ path: path.join(SHOTS, f) }); };
const gear = async p => { await p.evaluate(() => SharedGitHubSync.settingsDialog(localStorage)); return p.evaluate(() => document.getElementById('spGhExp').value); };
const dlgSave = (p, o) => p.evaluate(o => { const d = document.getElementById('spGhDlg'); if (o.token != null) d.querySelector('#spGhToken').value = o.token; if (o.date != null) d.querySelector('#spGhExp').value = o.date; d.querySelector('[data-gh=save]').click(); }, o);

/* 1. old settings, no date */
{
  const gh = makeGitHubMock({ token: TOKEN }), o = await open(gh);
  await o.p.waitForTimeout(800);
  assert.equal(await tok(o.p), null, 'no banner with old settings and no date');
  await stdSave(o.p, 'Pier 1');
  await until(() => gh.files.has(`projects/${FOLDER}/Pier 1.json`), 20000, 'upload with old settings');
  assert.equal(await expKey(o.p), null, 'no tokenExpiry key without a date or a header');
  assert.deepEqual(await o.p.evaluate(() => JSON.parse(localStorage.getItem('bridgeSuite.v1.githubSync'))), OLD, 'settings object unchanged');
  assert.equal(await gear(o.p), '', 'dialog date empty');
  await o.p.evaluate(() => document.querySelector('#spGhDlg [data-gh=close]').click());
  await o.p.waitForTimeout(300); assert.equal(await tok(o.p), null);
  ok('old settings (no date): no banner, a Save uploads as before, settings unchanged, "Token expires on" empty, no tokenExpiry key');
  await o.b.close();
}

/* 2. header auto-fill; an entered date wins */
{
  const gh = makeGitHubMock({ token: TOKEN }), H = inDays(200);
  const o = await open(gh, { header: `${H} 00:00:00 UTC` });
  await stdSave(o.p, 'Pier 2');
  await until(async () => ((await expKey(o.p)) || {}).date === H, 20000, 'header date noted');
  assert.deepEqual(await expKey(o.p), { v: 1, date: H, src: 'github' });
  assert.equal(await gear(o.p), H, 'dialog shows the date read from GitHub');
  assert.match(await o.p.evaluate(() => document.getElementById('spGhDlg').textContent), /read from GitHub/);
  ok(`header auto-fill: GitHub's github-authentication-token-expiration "${H} 00:00:00 UTC" -> Token expires on ${H} (src github), shown in the dialog`);
  const E = inDays(150); await dlgSave(o.p, { date: E });
  await until(async () => ((await expKey(o.p)) || {}).src === 'entered', 5000, 'entered date saved');
  o.header = `${inDays(300)} 00:00:00 UTC`;
  await o.p.evaluate(() => document.querySelector('#spGhDlg [data-gh=close]').click());
  await o.p.evaluate(() => SharedProjectsUI.bars[0].dialog.cloud.engine.refreshCloud());
  await o.p.waitForTimeout(500);
  assert.deepEqual(await expKey(o.p), { v: 1, date: E, src: 'entered' }, 'entered date kept over a later header');
  ok(`an entered date (${E}) wins over GitHub's later header (${inDays(300)})`);
  await o.b.close();
}

/* 3. 9 days out: yellow; beside the live banners; Remind me tomorrow */
{
  const gh = makeGitHubMock({ token: TOKEN }), D = inDays(9);
  const o = await open(gh, { ls: { [EXP]: JSON.stringify({ v: 1, date: D, src: 'entered' }) } });
  const t = await until(() => tok(o.p), 5000, 'yellow banner');
  assert.match(t.cls, /\bsoon\b/); assert.match(t.text, /expires in 9 days/); assert.ok(t.first && t.top === 0 && t.h > 0, JSON.stringify(t));
  assert.ok(t.later && t.open, 'both buttons');
  assert.doesNotMatch(t.text, /paused/);
  // main's live banners (bottom-left) and the toast (bottom-right) stay where they are and are not covered
  await stdSave(o.p, 'Pier 3'); await until(() => gh.files.has(`projects/${FOLDER}/Pier 3.json`), 20000, 'upload');
  await o.p.evaluate(() => { const b = document.createElement('div'); b.className = 'spLive'; b.setAttribute('data-sp', 'live'); b.innerHTML = '<div class="spLvB warn" data-lv="pres">Also open on Desktop</div>'; if (!document.querySelector('.spLive')) document.body.appendChild(b); });
  const lay = await o.p.evaluate(() => { const r = e => e && e.getBoundingClientRect(); const t = r(document.getElementById('spGhTok')), l = r(document.querySelector('.spLive')), h = r(document.querySelector('[data-sp=chip]'));
    return { t: [t.top, t.bottom], l: l && [l.top, l.bottom], chip: h && [h.top, h.bottom], vh: innerHeight, sx: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }; });
  assert.ok(lay.l && lay.l[0] > lay.t[1], 'live banner below the token banner: ' + JSON.stringify(lay));
  assert.ok(!lay.chip || lay.chip[0] >= lay.t[1], 'the tool header (chip) is below the token banner, not covered: ' + JSON.stringify(lay));
  assert.ok(lay.sx <= lay.cw + 1, 'no horizontal scroll');
  await shot(o.p, 'token-soon.png');
  ok(`yellow banner: "${t.text.slice(0, 80)}…"; first in the page (top 0), the header below it, the live banner bottom-left not covered`);
  await o.p.evaluate(() => document.querySelector('#spGhTok [data-tok=later]').click());
  await until(async () => (await tok(o.p)) === null, 3000, 'snoozed');
  assert.equal((await expKey(o.p)).snooze, ymd(new Date()));
  ok('Remind me tomorrow hides it for today (snooze = today, Eastern)');
  await o.b.close();
}

/* 4. expired: red with the reset steps */
{
  const gh = makeGitHubMock({ token: TOKEN }), D = inDays(-2);
  const o = await open(gh, { ls: { [EXP]: JSON.stringify({ v: 1, date: D, src: 'entered', snooze: ymd(new Date()) }) } });
  const t = await until(() => tok(o.p), 5000, 'red banner');
  assert.match(t.cls, /\bbad\b/); assert.match(t.text, /paused: the access token expired on/); assert.match(t.text, /Your work is safe/);
  assert.equal(t.later, false, 'no Remind me tomorrow on the red banner (a snooze never hides it)'); assert.ok(t.open);
  for (const re of [/Only select repositories = structural-projects/, /Structural_References if you use the Crane Pick app's crane library/, /Contents: Read and write/, /Paste the token into each browser you use/, /Token expires on/, /Test connection/])
    assert.match(t.text, re);
  assert.ok(!t.html.includes(TOKEN) && !JSON.stringify(await expKey(o.p)).includes('github_pat_'), 'no token in the banner or the key');
  await shot(o.p, 'token-expired.png');
  ok('expired: red banner, sync paused, work safe, no snooze button; steps name structural-projects, Structural_References (crane library), Contents: Read and write, each browser');
  await o.b.close();
}

/* 5. 401: refused; a new token clears it and the waiting save uploads */
{
  const gh = makeGitHubMock({ token: NEWTOK });   // the saved TOKEN no longer works
  const o = await open(gh, { ls: { [EXP]: JSON.stringify({ v: 1, date: inDays(100), src: 'entered' }) } });
  // (the page's first GitHub check after load already gets the 401: the banner may be up before the save)
  await stdSave(o.p, 'Pier 4');
  const t = await until(() => tok(o.p), 20000, 'refused banner');
  assert.match(t.cls, /\bbad\b/); assert.match(t.text, /GitHub refused the access token/); assert.equal(t.later, false);
  assert.ok((await expKey(o.p)).refusedAt > 0);
  assert.equal(gh.files.has(`projects/${FOLDER}/Pier 4.json`), false);
  assert.equal(await o.p.evaluate(() => SharedProjectsUI.bars[0].dialog.cloud.engine.rows().find(r => r.name === 'Pier 4').status), 'pending');
  await shot(o.p, 'token-refused.png');
  ok('401: red "GitHub refused the access token" banner; "Pier 4" stays in the browser, waiting to upload');
  await o.p.evaluate(() => document.querySelector('#spGhTok [data-tok=open]').click());
  await until(() => o.p.evaluate(() => !!document.querySelector('#spGhDlg[open]')), 3000, 'dialog from the banner');
  await dlgSave(o.p, { token: NEWTOK, date: inDays(365) });
  await until(async () => (await tok(o.p)) === null, 5000, 'banner cleared by a new token');
  await o.p.evaluate(() => document.querySelector('#spGhDlg [data-gh=close]').click());
  await o.p.evaluate(async () => { const e = SharedProjectsUI.bars[0].dialog.cloud.engine; e.scan(); await e.flush(true, true); });
  await until(() => gh.files.has(`projects/${FOLDER}/Pier 4.json`), 20000, 'waiting save uploaded');
  assert.equal(((await expKey(o.p)) || {}).refusedAt, undefined);
  ok('Open Cloud sync settings from the banner, a new token + date: the banner goes and the waiting save uploads');
  for (const l of gh.log) { assert.ok(!l.url.includes(TOKEN) && !l.url.includes(NEWTOK)); if (l.body) assert.ok(!l.body.includes(TOKEN) && !l.body.includes(NEWTOK)); }
  await o.b.close();
}

/* 6. errors and the token */
for (const o of pages) {
  assert.deepEqual(o.errs.filter(e => !/401|Unauthorized/.test(e)), [], 'console errors');
  for (const l of o.log) assert.ok(l.u.startsWith('https://api.github.com/') && !l.u.includes('github_pat_'), l.u);
}
ok('no console errors (other than the browser\'s own 401 line); every request to api.github.com, no token in a URL or body');
console.log(`\nALL PASS (${n} checks)`);
