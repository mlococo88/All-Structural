/* apps/grs-ibs/ui/project.js — the Project input tab: "Save and open" (shared/projects-ui.js projectBar over the list grsibs.projects.v1,
   Cloud sync tool 'grs-ibs'), the title block and the notes. shared/project-registry.js has an entry for this list (def: this file):
   keep its key / time / sort / tool / label / space / toFile equal. */
(function () {
  'use strict';
  const A = window.GRSApp, M = window.GRSModel, esc = A.esc;
  const TB = [['name', 'Project'], ['number', 'Project no.'], ['location', 'Location'], ['client', 'Client / owner'], ['by', 'Prepared by'], ['checker', 'Checked by'], ['date', 'Date'], ['rev', 'Revision']];
  let el = null;
  const toFile = i => M.toFile(i);
  function exportJSON(name) { window.SharedProjectsUI.download(String(name || A.P.title.name || 'grs-ibs').replace(/[^\w.-]+/g, '_') + '.grsibs.json', JSON.stringify(M.toFile(A.P), null, 1)); }
  function onImport(e) {
    const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return; const r = new FileReader();
    r.onload = () => { let q; try { q = M.fromFile(JSON.parse(String(r.result))); } catch (x) { A.notice('Import JSON: ' + esc(x.message) + '. Nothing was changed.', 'err'); return; } A.loadProject(q.project, ''); A.notice(`Imported "${esc(f.name)}".`); };
    r.readAsText(f);
  }
  function build(p) {
    el = p;
    p.innerHTML = `<div class="sec"><div class="secHead">Save and open</div><div class="secBody" id="pbHost"></div></div>
      <div class="sec" id="hoCard"><div class="secHead">Hand-offs from the girder apps</div><div class="secBody" id="hoHost"></div></div>
      <div class="sec"><div class="secHead">Title block</div><div class="secBody">${TB.map(([k, l]) => `<div class="fRow"><label for="tb_${k}" style="min-width:110px">${l}</label><input type="text" id="tb_${k}" data-tb="${k}"></div>`).join('')}</div></div>
      <div class="sec"><div class="secHead">Notes</div><div class="secBody"><textarea id="prjNotes" aria-label="Project notes"></textarea><p class="note">Printed in the Report.</p></div></div>`;
    p.addEventListener('change', e => { const t = e.target; if (t.dataset.tb) A.update(P => { P.title[t.dataset.tb] = t.value; }, 'title'); else if (t.id === 'prjNotes') A.update(P => { P.notes = t.value; }, 'notes'); });
    A.$('fImport').addEventListener('change', onImport);
  }
  function fill() { if (!el) return; TB.forEach(([k]) => { const i = el.querySelector('#tb_' + k); if (document.activeElement !== i) i.value = A.P.title[k] || ''; }); const n = el.querySelector('#prjNotes'); if (document.activeElement !== n) n.value = A.P.notes || ''; }
  A.inTab({ id: 'proj', label: 'Project', build });
  A.on('project', fill);
  A.on('ready', () => {
    if (!window.SharedProjects || !window.SharedProjectsUI) return;
    const ms = SharedProjects.mapStore(A.LS, 'grsibs.projects.v1', { time: i => i && i.savedAt || null, sort: 'saved' });
    const cloud = A.store && window.SharedGitHubSync ? { cloud: { tool: 'grs-ibs', label: 'GRS-IBS Abutment Design', space: 1, toFile: i => toFile(i), fromFile: f => M.fromFile(f).project } } : {};
    A.pb = SharedProjectsUI.projectBar(Object.assign({ store: ms, storage: A.LS, label: 'GRS-IBS Abutment Design', id: 'grLibDlg', omit: ['savedAt'], askUnsaved: 'always',
      getState: () => A.P, save: n => { const it = JSON.parse(JSON.stringify(A.P)); it.savedAt = new Date().toISOString(); const r = ms.save(n, it); if (r.ok) A.setOpen(n); return r; },
      open: n => { const it = ms.get(n); if (!it) return false; A.loadProject(it, n); return true; }, current: () => A.openName, setCurrent: n => A.setOpen(n), displayName: () => A.P.title.name,
      newProject: () => A.loadProject(M.newProject(), ''), exportFile: n => exportJSON(n), importFile: () => A.$('fImport').click(),
      header: A.$('hdrBtns'), chipBefore: A.$('hdrUR'), card: true, headerSave: false, chipClick: () => { A.showITab('proj'); const c = A.pb && A.pb.el.card; if (c && c.isConnected) c.scrollIntoView({ block: 'nearest' }); }, chipHint: 'the Project tab (Save and open)' }, cloud));
    A.pb.mount(A.$('pbHost'));
  });
})();
