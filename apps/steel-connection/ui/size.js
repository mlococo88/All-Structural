/* apps/steel-connection/ui/size.js — "Find sizes that pass": the connections of engine/run.js size() in a dialog, smallest first, each with what it
   changes. Applied only on Apply, in one Undo step. */
(function () {
  'use strict';
  const A = window.SCApp, M = window.SCModel, R = window.SCRun, esc = A.esc, fr = v => window.SharedDxf.frac(v, 16) + ' in'; let dlg = null, L = [], pick = 0;
  const wd = v => fr(v / 16), id = v => String(v), dia = v => M.size(v).t + ' in', yn = v => (v ? 'yes' : 'no');
  /* the inputs a size can change: path, label, how it is shown */
  const F = [['bolts.n', 'Rows of bolts', id], ['bolts.d', 'Bolt diameter', dia], ['bolts.grp', 'Bolt group', v => M.BOLT[v].label], ['bolts.s', 'Row spacing', fr], ['bolts.sh', 'Column spacing', fr], ['bolts.y1', 'Top of the beam to the first row', fr], ['plate.t', 'Plate thickness', fr], ['plate.a', 'Weld to the first bolts', fr], ['plate.b', 'Plate width', fr], ['plate.leh', 'Plate edge distance', fr], ['plate.lev', 'Plate end distance', fr], ['plate.w', 'Plate weld', wd],
    ['ang.t', 'Angle thickness', fr], ['ang.lev', 'Angle end distance', fr], ['ang.L', 'Angle length', fr], ['ang.ww', 'Weld to the beam web', wd], ['ang.wo', 'Weld to the support', wd], ['fp.n', 'Rows of flange bolts', id], ['fp.t', 'Flange plate thickness', fr], ['fp.w', 'Flange plate weld', wd],
    ['epm.d', 'Bolt diameter', dia], ['epm.t', 'End plate thickness', fr], ['epm.pfo', 'Outer bolts to the flange', fr], ['epm.pfi', 'Inner bolts to the flange', fr], ['epm.de', 'Outer bolts to the plate end', fr], ['epm.ww', 'Web weld', wd],
    ['col.stiff', 'Stiffeners', yn], ['col.bs', 'Stiffener width', fr], ['col.ts', 'Stiffener thickness', fr], ['col.full', 'Full-depth stiffeners', yn], ['col.clip', 'Stiffener clip', fr], ['col.ws', 'Stiffener weld to the flange', wd], ['col.ww', 'Stiffener weld to the web', wd], ['col.dbl', 'Doubler plate', v => (v > 0 ? fr(v) : 'none')]];
  const USE = c => { const k = c.kind, w = k === 'da' && c.ang.web === 'weld' && c.ang.out === 'weld'; return p => (/^ang/.test(p) ? k === 'da' && (p !== 'ang.L' || w) && (p !== 'ang.lev' || !w) && (p !== 'ang.ww' || c.ang.web === 'weld') && (p !== 'ang.wo' || c.ang.out === 'weld') : /^plate/.test(p) ? !['da', 'eep'].includes(k) && (p !== 'plate.b' || k === 'ep') && (!/\.(a|leh)$/.test(p) || k !== 'ep') : /^fp/.test(p) ? k === 'bfp' : /^epm/.test(p) ? k === 'eep' : /^col/.test(p) ? M.KINDS[k].fam === 'moment' && (/stiff|dbl/.test(p) || c.col.stiff) : p === 'bolts.grp' || (k !== 'eep' && (p === 'bolts.y1' || !w) && (p !== 'bolts.sh' || c.bolts.nc > 1))); };
  const changes = (c, o) => { const u = USE(o); return F.filter(([p]) => u(p) && M.get(c, p) !== M.get(o, p)).map(([p, l, f]) => [l, f(M.get(c, p)), f(M.get(o, p))]); };
  /* the button, on the Summary and in the check list */
  const button = d => (d ? `<button type="button" data-size>Find sizes that pass</button>` : '');
  function open() {
    L = R.size(A.con, A.P.method); pick = 0;
    if (!dlg) { dlg = document.createElement('dialog'); dlg.className = 'hoDlg'; dlg.id = 'szDlg'; dlg.setAttribute('aria-label', 'Sizes that pass'); document.body.appendChild(dlg);
      dlg.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; if (b.dataset.act === 'apply') apply(); dlg.close(); }); dlg.addEventListener('change', e => { if (e.target.name === 'szPick') pick = +e.target.value; }); }
    const c = A.con, mo = M.KINDS[c.kind].fam === 'moment';
    dlg.innerHTML = `<div class="hoHead"><b>Sizes that pass, ${esc(c.mark)}</b><span class="note">Nothing changes until you click Apply.</span></div><div class="hoBody">
      ${L.length ? `<div class="tscroll"><table class="tbl optTbl"><thead><tr><th>Option</th><th>What changes</th><th>Greatest ratio</th><th>Governing check</th></tr></thead><tbody>${L.map((o, i) => { const q = changes(c, o.c); return `<tr><td><label><input type="radio" name="szPick" value="${i}"${i === 0 ? ' checked' : ''}> ${i + 1}</label></td><td>${q.length ? q.map(([l, a, b]) => `${esc(l)}: ${esc(a)} → <b>${esc(b)}</b>`).join('<br>') : 'Nothing: these are the sizes entered'}</td><td class="n">${o.d.ratio.toFixed(2)}</td><td>${esc(o.d.worst ? o.d.worst.label : '')}</td></tr>`; }).join('')}</tbody></table></div>`
        : `<p>No size tried passes every check. Look at the checks that are not met: ${mo ? 'the beam, the column or the plate widths may need to change.' : 'the beam, the copes, the edge distances or the type of connection may need to change.'}</p>`}
      <p class="note">Each option is a full design for every load row, with the same checks as the tabs. ${mo ? 'The web plate, the flange plates or end plate, their bolts and welds, stiffeners and a doubler plate are tried in standard sizes.' : 'The number of rows, the thickness and the welds are tried in standard sizes. Larger bolts, then Group B bolts, are tried only when the bolts entered do not work.'} The members, the materials, the copes and the loads are not changed.</p></div>
      <div class="hoFoot"><button type="button" data-act="cancel">${L.length ? 'Cancel' : 'Close'}</button>${L.length ? '<button type="button" class="primary" data-act="apply">Apply</button>' : ''}</div>`;
    dlg.showModal();
  }
  function apply() { const o = L[pick]; if (!o) return; const m = A.con.mark; A.update(P => { P.conns[A.ci] = M.copy(o.c); }, 'size'); A.notice(`Applied option ${pick + 1} to ${esc(m)}. Undo brings the earlier sizes back.`, '', { id: 'opMsg' }); }
  document.addEventListener('click', e => { if (e.target.closest('[data-size]')) open(); });
  window.SCSizeUI = { open, button, changes };
})();
