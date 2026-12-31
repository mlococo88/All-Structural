/* apps/pile-designer/xfer/pile-results.js — the pile results hand-off, sender (HANDOFF.md §4.10). */
/* Pile results hand-off, sender (HANDOFF.md §4.10, channel pileResults, schema bridge-pile-results v1; receiver:
   abutment_calculator.html, receiver id "abutment"). PXR (2026-10-20).
   "Send pile results to the abutment" (Loads & group tab) and "Send results to the abutment" (integral-abutment panel) open a
   preview of the payload; "Send to other tools" publishes it with BridgeXfer (key bridgeSuite.v1.pileResults), "Export hand-off
   (JSON)" writes the same payload to a file. Nothing is sent automatically. The payload carries:
   - basis: the foundationLoads hand-off these results were produced from (I.foundationSrc: producer, producedAt, contentHash,
     target), so the abutment can tell whether its loads or layout changed since;
   - geotechnical: the static nominal / factored resistance (compression, uplift), the resistance-determination method
     (Table 10.5.5.2.3-1, phi_dyn) with the governing required R_n and R_ndr over the case list, and the minimum penetration (10.7.6);
   - structural: phi_c P_n, phi_f M_n, phi_v V_n of the H-pile (Modules 03 to 05);
   - fixity: the buckling depth to fixity of the buckling module (Davisson, C10.7.3.13.4, unless another method is selected);
   - cases: per row of the last "Run all cases": the loads it ran (P, V, M_head), the p-y maximum moment and its depth, the head
     deflection and rotation, z_fix (first moment zero below M_max, reference), the D/C ratios, and where the row came from
     (the abutment's per-pile governing load id, or its case name for a Group row);
   - integral: the integral-abutment results (gravity D/C; with Tier 2 the pile-head moments and the interaction D/C);
   - group (PDA-M7): Module 11's group efficiency / block result as a factor on the single-pile R_n (and R_n,up), or null.
   Reads the live results the App registers with note(); computes nothing that feeds a result. Uses BridgeXfer v1 (above). */
(function(){
  if(window.PileResultsXfer) return;
  var CH='pileResults', SCHEMA='bridge-pile-results';
  var LIVE=null;
  function note(o){ LIVE=o; }
  function isNum(v){ return typeof v==='number' && isFinite(v); }
  function rn(v,d){ if(!isNum(v)) return null; var m=Math.pow(10,d==null?3:d); return Math.round(v*m)/m; }
  function nr(v){ return isNum(v)? v : null; }   // PDA-IAB2 (2026-10-21): the values the abutment imports (R_n, phi) are sent unrounded
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  function f(v,d){ return isNum(v)? v.toFixed(d==null?2:d) : '—'; }
  function when(iso){ var d=new Date(iso); if(isNaN(d)) return String(iso||'?'); function p(n){ return (n<10?'0':'')+n; }
    return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes()); }
  function hash(s){ var h=0x811c9dc5; for(var i=0;i<s.length;i++){ h^=s.charCodeAt(i); h=Math.imul(h,0x01000193)>>>0; } return ('0000000'+h.toString(16)).slice(-8); }
  /* the inputs a "Run all cases" result depends on: every input except the active-case write-through fields and the hand-off record */
  var SKIP={activeCase:1,STL:1,Plat:1,pyMhead:1,Tu:1,SVL:1,foundationSrc:1};
  function key(I){ var o={}; Object.keys(I||{}).sort().forEach(function(k){ if(!SKIP[k]) o[k]=I[k]; }); return hash(JSON.stringify(o)); }
  function caseSource(c,I){
    if(c && c._bx && c._bx.ch==='foundationLoads') return c._bx.perPile? {kind:'perPile', caseId:String(c._bx.case), producedAt:c._bx.producedAt||''} : {kind:'single', caseName:String(c._bx.case||''), producedAt:c._bx.producedAt||''};
    if(c && c._fromGroup){ var g=(Array.isArray(I.groupCases)?I.groupCases:[]).filter(function(q){ return q && q.id===c._groupCaseId; })[0], bx=g && g._bx && g._bx.ch==='foundationLoads'? g._bx : null;
      return {kind:'group', caseName:bx? String(bx.case||'') : null, groupCase:g? (g.name||'') : null, pile:c._pileId!=null? c._pileId : null, uplift:c.type==='tension', producedAt:bx? (bx.producedAt||'') : ''}; }
    return {kind:'manual'};
  }
  function phiCase(c,drv){ return (c.type==='extreme' || c._ee)? 1.0 : drv.phiTab*drv.grpFac; }
  function geotech(I,r,cases){
    var gI=(I.pileType==='iab' && r.iab && r.iab.geo)? r.iab.geo : null;   // PDA-IAB (2026-10-21): the integral pile's Module 13
    if((I.pileType==='hpile' && r.hpileGeo) || gI){
      var g=gI||r.hpileGeo, drv=g.drv||{}, dr=g.drive||{}, mp=dr.minPen;
      var out={ pileType:gI? 'iab' : 'hpile',
        static:{ Rn:nr(g.Rn_comp), phiRn:nr(g.phiRn_comp), phi:nr(g.phiEff_comp), side:rn(g.Rs_comp), tip:rn(g.Rp), RnUp:nr(g.Rn_up), phiRnUp:nr(g.phiRn_up), phiUp:nr(g.phiEff_up),   // PDA-IAB2: unrounded (the receiver's phi*R_n = this tool's)
          toeDepth:rn(g.toe), scour:rn(g.zScour), smallGroupFactor:rn(g.grpFac,3), ...(gI? { toeBasis:g.toeSrc, requiredLength:rn(r.iab.reqLength), designedLength:r.iab.Ldes>0? r.iab.Ldes : null } : {}),   // PDA-IAB2
          basis:gI? 'integral pile '+(g.sectKey||'')+', static analysis (Module 13, the Module 01 H-pile engine): side and tip by the SPT method in cohesionless layers and the alpha-method in cohesive layers (10.7.3.8.6), phi per layer and component (Table 10.5.5.2.3-1); phi = phi*R_n/R_n (blended); uplift = side only; depths below the bottom of the cap, toe = the required pile length (3.10.11.2)'+(g.topG>0? ', no side resistance above '+g.topG+' ft' : '')
            : 'static analysis (Module 01): side and tip by the SPT method in cohesionless layers and the alpha-method in cohesive layers (10.7.3.8.6), phi per layer and component (Table 10.5.5.2.3-1); phi = phi*R_n/R_n (blended); uplift = side only' },
        method:{ key:drv.method||'static', label:drv.label||'', phiDyn:isNum(drv.phiTab)? drv.phiTab*drv.grpFac : null },
        field:null, minPen:null };
      if(isNum(drv.phiTab)){
        var gov=null; if(!gI) (cases||[]).forEach(function(c){ if(!c || c.type==='service' || c.type==='tension' || !isNum(c.STL) || !(c.STL>0)) return;
          var ph=phiCase(c,drv), Pc=c.STL+(g.wt? ((c.type==='extreme' || c._ee)? 1.00 : 1.25)*g.wt.W : 0), Rn=Pc/ph; if(!gov || Rn>gov.Rn) gov={Rn:Rn, phi:ph, P:Pc, name:c.name}; });   // PDHW: + gamma_DC W when the pile weight is on
        else if(isNum(g.STL) && g.STL>0){ var phI=drv.phiTab*drv.grpFac; gov={Rn:g.STL/phI, phi:phI, P:g.STL, name:'Strength I, integral pile P_u'}; }   // PDA-IAB: the factored gravity load per pile
        var Rndr=gov? gov.Rn+(drv.Rs_scour_b||0)+(drv.Rdd||0) : null;
        out.field={ method:drv.method, label:drv.label, phiTab:drv.phiTab, grpFac:drv.grpFac, phi:drv.phiTab*drv.grpFac, owner:drv.own||'aashto',   // PDA-IAB2: unrounded
          RnReq:gov? nr(gov.Rn) : null, RnReqCase:gov? gov.name : null, RnReqP:gov? rn(gov.P) : null, RnReqPhi:gov? rn(gov.phi,4) : null,
          RsScour:rn(drv.Rs_scour_b||0), Rdd:rn(drv.Rdd||0), Rndr:rn(Rndr), setupFactor:isNum(dr.fsu)? dr.fsu : 1, formula:!!dr.formula,
          RndrEOD:Rndr==null? null : rn(dr.formula? Rndr : Rndr/(isNum(dr.fsu)&&dr.fsu>0? dr.fsu : 1)),
          basis:(gI? 'R_n required = P_u/phi_dyn, P_u = the factored gravity load per pile (Strength I, integral pile)' : 'R_n required = max over the strength / extreme-event compression rows of P/phi_dyn (Extreme Event phi = 1.0, 10.5.5.3)')+(!gI && g.wt? '; P includes the factored pile weight, W = '+rn(g.wt.W,2)+' kip' : '')+'; R_ndr = R_n + the side resistance lost to scour (10.7.3.6)'+(drv.Rdd>0?' + the downdrag side resistance (CTDOT rule)':'')+'; R_ndr,EOD = R_ndr/f (10.7.3.4)' };
      }
      if(mp) out.minPen={ zMin:rn(mp.zMin), governs:mp.gov&&mp.gov.l, items:(mp.items||[]).map(function(x){ return {key:x.k, label:x.l, z:rn(x.z)}; }), toeModelled:rn(mp.toeNow), pass:!!mp.pass,
        gradeEl:isNum(mp.gradeEl)? mp.gradeEl : null, tipElMin:rn(mp.tipElMin), controllingTipDepth:rn(mp.ctrlZ), tipElControlling:rn(mp.tipElCtrl), controllingBasis:mp.ctrlSrc||'', RnStatAtZmin:rn(mp.RdrMin) };
      if(isNum(dr.RdrMax) && dr.RdrMax>0) out.maxDrivingResistance=rn(dr.RdrMax);
      return out;
    }
    if(I.pileType!=='iab' && r.geo){
      var t=r.tension||{};
      return { pileType:'micropile', static:{ Rn:nr(r.geo.Pn_geo), phiRn:nr(r.geo.phiPn_geo), phi:nr(r.geo.phi_geo), RnUp:nr(t.Pn_up_bond), phiRnUp:nr(t.phiPn_up), phiUp:nr(t.phi_up),   // PDA-IAB2: unrounded
        basis:'grout-to-ground bond over the bond length (micropile)'+(r.mg && r.mg.f<1? '; phi reduced 20 % for marginal ground (10.5.5.2.5)' : '') }, method:{ key:'static', label:'bond (micropile)', phiDyn:null }, field:null, minPen:null };
    }
    return null;
  }
  /* PDA-M7 (2026-11-07): the group result, so a receiver does not credit each pile with the single-pile phi R_n when the group
     efficiency (10.7.3.9 / 10.9.3.6) or the block governs. reduce = (governing group phi R per pile) / (single-pile phi R_n) <= 1;
     reduceUp likewise for the group uplift (10.7.3.11 / 10.9.3.8; micropile, and H-pile when its group uplift check is on, PDHU). null without a group (Module 11 off) or for an integral pile. */
  function group(I,r){
    var g=r.group; if(!g || !g.enable || I.pileType==='iab') return null;
    var n=g.nPiles||1, single=isNum(g.phiRn_single)? g.phiRn_single : (r.geo? r.geo.phiPn_geo : null);
    if(!isNum(single) || !(single>0)) return null;
    var eta=isNum(g.eta)? g.eta : 1, per=eta*single, blk=!!g.blockComputed && isNum(g.phiGroupBond);
    if(blk) per=Math.min(per, g.phiGroupBond/n);
    var u=g.upl||null, t=r.tension||{}, upSingle=I.pileType==='hpile'? (r.hpileGeo? r.hpileGeo.phiRn_up : null) : t.phiPn_up;
    var redUp=(u && isNum(upSingle) && upSingle>0)? Math.min(1, u.phiR/(n*upSingle)) : null;
    return { nPiles:n, nRows:g.nRows, nCols:g.nCols, spacing:rn(g.sA_in!=null? g.sA_in : g.s_in,3), B:rn(g.dh_in,3), eta:nr(eta), etaBasis:g.aashto? (g.aashto.etaCase||'AASHTO 10.7.3.9') : 'FHWA',
      phiRnSingle:nr(single), phiRnPerPile:nr(per), blockComputed:blk, phiBlockTotal:blk? nr(g.phiBlock) : null, blockGoverns:!!g.blockGoverns,
      reduce:nr(Math.min(1, per/single)),
      uplift:u? { phiRTotal:nr(u.phiR), phiSum:nr(u.phiSum), phiBlock:nr(u.phiBlk), blockGoverns:!!u.blockGoverns, reduceUp:nr(redUp) } : null,
      basis:'Module 11: group phi R per pile = min(eta x single phi R_n, block phi R_g / n) (10.7.3.9, 10.9.3.6); reduce = that / single phi R_n. Uplift (micropile'+(I.pileType==='hpile' && u? ' and H-pile' : '')+'): min(n phi_up R_up, phi_ug R_ug) (10.7.3.11, 10.9.3.8). A receiver multiplies R_n (R_n,up) by reduce (reduceUp).' };
  }
  function structural(I,r){
    var s=r.hpileStruct; if(I.pileType!=='hpile' || !s) return null;
    return { Pn:rn(s.Pn_axial), phiC:s.phi_c_axial, phiPn:rn(s.phiPn_axial), phiCcomb:s.phi_c_comb, PrComb:rn(s.Pr), Mn:rn(s.Mn), phiF:s.phi_f, phiMn:rn(s.phiMn),
      Vn:rn(s.Vn), phiV:s.phi_v, phiVn:rn(s.phiVn), phiPnTension:rn(s.phiPn_tension), axis:s.axisStrong? 'strong' : 'weak', Aeff:rn(s.Aeff,4), Ag:rn(s.Ag,4),
      drag:s.drag? { Pu:rn(s.drag.Pu), phiPo:rn(s.drag.phiPo) } : null,
      basis:'H-pile, Modules 03 to 05: phi_c P_n (6.9.4, 6.5.4.2), phi_f M_n about the axis of the p-y solve, phi_v V_n (6.10.9.2 / 6.12.1.2.3)' };
  }
  function fixity(I,r,pyRes){
    var b=r.buckling; if(!b || I.pileType==='iab') return null;
    return { Lf:rn(b.Lf_buck), method:(b.lfGoverning&&b.lfGoverning.src)||'', override:!!b.lfOverrideActive, Lf_davisson:rn(b.Lf_davisson), davissonBasis:b.bklBasis||'', soil:b.bklSoilSrc||'',
      zFixActive:pyRes && isNum(pyRes.zFix2)? rn(pyRes.zFix2) : null,
      basis:'buckling depth to fixity of the buckling module (Davisson & Robinson, AASHTO C10.7.3.13.4: 1.8T sand, 1.4R clay, weak-axis I_w for an H-pile) unless another method is selected there; the p-y moment-zero depth z_fix (per case) is a reference figure, not a buckling length' };
  }
  function integral(I,r){
    var q=r.iab; if(I.pileType!=='iab' || !q) return null;
    var t=q.tier2;
    return { section:q.sectKey||I.iabSection, skew:q.skew, orient:I.iabOrient||'weak', preset:I.iabAgencyPreset||'',
      tier1:{ applicable:!!q.tier1Applicable, eligible:!!q.bcAllOk, PuCap:rn(q.Pu), demand:rn(q.demand), dcr:rn(q.dcr,4), pass:!!q.cap_pass, Lf:rn(q.Lf), reqLength:rn(q.reqLength), designedLength:q.Ldes>0? q.Ldes : null, lengthPass:q.lenChk? !!q.lenChk.pass : null,   /* PDA-IAB2 */
        DC:rn(q.DL), DW:rn(q.DW), LL:rn(q.LL), gDC:q.gDC, gDW:q.gDW, gLL:q.gLL, eta:q.eta },
      tier2:t && t.enabled? { deltaT:rn(t.deltaT,4), dWeak:rn(t.dWeak,4), dStrong:rn(t.dStrong,4), Muy:rn(t.Muy), Mux:rn(t.Mux), Muy_nl:rn(t.Muy_nl), Mux_nl:rn(t.Mux_nl),
        Mry:rn(t.Mry), Mrx:rn(t.Mrx), Pr:rn(t.Pr), Pu:rn(t.Pu_dem), thetaWeak:t.thetaWeak, thetaStrong:t.thetaStrong,
        interaction:rn(t.interaction,4), interaction_nl:rn(t.interaction_nl,4), pass:!!t.t2_pass, head:'fixed (displacement-controlled solve)',
        basis:'Tier 2: delta_T imposed at a fixed pile head (gamma_TU = 1.0); M_uy, M_ux = the largest moment of the linear constant-k solve (MassDOT basis), _nl of the nonlinear p-y solve; pass is on the larger of the two interactions (the linear one alone when M_uy was typed in); P_u/P_r + 8/9[M_uy/(theta_w M_ry) + M_ux/(theta_s M_rx)] (MassDOT 3.10.11.3)' } : null };
  }
  function cases(I,cr,list){
    var out={rows:[], warn:[], at:null, ok:false};
    if(!cr || !Array.isArray(cr.rows)){ out.warn.push('No "Run all cases" results: run all cases in the load-case table first (Loads & group tab), so the p-y results of every case are sent. Only the resistances are sent now.'); return out; }
    if(cr.key && cr.key!==key(I)){ out.warn.push('The inputs changed after the last "Run all cases": run all cases again. The per-case results are not sent.'); return out; }
    if(!Array.isArray(list) || list.length!==cr.rows.length || cr.rows.some(function(x,i){ return !list[i] || x.name!==list[i].name; })){ out.warn.push('The case list changed after the last "Run all cases": run all cases again. The per-case results are not sent.'); return out; }
    out.ok=true; out.at=cr.atISO||null;
    if(I.lateralSource==='solver') out.warn.push('The per-case moments and deflections are from the linear estimate (no axial load effect, no soil yielding, no group p-multipliers), not from the p-y analysis.');   // PDLE
    if(I.lateralSource==='input') out.warn.push('The per-case moment is the typed M_max ('+rn(I.Mmax,1)+' kip-ft), the same in every case.');
    cr.rows.forEach(function(x,i){ var c=list[i], py=I.lateralSource==='py';
      out.rows.push({ index:i, name:c.name, type:c.type, factored:c.type!=='service', source:caseSource(c,I),
        loads:{ P:rn(c.STL), tension:c.type==='tension', V:rn(c.Plat||0), Mhead:rn(c.Mhead||0), Vsolve:rn(isNum(x.pmV)? x.pmV : (c.Plat||0)) },
        py:{ source:py? 'p-y' : I.lateralSource==='solver'? 'linear' : 'entered', ok:!x.noConv && isNum(x.Mmax), Mmax:rn(x.Mmax), zMmax:rn(x.zMmax), y0:rn(x.y0,4), rot0:rn(x.rot0,6), zFix:rn(x.zFix),
          pmRow:x.pmRow!=null? x.pmRow : null, pmPm:rn(x.pmPm,4), noConv:!!x.noConv },
        checks:{ geo:rn(x.geoR,4), flex:rn(x.flexR,4), comb:rn(x.combR,4), buck:rn(x.buckR,4), ten:rn(x.tenR,4), svc:rn(x.svcR,4), pass:x.pass==null? null : !!x.pass } }); });   // PDLE: null = not checked
    return out;
  }
  function build(){
    if(!LIVE || !LIVE.I || !LIVE.r) return { err:'No results yet.' };
    if(LIVE.blocked) return { err:'Input error: results are withheld until the inputs listed above the results are corrected.' };
    var I=LIVE.I, r=LIVE.r, fs=I.foundationSrc||null, iab=I.pileType==='iab';
    var cs=iab? {rows:[],warn:[],ok:false,at:null} : cases(I,LIVE.caseRes,LIVE.cases);
    var sp=(window.BridgeXfer&&BridgeXfer.sharedProject)? BridgeXfer.sharedProject() : null;
    var warn=cs.warn.slice();
    var basis=fs && (fs.producedAt||fs.producer)? { channel:'foundationLoads', producer:fs.producer||'', producerFile:fs.producerFile||'', producedAt:fs.producedAt||'', contentHash:fs.contentHash||null,
      target:fs.target||'', via:fs.via||'', adoptedAt:fs.adoptedAt||'', revision:fs.revision||null, element:fs.element||null } : null;
    if(iab && !(r.iab && r.iab.geo)) warn.push('Geotechnical axial resistance not computed (integral panel, "Geotechnical axial resistance (Module 13)" off): R_n, phi, R_n,up and phi_up are not sent; the abutment keeps its own values.');   // PDA-IAB
    if(!basis) warn.push('These results are not based on a foundation-load hand-off (none imported): the abutment cannot match them to its cases or tell whether its loads changed.');
    else if(!basis.contentHash) warn.push('The foundation-load hand-off these results use carries no content hash (sent before 2026-10-20): the abutment checks staleness by the time it sent and each case\'s loads only.');
    var stk=+I.solverFree||0;
    var p={ _schema:SCHEMA, schemaVersion:1, producer:'Pile Designer', producerFile:'Pile Designer.html',
      project:{ name:I.projName||'', bridgeId:(sp&&sp.bridgeId)||'' },
      units:{ force:'kip', moment:'kip-ft', length:'ft', deflection:'in', rotation:'rad', elevation:'ft', section:'in', stress:'ksi' },
      basis:basis,
      pile:{ type:I.pileType||'micropile', section:I.pileType==='hpile'? { designation:I.hpShape||'', d:I.hpD, bf:I.hpBf, tf:I.hpTf, tw:I.hpTw, Fy:I.hpFy } : iab? { designation:I.iabSection } : { OD:I.OD },
        axis:I.pileType==='hpile'? (I.hpAxis==='weak'?'weak':'strong') : null, head:I.solverHead==='fixed'? 'fixed' : 'free', headKrot:+I.pyKrot||0,
        stickup:stk, toeDepth:+I.solverLembed||0, scour:+I.scourDepth||0, lateralSource:I.lateralSource||'py' },
      geotechnical:geotech(I,r,LIVE.cases),   // PDA-IAB: integral mode too (Module 13, when on)
      structural:iab? null : structural(I,r),
      fixity:fixity(I,r,LIVE.pyRes),
      group:iab? null : group(I,r),   // PDA-M7 (2026-11-07, additive, optional)
      casesRunAt:cs.at, cases:cs.rows,
      integral:integral(I,r),
      notes:[
        (I.lateralSource==='solver'? 'Per-case lateral results are from the linear estimate (py.source "linear"); the p-y wording below does not apply to them. ' : I.lateralSource==='input'? 'The per-case M_max is the typed value (py.source "entered"); the p-y wording below does not apply to it. ' : '')+   // PDLE
        'Per-case p-y results are from Pile Designer\'s last "Run all cases": each row\'s own p-y solve (head '+(I.solverHead==='fixed'?'fixed':'free')+(I.pyKrot>0?', rotational spring '+I.pyKrot+' kip-ft/rad':'')+', stick-up '+stk+' ft above grade'+(I.pileType==='hpile'?', bending about the '+(I.hpAxis==='weak'?'weak':'strong')+' axis':'')+'), with the row\'s axial load in the beam-column solve (P-Delta included). M_max is the largest |M| on the pile (kip-ft), z(M_max) its depth below grade (negative = in the stick-up), y0 and the rotation at the pile head.',
        'Moments are factored when the row is (strength / extreme event rows carry factored loads); service rows give the deflection only.',
        'A Group row is the governing pile of that group case by this tool\'s rigid-cap distribution, with the group p-multiplier of its row (equal-deflection distribution of the shear over the rows).',
        'z_fix (per case) is the first moment zero below M_max (reference); the buckling depth to fixity is under fixity.'] };
    if(p.geotechnical && p.geotechnical.pileType==='iab') p.notes.push('Integral abutment: geotechnical R_n, R_n,up of the integral pile ('+(r.iab.geo.sectKey||'')+') by the H-pile static analysis of Module 13 on the soil profile (depths below the bottom of the cap), toe at the required pile length L = '+rn(r.iab.geo.toeG,2)+' ft below the cap; demand P_u = '+rn(r.iab.geo.STL,2)+' kip per pile (Strength I).');   // PDA-IAB
    if(stk>0) p.notes.push('The p-y model has a free length (stick-up) of '+stk+' ft above grade: the pile-head moment and deflection include it.');
    return { p:p, warn:warn, nCases:cs.rows.length, nOk:cs.rows.filter(function(x){ return x.py.ok; }).length, iab:iab };
  }
  var TD='border:1px solid #ddd;padding:1px 5px', WB='background:#fff8e1;border:1px solid #f9a825;padding:5px 8px;margin:4px 0';
  function close(){ var o=document.getElementById('pxrOverlay'); if(o) o.remove(); }
  function open(){
    if(!window.BridgeXfer){ alert('The hand-off helper is not available in this browser.'); return null; }
    var b=build(); if(b.err){ alert('Send pile results: '+b.err); return null; }
    close();
    var ov=document.createElement('div'); ov.id='pxrOverlay'; ov.style.cssText='position:fixed;inset:0;background:rgba(8,18,28,.55);z-index:1000;display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif';
    var p=b.p, g=p.geotechnical, s=p.structural, fx=p.fixity, ib=p.integral, x='';
    x+='<div style="font-size:14px;font-weight:700">Send pile results to the abutment calculator</div>';
    x+='<div style="color:#334155;margin:4px 0">Channel pileResults (receivers: abutment calculator and Retaining Wall Designer, "Pull pile results"). '+(p.basis? 'Based on the foundation loads from <b>'+esc(p.basis.producer)+'</b>, sent '+esc(when(p.basis.producedAt))+' ('+esc(p.basis.target||'?')+' import'+(p.basis.contentHash?', content '+esc(p.basis.contentHash):'')+').' : 'No foundation-load hand-off recorded.')+'</div>';
    if(b.warn.length) x+='<div style="'+WB+'">'+b.warn.map(esc).join('<br>')+'</div>';
    var tb=function(rows){ return '<table style="border-collapse:collapse;width:100%;margin:4px 0">'+rows.map(function(rw,i){ return '<tr>'+rw.map(function(c){ return '<'+(i?'td':'th')+' style="'+TD+'">'+c+'</'+(i?'td':'th')+'>'; }).join('')+'</tr>'; }).join('')+'</table>'; };
    if(g){ var gr=[['Geotechnical axial','R<sub>n</sub> (kip)','φ','φR<sub>n</sub> (kip)'],['Compression (static, '+esc(g.pileType)+')',f(g.static.Rn,1),f(g.static.phi,3),f(g.static.phiRn,1)],['Uplift (static)',f(g.static.RnUp,1),f(g.static.phiUp,3),f(g.static.phiRnUp,1)]];
      if(g.field) gr.push(['Field method: '+esc(g.field.label),f(g.field.RnReq,1)+' required ('+esc(g.field.RnReqCase||'')+')',f(g.field.phi,3),'R<sub>ndr</sub> = '+f(g.field.Rndr,1)+', EOD '+f(g.field.RndrEOD,1)]);
      x+=tb(gr);
      if(g.minPen) x+='<div>Minimum penetration (10.7.6): z<sub>min</sub> = '+f(g.minPen.zMin,1)+' ft ('+esc(g.minPen.governs||'')+')'+(g.minPen.tipElMin!=null?', tip El. '+f(g.minPen.tipElMin,1):'')+'; controlling tip '+f(g.minPen.controllingTipDepth,1)+' ft'+(g.minPen.tipElControlling!=null?' (El. '+f(g.minPen.tipElControlling,1)+')':'')+'.</div>'; }
    if(s) x+='<div>Structural ('+esc(p.pile.section.designation||'H-pile')+', '+s.axis+' axis): φ<sub>c</sub>P<sub>n</sub> = '+f(s.phiPn,1)+' kip, φ<sub>f</sub>M<sub>n</sub> = '+f(s.phiMn,1)+' kip-ft, φ<sub>v</sub>V<sub>n</sub> = '+f(s.phiVn,1)+' kip.</div>';
    if(fx) x+='<div>Depth to fixity (buckling): L<sub>f</sub> = '+f(fx.Lf,2)+' ft ('+esc(fx.method)+(fx.override?', entered':'')+'; Davisson '+f(fx.Lf_davisson,2)+' ft).</div>';
    if(p.cases.length){ var cr=[['Case (Run all cases)','from','P (kip)','V (kip)','M<sub>max</sub> (kip-ft)','z (ft)','y<sub>0</sub> (in)','θ<sub>0</sub> (rad)','z<sub>fix</sub> (ft)']];
      p.cases.forEach(function(c){ var sr=c.source||{}; cr.push([esc(c.name),esc(sr.kind==='perPile'?sr.caseId:(sr.kind==='group'||sr.kind==='single')?(sr.caseName||''):'own row'),f(c.loads.P,1),f(c.loads.V,2),c.py.ok?f(c.py.Mmax,1):(c.py.noConv?'no conv.':'—'),f(c.py.zMmax,2),f(c.py.y0,3),f(c.py.rot0,5),f(c.py.zFix,2)]); });
      x+='<div style="max-height:30vh;overflow:auto">'+tb(cr)+'</div>'; }
    if(ib){ x+='<div>Integral abutment ('+esc(ib.section)+'): gravity D/C = '+f(ib.tier1.demand,1)+'/'+f(ib.tier1.PuCap,1)+' = '+f(ib.tier1.dcr,3)+(ib.tier2? '; Tier 2: M<sub>uy</sub> = '+f(ib.tier2.Muy,1)+' (nonlinear '+f(ib.tier2.Muy_nl,1)+'), M<sub>ux</sub> = '+f(ib.tier2.Mux,1)+' kip-ft, interaction '+f(ib.tier2.interaction,3) : '; Tier 2 off: no pile-head moment')+'.</div>'; }
    x+='<div id="pxrMsg" style="margin-top:6px;color:#14532d"></div>';
    x+='<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px;border-top:1px solid #ccc;padding-top:8px"><button id="pxrCancel" style="padding:3px 10px;border:1px solid #94a3b8;border-radius:3px">Close</button><button id="pxrExport" style="padding:3px 10px;border:1px solid #94a3b8;border-radius:3px">Export hand-off (JSON)</button><button id="pxrGo" style="padding:3px 10px;border:1px solid #14304a;border-radius:3px;background:#14304a;color:#fff"><b>Send to other tools</b></button></div>';
    var box=document.createElement('div'); box.style.cssText='background:#fff;color:#1a1a1a;border-radius:6px;padding:12px 16px;width:960px;max-width:96vw;max-height:90vh;overflow:auto;font-size:12px;line-height:1.4'; box.innerHTML=x; ov.appendChild(box);
    document.body.appendChild(ov);
    box.querySelector('#pxrCancel').addEventListener('click',close);
    box.querySelector('#pxrExport').addEventListener('click',function(){ var r=BridgeXfer.exportFile(CH,Object.assign({},b.p,{producedAt:new Date().toISOString()})); box.querySelector('#pxrMsg').textContent=r.error? r.error : 'Exported.'; });
    box.querySelector('#pxrGo').addEventListener('click',function(){ var r=BridgeXfer.publish(CH,b.p,'Pile Designer','Pile Designer.html');
      box.querySelector('#pxrMsg').textContent=r.error? 'Could not send: '+r.error : 'Sent '+when(r.payload.producedAt)+' ('+b.nCases+' case(s)'+(b.iab?', integral abutment':'')+'). In the abutment calculator, click "Pull pile results".'; });
    return { overlay:ov, build:b };
  }
  window.PileResultsXfer={ note:note, key:key, build:build, open:open, close:close };
})();
