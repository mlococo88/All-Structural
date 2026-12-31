/* apps/steel-connection/ui/report.js — the Report tab: report/builders.js model in the shared viewer (shared/report.js), "Save PDF" by
   shared/report-pdf.js. Drawn when shown and again after a change. */
(function () {
  'use strict';
  const A = window.SCApp; let el = null, last = null, view = null; const closed = new Set();
  function draw() {
    const r = A.res; if (r === last && view) return; last = r; const m = window.SCReport.model(r);
    el.innerHTML = '<div class="rp-host"></div>'; const h = el.firstChild;
    view = SharedReport.mount(h, m, { closed, spy: true, onGoto: name => { const [k, id] = String(name).split(':'); if (k === 'in') A.showITab(id); else A.showOTab(k); } });
    if (window.SharedReportPdf) SharedReportPdf.attach(h, m, { file: `${A.P.title.name || 'steel-connection'}-report` });
  }
  A.outTab({ id: 'rpt', label: 'Report', build: p => { el = p; }, show: draw });
  window.SCReportUI = { get view() { return view; } };
})();
