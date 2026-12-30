/* apps/grs-ibs/ui/size.js — "Find sizes that pass": the changes of engine/size.js in a dialog, applied only on Apply, in one Undo step. */
(function () {
  'use strict';
  const A = window.GRSApp, M = window.GRSModel, esc = A.esc, G = window.GRSSize; let dlg = null, Z = null;
  const val = (v, u) => `${typeof v === 'number' ? v.toLocaleString('en-US', { maximumFractionDigits: 3 }) : esc(v)}${u ? ' ' + u : ''}`;
  /* the button, on the Summary and in the check list, while a check is not met */
  const button = r => (r && !r.issues.length && r.status === 'fail' ? '<button type="button" data-size>Find sizes that pass</button>' : '');
  function open() {
    try { Z = G.size(A.P); } catch (e) { console.error(e); A.notice('The sizes could not be worked with these inputs: ' + esc(e.message || e), 'err', { id: 'szNo' }); return; }
    if (Z.issues) return;
    if (!dlg) { dlg = document.createElement('dialog'); dlg.className = 'hoDlg'; dlg.id = 'szDlg'; dlg.setAttribute('aria-label', 'Sizes that pass'); document.body.appendChild(dlg);
      dlg.addEventListener('click', e => { const g = e.target.closest('[data-go]'), b = e.target.closest('[data-act]'); if (b && b.dataset.act === 'apply') apply(); if (g || b) dlg.close(); }); }
    const no = Z.left.filter(c => c.st === 'fail'), en = Z.left.filter(c => c.st === 'open'), n = Z.changes.length, X = G.MAX, w = c => esc(c.label) + (!A.P.same && c.ab >= 0 && !/^dd\./.test(c.id) ? `, Abutment ${c.ab + 1}` : '');
    dlg.innerHTML = `<div class="hoHead"><b>Sizes that pass</b><span class="note">Nothing changes until you click Apply.</span></div><div class="hoBody">
      ${n ? `<div class="tscroll"><table class="tbl"><thead><tr><th>Size</th><th>Now</th><th>New</th><th>Needed for</th></tr></thead><tbody>${Z.changes.map(c => `<tr><td>${esc(c.label)}</td><td class="n">${val(c.from, c.unit)}</td><td class="n"><b>${val(c.to, c.unit)}</b></td><td>${c.why.map(esc).join('; ')}</td></tr>`).join('')}</tbody></table></div>` : '<p>No size here makes the remaining checks pass.</p>'}
      ${no.length ? `<h4>Still not met</h4><ul class="notes">${no.map(c => `<li>${w(c)}${c.tried ? ': no size in the range tried meets it' : ': needs your decision'}. <a href="#" data-go="${c.go}">Show${c.go.startsWith('in') ? '' : ' it'}</a></li>`).join('')}</ul>` : `<p><b>${n ? 'With these sizes, every' : 'Every'} worked check is met.</b></p>`}
      ${en.length ? `<h4>Still to enter</h4><ul class="notes">${en.map(c => `<li>${w(c)}</li>`).join('')}</ul>` : ''}
      <p class="note">Each trial is the full design, with the same checks as the tabs. A part is made larger only as far as a check needs it, and no part is made smaller. The strip widens in 3 in steps up to ${X.b} ft, with the diaphragm at its middle. The base length grows in 6 in steps up to ${X.BH}H. Bars go no closer than ${X.sp} in when a spacing is reduced. Soils, loads, limits, wall height and facing units are not changed. A stronger geosynthetic must be one you can get.</p></div>
      <div class="hoFoot"><button type="button" data-act="cancel">${n ? 'Cancel' : 'Close'}</button>${n ? '<button type="button" class="primary" data-act="apply">Apply</button>' : ''}</div>`;
    dlg.showModal();
  }
  function apply() { const c = Z.changes; A.update(P => c.forEach(q => M.set(P, q.path, q.to)), 'size'); A.emit('project'); A.notice(`Applied: ${c.length} size${c.length > 1 ? 's' : ''} changed. Undo brings the earlier ones back.`, '', { id: 'szOk' }); }
  document.addEventListener('click', e => { if (e.target.closest('[data-size]')) open(); });
  window.GRSSizeUI = { open, button };
})();
