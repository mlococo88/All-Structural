#!/usr/bin/env node
// Print report stays in every other tool that loads shared/report.js (PDFX, 2026-11-30): only Steel Bridge and PS Bridge pass the
// mount option print: false. Each tool page is opened from file:// (headless Chromium, CDN libraries from tests/libs) and a small report
// is mounted with that page's own SharedReport (no option, as the tools call it): the bar has "Print report" (primary, last), and a
// click prints the whole report alone on the page (#rp-print filled, body.rp-printing, window.print called; window.print stubbed).
// Then the same with print: false: no Print report button, and SharedReport.printLive() prints the same report.
//   node tests/smoke/report-print-default.mjs
import fs from 'fs';
import path from 'path';
import assert from 'assert/strict';
import { openPage, REPO } from '../lib.mjs';

const pages = fs.readdirSync(REPO).filter(f => f.endsWith('.html')).concat(['apps/crane-pick/index.html', 'apps/steel-bridge/index.html', 'apps/ps-bridge/index.html'])
  .filter(f => /shared\/report\.js/.test(fs.readFileSync(path.join(REPO, f), 'utf8')));
const MODEL = { title: 'Smoke report', subtitle: 'shared/report.js', head: { left: 'Smoke', right: '' },
  sections: [{ title: 'Loads', subs: [{ title: 'Dead load', items: [{ type: 'note', text: 'A note with $M_{u}$.' },
    { type: 'steps', scope: 'x', steps: [{ id: 'a', label: 'Area', sym: 'A', eq: 'b h', sub: '2(3)', value: 6, unit: 'in^{2}', d: 2 }] }] }] }] };
let n = 0;
for (const f of pages) {
  const { b, p, errs } = await openPage(path.join(REPO, f), { vw: 1300, vh: 900, timeout: 180000 });
  try {
    await p.waitForFunction(() => !!window.SharedReport, null, { timeout: 120000 });
    const r = await p.evaluate(M => {
      window.__printed = 0; window.print = () => { window.__printed++; };
      const host = document.createElement('div'); document.body.appendChild(host);
      SharedReport.mount(host, M);
      const bar = host.querySelector('.rp-bar'), btns = [...bar.querySelectorAll(':scope > button')], pr = bar.querySelector('[data-rpact="print"]');
      const a = { text: pr && pr.textContent, primary: !!pr && pr.classList.contains('primary'), last: btns[btns.length - 1] === pr };
      pr.click();
      return new Promise(res => setTimeout(() => { const box = document.getElementById('rp-print');
        a.printed = window.__printed; a.alone = document.body.classList.contains('rp-printing'); a.steps = box ? box.querySelectorAll('.rp-step').length : 0;
        window.dispatchEvent(new Event('afterprint'));
        const h2 = document.createElement('div'); document.body.appendChild(h2); SharedReport.mount(h2, M, { print: false });
        a.noBtn = !h2.querySelector('[data-rpact="print"]'); a.live = SharedReport.printLive();
        setTimeout(() => { a.printed2 = window.__printed; a.steps2 = document.getElementById('rp-print').querySelectorAll('.rp-step').length; window.dispatchEvent(new Event('afterprint')); host.remove(); h2.remove(); res(a); }, 200); }, 200));
    }, MODEL);
    assert.deepEqual(r, { text: 'Print report', primary: true, last: true, printed: 1, alone: true, steps: 1, noBtn: true, live: true, printed2: 2, steps2: 1 }, f);
    n++; console.log(`  ok   ${f}: Print report in the bar (primary, last) prints the report alone; print: false leaves it out, printLive() prints${errs.length ? ` (page console errors: ${errs.length})` : ''}`);
  } finally { await b.close(); }
}
console.log(`\n${n} tool pages checked`);
