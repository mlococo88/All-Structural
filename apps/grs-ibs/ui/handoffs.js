/* apps/grs-ibs/ui/handoffs.js — the pull from the girder apps (window.GRSHandoffUI): Project tab, card "Hand-offs from the girder apps".
   Click only (HANDOFF.md §3): "Pull from the girder apps" lists the projects sent by the Steel and Prestressed Bridge apps
   (shared/handoff-store.js: this browser's copies, and GitHub with Cloud sync), then shows every incoming value beside the current one.
   Nothing changes until Apply. The source is kept in the project (loads.src) and grsibs is written as the receiver (.adopted.grsibs).
   A notice shows when this browser holds a later copy of the pulled project with other values. */
(function () {
  'use strict';
  const A = window.GRSApp, HO = window.GRSHandoff, M = window.GRSModel, esc = A.esc, ST = () => window.SharedHandoffStore;
  if (window.SharedBridgeBoot && !window.BridgeXfer) window.SharedBridgeBoot.xfer();
  const NS = 'bridgeSuite.v1.', KINDS = ['loads', 'geom'], NAME = { loads: 'Bearing loads', geom: 'Bridge geometry' }, APP = { steelbridge: 'Steel Bridge Design', psbridge: 'Prestressed Bridge Design' };
  const when = t => { const d = new Date(t); return t && isFinite(d) ? d.toLocaleString() : 'time unknown'; };
  const opts = k => ({ storage: A.LS, channel: HO.CH[k], schema: HO.SCHEMA[k], maxVersion: 1, producers: HO.PRODUCERS, legacy: [{ key: NS + HO.CH[k], via: 'latest hand-off (this browser)' }].concat(HO.PRODUCERS.map(p => ({ key: `${NS}${HO.CH[k]}.by.${p}`, via: `latest from ${APP[p]} (this browser)`, producer: p }))) });
  /* e: { payload, via, partial }; partial: the bridge inputs read from the bearing loads, for a project whose geometry was not sent */
  const read = (k, e) => (k === 'loads' ? HO.loadsOf(e.payload) : e.partial ? HO.partOf(e.payload) : HO.geomOf(e.payload));
  const OWN = { none: 'FHWA guide only', ridot: 'RIDOT', ctdot: 'CTDOT', massdot: 'MassDOT' };
  const show = (f, v) => v == null ? '—' : f.path === 'bridge.type' ? (v === 'steel' ? 'steel' : 'prestressed') : f.path === 'owner' ? OWN[v] || v : `${v}${f.unit ? ' ' + f.unit : ''}`;
  let D = null, dlg = null;
  function card() {
    const h = A.$('hoHost'); if (!h) return; const s = A.P.loads.src;
    h.innerHTML = `<div class="fRow"><button type="button" class="primary" data-ho="pull">Pull from the girder apps</button><button type="button" data-ho="file">Import hand-off (JSON)</button><input type="file" id="hoFile" accept=".json,application/json" hidden></div>
      <p class="note">Takes the dead load reactions and the bridge geometry sent by Steel Bridge Design or Prestressed Bridge Design. There: Project tab, Hand-offs, <b>Send to GRS-IBS Abutment Design</b>, which sends both. The values stay editable here.</p>
      ${s ? `<p class="note"><b>Last received:</b> ${KINDS.filter(k => s.parts && s.parts[k]).map(k => `${NAME[k].toLowerCase()}${s.parts[k].partial ? ' (only the span and girder type, read from the bearing loads)' : ''}, ${esc(s.parts[k].producer)}, sent ${esc(when(s.parts[k].producedAt))}`).join('; ')}${s.project && s.project.name ? `. Project "${esc(s.project.name)}"` : ''}. Applied ${esc(when(s.adoptedAt))}.</p>` : '<p class="note">Nothing received yet.</p>'}`;
  }
  async function pull() {
    const G = {}, errs = []; let cloud = 'off';
    for (const k of KINDS) { let r; try { r = await ST().list(Object.assign(opts(k), { fetch: (u, i) => window.fetch(u, i) })); } catch (e) { errs.push(`${NAME[k]}: ${e.message}`); continue; }
      errs.push(...r.errors); if (r.cloud !== 'off' && r.cloud !== 'ok') cloud = r.cloud; r.groups.forEach(g => { const q = G[g.pid] || (G[g.pid] = { pid: g.pid, label: g.label, project: g.project, loads: [], geom: [] }); q[k] = g.entries; }); }
    const at = g => KINDS.map(k => (g[k][0] ? g[k][0].payload.producedAt || '' : '')).sort().pop(), groups = Object.values(G).sort((a, b) => at(b).localeCompare(at(a)));
    if (!groups.length) { A.notice('Nothing has been sent from the girder apps in this browser yet. In Steel or Prestressed Bridge Design, open the Project tab, Hand-offs, and click Send to GRS-IBS Abutment Design.' + (errs.length ? '<br>Not listed: ' + errs.map(esc).join('; ') : ''), 'warn', { id: 'hoNone' }); return; }
    const s = A.P.loads.src; let gi = s && s.pid ? groups.findIndex(g => g.pid === s.pid) : -1; if (gi < 0) { const m = ST().match(groups, { name: A.P.title.name, bridgeId: '' }); gi = m == null ? -1 : groups.findIndex(g => g.pid === m); } if (gi < 0 && groups.length === 1) gi = 0;
    open({ groups, gi, errs, cloud });
  }
  function importFile(f) {
    const r = new FileReader(); r.onload = () => { let p; try { p = JSON.parse(String(r.result)); } catch (e) { A.notice('Import hand-off: not a JSON file. Nothing was changed.', 'err'); return; }
      const k = KINDS.find(x => p && p._schema === HO.SCHEMA[x]); if (!k) { A.notice('Import hand-off: this file is not a bearing loads or bridge geometry hand-off. Nothing was changed.', 'err'); return; }
      const g = { pid: ST().pidOf(ST().projectOf(p)), label: 'file ' + f.name, file: true, project: ST().projectOf(p), loads: [], geom: [] }; g[k] = [{ payload: p, via: 'file ' + f.name }]; open({ groups: [g], gi: 0, errs: [], cloud: 'off' }); };
    r.readAsText(f);
  }
  function open(o) {
    D = Object.assign({ pick: { loads: 0, geom: 0 }, use: { loads: true, geom: true } }, o);
    if (!dlg) { dlg = document.createElement('dialog'); dlg.className = 'hoDlg'; dlg.id = 'hoDlg'; document.body.appendChild(dlg);
      dlg.addEventListener('change', e => { const t = e.target; if (t.id === 'hoGrp') { D.gi = +t.value; D.pick = { loads: 0, geom: 0 }; } else if (t.dataset.pk) D.pick[t.dataset.pk] = +t.value; else if (t.dataset.use) D.use[t.dataset.use] = t.checked; else return; draw(); });
      dlg.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b) return; if (b.dataset.act === 'apply') apply(); dlg.close(); }); }
    draw(); if (!dlg.open) dlg.showModal();
  }
  /* the geometry this project already holds from the same sent project is not replaced by the few values of the bearing loads */
  const has = (k, g) => { const s = A.P.loads.src, q = s && s.pid === g.pid && s.parts && s.parts[k]; return q && !q.partial ? q : null; };
  const cur = k => { const g = D.groups[D.gi]; if (!g) return null; if (g[k][D.pick[k]]) return g[k][D.pick[k]]; const l = k === 'geom' && !has(k, g) && g.loads[D.pick.loads]; return l ? { payload: l.payload, via: l.via, partial: true } : null; };
  const missing = (k, g) => { const other = (g.loads[0] || g.geom[0]).payload, app = /PS-Beam/.test(other.producer || '') ? APP.psbridge : APP.steelbridge, q = has(k, g);
    if (q) return `<p class="note">Not ${g.file ? 'in this file' : 'found now'}. The values received before (sent ${esc(when(q.producedAt))}) are kept.</p>`;
    return `<div class="alert err" data-miss="${k}"><b>${NAME[k]} ${g.file ? 'not in this file' : 'not sent for this project'}.</b> ${k === 'geom' ? `Not filled in: widths, skew, girder count${g.loads[D.pick.loads] ? ` (${HO.partOf(g.loads[D.pick.loads].payload).n || '?'})` : ''}, spacing and size, overhangs, deck and haunch. The results are not for this bridge until they are.` : 'The dead loads are not filled in.'} In ${app}, open this project, then Project tab, Hand-offs, ${g.file ? 'and export both files, or click' : 'click'} <b>Send to GRS-IBS Abutment Design</b>${g.file ? '' : ', and pull again'}.${k === 'geom' ? ' Only the values below can be filled in from the bearing loads.' : ''}</div>`; };
  function draw() {
    const g = D.groups[D.gi]; let any = false;
    const part = k => { const e = cur(k); if (!g) return ''; if (!e) return `<h4>${NAME[k]}</h4>${missing(k, g)}`; const p = e.payload, r = read(k, e);
      const sel = g[k].length > 1 ? `<select data-pk="${k}" aria-label="Copy">${g[k].map((x, i) => `<option value="${i}"${i === D.pick[k] ? ' selected' : ''}>${esc(x.payload.producer || '?')}, ${esc(when(x.payload.producedAt))}, ${esc(x.via || '')}</option>`).join('')}</select>` : '';
      if (!r.ok) return `<h4>${NAME[k]}</h4>${e.partial ? missing(k, g) : sel}<div class="alert err">Not usable: ${esc(r.error)}.</div>`; if (D.use[k]) any = true;
      const LL = k === 'loads' ? r.ab.map((a, i) => a && a.LL != null ? `Abutment ${i + 1}: ${a.LL} kip` : '').filter(Boolean).join(', ') : '';
      return `<h4><label><input type="checkbox" data-use="${k}"${D.use[k] ? ' checked' : ''}> ${NAME[k]}</label></h4>${e.partial ? missing(k, g) : ''}<p class="note">From ${esc(p.producer || '?')}, sent ${esc(when(p.producedAt))}${p.device ? ', ' + esc(p.device) : ''}. ${sel}</p>
        ${r.warnings.map(w => `<div class="alert">${esc(w)}</div>`).join('')}<div class="tscroll"><table class="tbl"><thead><tr><th>Input</th><th>Now</th><th>Incoming</th><th>From</th></tr></thead><tbody>${r.fields.map(f => { const v = M.get(A.P, f.path); return `<tr${v !== f.value ? ' class="chg"' : ''}><td>${esc(f.label)}</td><td class="n">${esc(show(f, v))}</td><td class="n">${esc(show(f, f.value))}</td><td>${esc(f.how)}</td></tr>`; }).join('')}</tbody></table></div>
        ${LL ? `<p class="note">Sum of the girders' live load reactions with IM, for comparison only: ${esc(LL)}. This app uses the lanes on the bridge instead.</p>` : ''}
        ${k === 'loads' && /steel/i.test(p.producer || '') ? '<p class="note">DC can already hold the weight of the steel end cross-frames. The concrete end diaphragm is added to it here.</p>' : ''}`; };
    const L = cur('loads'), G = cur('geom'), old = L && G && !G.partial && HO.apart(L.payload, G.payload) ? `<div class="alert" data-apart>The two were sent at different times: bearing loads ${esc(when(L.payload.producedAt))}, geometry ${esc(when(G.payload.producedAt))}. If the bridge changed in between, send both again.</div>` : '';
    const body = old + KINDS.map(part).join('');
    dlg.innerHTML = `<div class="hoHead"><b>Pull from the girder apps</b><span class="note">Nothing changes until you click Apply. Changed rows are yellow.</span></div><div class="hoBody">
      <div class="fRow"><label for="hoGrp" style="min-width:70px">Project</label><select id="hoGrp"><option value="-1">Choose a project</option>${D.groups.map((q, i) => `<option value="${i}"${i === D.gi ? ' selected' : ''}>${esc(q.label)}</option>`).join('')}</select></div>
      ${D.errs.length ? `<div class="alert">Not listed: ${D.errs.map(esc).join('; ')}</div>` : ''}${D.cloud !== 'off' ? `<div class="alert">GitHub copies not read: ${esc(D.cloud)}</div>` : ''}${body}</div>
      <div class="hoFoot"><button type="button" data-act="cancel">Cancel</button><button type="button" class="primary" data-act="apply"${any ? '' : ' disabled'}>Apply</button></div>`;
  }
  function apply() {
    const g = D.groups[D.gi]; if (!g) return; const done = []; let part = false;
    A.update(P => { const old = P.loads.src, src = old && old.pid === g.pid ? JSON.parse(JSON.stringify(old)) : { parts: {} }; Object.assign(src, { pid: g.pid, project: g.project || null, adoptedAt: new Date().toISOString() });
      KINDS.forEach(k => { const e = cur(k); if (!e || !D.use[k]) return; const r = read(k, e); if (!r.ok) return; r.fields.forEach(f => M.set(P, f.path, f.value));
        src.parts[k] = { producer: e.payload.producer || '', producedAt: e.payload.producedAt || '', via: e.via || '', vals: r.fields.map(f => f.value), ...(k === 'loads' ? { n: r.n, span: r.span } : {}), ...(e.partial ? { partial: true } : {}) }; if (e.partial) part = true; else done.push(k); });
      if (done.length || part) P.loads.src = src; if (!P.title.name && g.project && g.project.name) P.title.name = g.project.name; }, 'handoff');
    done.forEach(k => { try { window.BridgeXfer.markAdopted(HO.CH[k], HO.RX, cur(k).payload.producedAt); } catch (e) { /* not kept */ } });
    A.emit('project'); stale(); if (done.length) A.notice(`Applied: ${done.map(k => NAME[k].toLowerCase()).join(' and ')} from the girder app.`, '', { id: 'hoOk' });
    const no = document.getElementById('hoPart'); if (no) no.remove();
    if (part && A.res && !A.res.issues.length) A.notice(`The bridge geometry was not sent, so only the span and the girder type were filled in. The other Bridge tab values are still the earlier ones. ${how()}`, 'warn', { id: 'hoPart', buttons: [{ label: 'Pull again', run: pull }] });
  }
  /* how(): the way to get the geometry of the received project, when it was not received; '' otherwise */
  function how() { const s = A.P.loads.src, q = s && s.parts && s.parts.loads; return q && (!s.parts.geom || s.parts.geom.partial) ? `In ${/PS-Beam/.test(q.producer) ? APP.psbridge : APP.steelbridge}, open ${s.project && s.project.name ? `"${esc(s.project.name)}"` : 'the project'}, then Project tab, Hand-offs, click <b>Send to GRS-IBS Abutment Design</b>, and pull again here.` : ''; }
  /* a later copy of the pulled project in this browser, with other values */
  function stale() {
    const s = A.P.loads.src, old = A.$('hoStale'); if (old) old.remove(); if (!s || !s.pid || !ST()) return;
    const later = KINDS.filter(k => { const q = s.parts && s.parts[k]; if (!q) return false; let L; try { L = ST().local(opts(k)); } catch (e) { return false; }
      const e = L.entries.filter(x => x.pid === s.pid && x.payload.producer === q.producer).sort((a, b) => String(b.payload.producedAt).localeCompare(String(a.payload.producedAt)))[0];
      if (!e || !(String(e.payload.producedAt) > String(q.producedAt))) return false; const r = read(k, e); return !r.ok || JSON.stringify(r.fields.map(f => f.value)) !== JSON.stringify(q.vals); });
    if (later.length) A.notice(`The girder app has sent new values for this project: ${later.map(k => NAME[k].toLowerCase()).join(' and ')}. This design still uses the earlier ones.`, 'warn', { id: 'hoStale', buttons: [{ label: 'Review', run: pull }] });
  }
  A.on('ready', () => { const c = A.$('hoCard'); c.addEventListener('click', e => { const b = e.target.closest('[data-ho]'); if (!b) return; if (b.dataset.ho === 'pull') pull(); else A.$('hoFile').click(); }); c.addEventListener('change', e => { if (e.target.id === 'hoFile') { const f = e.target.files[0]; e.target.value = ''; if (f) importFile(f); } }); });
  A.on('project', () => { card(); stale(); });
  window.addEventListener('storage', e => { if (!e.key || /^bridgeSuite\.v1\.(bearingLoads|superGeometry)/.test(e.key)) stale(); });
  window.GRSHandoffUI = { pull, stale, how };
})();
