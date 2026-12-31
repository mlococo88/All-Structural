/* apps/pile-designer/xfer/foundation-loads.js — the foundation-load hand-off, receiver (HANDOFF.md §4.6). */
/* Foundation-load hand-off receiver (HANDOFF.md §4.6, channel foundationLoads; senders: abutment_calculator.html,
   Bridge Substructure Loading.html). Project panel: "Pull from Abutment / SubLoads" (new-data marker) and
   "Import hand-off (JSON)". Nothing is applied on page load. The dialog shows the source, the sender's sign
   convention, every case, and exactly what will change; it applies only on "Import". Two targets, the user's choice:
   - Pile group workspace (default): each case becomes one group load case (groupCases, type strength / extreme /
     service from the case's factored flag and limit state) acting at one load location "Foundation hand-off"
     (loadPoints, z = 0) placed at the reference point (default: the pile-group centroid). The existing rigid-cap
     distribution then gives each pile's load and adds a "Group ▦" row per case to the LRFD case table.
   - Single-pile LRFD case table: each case becomes one row (STL = P, lateral and head moment as chosen), only for
     loads that act on ONE pile.
   Hand-off and group workspace use the same effect-based moment convention (+My moves the resultant toward +x,
   +Mx toward +y; P + down), so only the axes are mapped. Imported rows carry a "_bx" tag; "replace" removes only
   tagged rows. The source is kept in the new optional input field I.foundationSrc (saved with the inputs,
   printed in the report). No calculation changes. Uses BridgeXfer v1 (above).
   ABPX (2026-10-20): payload revision 2 from the abutment calculator (optional blocks; schemaVersion stays 1, an older
   payload imports exactly as before):
   - pileLayout: the group target offers to adopt the abutment's pile layout (I.groupPiles in pile coordinates through the
     same axis mapping, rows / columns, the smallest c/c spacing for the group effects, cap = footing plan and thickness)
     and its H-pile section (pile type, d, b_f, t_f, t_w, F_y, driving condition, cap embedment). The reference point is then
     the adopted centroid, and every imported case is distributed here and compared pile by pile with the abutment's
     reactions (case.pileP);
   - pileDesign: target "per-pile governing loads": per limit state the abutment's largest and smallest pile reaction,
     each a single-pile LRFD row (STL = |P|, lateral = its share √(Vx² + Vy²), head moment 0; p-y head free = pinned);
   - integral: target "integral-abutment mode" (refused before): gravity load per pile, δT, skew, section, orientation,
     owner preset and the eligibility inputs; the pile type can be switched to integral abutment.
   Every input set from the hand-off is listed in I.foundationSrc.fields and marked (amber, "pfx-mk") in its panel while it
   still holds the imported value; imported LRFD rows show a HAND-OFF badge.
   ABPX2 (2026-10-20): integral target sets DC and DW separately (iabDW at iabGammaDW) and η (iabEta); CTDOT → weak axis;
   group effects take the c/c spacing in the lateral-load direction; section adoption sets hpShape (tabulated AISC properties)
   and the drag load hpDR / hpGammaDR (structural check at the neutral plane). */
(function(){
  if(window.PileFoundationXfer) return;
  var CH='foundationLoads', SCHEMA='bridge-foundation-loads', MAXV=1, RID='pileDesigner', BY=['abutment','subloads','retwall'];   // RWPX (2026-11-07): + the Retaining Wall Designer's copy (element.type "wall", revision 2)
  var FORCE={kip:1,kips:1,k:1,lb:0.001,lbf:0.001,lbs:0.001};               /* -> kip */
  var MOMENT={'kip-ft':1,'kip·ft':1,'k-ft':1,'ft-kip':1,'kip-in':1/12,'lb-ft':0.001,'ft-lb':0.001,'lb-in':0.001/12};   /* -> kip-ft */
  var AX=['+x','-x','+y','-y'], AXL={'+x':'+x of the hand-off','-x':'−x of the hand-off','+y':'+y of the hand-off','-y':'−y of the hand-off'};
  var PT_NAME='Foundation hand-off';
  function isNum(v){ return typeof v==='number' && isFinite(v); }
  function f2(v,d){ return isNum(v) ? (Math.abs(v)<1e-12?0:v).toFixed(d==null?2:d) : '—'; }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  function h(tag,css,html){ var e=document.createElement(tag); if(css) e.style.cssText=css; if(html!==undefined) e.innerHTML=html; return e; }
  function when(iso){ var d=new Date(iso); if(isNaN(d)) return String(iso||'?');
    function p(n){ return (n<10?'0':'')+n; }
    return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+' '+p(d.getHours())+':'+p(d.getMinutes()); }
  function projName(p){ return (p.project && typeof p.project==='object') ? (p.project.name||'') : String(p.project||''); }
  function r6(v){ return Math.round(v*1e6)/1e6; }
  function short(p){ return /abut/i.test(p.producer||'')?'Abut':/substructure|subloads/i.test(p.producer||'')?'SubLoads':(p.producer||'Hand-off'); }

  /* ---- validate and convert to kip / kip-ft (same check as Spread Footing's receiver) ---- */
  function check(p){
    var out={err:[],warn:[],cases:[]};
    var e=BridgeXfer.validate(p,SCHEMA,MAXV); if(e){ out.err.push(e); return out; }
    var u=p.units||{}, kf=FORCE[u.force], km=MOMENT[u.moment];
    if(!kf){ out.err.push('Unknown force unit "'+(u.force||'')+'". Accepted: kip, or lb (converted ÷ 1000).'); return out; }
    if(!km){ out.err.push('Unknown moment unit "'+(u.moment||'')+'". Accepted: kip-ft, kip-in, lb-ft, lb-in.'); return out; }
    if(u.length!==undefined && u.length!=='ft'){ out.err.push('Unknown length unit "'+u.length+'". Accepted: ft.'); return out; }
    if(kf!==1) out.warn.push('Forces converted from '+u.force+' to kip (× '+kf+').');
    if(km!==1) out.warn.push('Moments converted from '+u.moment+' to kip-ft (× '+km+').');
    if(!Array.isArray(p.cases) || !p.cases.length){ out.err.push('The payload has no load cases.'); return out; }
    p.cases.forEach(function(c,i){
      var nm=(c && c.name) ? String(c.name) : 'case '+(i+1);
      if(!c || typeof c!=='object'){ out.err.push('Case '+(i+1)+' is not an object.'); return; }
      if(typeof c.factored!=='boolean'){ out.err.push(nm+': "factored" must be true or false.'); return; }
      var v={}, bad=[];
      ['P','Vx','Vy','Mx','My'].forEach(function(k){ if(!isNum(c[k])) bad.push(k+' = '+JSON.stringify(c[k])); else v[k]=c[k]*(k[0]==='M'?km:kf); });
      if(bad.length){ out.err.push(nm+': not a finite number: '+bad.join(', ')+'.'); return; }
      out.cases.push({i:i,name:nm,limitState:String(c.limitState||''),factored:c.factored,governs:c.governs||'',combination:c.combination||'',P:v.P,Vx:v.Vx,Vy:v.Vy,Mx:v.Mx,My:v.My,
        pileP:(Array.isArray(c.pileP) && c.pileP.every(isNum) && kf===1)? c.pileP : null});   // ABPX: the sender's pile reactions (kip), for the per-pile check
    });
    if(out.err.length) return out;
    /* ABPX (payload revision 2, additive; HANDOFF.md §4.6): pile layout, per-pile governing loads, integral-abutment data */
    out.rev=isNum(p.revision)? p.revision : 1;
    out.lay=checkLayout(p.pileLayout,out.warn);
    out.pd=checkPileDesign(p.pileDesign,out.warn);
    out.iab=checkIntegral(p.integral,out.warn);
    /* AXI (2026-10-21): a payload from an integral abutment (element.type "integralAbutment", or element.abutmentType "integral")
       carries per-pile loads of the integral design, not footing / pile-cap resultants: only the integral-abutment target applies */
    var el=p.element||{}; out.intSrc=el.type==='integralAbutment' || el.abutmentType==='integral';
    if(out.intSrc && !out.iab) out.warn.push('This hand-off is from an integral abutment but carries no usable integral-abutment data: nothing can be imported.');
    return out;
  }
  function mapAxes(c,ax){
    function comp(a){ var s=a.charAt(0)==='-'?-1:1, k=a.charAt(1); return {V:s*(k==='x'?c.Vx:c.Vy), M:s*(k==='x'?c.My:c.Mx)}; }
    var X=comp(ax.x), Y=comp(ax.y);
    return {P:c.P, Vx:X.V, Vy:Y.V, Mx:Y.M, My:X.M};
  }
  function caseType(c){ return !c.factored ? 'service' : (/extreme/i.test(c.limitState) ? 'extreme' : 'strength'); }
  function candidates(){
    var keys=BY.map(function(b){ return BridgeXfer.NS+CH+'.by.'+b; }).concat([BridgeXfer.NS+CH]), seen={}, out=[];
    keys.forEach(function(k){ var raw=null; try{ raw=localStorage.getItem(k); }catch(e){}
      if(!raw) return; var p; try{ p=JSON.parse(raw); }catch(e){ return; }
      if(BridgeXfer.validate(p,SCHEMA,MAXV)) return;
      var id=(p.producer||'')+'|'+(p.producedAt||''); if(seen[id]) return; seen[id]=1; out.push(p); });
    out.sort(function(a,b){ return String(b.producedAt||'').localeCompare(String(a.producedAt||'')); });
    return out;
  }
  /* pile-group centroid of the current layout (read-only use of the app's own computeCapDist) */
  function centroid(I){
    try{ var w=(typeof pileWidth==='function')?pileWidth(I):0;
      var g={nRows:I.groupNrows,nCols:I.groupNcols,s_in:(typeof groupWsSpacing==='function')?groupWsSpacing(I):(I.groupSpacingIn&&I.groupSpacingIn>0?I.groupSpacingIn:(I.groupSpacingDia||3)*w)}; /* F31: H-pile x B */
      var cd=computeCapDist(Object.assign({},I,{capIncludeWeight:false,stemEnable:false}),g,[]); return {x:r6(cd.cx),y:r6(cd.cy),n:cd.n}; }
    catch(e){ return {x:0,y:0,n:0}; }
  }
  function tagged(o){ return !!(o && o._bx && o._bx.ch===CH); }
  /* ABPX (2026-10-20): optional blocks of payload revision 2 (abutment calculator; HANDOFF.md §4.6). Each is checked on its
     own; a block that fails is dropped with a warning and the load cases still import as before. */
  function pos(v){ return isNum(v) && v>0; }
  function checkLayout(L,warn){
    if(L===undefined || L===null) return null;
    function bad(m){ warn.push('Pile layout not usable ('+m+'); only the load cases can be imported.'); return null; }
    if(typeof L!=='object' || !Array.isArray(L.piles) || !L.piles.length) return bad('no pile list');
    var u=L.units||{};
    if(u.coordinates!==undefined && u.coordinates!=='ft') return bad('coordinates in "'+u.coordinates+'", expected ft');
    var act=[], i, q;
    for(i=0;i<L.piles.length;i++){ q=L.piles[i];
      if(!q || !isNum(q.x) || !isNum(q.y)) return bad('pile '+(i+1)+' has no finite x, y');
      if(q.active!==false) act.push({no:isNum(q.no)?q.no:i+1, x:q.x, y:q.y}); }
    if(!act.length) return bad('no active pile');
    var c=L.cap||{}, ce=c.centre||{}, s=(L.section && typeof L.section==='object')? L.section : {};
    var secOk=s.shape==='hp' && pos(s.d) && pos(s.bf) && pos(s.tf) && pos(s.tw) && pos(s.Fy) && (u.section===undefined || u.section==='in');
    if(L.vertical===false || L.batter) warn.push('The sender models battered piles; this tool\'s rigid-cap distribution takes every pile as vertical.');
    return {act:act, n:act.length, all:L.piles.length, cap:{B:pos(c.widthX)?c.widthX:null, L:pos(c.lengthY)?c.lengthY:null, t:pos(c.thickness)?c.thickness:null, x:isNum(ce.x)?ce.x:0, y:isNum(ce.y)?ce.y:0},
      sec:s, secOk:secOk, embed:(isNum(L.embedment) && L.embedment>=0 && (u.embedment===undefined || u.embedment==='in'))? L.embedment : null,
      head:L.head||'', dist:L.distribution||'', nRows:L.nRows, nCols:L.nCols};
  }
  function checkPileDesign(D,warn){
    if(D===undefined || D===null) return null;
    if(typeof D!=='object' || !Array.isArray(D.cases) || !D.cases.length){ warn.push('Per-pile governing loads not usable (no cases).'); return null; }
    var u=D.units||{}; if(u.force!==undefined && u.force!=='kip'){ warn.push('Per-pile governing loads not usable (force in "'+u.force+'", expected kip).'); return null; }
    var out=[];
    D.cases.forEach(function(c,i){
      if(!c || typeof c!=='object' || typeof c.factored!=='boolean' || !isNum(c.P) || !isNum(c.Vx) || !isNum(c.Vy)){ warn.push('Per-pile governing load '+(i+1)+' skipped (P, Vx, Vy or factored missing).'); return; }
      out.push({i:i, id:String(c.id||i), limitState:String(c.limitState||''), factored:c.factored, role:String(c.role||''), pile:c.pile, x:c.x, y:c.y,
        P:c.P, Vx:c.Vx, Vy:c.Vy, V:Math.hypot(c.Vx,c.Vy), head:String(c.head||D.head&&D.head.condition||''), combination:String(c.combination||'')}); });
    return out.length? {cases:out, share:String(D.lateralShare||''), head:D.head||{}, DR:isNum(D.DR)?D.DR:0} : null;
  }
  var PRESETS={ massdot:{iabOrient:'biaxial', iabThetaWeak:1.75, iabThetaStrong:1.0, iabTier1Applicable:true}, ctdot:{iabOrient:'weak', iabThetaWeak:1.0, iabThetaStrong:1.0, iabTier1Applicable:false} };
  function checkIntegral(G,warn){
    if(G===undefined || G===null) return null;
    if(typeof G!=='object'){ warn.push('Integral-abutment data not usable.'); return null; }
    var u=G.units||{}, g=G.gravity||{}, t=G.thermal||{};
    if((u.force!==undefined && u.force!=='kip') || (u.length!==undefined && u.length!=='ft') || (u.movement!==undefined && u.movement!=='in')){ warn.push('Integral-abutment data not usable (units must be kip, ft, in).'); return null; }
    if(!isNum(g.DL) || g.DL<0 || !isNum(g.LL) || g.LL<0){ warn.push('Integral-abutment data not usable (no valid gravity load per pile).'); return null; }
    return G;
  }
  /* the abutment's layout in this tool's pile coordinates (pile +x = hand-off o.ax.x, +y = o.ax.y), with its centroid */
  function mapPt(x,y,ax){ function c(a){ var s=a.charAt(0)==='-'?-1:1; return s*(a.charAt(1)==='x'?x:y); } return {x:r6(c(ax.x)), y:r6(c(ax.y))}; }
  function adoptedLayout(lay,ax){
    var piles=lay.act.map(function(q){ var m=mapPt(q.x,q.y,ax); return {x:m.x, y:m.y}; }), n=piles.length;
    var cx=r6(piles.reduce(function(a,q){ return a+q.x; },0)/n), cy=r6(piles.reduce(function(a,q){ return a+q.y; },0)/n);
    function uniq(k){ var v=[]; piles.forEach(function(q){ if(!v.some(function(w){ return Math.abs(w-q[k])<1e-6; })) v.push(q[k]); }); return v.sort(function(a,b){ return a-b; }); }
    var xs=uniq('x'), ys=uniq('y'), gaps=[];
    function minGap(v){ var m=0; for(var i=1;i<v.length;i++){ var g=v[i]-v[i-1]; if(!m || g<m) m=g; } return m; }
    [xs,ys].forEach(function(v){ for(var i=1;i<v.length;i++) gaps.push(v[i]-v[i-1]); });
    var smin=gaps.length? Math.min.apply(null,gaps) : 0, sX=minGap(xs), sY=minGap(ys);   // ABPX2: spacing along x (between x-lines) and along y
    var swap=ax.x.charAt(1)!=='x', cc=mapPt(lay.cap.x,lay.cap.y,ax);
    return {piles:piles, n:n, cx:cx, cy:cy, nCols:xs.length, nRows:ys.length, sMin:smin, sX:sX, sY:sY,
      capL:swap?lay.cap.L:lay.cap.B, capW:swap?lay.cap.B:lay.cap.L, capT:lay.cap.t, capCx:cc.x, capCy:cc.y};
  }
  function defaults(chk,I){
    var c=centroid(I), lay=chk.lay;
    var o={target:chk.iab?'iab':'group', sel:chk.cases.map(function(){ return true; }), ax:{x:'+x',y:'+y'}, px:c.x, py:c.y, mode:'replace',
      groupOn:true, wtOff:true, lat:'res', mom:'zero', single:false,
      adopt:!!lay, adoptSec:!!(lay && lay.secOk),
      pdSel:chk.pd? chk.pd.cases.map(function(q){ return q.role!=='minimum'; }) : [], headFree:true,
      iabSwitch:I.pileType!=='iab', iabPreset:!!(chk.iab && PRESETS[chk.iab.preset])};
    if(lay){ var a=adoptedLayout(lay,o.ax); o.px=a.cx; o.py=a.cy; }
    return o;
  }
  function sameVal(a,b){ return JSON.stringify(a)===JSON.stringify(b); }
  /* section adoption (group and per-pile targets): the abutment's HP section into this tool's driven H-pile inputs */
  /* ABPX2: the abutment's drag load per pile and γDR (structural strength) into the H-pile drag-load inputs */
  function planDrag(r,chk,I){
    var D=chk.pd, DR=D && isNum(D.DR) && D.DR>0 ? D.DR : 0, gDR=D && pos(D.gDR) ? D.gDR : 1.10;
    if(!(DR>0) && !(I.hpDR>0)) return;
    var set=function(k,v,lbl,u){ if(!sameVal(I[k],v)){ r.patch[k]=v; r.changes.push(lbl+': '+(I[k]===undefined?'—':I[k])+' → '+v+(u?' '+u:'')); } r.fields[k]=v; };
    set('hpDR',DR,'Drag load DR per pile','kip'); if(DR>0) set('hpGammaDR',gDR,'γDR (structural strength)');
    if(DR>0) r.warn.push('Drag load DR = '+f2(DR,1)+' kip per pile: checked at the neutral plane, φc·P_o ≥ STL + '+f2(gDR,2)+'·DR (H-pile; not in Extreme Event cases); the geotechnical checks use STL (γDR = 0.00).');
  }
  function planSection(r,lay,o,I){
    if(!lay || !o.adoptSec) return;
    if(!lay.secOk){ r.warn.push('The abutment\'s pile ('+(lay.sec.designation||lay.sec.shape||'?')+') is not an H-pile with d, b_f, t_f, t_w and F_y: its section is not adopted.'); return; }
    var s=lay.sec, set=function(k,v,lbl,u){ if(!sameVal(I[k],v)){ r.patch[k]=v; r.changes.push(lbl+': '+(I[k]===undefined?'—':I[k])+' → '+v+(u?' '+u:'')); } r.fields[k]=v; };
    set('pileType','hpile','Pile type');
    set('hpD',s.d,'H-pile depth d','in'); set('hpBf',s.bf,'Flange width b_f','in'); set('hpTf',s.tf,'Flange thickness t_f','in'); set('hpTw',s.tw,'Web thickness t_w','in'); set('hpFy',s.Fy,'Yield F_y','ksi');
    var tab=hpAiscRow(s.designation,s.d,s.bf,s.tf,s.tw); if(tab) set('hpShape',s.designation,'Rolled section (AISC tabulated A = '+tab[0]+' in², I, S, Z, r)');   // ABPX2
    if(s.drive==='good' || s.drive==='severe'){ set('hpDriveCond',s.drive,'Driving condition'); set('hpPhiC',s.drive==='severe'?0.50:0.60,'φc axial'); }
    if(lay.embed!==null) set('hpCapEmbed',lay.embed,'Cap embedment','in');
    // PXR2 (2026-10-20): the abutment's H-pile orientation (pileLayout.section.orient; "weak" = web parallel to the abutment, i.e. along
    // hand-off y, so the longitudinal load along hand-off x bends the weak axis; "strong" = web along hand-off x). Bending axis = the
    // axis the longitudinal load bends; for the group target also the web direction on the plan (the pile axis mapped to that
    // hand-off axis), so each Group row direction is solved about its own axis (F39). Absent (older payload): unchanged.
    if(s.orient==='weak' || s.orient==='strong'){
      set('hpAxis',s.orient,'Bending axis (the abutment: web '+(s.orient==='weak'?'parallel':'normal')+' to the abutment, the longitudinal load bends the '+s.orient+' axis)');
      if(o.target==='group'){ var webH=s.orient==='weak'?'y':'x', wd=o.ax.x.charAt(1)===webH?'x':'y'; set('hpGroupWebDir',wd,'H-pile web parallel to pile '+wd+' (the abutment\'s orientation)'); } }
    if(!tab) r.warn.push('Section '+(s.designation||'')+' is not in this tool\'s AISC HP table at these dimensions: its properties are computed from three rectangles (no fillets; tabulated A = '+(isNum(s.A)?s.A:'?')+' in²).');
  }
  /* ---- plan: exactly what will change. Pure: reads I, returns the patch. ---- */
  function plan(p,chk,o,I){
    var r={err:[],warn:[],changes:[],patch:{},rows:[],fields:{}};
    if(I.pileType==='iab' && o.target!=='iab') r.err.push('Integral-abutment mode takes the unfactored gravity load per pile (MassDOT simplified method), not foundation load cases. '+(chk.iab?'Pick the target "Integral-abutment mode".':'This hand-off has no integral-abutment data (abutment type not Integral, or an older payload). Switch the pile type to micropile or H-pile to import the cases.'));
    if(o.target==='iab' && !chk.iab) r.err.push('This hand-off has no integral-abutment data.');
    if(chk.intSrc && o.target!=='iab') r.err.push('This hand-off is from an integral abutment: its cases are per-pile axial loads of the integral design (no footing or pile cap resultant; the lateral demand is the imposed thermal movement). Pick the target "Integral-abutment mode".');   // AXI
    if(o.target==='perpile' && !chk.pd) r.err.push('This hand-off has no per-pile governing loads.');
    if(o.ax.x.charAt(1)===o.ax.y.charAt(1)) r.err.push('Map pile x and y to different hand-off axes.');
    var picked=chk.cases.filter(function(c,j){ return o.sel[j]; });
    if((o.target==='group' || o.target==='single') && !picked.length) r.err.push('Tick at least one case.');
    var pdPicked=chk.pd? chk.pd.cases.filter(function(c,j){ return o.pdSel[j]; }) : [];
    if(o.target==='perpile' && !pdPicked.length) r.err.push('Tick at least one per-pile load.');
    if(o.target==='single' && !o.single) r.err.push('Single-pile target: tick the box to confirm these loads act on one pile. A footing or pile-cap resultant must go to the pile group workspace.');
    var lay=(o.target==='group' && o.adopt)? chk.lay : null, al=lay? adoptedLayout(lay,o.ax) : null;
    if(al){ o.px=al.cx; o.py=al.cy; }
    if(o.target==='group' && (!isNum(o.px) || !isNum(o.py))) r.err.push('Enter the reference-point location (x, y) in pile coordinates.');
    if(r.err.length) return r;
    var src={ch:CH,producer:p.producer||'',producedAt:p.producedAt||''}, sh=short(p);
    if(o.target==='iab') return planIab(p,chk,o,I,r);
    if(o.target==='group'){
      var pts=deriveLoadPoints(I).map(function(x){ return Object.assign({},x); }), gcs=deriveGroupCases(I).map(function(x){ return Object.assign({},x); });
      var pt=pts.filter(tagged)[0], nextPt=pts.reduce(function(m,x){ return Math.max(m,x.id||0); },0)+1;
      if(pt && o.mode==='replace'){ if(pt.x!==o.px||pt.y!==o.py||pt.z!==0) r.changes.push('Load location "'+pt.name+'": (x, y, z) = ('+f2(pt.x)+', '+f2(pt.y)+', '+f2(pt.z||0)+') → ('+f2(o.px)+', '+f2(o.py)+', 0) ft'); pt.x=o.px; pt.y=o.py; pt.z=0; pt.atStemTop=false; pt._bx=src; }
      else { pt={id:nextPt,name:PT_NAME,x:o.px,y:o.py,z:0,_bx:src}; pts.push(pt); r.changes.push('New load location "'+PT_NAME+'" #'+pt.id+' at (x, y, z) = ('+f2(o.px)+', '+f2(o.py)+', 0) ft'); }
      var keep=gcs, removed=[];
      if(o.mode==='replace'){ keep=gcs.filter(function(c){ if(tagged(c)){ removed.push(c.name); return false; } return true; }); }
      if(removed.length) r.changes.push('Remove '+removed.length+' previously imported group case(s): '+removed.join('; '));
      var nextId=gcs.reduce(function(m,c){ return Math.max(m,c.id||0); },0)+1, add=[];
      picked.forEach(function(c){ var m=mapAxes(c,o.ax), mags={}; mags[pt.id]={P:r6(m.P),Vx:r6(m.Vx),Vy:r6(m.Vy),Mx:r6(m.Mx),My:r6(m.My)};
        var g={id:nextId++,name:sh+': '+c.name,type:caseType(c),mags:mags,_bx:Object.assign({case:c.name},src)}; add.push(g);
        r.rows.push({name:g.name,type:g.type,P:m.P,Vx:m.Vx,Vy:m.Vy,Mx:m.Mx,My:m.My,_c:c,_g:g}); });
      r.changes.push('Add '+add.length+' group load case(s) at "'+pt.name+'" (table below)');
      var others=keep.filter(function(c){ return !tagged(c) && !caseIsZero(c); });
      if(others.length) r.warn.push('The group workspace keeps '+others.length+' other non-zero case(s) ('+others.map(function(c){ return c.name; }).join('; ')+'); they also become Group ▦ rows in the LRFD table.');
      r.patch.loadPoints=pts; r.patch.groupCases=keep.concat(add);
      if(al){   // ABPX: adopt the abutment's pile layout and cap
        var fset=function(k,v,lbl,u){ if(!sameVal(I[k],v)){ r.patch[k]=v; r.changes.push(lbl+(typeof v==='object'?'':': '+(I[k]===undefined||I[k]===null?'—':I[k])+' → '+v+(u?' '+u:''))); } r.fields[k]=v; };
        var oldN=Array.isArray(I.groupPiles)&&I.groupPiles.length? I.groupPiles.length+' listed piles' : (I.groupNrows+' × '+I.groupNcols+' grid');
        fset('groupPiles',al.piles,'Pile layout: '+oldN+' → the abutment\'s '+al.n+' active piles (coordinates from the hand-off, mapped to pile x, y; origin at the footing centre)');
        fset('groupNrows',al.nRows,'Rows (along y)'); fset('groupNcols',al.nCols,'Columns (along x)');
        // ABPX2: group effects (p-multipliers by row in the load direction, AASHTO LRFD 10th Ed. 10.7.2.4) use the c/c spacing
        // in the direction of the lateral load: the axis with the larger total |V| of the imported cases (pile x / y)
        var sVx=add.reduce(function(a,g){ var m=g.mags[pt.id]; return a+Math.abs(m.Vx); },0), sVy=add.reduce(function(a,g){ var m=g.mags[pt.id]; return a+Math.abs(m.Vy); },0);
        var dirX=sVx>=sVy, sDir=dirX? (al.sX||al.sY) : (al.sY||al.sX);
        if(sDir>0) fset('groupSpacingIn',r6(sDir*12),'c/c spacing for the group effects: along '+(dirX?'x':'y')+', the direction of the lateral load (Σ|Vx| = '+f2(sVx,0)+', Σ|Vy| = '+f2(sVy,0)+' kip over the imported cases)','in');
        if(al.sX>0 && al.sY>0 && Math.abs(al.sX-al.sY)>1e-6) r.warn.push('Group effects use one c/c spacing: '+f2(sDir*12,1)+' in, along '+(dirX?'x':'y')+' (the lateral load). The spacing along '+(dirX?'y':'x')+' is '+f2((dirX?al.sY:al.sX)*12,1)+' in; a case loading mainly along '+(dirX?'y':'x')+' uses '+f2(sDir*12,1)+' in too ('+((dirX?al.sY:al.sX)>sDir?'conservative':'unconservative: check it')+').');
        if(al.capL) fset('capL',al.capL,'Cap length L (x)','ft'); if(al.capW) fset('capW',al.capW,'Cap width W (y)','ft'); if(al.capT) fset('capThk',al.capT,'Cap thickness','ft');
        fset('capCx',al.capCx,'Cap centroid x','ft'); fset('capCy',al.capCy,'Cap centroid y','ft');
        r.layout={n:al.n, cx:al.cx, cy:al.cy};
        planSection(r,chk.lay,o,I); if(o.adoptSec && chk.lay.secOk) planDrag(r,chk,I);
      }
      if(!I.groupEnable){ if(o.groupOn){ r.patch.groupEnable=true; r.changes.push('"Apply pile group to the design": off → on'); } else r.warn.push('"Apply pile group to the design" is off: the imported group cases are stored but not used until you turn it on (Pile Group Workspace).'); }
      var inc=p.includes||{};
      if(inc.footingWeight && (I.capIncludeWeight || I.stemEnable)){
        if(o.wtOff){ if(I.capIncludeWeight){ r.patch.capIncludeWeight=false; r.changes.push('Cap self-weight + soil surcharge: on → off (the hand-off already includes the footing weight and soil)'); }
          if(I.stemEnable){ r.patch.stemEnable=false; r.changes.push('Stem wall self-weight: on → off (the hand-off already includes the wall)'); } }
        else r.warn.push('The hand-off includes the footing/cap weight and the soil, and this tool also adds its cap'+(I.stemEnable?' and stem':'')+' self-weight: they are counted twice.');
      } else if(!inc.footingWeight && I.capIncludeWeight===false) r.warn.push('The hand-off does not include the footing/cap weight ('+(p.location||'')+'). Turn on the cap self-weight in the Pile Group Workspace if the cap is not otherwise counted.');
      var pnt=p.reference&&p.reference.point;
      if(al) r.warn.push('Reference point = the centroid of the adopted layout ('+f2(al.cx)+', '+f2(al.cy)+') ft, the sender\'s pile-group centroid.');
      else if(pnt!=='pileGroupCentroid') r.warn.push('The hand-off moments are about the '+(pnt==='footingCentre'?'footing centre':pnt==='unitCentre'?'unit centre':'sender\'s reference point')+'. The location (x, y) above must be that point in pile coordinates; the default is the pile-group centroid ('+f2(centroid(I).x)+', '+f2(centroid(I).y)+'), i.e. it assumes the group is centred on it.');
      r.warn.push('z = 0: the moments are taken as given at the pile heads (the hand-off level, '+(p.location||'')+'); no V·z is added.');
      if(al) checkPerPile(r,I,pts,add);
    } else if(o.target==='single'){
      var base=(Array.isArray(I.loadCases)&&I.loadCases.length)? I.loadCases.filter(function(c){ return c && !(typeof c.name==='string' && c.name.indexOf('Group ▦')===0); }) : [{name:'Case 1 — Strength',type:'strength',STL:I.STL,Plat:I.Plat,Mhead:I.pyMhead||0}];
      var kept=base, gone=[];
      if(o.mode==='replace') kept=base.filter(function(c){ if(tagged(c)){ gone.push(c.name); return false; } return true; });
      if(gone.length) r.changes.push('Remove '+gone.length+' previously imported LRFD case(s): '+gone.join('; '));
      var rows=[];
      picked.forEach(function(c){ var m=mapAxes(c,o.ax), V, M;
        if(o.lat==='x'){ V=m.Vx; M=m.My; } else if(o.lat==='y'){ V=m.Vy; M=m.Mx; } else { V=Math.hypot(m.Vx,m.Vy); M=Math.hypot(m.Mx,m.My); }
        var t=caseType(c); if(c.P<0) t='tension';
        var row={name:sh+': '+c.name,type:t,STL:r6(Math.abs(c.P)),Plat:r6(Math.abs(V)),Mhead:o.mom==='same'?r6(Math.abs(M)):0,_bx:Object.assign({case:c.name},src)};
        rows.push(row); r.rows.push({name:row.name,type:row.type,P:row.STL,V:row.Plat,M:row.Mhead}); });
      r.changes.push('Add '+rows.length+' LRFD load case row(s) (table below)');
      r.patch.loadCases=kept.concat(rows);
      if(picked.some(function(c){ return c.P<0; })) r.warn.push('Cases with net uplift (P < 0) become "tension" rows with STL = |P|.');
      r.warn.push('Lateral = '+(o.lat==='res'?'√(Vx² + Vy²)':'V'+o.lat)+'; head moment = '+(o.mom==='same'?(o.lat==='res'?'√(Mx² + My²)':'|M| in the same plane')+', entered as positive (same sense as the lateral load)':'0 (not imported)')+'.');
      if(I.groupEnable) r.warn.push('The pile group is applied: the group workspace still adds its own Group ▦ rows.');
    } else {   // ABPX: per-pile governing loads into the single-pile LRFD case table
      var base2=(Array.isArray(I.loadCases)&&I.loadCases.length)? I.loadCases.filter(function(c){ return c && !(typeof c.name==='string' && c.name.indexOf('Group ▦')===0); }) : [{name:'Case 1 — Strength',type:'strength',STL:I.STL,Plat:I.Plat,Mhead:I.pyMhead||0}];
      var kept2=base2, gone2=[];
      if(o.mode==='replace') kept2=base2.filter(function(c){ if(tagged(c)){ gone2.push(c.name); return false; } return true; });
      if(gone2.length) r.changes.push('Remove '+gone2.length+' previously imported LRFD case(s): '+gone2.join('; '));
      var rows2=[];
      pdPicked.forEach(function(c){ var t=!c.factored?'service':(/extreme/i.test(c.limitState)?'extreme':'strength'); if(c.P<0) t='tension';
        var nm=sh+': '+c.limitState+' — pile '+(c.pile!=null?c.pile:'?')+' ('+(c.role==='compression'?'max compression':c.role==='uplift'?'uplift':'min reaction')+')';
        var row={name:nm,type:t,STL:r6(Math.abs(c.P)),Plat:r6(c.V),Mhead:0,_bx:{ch:CH,producer:p.producer||'',producedAt:p.producedAt||'',case:c.id,perPile:true}};
        rows2.push(row); r.rows.push({name:row.name,type:row.type,P:row.STL,V:row.Plat,M:0,Vx:c.Vx,Vy:c.Vy}); });
      r.changes.push('Add '+rows2.length+' LRFD load case row(s), one pile each (table below)');
      r.patch.loadCases=kept2.concat(rows2);
      if(o.headFree){ if(I.solverHead!=='free'){ r.patch.solverHead='free'; r.changes.push('p-y head condition: '+I.solverHead+' → free (pinned head, as the abutment\'s distribution assumes)'); } r.fields.solverHead='free'; }
      else r.warn.push('The abutment\'s distribution assumes pinned pile heads (no head moment); the p-y head condition here stays '+(I.solverHead||'free')+'.'+(I.solverHead==='fixed'?' The fixed-head pile moments are then added to the overturning here, so the pile loads differ from the abutment\'s.':''));
      planSection(r,chk.lay,o,I); planDrag(r,chk,I);
      r.warn.push('Lateral = this pile\'s share of the horizontal load, √(Vx² + Vy²)/n ('+(chk.pd.share||'equal share')+'); head moment 0. The lateral (p-y) analysis is done here with these loads.');
      if(pdPicked.some(function(c){ return c.P<0; })) r.warn.push('Piles in uplift become "tension" rows with STL = |P|.');
      if(chk.pd.DR>0) r.warn.push('The rows carry STL = |P| without the drag load; DR is applied in the structural check at the neutral plane (above).');
      if(I.groupEnable) r.warn.push('The pile group is applied: the group workspace still adds its own Group ▦ rows.');
    }
    if(o.target!=='perpile'){ var nf=picked.filter(function(c){ return !c.factored; }).length;
      if(nf) r.warn.push(nf+' service case(s) (factored:false) are imported as type "service" (deflection check only).'); }
    else { var nf2=pdPicked.filter(function(c){ return !c.factored; }).length; if(nf2) r.warn.push(nf2+' service row(s) (factored:false) are imported as type "service" (deflection check only).'); }
    srcPatch(r,p,o,o.target==='perpile'? pdPicked.map(function(c){ return c.limitState+' — pile '+c.pile+' ('+c.role+')'; }) : picked.map(function(c){ return c.name; }));
    return r;
  }
  function srcPatch(r,p,o,names){
    r.patch.foundationSrc={producer:p.producer||'',producerFile:p.producerFile||'',producedAt:p.producedAt||'',project:p.project||'',
      element:p.element||null,location:p.location||'',target:o.target,cases:names,
      axes:{x:o.ax.x,y:o.ax.y},point:o.target==='group'?{x:o.px,y:o.py,z:0}:null,lateral:o.target==='single'?o.lat:null,moment:o.target==='single'?o.mom:null,mode:o.mode,
      notes:(p.notes||[]).slice(0,20)};
    if(p.revision) r.patch.foundationSrc.revision=p.revision;
    if(typeof p.contentHash==='string' && p.contentHash) r.patch.foundationSrc.contentHash=p.contentHash;   // PXR (2026-10-20): echoed on the pileResults hand-off (stale check in the sender)
    if(r.layout) r.patch.foundationSrc.layout=r.layout;
    if(Object.keys(r.fields).length) r.patch.foundationSrc.fields=r.fields;   // ABPX: inputs set from the hand-off (marked in the UI while unchanged)
  }
  /* ABPX: with the layout adopted, distribute each imported case with this tool's own rigid-cap distribution (computeCapDist)
     and compare each pile with the reaction the sender computed (case.pileP, same pile order). */
  function checkPerPile(r,I,pts,add){
    try{
      var Ip=Object.assign({},I,r.patch), grp={nRows:Ip.groupNrows,nCols:Ip.groupNcols,s_in:groupWsSpacing(Ip)}, worst=0, n=0, bad=[];
      add.forEach(function(g){ var c=r.rows.filter(function(q){ return q._g===g; })[0]; c=c&&c._c; var src=c? c.pileP : null;
        if(!Array.isArray(src)) return;
        var cd=computeCapDist(Ip,grp,caseLoadList(pts,g,stemTopZ(Ip),true));
        if(!cd || !cd.piles || cd.piles.length!==src.length){ bad.push(g.name+': pile count differs'); return; }
        var d=0; cd.piles.forEach(function(q,i){ d=Math.max(d,Math.abs(q.axial-src[i])); }); worst=Math.max(worst,d); n++;
        if(d>0.01) bad.push(g.name+': up to '+f2(d,3)+' kip'); });
      if(!n && !bad.length) return;
      r.perPile={n:n, worst:worst, bad:bad};
      if(bad.length) r.warn.push('Per-pile check: this tool\'s distribution differs from the abutment\'s pile reactions for '+bad.length+' case(s) ('+bad.slice(0,4).join('; ')+(bad.length>4?'; …':'')+'). Causes: this tool\'s own cap / stem weight left on, an abutment payload sent before 2026-10-20 (no product term Σx\'y\' there for an unsymmetrical layout), or a different reference point.');
      else r.changes.push('Per-pile check: for all '+n+' case(s), every pile\'s reaction from this tool\'s rigid-cap distribution equals the abutment\'s to within '+f2(worst,4)+' kip');
    }catch(e){ r.warn.push('Per-pile check not run: '+e.message); }
  }
  /* ABPX: integral-abutment target: the IAB inputs this tool has, from the abutment's Tab 10 */
  function planIab(p,chk,o,I,r){
    var G=chk.iab, g=G.gravity||{}, t=G.thermal||{}, f=r.fields;
    function set(k,v,lbl,u){ if(v===undefined || v===null || (typeof v==='number' && !isFinite(v))) return; if(!sameVal(I[k],v)){ r.patch[k]=v; r.changes.push(lbl+': '+(I[k]===undefined||I[k]===null||I[k]===''?'—':String(I[k]))+' → '+v+(u?' '+u:'')); } f[k]=v; r.rows.push({field:lbl, now:I[k], val:v, u:u||''}); }
    if(I.pileType!=='iab'){ if(o.iabSwitch) set('pileType','iab','Pile type'); else r.warn.push('Pile type stays '+I.pileType+': the integral-abutment inputs are stored but not used until you switch to "Integral Abutment".'); }
    if(G.section==='HP10X57' || G.section==='HP12X84') set('iabSection',G.section,'Pile section');
    else r.warn.push('Pile section '+(G.section||'?')+': this mode has only HP10×57 and HP12×84 (MassDOT tables); the section is not changed.');
    if(isNum(G.Fy) && Math.abs(G.Fy-50)>1e-9) r.warn.push('The abutment uses F_y = '+G.Fy+' ksi; this mode is for Grade 50 only.');
    if(isNum(G.soilType) && G.soilType>=1 && G.soilType<=6) set('iabSoilType',Math.round(G.soilType),'MassDOT soil type');
    if(isNum(G.skew)) set('iabSkew',Math.abs(G.skew),'Skew','°');
    // ABPX2: DC and DW separately (DW at γDW) and η, when the sender gives them; an older payload: DL = DC + DW as before
    var sepDW=isNum(g.DC) && isNum(g.DW) && g.DC>=0 && g.DW>=0;
    if(sepDW){ set('iabDL',r6(g.DC),'Dead load per pile DC (unfactored)','kip'); set('iabDW',r6(g.DW),'DW per pile (unfactored)','kip'); }
    else set('iabDL',r6(g.DL),'Dead load per pile DL (unfactored)','kip');
    set('iabLL',r6(g.LL),'Live load per pile LL (unfactored)','kip');
    if(pos(g.gDC)) set('iabGammaDC',g.gDC,'γDC'); if(pos(g.gLL)) set('iabGammaLL',g.gLL,'γLL');
    if(sepDW && pos(g.gDW)) set('iabGammaDW',g.gDW,'γDW');
    set('iabEta',pos(g.eta)? g.eta : 1.0,'η (load modifier)');
    if(pos(G.bridgeLength)) set('iabBridgeLength',G.bridgeLength,'Total bridge length','ft');
    if(G.material==='steel' || G.material==='concrete') set('iabBridgeMaterial',G.material,'Bridge material');
    if(pos(G.abutHeight)) set('iabAbutHeight',G.abutHeight,'Abutment height (deck to bottom of cap)','ft');
    if(isNum(G.grade)) set('iabGradeDiff',Math.abs(G.grade),'Grade difference','%');
    if(isNum(G.curvature)) set('iabCurveAngle',Math.abs(G.curvature),'Curvature (subtended)','°');
    if(typeof G.straight==='boolean') set('iabParallel',G.straight,'Straight bridge or parallel straight beams');
    if(typeof G.parallel==='boolean') set('iabParallelAbut',G.parallel,'Parallel abutments and piers');
    if(typeof G.uWingwalls==='boolean') set('iabUwingwalls',G.uWingwalls,'Parallel U-wingwalls'); else r.warn.push('U-wingwalls: the abutment\'s wingwall module is off; "Parallel U-wingwalls" is not changed.');
    if(typeof G.rockBelow==='boolean') set('iabBedrockBelow',G.rockBelow,'Top of bedrock below the pile tip');
    if(typeof G.noScour==='boolean') set('iabNotScour',G.noScour,'Not scour-susceptible');
    if(isNum(t.delta) && t.delta>=0){ set('iabDeltaSource','direct','δT source'); set('iabDeltaT',r6(t.delta),'δT per abutment','in'); }
    var pr=PRESETS[G.preset];
    if(pr && o.iabPreset){ set('iabOrient',pr.iabOrient,'Pile orientation'); set('iabThetaWeak',pr.iabThetaWeak,'θi weak'); set('iabThetaStrong',pr.iabThetaStrong,'θi strong');
      set('iabTier1Applicable',pr.iabTier1Applicable,'Tier-1 tables applicable'); set('iabAgencyPreset',G.preset,'Agency preset'); }
    else if(!pr) r.warn.push('Owner '+(G.owner||'?')+': no preset in this tool (MassDOT and CTDOT only); orientation and θi are not preset.');
    var sk=isNum(G.skew)? Math.abs(G.skew) : 0;
    if(G.orient==='strong') set('iabOrient','strong','Pile orientation (web normal to the abutment: strong axis)');
    else if(G.orient==='weak' && G.owner==='CTDOT') set('iabOrient','weak','Pile orientation (CTDOT: weak-axis bending, as its closed-form method)');   // ABPX2
    else if(G.orient==='weak' && sk>0) set('iabOrient','biaxial','Pile orientation (web parallel to the abutment at '+sk+'° skew: δT resolved into weak and strong components)');
    else if(G.orient==='weak' && !pr) set('iabOrient','weak','Pile orientation (weak axis)');
    if(G.orient==='strong' && sk>0) r.warn.push('Strong-axis orientation at '+sk+'° skew: this tool\'s "strong" option puts all of δT on the strong axis (bounding); the weak-axis component is not modelled.');
    if(!sepDW && pos(g.gDW) && pos(g.gDC) && Math.abs(g.gDW-g.gDC)>1e-9 && pos(g.DW)) r.warn.push('This mode factors DL = DC + DW with γDC: P_u = '+f2(g.gDC,2)+' × '+f2(g.DL,1)+' + '+f2(g.gLL,2)+' × '+f2(g.LL,1)+' = '+f2(g.gDC*g.DL+g.gLL*g.LL,1)+' kip per pile; the abutment factors DW = '+f2(g.DW,1)+' kip with γDW = '+f2(g.gDW,2)+(pos(g.eta)&&g.eta!==1?' and applies η = '+f2(g.eta,2):'')+': P_u = '+f2(g.Pu,1)+' kip (its Tab 10).');
    if(sepDW && isNum(g.Pu)){ var pu2=(pos(g.eta)?g.eta:1)*((pos(g.gDC)?g.gDC:1.25)*g.DC+(pos(g.gDW)?g.gDW:1.5)*g.DW+(pos(g.gLL)?g.gLL:1.75)*g.LL);
      r.changes.push('Gravity demand here: η(γDC·DC + γDW·DW + γLL·LL) = '+f2(pos(g.eta)?g.eta:1,2)+'['+f2(g.gDC,2)+'('+f2(g.DC,2)+') + '+f2(g.gDW,2)+'('+f2(g.DW,2)+') + '+f2(g.gLL,2)+'('+f2(g.LL,3)+')] = '+f2(pu2,3)+' kip; the abutment\'s P_u = '+f2(g.Pu,3)+' kip'+(Math.abs(pu2-g.Pu)>0.01?' (differs: check the inputs)':' (equal)')); }
    if(g.LLincludesIM===false) r.warn.push('LL is without the dynamic load allowance (MassDOT gravity load per pile, as in the abutment).');
    if(!I.iabTier2) r.warn.push('δT is used by the Tier 2 check only, which is off.');
    if(isNum(G.Lpile) && G.Lpile>0) set('iabLpile',G.Lpile,'Designed pile length below the cap','ft');   // PDA-IAB2: Module 13 toe; checked against the required length (3.10.11.2)
    r.warn.push('Not used here: pile count and spacing ('+(G.nPiles||'?')+' at '+(G.spacing||'?')+' ft), embedment '+(G.embedment||'?')+' in, abutment length '+(G.abutLength||'?')+' ft, cap width '+(G.capWidth||'?')+' ft.');
    srcPatch(r,p,o,[]);
    r.patch.foundationSrc.integral={owner:G.owner||'', preset:G.preset||'', section:G.section||'', orient:G.orient||'', DL:g.DL, LL:g.LL, Pu:g.Pu, delta:t.delta, skew:G.skew};
    return r;
  }
  function apply(p,chk,o,I,setter,via){
    var r=plan(p,chk,o,I); if(r.err.length) return r;
    var patch=Object.assign({},r.patch); patch.foundationSrc=Object.assign({},patch.foundationSrc,{via:via||'pull',adoptedAt:new Date().toISOString()});
    setter(function(s){ return Object.assign({},s,patch); });
    BridgeXfer.markAdopted(CH,RID,p.producedAt);
    r.ok=true; r.applied=patch;
    setTimeout(refreshBar,0);
    return r;
  }
  function openDialog(list,I,setter,via){
    var si=0, p=list[0], chk=check(p);
    if(chk.err.length){ alert('Foundation-load hand-off refused:\n  '+chk.err.join('\n  ')); return null; }
    var o=defaults(chk,I);
    var old=document.getElementById('pfxOverlay'); if(old) old.remove();
    var ov=h('div','position:fixed;inset:0;background:rgba(8,18,28,.55);z-index:1000;display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif'); ov.id='pfxOverlay';
    var box=h('div','background:#fff;color:#1a1a1a;border-radius:6px;padding:12px 16px;width:960px;max-width:96vw;max-height:90vh;overflow:auto;font-size:12px;line-height:1.4'); ov.appendChild(box);
    var head=h('div'), body=h('div'), sum=h('div'); box.appendChild(head); box.appendChild(body); box.appendChild(sum);
    var row=h('div','display:flex;gap:8px;justify-content:flex-end;margin-top:10px;border-top:1px solid #ccc;padding-top:8px');
    var ca=h('button','padding:3px 10px;border:1px solid #94a3b8;border-radius:3px','Cancel'), go=h('button','padding:3px 10px;border:1px solid #14304a;border-radius:3px;background:#14304a;color:#fff','<b>Import</b>'); go.id='pfxGo'; ca.id='pfxCancel';
    row.appendChild(ca); row.appendChild(go); box.appendChild(row);
    var WB='background:#fff8e1;border:1px solid #f9a825;padding:5px 8px;margin:4px 0', TB='border-collapse:collapse;width:100%;margin:4px 0', TD='border:1px solid #ddd;padding:1px 5px';
    function opt(sel,val,txt,on){ var op=document.createElement('option'); op.value=val; op.textContent=txt; if(on) op.selected=true; sel.appendChild(op); }
    function ck(id,on,txt,dis){ return '<label><input type="checkbox" id="'+id+'"'+(on?' checked':'')+(dis?' disabled':'')+'> '+txt+'</label><br>'; }
    function draw(){
      head.innerHTML='';
      head.appendChild(h('div',null,'<b style="font-size:14px">Import foundation loads</b>'));
      if(list.length>1){ var sl=h('label',null,'<b>Sender</b> '), ss=document.createElement('select'); ss.id='pfxSrcSel';
        list.forEach(function(q,i){ opt(ss,i,(q.producer||'?')+' — '+when(q.producedAt)+((q.element&&q.element.label)?' — '+q.element.label:''),i===si); }); sl.appendChild(ss); head.appendChild(sl); }
      head.appendChild(h('div','color:#334155;margin:4px 0','<b>Source:</b> '+esc(p.producer||'?')+(p.producerFile?' ('+esc(p.producerFile)+')':'')+
        ' &middot; <b>sent</b> '+esc(when(p.producedAt))+' &middot; <b>project</b> '+esc(projName(p)||'—')+
        (p.element?' &middot; <b>element</b> '+esc((p.element.type||'')+' '+(p.element.label||'')):'')+(via==='file'?' &middot; from a JSON file':'')+
        '<br><b>Location:</b> '+esc(p.location||'—')+'<br><b>Sign convention (sender):</b> '+esc(p.signConvention||'—')+
        (p.axes?'<br><b>Axes (sender):</b> x: '+esc(p.axes.x||'')+'; y: '+esc(p.axes.y||''):'')));
      if(o.target==='group' || o.target==='single') head.appendChild(h('div',WB,'This tool (pile group workspace): P + = down; +Vx, +Vy toward +x, +y of the pile coordinates; M<sub>x,eff</sub> = Mx + Vy·z + P·e<sub>y</sub> and M<sub>y,eff</sub> = My + Vx·z + P·e<sub>x</sub>, so +My moves the resultant toward +x and +Mx toward +y — the same effect-based convention as the hand-off. Only the axes are mapped.'));
      if(chk.warn.length) head.appendChild(h('div',WB,chk.warn.map(esc).join('<br>')));
      if(p.notes && p.notes.length){ var nb=h('details'); nb.appendChild(h('summary',null,'Sender notes ('+p.notes.length+')'));
        nb.appendChild(h('div','color:#475569',p.notes.map(function(n){ return '&bull; '+esc(n); }).join('<br>'))); nb.open=true; head.appendChild(nb); }
      body.innerHTML='';
      function rad(v,txt){ return '<label><input type="radio" name="pfxTarget" value="'+v+'"'+(o.target===v?' checked':'')+'> '+txt+'</label>'; }
      var tg=h('div','margin:6px 0','<b>Target:</b> '+rad('group','Pile group workspace (footing / pile-cap resultant, distributed to the piles)')+' &nbsp; '+rad('single','Single-pile LRFD case table')+
        (chk.pd?'<br>'+rad('perpile','Single-pile LRFD case table: the abutment\'s per-pile governing loads (one pile each)'):'')+
        (chk.iab?'<br>'+rad('iab','Integral-abutment mode (gravity load per pile, δT, skew, section, eligibility)'):''));
      body.appendChild(tg);
      var x='';
      if(o.target==='group' || o.target==='single'){
        var t=h('table',TB); t.innerHTML='<tr><th style="'+TD+'"><input type="checkbox" id="pfxAll"'+(o.sel.every(Boolean)?' checked':'')+'></th><th style="'+TD+'">Case</th><th style="'+TD+'">Factored</th><th style="'+TD+'">→ type</th><th style="'+TD+'">P (k)</th><th style="'+TD+'">Vx</th><th style="'+TD+'">Vy</th><th style="'+TD+'">Mx (k-ft)</th><th style="'+TD+'">My</th></tr>';
        chk.cases.forEach(function(c,j){ var tr=h('tr');
          tr.innerHTML='<td style="'+TD+'"><input type="checkbox" data-pfx-case="'+j+'"'+(o.sel[j]?' checked':'')+'></td><td style="'+TD+'" title="'+esc(c.combination)+'">'+esc(c.name)+'</td><td style="'+TD+'">'+(c.factored?'yes':'no')+'</td><td style="'+TD+'">'+((o.target==='single'&&c.P<0)?'tension':caseType(c))+'</td>'+
            ['P','Vx','Vy','Mx','My'].map(function(k){ return '<td style="'+TD+';text-align:right">'+f2(c[k],1)+'</td>'; }).join('');
          t.appendChild(tr); });
        var tw=h('div','max-height:28vh;overflow:auto'); tw.appendChild(t); body.appendChild(tw);
        var g=h('div','display:flex;gap:14px;flex-wrap:wrap;align-items:center;margin:8px 0');
        ['x','y'].forEach(function(a){ var lb=h('label',null,'<b>Pile +'+a+' =</b> '), se=document.createElement('select'); se.id='pfxAx'+a;
          AX.forEach(function(k){ opt(se,k,AXL[k],o.ax[a]===k); }); lb.appendChild(se); g.appendChild(lb); });
        body.appendChild(g);
      }
      if(o.target==='group'){
        if(chk.lay){ var L=chk.lay;
          x+=ck('pfxAdopt',o.adopt,'<b>adopt the abutment\'s pile layout</b>: '+L.n+' active pile(s)'+(L.all>L.n?' of '+L.all:'')+(L.cap.B&&L.cap.L?', cap '+f2(L.cap.B)+' × '+f2(L.cap.L)+(L.cap.t?' × '+f2(L.cap.t):'')+' ft':'')+' (replaces this tool\'s pile list and cap plan, so each pile\'s reaction is the abutment\'s)');
          x+=ck('pfxAdoptSec',o.adopt&&o.adoptSec&&L.secOk,'adopt the pile section: '+esc(L.sec.designation||L.sec.shape||'?')+(L.secOk?' (d, b<sub>f</sub>, t<sub>f</sub>, t<sub>w</sub>, F<sub>y</sub>, driving condition'+(L.embed!==null?', cap embedment '+f2(L.embed,1)+' in':'')+'); pile type → driven H-pile':' — not an H-pile, not adoptable'),!o.adopt||!L.secOk); }
        if(o.adopt && chk.lay){ var al=adoptedLayout(chk.lay,o.ax); x+='<div><b>Reference point:</b> the centroid of the adopted layout, ('+f2(al.cx)+', '+f2(al.cy)+') ft, z = 0</div>'; }
        else x+='<div><b>Reference point in pile coordinates:</b> x <input id="pfxPx" type="number" step="any" value="'+o.px+'" style="width:70px"> y <input id="pfxPy" type="number" step="any" value="'+o.py+'" style="width:70px"> ft, z = 0 '+
          '<span style="color:#64748b">(default: centroid of the current '+centroid(I).n+'-pile layout)</span></div>';
        if(!I.groupEnable) x+=ck('pfxGrpOn',o.groupOn,'turn on "Apply pile group to the design"');
        if(p.includes && p.includes.footingWeight && (I.capIncludeWeight||I.stemEnable)) x+=ck('pfxWt',o.wtOff,'switch off this tool\'s cap'+(I.stemEnable?' and stem':'')+' self-weight (the hand-off already includes them)');
      } else if(o.target==='single'){
        x+='<div><label><input type="checkbox" id="pfxSingle"'+(o.single?' checked':'')+'> these loads act on <b>one</b> pile (e.g. a single shaft); a footing or pile-cap resultant must use the group workspace</label></div>'+
          '<div><b>Lateral load</b> <select id="pfxLat">'+[['res','resultant √(Vx² + Vy²)'],['x','Vx (pile x)'],['y','Vy (pile y)']].map(function(q){ return '<option value="'+q[0]+'"'+(o.lat===q[0]?' selected':'')+'>'+q[1]+'</option>'; }).join('')+'</select> '+
          '<b>Head moment</b> <select id="pfxMom"><option value="zero"'+(o.mom==='zero'?' selected':'')+'>0 (not imported)</option><option value="same"'+(o.mom==='same'?' selected':'')+'>|M| in the same plane, + with the lateral load</option></select></div>';
      } else if(o.target==='perpile'){
        var t2=h('table',TB); t2.innerHTML='<tr><th style="'+TD+'"></th><th style="'+TD+'">Limit state</th><th style="'+TD+'">Pile</th><th style="'+TD+'">Role</th><th style="'+TD+'">P (k)</th><th style="'+TD+'">Vx</th><th style="'+TD+'">Vy</th><th style="'+TD+'">lateral share (k)</th><th style="'+TD+'">head</th></tr>';
        chk.pd.cases.forEach(function(c,j){ var tr=h('tr');
          tr.innerHTML='<td style="'+TD+'"><input type="checkbox" data-pfx-pd="'+j+'"'+(o.pdSel[j]?' checked':'')+'></td><td style="'+TD+'" title="'+esc(c.combination)+'">'+esc(c.limitState)+(c.factored?'':' (service)')+'</td><td style="'+TD+'">'+esc(c.pile)+(isNum(c.x)&&isNum(c.y)?' ('+f2(c.x)+', '+f2(c.y)+')':'')+'</td><td style="'+TD+'">'+esc(c.role)+'</td>'+
            ['P','Vx','Vy','V'].map(function(k){ return '<td style="'+TD+';text-align:right">'+f2(c[k],2)+'</td>'; }).join('')+'<td style="'+TD+'">'+esc(c.head||'—')+'</td>';
          t2.appendChild(tr); });
        var tw2=h('div','max-height:28vh;overflow:auto'); tw2.appendChild(t2); body.appendChild(tw2);
        x+='<div style="color:#475569">Factored loads on <b>one</b> pile from the abutment\'s rigid-cap distribution: its largest and smallest pile reaction per limit state, each with that permutation\'s lateral share. Rows with a smallest reaction that is still compression are unticked by default (the largest governs).</div>';
        x+=ck('pfxHeadFree',o.headFree,'p-y head condition: free / pinned (the abutment\'s distribution assumes pinned heads, no head moment)');
        if(chk.lay) x+=ck('pfxAdoptSec',o.adoptSec&&chk.lay.secOk,'adopt the pile section: '+esc(chk.lay.sec.designation||chk.lay.sec.shape||'?')+(chk.lay.secOk?' (d, b<sub>f</sub>, t<sub>f</sub>, t<sub>w</sub>, F<sub>y</sub>, driving condition'+(chk.lay.embed!==null?', cap embedment '+f2(chk.lay.embed,1)+' in':'')+'); pile type → driven H-pile':' — not an H-pile, not adoptable'),!chk.lay.secOk);
      } else if(o.target==='iab'){
        var G=chk.iab;
        x+='<div style="color:#475569">From the abutment\'s integral design (Tab 10): owner <b>'+esc(G.owner||'?')+'</b>, '+esc(G.section||'?')+' ('+esc(G.orient||'?')+' axis), '+esc(G.nPiles||'?')+' piles. The fields below are set; nothing else changes.</div>';
        if(I.pileType!=='iab') x+=ck('pfxIabSw',o.iabSwitch,'switch the pile type to <b>Integral Abutment</b> (now '+esc(I.pileType)+')');
        if(PRESETS[G.preset]) x+=ck('pfxIabPre',o.iabPreset,'apply the '+(G.preset==='massdot'?'MassDOT':'CTDOT')+' agency preset (orientation, θi, Tier-1 tables), as the "Auto-set" button does');
      }
      if(o.target!=='iab') x+='<div><b>Previously imported rows:</b> <label><input type="radio" name="pfxMode" value="replace"'+(o.mode==='replace'?' checked':'')+'> replace</label> <label><input type="radio" name="pfxMode" value="add"'+(o.mode==='add'?' checked':'')+'> keep and add</label> <span style="color:#64748b">(rows you entered yourself are never removed)</span></div>';
      body.appendChild(h('div',null,x));
    }
    function read(){
      var e, r=document.querySelector('input[name="pfxTarget"]:checked'); if(r) o.target=r.value;
      var m=document.querySelector('input[name="pfxMode"]:checked'); if(m) o.mode=m.value;
      Array.prototype.forEach.call(box.querySelectorAll('input[data-pfx-case]'),function(cb){ o.sel[+cb.getAttribute('data-pfx-case')]=cb.checked; });
      Array.prototype.forEach.call(box.querySelectorAll('input[data-pfx-pd]'),function(cb){ o.pdSel[+cb.getAttribute('data-pfx-pd')]=cb.checked; });
      if((e=document.getElementById('pfxAxx'))) o.ax.x=e.value; if((e=document.getElementById('pfxAxy'))) o.ax.y=e.value;
      if((e=document.getElementById('pfxPx'))) o.px=parseFloat(e.value); if((e=document.getElementById('pfxPy'))) o.py=parseFloat(e.value);
      if((e=document.getElementById('pfxGrpOn'))) o.groupOn=e.checked; if((e=document.getElementById('pfxWt'))) o.wtOff=e.checked;
      if((e=document.getElementById('pfxSingle'))) o.single=e.checked; if((e=document.getElementById('pfxLat'))) o.lat=e.value; if((e=document.getElementById('pfxMom'))) o.mom=e.value;
      if((e=document.getElementById('pfxAdopt'))) o.adopt=e.checked; if((e=document.getElementById('pfxAdoptSec')) && !e.disabled) o.adoptSec=e.checked;
      if((e=document.getElementById('pfxHeadFree'))) o.headFree=e.checked;
      if((e=document.getElementById('pfxIabSw'))) o.iabSwitch=e.checked; if((e=document.getElementById('pfxIabPre'))) o.iabPreset=e.checked;
      if(o.target==='group' && !o.adopt && chk.lay) o.adoptSec=false;
      return o;
    }
    function refresh(){
      var r=plan(p,chk,o,I), x='';
      if(r.err.length) x+='<div style="'+WB+';color:#b71c1c;font-weight:bold">'+r.err.map(esc).join('<br>')+'</div>';
      else {
        x+='<div style="margin:6px 0"><b>Will change:</b><ul style="margin:2px 0 2px 18px">'+r.changes.map(function(c){ return '<li>'+esc(c)+'</li>'; }).join('')+
          '<li>Record the source (producer, time, cases'+(Object.keys(r.fields).length?', the inputs set from the hand-off, which are marked in the input panels until you change them':'')+') in the inputs (I.foundationSrc); shown in the Loads &amp; group tab and printed in the report.</li></ul></div>';
        var t;
        if(o.target==='iab') t='<table style="'+TB+'"><tr>'+['Input','now','from the abutment'].map(function(s){ return '<th style="'+TD+'">'+s+'</th>'; }).join('')+'</tr>'+
          r.rows.map(function(q){ return '<tr><td style="'+TD+'">'+esc(q.field)+'</td><td style="'+TD+'">'+esc(q.now===undefined||q.now===null?'—':String(q.now))+'</td><td style="'+TD+';font-weight:'+(sameVal(q.now,q.val)?'normal':'bold')+'">'+esc(String(q.val))+(q.u?' '+esc(q.u):'')+'</td></tr>'; }).join('')+'</table>';
        else t='<table style="'+TB+'"><tr>'+(o.target==='group'?['New group case','type','P','Vx','Vy','Mx','My']:['New LRFD row','type','axial STL','lateral','M head']).map(function(s){ return '<th style="'+TD+'">'+s+'</th>'; }).join('')+'</tr>'+
          r.rows.map(function(q){ return '<tr><td style="'+TD+'">'+esc(q.name)+'</td><td style="'+TD+'">'+q.type+'</td>'+(o.target==='group'?['P','Vx','Vy','Mx','My']:['P','V','M']).map(function(k){ return '<td style="'+TD+';text-align:right">'+f2(q[k],2)+'</td>'; }).join('')+'</tr>'; }).join('')+'</table>';
        x+='<div style="max-height:22vh;overflow:auto">'+t+'</div>';
      }
      if(r.warn.length) x+='<div style="'+WB+'">'+r.warn.map(esc).join('<br>')+'</div>';
      sum.innerHTML=x; go.disabled=!!r.err.length;
      return r;
    }
    function full(){ draw(); refresh(); }
    box.addEventListener('change',function(e){
      var t=e.target; if(!t) return;
      if(t.id==='pfxSrcSel'){ si=+t.value; p=list[si]; chk=check(p);
        if(chk.err.length){ sum.innerHTML='<div style="'+WB+';color:#b71c1c">'+chk.err.map(esc).join('<br>')+'</div>'; go.disabled=true; return; }
        o=defaults(chk,I); full(); return; }
      if(t.id==='pfxAll'){ o.sel=o.sel.map(function(){ return t.checked; }); full(); return; }
      read();
      if(t.id==='pfxAdopt'){ if(o.adopt && chk.lay) o.adoptSec=chk.lay.secOk; else { var c0=centroid(I); o.px=c0.x; o.py=c0.y; } full(); return; }
      if(t.name==='pfxTarget' || t.getAttribute('data-pfx-case')!==null || t.id==='pfxAxx' || t.id==='pfxAxy'){ full(); return; } refresh();
    });
    box.addEventListener('input',function(e){ if(e.target && (e.target.id==='pfxPx'||e.target.id==='pfxPy')){ read(); refresh(); } });
    ca.addEventListener('click',function(){ ov.remove(); });
    go.addEventListener('click',function(){ var r=apply(p,chk,read(),I,setter,via); if(r.err.length){ refresh(); return; } ov.remove(); });
    document.body.appendChild(ov);
    full();
    return {overlay:ov, opts:o, chk:chk, refresh:refresh, read:read, full:full};
  }
  function sourceLine(I){
    var s=I && I.foundationSrc; if(!s || !s.producedAt && !s.producer) return '';
    if(s.target==='iab') return 'Integral-abutment inputs from '+(s.producer||'?')+(s.element&&s.element.label?' ('+s.element.label+')':'')+', '+when(s.producedAt)+
      ((s.project&&(s.project.name||typeof s.project==='string'))?', project '+(s.project.name||s.project):'')+(s.integral?': owner '+(s.integral.owner||'?')+', '+(s.integral.section||'?')+', DL '+s.integral.DL+' kip, LL '+s.integral.LL+' kip per pile, δT '+s.integral.delta+' in, skew '+s.integral.skew+'°':'')+
      '; '+Object.keys(s.fields||{}).length+' input(s) set (marked while unchanged)'+(s.via==='file'?'; via JSON file':'');
    return (s.target==='single'?'LRFD case rows':s.target==='perpile'?'Per-pile governing LRFD rows':'Pile-group load cases')+' from '+(s.producer||'?')+(s.element&&s.element.label?' ('+s.element.label+')':'')+', '+when(s.producedAt)+
      ((s.project&&(s.project.name||typeof s.project==='string'))?', project '+(s.project.name||s.project):'')+': '+((s.cases||[]).length)+' case(s) at '+(s.location||'?')+
      '; pile +x = hand-off '+((s.axes&&s.axes.x)||'?')+', +y = '+((s.axes&&s.axes.y)||'?')+(s.point?'; at ('+s.point.x+', '+s.point.y+') ft':'')+
      (s.layout?'; the abutment\'s pile layout adopted ('+s.layout.n+' piles)':'')+(s.fields&&Object.keys(s.fields).length?'; '+Object.keys(s.fields).length+' input(s) set (marked while unchanged)':'')+(s.via==='file'?'; via JSON file':'');
  }
  /* ABPX: an input set from the hand-off is marked (amber, with the source in its tooltip) while it still holds the imported value */
  function marked(I,k){ var s=I&&I.foundationSrc, f=s&&s.fields; return !!(f && Object.prototype.hasOwnProperty.call(f,k) && sameVal(I[k],f[k])); }
  function mkCls(I,k){ return marked(I,k)? ' pfx-mk' : ''; }
  function mkTip(I,k){ if(!marked(I,k)) return undefined; var s=I.foundationSrc; return 'From '+(s.producer||'the hand-off')+', '+when(s.producedAt)+' (foundationLoads hand-off). Edit the value to clear this marker.'; }
  (function(){ if(document.getElementById('pfxCss')) return; var st=document.createElement('style'); st.id='pfxCss';
    st.textContent='.pfx-mk{background-color:#fff8e1 !important;box-shadow:inset 3px 0 0 #b45309 !important}.pfx-badge{font-size:7.5px;padding:0 4px;border-radius:2px;color:#fff;background:#b45309;margin-left:4px;vertical-align:middle}';
    (document.head||document.documentElement).appendChild(st); })();
  function refreshBar(){ var n=BridgeXfer.isNew(CH,RID); ['pfxNew','pfxNewIab'].forEach(function(id){ var nd=document.getElementById(id); if(nd) nd.hidden=!n; });
    // HOC (2026-11-10): the Hand-offs card's status line (the marker's isNew; nothing stored)
    var ps=document.getElementById('pxrSentTxt'); if(ps){ var sp=null; try{ sp=JSON.parse(localStorage.getItem(BridgeXfer.NS+'pileResults')||'null'); }catch(e){}   // "Last sent" (read only)
      ps.textContent=sp&&sp.producer==='Pile Designer'&&sp.producedAt? new Date(sp.producedAt).toLocaleString()+((sp.project&&sp.project.name)?' ('+sp.project.name+')':'')+', from this browser.' : 'nothing sent from this browser yet.'; }
    var st=document.getElementById('pfxSt'); if(st){ var up=''; try{ up=localStorage.getItem(BridgeXfer.NS+CH+'.updatedAt')||''; }catch(e){} st.textContent=n? 'new data available.' : up? 'no new data since the last pull.' : 'nothing available (no foundation loads sent yet).'; } }
  function pullLatest(I,setter){
    var list=candidates();
    if(!list.length){ var r=BridgeXfer.read(CH,SCHEMA,MAXV);
      alert('Pull foundation loads: '+(r.ok?'no valid payload.':r.error)+(r.empty?'\n\nIn the abutment calculator or Bridge Substructure Loading, click "Send foundation loads" first.':'')); return null; }
    return openDialog(list,I,setter,'pull');
  }
  /* PDPK (2026-11-11): project picker (HANDOFF.md §4.6, §5.1; shared/handoff-store.js, read only). Bridge Substructure Loading
     keeps one copy of its foundationLoads send per project (bridgeSuite.v1.foundationLoads.by.subloads.<project id>: the last
     unit sent for that project). When any such copy exists (this browser, or GitHub with Cloud sync), "Pull from Abutment /
     SubLoads" first lists every copy: those per-project copies and each sender's latest copy (.by.abutment, .by.subloads,
     .by.retwall, the channel key; the same payload once), newest first, with the sender, project, unit and date. Preselected:
     the newest copy of the open project (bridge id, else project name: this tool's project name, else the shared project info),
     else "Latest sent" (the pull as before: every sender's latest, the sender chosen in the review dialog). The chosen copy opens
     the same review dialog as before; a copy older than the latest one of its project is flagged. Without any per-project copy
     (older data) the pull is exactly as before. Nothing is written here; the new-data marker is unchanged (every send also
     updates the channel's .updatedAt).
     FPU (2026-11-11): SubLoads also keeps a copy per unit (.by.subloads.<pid>.support-<n>) and the Abutment Calculator a copy per project
     (.by.abutment.<pid>, per unit .<unit id> when the project was pulled from a SubLoads abutment): each unit copy is its own row; the
     preselected row is the open project's copy of the unit last pulled (the saved source record's producer and element), else the open
     project's newest copy, else "Latest sent"; the "(last unit sent for this project)" caveat stays only on a project copy without a unit. */
  var PKN={abutment:'Abutment Calculator',subloads:'SubLoads',retwall:'Retaining Wall Designer'};
  function pkProd(e){ var p=e.payload||{}, x=String(p.producer||'');
    return PKN[e.producer] || (/abut/i.test(x)?PKN.abutment:/substructure|subloads/i.test(x)?PKN.subloads:/retaining/i.test(x)?PKN.retwall:(x||'?')); }
  function pkOpts(){ return {storage:localStorage,channel:CH,schema:SCHEMA,maxVersion:MAXV,producers:BY,
    legacy:BY.map(function(b){ return {key:BridgeXfer.NS+CH+'.by.'+b,via:'latest from '+(PKN[b]||b),producer:b}; }).concat([{key:BridgeXfer.NS+CH,via:'latest hand-off'}]),
    fetch:function(u,i){ return window.fetch(u,i); }}; }
  function pkSync(){ try{ return !!(window.SharedGitHubSync && SharedGitHubSync.configured(SharedGitHubSync.settings(localStorage))); }catch(e){ return false; } }
  function pkList(cb){
    var HS=window.SharedHandoffStore; if(!HS){ cb(null); return; }
    if(!pkSync()){ var L; try{ L=HS.local(pkOpts()); }catch(e){ cb(null); return; } cb({groups:HS.group(L.entries),errors:L.errors,cloud:'off'}); return; }
    HS.list(pkOpts()).then(cb,function(e){ cb({groups:[],errors:[String(e&&e.message||e)],cloud:'GitHub could not be read'}); });
  }
  function pkOpen(I){ var sp=BridgeXfer.sharedProject? BridgeXfer.sharedProject() : null, n=String((I&&I.projName)||'').trim();
    if(typeof PILE_PROJ_OLD_PLACEHOLDER!=='undefined' && n===PILE_PROJ_OLD_PLACEHOLDER.projName) n='';
    return {name:n||(sp&&sp.name)||'', bridgeId:(sp&&sp.bridgeId)||''}; }
  function pkRows(r){ var rows=[]; r.groups.forEach(function(g){ g.entries.forEach(function(e){ rows.push({e:e,g:g}); }); });
    rows.sort(function(a,b){ return String(b.e.payload.producedAt||'').localeCompare(String(a.e.payload.producedAt||'')); }); return rows; }
  /* FPU (2026-11-11): "older" = a newer copy of the same project AND unit exists (SharedHandoffStore.newerOfUnit), so a copy of one pier
     is not flagged by a newer copy of another */
  function pkOlder(K,i){ var q=K.rows[i]; if(!q || !q.g.pid) return null; return window.SharedHandoffStore.newerOfUnit(K.groups,q.e); }
  function picker(r,I,setter){
    var HS=window.SharedHandoffStore, op=pkOpen(I), d=HS.pickDefault(r.groups,op,I&&I.foundationSrc), pid=d?d.pid:null, rows=pkRows(r), K={rows:rows,sel:-1,errs:r.errors||[],cloud:r.cloud||'off',pid:pid,op:op,groups:r.groups,how:d?d.how:''};
    if(d) K.sel=rows.findIndex(function(q){ return q.e===d.entry; });   // FPU: the open project's copy of the unit last pulled, else its newest copy
    var old=document.getElementById('pfxPkOverlay'); if(old) old.remove();
    var ov=h('div','position:fixed;inset:0;background:rgba(8,18,28,.55);z-index:1000;display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif'); ov.id='pfxPkOverlay';
    var box=h('div','background:#fff;color:#1a1a1a;border-radius:6px;padding:12px 16px;width:820px;max-width:96vw;max-height:90vh;overflow:auto;font-size:12px;line-height:1.4;box-sizing:border-box');
    box.setAttribute('role','dialog'); box.setAttribute('aria-modal','true'); box.setAttribute('aria-label','Pull foundation loads: which copy?'); ov.appendChild(box);
    var TD='border:1px solid #ddd;padding:2px 5px;vertical-align:top', WB='background:#fff8e1;border:1px solid #f9a825;padding:5px 8px;margin:6px 0';
    function draw(){
      var on=op.bridgeId||op.name, x='<b style="font-size:14px">Pull foundation loads: which copy?</b>'+
        '<div style="color:#334155;margin:4px 0">Newest first. '+(K.sel>=0?'Preselected: '+(K.how==='unit'?'the copy of the unit last pulled into':'the newest copy of')+' the open project ('+esc([op.bridgeId,op.name].filter(Boolean).join(' — '))+').'
          :'No copy matches the open project'+(on?' ('+esc([op.bridgeId,op.name].filter(Boolean).join(' — '))+')':'')+': "Latest sent" is preselected.')+' '+
        (K.cloud==='ok'?'Copies sent from other devices (GitHub) are included.':K.cloud==='off'?'Cloud sync is not set up: the copies in this browser only.':'GitHub could not be read: this browser\'s copies only.')+'</div>';
      x+='<div style="overflow-x:auto"><table style="border-collapse:collapse;width:100%;margin:4px 0"><tr><th style="'+TD+'"></th><th style="'+TD+'">Sender</th><th style="'+TD+'">Project</th><th style="'+TD+'">Unit</th><th style="'+TD+'">Sent</th></tr>'+
        '<tr data-pfx-pk="-1" style="cursor:pointer"><td style="'+TD+'"><input type="radio" name="pfxPk"'+(K.sel<0?' checked':'')+' aria-label="Latest sent"></td><td style="'+TD+'" colspan="4"><b>Latest sent</b> (as before: the latest copy from each sender; choose the sender in the next dialog)</td></tr>'+
        rows.map(function(q,i){ var p=q.e.payload, el=p.element||{}, per=q.e.source!=='legacy', sub=per && q.e.producer==='subloads' && !q.e.unit, ol=pkOlder(K,i);
          return '<tr data-pfx-pk="'+i+'" style="cursor:pointer"><td style="'+TD+'"><input type="radio" name="pfxPk"'+(K.sel===i?' checked':'')+' aria-label="'+esc(pkProd(q.e)+' '+(q.g.label||''))+'"></td>'+
            '<td style="'+TD+'">'+esc(pkProd(q.e))+'</td><td style="'+TD+'">'+(q.g.noProject?'<i>'+esc(q.g.label)+'</i>':esc(q.g.label))+'</td>'+
            '<td style="'+TD+'">'+esc(el.label||el.type||'—')+(sub?' <span style="color:#64748b">(last unit sent for this project)</span>':'')+'</td>'+
            '<td style="'+TD+'">'+esc(when(p.producedAt))+(p.device?', '+esc(p.device):'')+' <span style="color:#64748b">('+esc(q.e.source==='github'?'GitHub':q.e.unit?'unit copy':per?'project copy':q.e.via)+')</span>'+(ol?' <b style="color:#b45309">older</b>':'')+'</td></tr>'; }).join('')+'</table></div>';
      var ol=K.sel>=0? pkOlder(K,K.sel) : null;
      if(ol){ var np=ol.payload; x+='<div id="pfxPkOlder" style="'+WB+'">This copy is older than the latest hand-off for the same project and unit: '+esc(pkProd(ol))+', '+esc(when(np.producedAt))+((np.element&&np.element.label)?', '+esc(np.element.label):'')+'.</div>'; }
      if(K.errs.length) x+='<div style="'+WB+'">Not offered: '+esc(K.errs.join('; '))+'</div>';
      x+='<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:10px;border-top:1px solid #ccc;padding-top:8px"><button type="button" id="pfxPkCancel" style="padding:3px 10px;border:1px solid #94a3b8;border-radius:3px">Cancel</button>'+
        '<button type="button" id="pfxPkNext" style="padding:3px 10px;border:1px solid #14304a;border-radius:3px;background:#14304a;color:#fff"><b>Next: review</b></button></div>';
      box.innerHTML=x;
    }
    box.addEventListener('click',function(ev){ var t=ev.target; if(!t || !t.closest) return;
      if(t.id==='pfxPkCancel'){ ov.remove(); return; }
      if(t.closest('#pfxPkNext')){ ov.remove(); if(K.sel<0) pullLatest(I,setter); else openDialog([rows[K.sel].e.payload],I,setter,'pull'); return; }
      var tr=t.closest('tr[data-pfx-pk]'); if(tr){ K.sel=+tr.getAttribute('data-pfx-pk'); draw(); } });
    draw(); document.body.appendChild(ov);
    return {overlay:ov, state:K};
  }
  function pull(I,setter){
    var res=null;
    pkList(function(r){ var per=!!r && r.groups.some(function(g){ return g.entries.some(function(e){ return e.source!=='legacy'; }); });
      res= per? picker(r,I,setter) : pullLatest(I,setter); });
    return res;
  }
  function importFile(ev,I,setter){
    var f=ev && ev.target && ev.target.files && ev.target.files[0]; if(!f) return;
    BridgeXfer.importFile(f,SCHEMA,MAXV,function(r){
      if(!r.ok){ alert('Import hand-off: '+r.error); return; }
      openDialog([r.payload],I,setter,'file');
    });
    ev.target.value='';
  }
  window.PileFoundationXfer={pullLatest:pullLatest,picker:picker,check:check,mapAxes:mapAxes,candidates:candidates,centroid:centroid,defaults:defaults,plan:plan,apply:apply,openDialog:openDialog,sourceLine:sourceLine,refreshBar:refreshBar,pull:pull,importFile:importFile,
    adoptedLayout:adoptedLayout,marked:marked,mkCls:mkCls,mkTip:mkTip};
  window.addEventListener('focus',refreshBar);
  window.addEventListener('storage',refreshBar);
  setInterval(refreshBar,2000);
})();
