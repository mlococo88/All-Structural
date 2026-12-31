/* apps/pile-designer/xfer/project-info.js — shared project info (HANDOFF.md §4.1): the buttons and the field map. */
/* Shared project info buttons (HANDOFF.md §4.1, channel bridgeSuite.v1.projectMeta). Uses window.BridgeXfer.
   map: [{shared:'<HANDOFF field>', key:'<this tool's field>', label:'<this tool's label>', accept:optional fn(v)->bool}]
   values: { <tool key>: <current value> } */
(function(){
  if(window.ProjMetaUI) return;
  var FIELDS=['projectName','bridgeId','jobNo','client','location','preparedBy','checkedBy','date'];
  function s(v){ return (v===undefined||v===null)?'':String(v); }
  function share(map, values, producer, producerFile){
    var fields={}; FIELDS.forEach(function(k){ fields[k]=''; });
    map.forEach(function(m){ fields[m.shared]=s(values[m.key]); });
    var r=window.BridgeXfer.publish('projectMeta', {_schema:'bridge-project-meta', project:{ name:fields.projectName, bridgeId:fields.bridgeId }, fields:fields}, producer, producerFile);
    if(r.error){ alert('Could not share project info: '+r.error); return r; }
    var lines=map.map(function(m){ return '  '+m.label+': '+(fields[m.shared]||'(blank)'); });
    alert('Project info shared with the other tools:\n\n'+lines.join('\n'));
    return r;
  }
  function use(map, values, receiverId){
    var r=window.BridgeXfer.read('projectMeta','bridge-project-meta',1);
    if(r.error){ alert('Shared project info: '+r.error+(r.empty?'\n\nOpen a tool that has project info and click "Share project info" first.':'')); return null; }
    var p=r.payload, f=(p.fields&&typeof p.fields==='object')?p.fields:{}, patch={}, lines=[], skipped=[];
    map.forEach(function(m){
      var v=s(f[m.shared]);
      if(v.trim()==='') return;                                   /* never blank a field */
      if(m.accept && !m.accept(v)){ skipped.push('  '+m.label+': "'+v+'" (not a valid value here)'); return; }
      if(v===s(values[m.key])) return;
      patch[m.key]=v; lines.push('  '+m.label+': "'+s(values[m.key])+'" → "'+v+'"');
    });
    if(!lines.length){ alert('Shared project info ('+window.BridgeXfer.describe(p)+') has nothing new for this tool.'+(skipped.length?'\n\nNot used:\n'+skipped.join('\n'):'')); return null; }
    if(!confirm('Use shared project info from '+window.BridgeXfer.describe(p)+'?\n\nThis will overwrite:\n'+lines.join('\n')+(skipped.length?'\n\nNot used:\n'+skipped.join('\n'):''))) return null;
    window.BridgeXfer.markAdopted('projectMeta', receiverId, p.producedAt);
    return patch;
  }
  window.ProjMetaUI={ share:share, use:use };
})();
/* Pile Designer: shared project info field map (Project Info panel). Defaults ("Project Name", "Job No.", "ABC", "XYZ") are placeholders and are shared as blank. */
var PILE_PROJ_MAP=[{shared:'projectName',key:'projName',label:'Project name'},
                   {shared:'jobNo',key:'projNum',label:'Job no.'},
                   {shared:'preparedBy',key:'projBy',label:'By'},
                   {shared:'checkedBy',key:'projChk',label:'Chk'}];
/* F59: the defaults are now blank; a saved project can still hold the old placeholders, which stay shared as blank. */
var PILE_PROJ_OLD_PLACEHOLDER={projName:'Project Name',projNum:'Job No.',projBy:'ABC',projChk:'XYZ'};
function pileProjShareValues(I){ var v={}; PILE_PROJ_MAP.forEach(function(m){ var d=(typeof DEFAULT_INPUTS!=='undefined')?DEFAULT_INPUTS[m.key]:undefined; v[m.key]=(I[m.key]===d||I[m.key]===PILE_PROJ_OLD_PLACEHOLDER[m.key])?'':I[m.key]; }); return v; }
