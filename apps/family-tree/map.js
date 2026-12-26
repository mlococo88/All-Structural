/* The map: the same family, filters and search as the tree, with a small figure for every person in every place they lived.
   Figures stand together at their town; towns too close to tell apart at the present zoom share one crowd. Uses Leaflet (index.html), tree.js, people.js and places.js.
   window.FamilyMap has what tree.js and card.js need. */
(function(){
var FT=window.FamilyTree,P=FT.P,X=window.FamilyPlaces,AT=X.at,$=function(i){return document.getElementById(i)},yr=FT.yr,name=FT.name;
/* ---- who was where: LIVES[person] = [{at, y: year or 0, t: words}] in order, HERE[place] = [people] ---- */
var LIVES={},HERE={};
Object.keys(P).forEach(function(k){var p=P[k],L=[],b=yr(p[3]),d=yr(p[5]);
 function put(at,y,t,o){if(!at)return;var e=L.filter(function(x){return x.at===at})[0];if(e){e.t.push(t);if(y&&(!e.y||y<e.y))e.y=y;e.o=Math.min(e.o,o)}else L.push({at:at,y:y,t:[t],o:o})}
 put(X.called[p[4]],b,'born'+(b?' '+(/about/.test(p[3])?'about ':'')+b:''),0);
 p[12].forEach(function(t){var m=/^Married.* in ([^.]+?)\.?$/.exec(t),y=yr(t);if(m)put(X.called[m[1]],y,'married'+(y?' '+y:''),y||5000)});
 (X.lives[k]||[]).forEach(function(x){put(x[0],x[1],x[2],x[1]||5000)});
 put(X.called[p[6]],0,'died'+(d?' '+(/before|after|about/.test(p[5])?/before|after|about/.exec(p[5])[0]+' ':'')+d:''),9000);
 L.sort(function(a,b){return a.o-b.o});if(L.length)LIVES[k]=L;L.forEach(function(e){(HERE[e.at]=HERE[e.at]||[]).push(k)})});
/* nearest relatives stand in the middle of a crowd */
function far(k){var n=0;while(FT.VIA[k]){n++;k=FT.VIA[k]}return n}
var FAR={};Object.keys(P).forEach(function(k){FAR[k]=(FT.line(k)?0:100)+(FT.VIA[k]===undefined?99:far(k))});
Object.keys(HERE).forEach(function(a){HERE[a].sort(function(x,y){return FAR[x]-FAR[y]})});
/* ---- drawing ---- */
var MAN='M-7 -9Q0 -13 7 -9L6 3H4V13H.7V4H-.7V13H-4V3H-6Z',WOMAN='M-5 -9Q0 -13 5 -9L8.5 6H4V13H.9V6H-.9V13H-4V6H-8.5Z';
function figure(k,x,y,on){var s=FT.side(k)||'d',c='f '+s+(FT.line(k)?' line':'')+(FT.doubt(k)?' q':'')+(on?' on':'');
 return '<g class="'+c+'" data-k="'+k+'" transform="translate('+x.toFixed(1)+' '+y.toFixed(1)+')"><path d="'+(P[k][2]==='F'?WOMAN:MAN)+'"/><circle cy="-17" r="5"/>'+(P[k][2]==='F'?'<path class="h" d="M-5 -16Q-5.6 -23 0 -23Q5.6 -23 5 -16Q3 -20 0 -20Q-3 -20 -5 -16Z"/>':'<path class="h" d="M-5 -18Q-4.6 -23 0 -23Q4.6 -23 5 -18Q0 -20.5 -5 -18Z"/>')+'</g>'}
var map=null,crowds,lines,street,photo,groups=[],who=null,small=window.innerWidth<700,SP=12.4;
function reach(z){var a=[[2,46],[5,58],[9,72],[12,84],[15,102],[16,150]],i=1;while(i<a.length-1&&z>a[i][0])i++;var u=Math.max(0,Math.min(1,(z-a[i-1][0])/(a[i][0]-a[i-1][0])));return (a[i-1][1]+(a[i][1]-a[i-1][1])*u)*(small?1:1.25)}
function sized(g,m){var n=g.who.length;m*=Math.min(1,.5+.5*Math.sqrt(n/120));var r=SP*Math.sqrt(n)+(n>1?14:8);g.k=Math.min(n===1?1.5:1.25,m/r);g.r=r*g.k;return g}
/* towns whose crowds would touch become one crowd */
function gather(set,z,only){var m=reach(z),G=(only||Object.keys(HERE)).map(function(a){var w=HERE[a].filter(function(k){return set[k]});return w.length?sized({at:[a],who:w,p:map.project([AT[a][2],AT[a][3]],z)},m):null}).filter(Boolean);
 for(;;){var best=null;for(var i=0;i<G.length;i++)for(var j=i+1;j<G.length;j++){var d=G[i].p.distanceTo(G[j].p)-(G[i].r+G[j].r)-6;if(d<0&&(!best||d<best[0]))best=[d,i,j]}
  if(!best)return G;var a=G[best[1]],b=G[best[2]],na=a.who.length,nb=b.who.length,w=a.who.concat(b.who.filter(function(k){return a.who.indexOf(k)<0})).sort(function(x,y){return FAR[x]-FAR[y]});
  G.splice(best[2],1);G.splice(best[1],1,sized({at:na>=nb?a.at.concat(b.at):b.at.concat(a.at),who:w,p:a.p.multiplyBy(na).add(b.p.multiplyBy(nb)).divideBy(na+nb)},m))}}
var ABROAD={Sicily:1,Italy:1,Libya:1,Spain:1,'Normandy, France':1,France:1,Scotland:1,England:1,Ireland:1,Germany:1};
function title(g){if(g.at.length===1)return AT[g.at[0]][0];var n={},r=AT[g.at[0]][1];g.at.forEach(function(a){n[AT[a][1]]=(n[AT[a][1]]||0)+1});var R=Object.keys(n);
 if(R.length===1){var all=Object.keys(HERE).filter(function(a){return AT[a][1]===r}).length;if(g.at.length>2&&g.at.length>all*.55||g.at.length===all)return r}
 else if(n.Sicily>2)return 'Sicily and nearby';else if(R.length>1&&R.every(function(x){return /Scotland|England|Ireland|Germany|France/.test(x)}))return 'Britain and nearby';else if(R.length>2&&!R.some(function(x){return ABROAD[x]}))return n.Quebec||n.Ontario||n['Nova Scotia']?'U.S. and Canada':'United States';
 var big=g.at.slice().sort(function(a,b){return HERE[b].length-HERE[a].length});return AT[big[0]][0]+(g.at.length===2?' and '+AT[big[1]][0]:' and nearby')}
/* flashing rings for the people with photos or records, in one picture over the crowd (tree.js, the Photos button) */
function halo(o,w,k){var h=FT.lit()?o.filter(function(x){return FT.has[x[0]]}):[];return h.length?'<svg class="glow" width="'+w+'" height="'+w+'" viewBox="'+[-w/2/k,-w/2/k,w/k,w/k].map(function(v){return v.toFixed(1)}).join(' ')+'" aria-hidden="true">'+h.map(function(x){return '<ellipse cx="'+x[1].toFixed(1)+'" cy="'+(x[2]-5).toFixed(1)+'" rx="12" ry="21"/>'}).join('')+'</svg>':''}
function esc(t){return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;')}
function arc(a,b,bend){var p=map.project(map.unproject(a.p),4),q=map.project(map.unproject(b.p),4),d=q.subtract(p),c=p.add(q).divideBy(2).add(L.point(d.y,-d.x).multiplyBy((d.x<0?.2:-.2)*(bend||1))),o=[];for(var i=0;i<=24;i++){var t=i/24,u=1-t;o.push(map.unproject(p.multiplyBy(u*u).add(c.multiplyBy(2*u*t)).add(q.multiplyBy(t*t)),4))}return o}
function draw(){if(!map||$('map').getAttribute('data-view')!=='map')return;crowds.clearLayers();lines.clearLayers();var set=FT.pick(),near={};
 groups=gather(set,map.getZoom());groups.forEach(function(g,i){g.at.forEach(function(a){near[a]=i})});
 /* moves from town to town, as many people as made them */
 var M={};Object.keys(LIVES).forEach(function(k){if(!set[k]||who&&k!==who)return;LIVES[k].forEach(function(e,i,all){if(!i)return;var f=near[all[i-1].at],t=near[e.at],m=FT.side(k);if(f===t)return;var id=f+' '+t+m;(M[id]=M[id]||{f:groups[f],t:groups[t],n:0,m:m}).n++})});
 Object.keys(M).forEach(function(id){var x=M[id];L.polyline(arc(x.f,x.t,{m:1.5,a:2}[x.m]||1),{interactive:false,color:{m:'#a03a26',a:'#54408a'}[x.m]||'#1d5680',weight:who?4:1.6+Math.log(x.n),opacity:who?.95:.5,dashArray:who?null:'5 7'}).addTo(lines)});
 /* a label that would cover another one moves down */
 var put=[];groups.slice().sort(function(a,b){return a.p.y+a.r-b.p.y-b.r}).forEach(function(g){var w=(title(g).length+4)*7.4+18,y=g.p.y+g.r+6;g.low=0;while(put.some(function(q){return Math.abs(q[0]-g.p.x)<(q[2]+w)/2&&Math.abs(q[1]-y-g.low)<25}))g.low+=6;put.push([g.p.x,y+g.low,w])});
 groups.forEach(function(g){var n=g.who.length,o=[],i,a,r,w=Math.ceil(g.r*2+16),lit=!who||g.who.indexOf(who)>=0;for(i=0;i<n;i++){a=i*2.39996;r=n>1?SP*Math.sqrt(i+.35):0;o.push([g.who[i],r*Math.cos(a),r*Math.sin(a)+(n>1?3:4)])}
  o.sort(function(x,y){return x[2]-y[2]});g.tap=g.k>=.62;
  var label=title(g),words=label+', '+n+(n===1?' person':' people'),stop=who&&lit?LIVES[who].map(function(e,i){return [e,i+1]}).filter(function(x){return g.at.indexOf(x[0].at)>=0}):[];
  var s='<div class="crowd'+(g.tap?' tap':'')+(lit?'':' dim')+(who&&lit?' path':'')+'" style="width:'+w+'px"><svg width="'+w+'" height="'+w+'" viewBox="'+[-w/2/g.k,-w/2/g.k,w/g.k,w/g.k].map(function(v){return v.toFixed(1)}).join(' ')+'" aria-hidden="true">'+o.map(function(x){return figure(x[0],x[1],x[2],x[0]===who)}).join('')+'</svg>'+halo(o,w,g.k)+'<b'+(g.low?' style="margin-top:'+(g.low-6)+'px"':'')+'>'+esc(label)+(n>1?' <i>'+n+'</i>':'')+'</b>'+stop.map(function(x){return '<span>'+x[1]+'. '+(g.at.length>1?esc(AT[x[0].at][0])+': ':'')+esc(x[0].t.join(', '))+'</span>'}).join('')+'</div>';
  var m=L.marker(map.unproject(g.p),{icon:L.divIcon({className:'spot',html:s,iconSize:[w,w],iconAnchor:[w/2,w/2]}),alt:words,title:'',riseOnHover:true,zIndexOffset:who&&lit?9000:0}).addTo(crowds);
  m.getElement().setAttribute('aria-label',words);
  m.on('click',function(e){var f=e.originalEvent.target.closest('.f'),lab=e.originalEvent.target.closest('b,span');if(f&&g.tap&&!lab)FT.open(f.getAttribute('data-k'));else go(g,!!lab)});m.on('keypress',function(e){if(e.originalEvent.key==='Enter')go(g,true)})});
 var on=Object.keys(set).filter(function(k){return LIVES[k]}).length,off=Object.keys(set).length-on;
 $('count').textContent=on+(on===1?' person':' people')+' on the map'+(off?', '+off+' with no place recorded':'');
 if(FT.lit()){on=Object.keys(set).filter(function(k){return LIVES[k]&&FT.has[k]}).length;$('count').textContent=FT.lit(on)}}
/* a tap on a crowd: zoom until its towns come apart, or list the people of one town */
function go(g,list){if(g.at.length>1){var s=map.getSize(),W=s.x/2-30,H=s.y/2-84,set={},z,Q,big,I,part,best=null;g.who.forEach(function(k){set[k]=1});
  /* the first zoom that really divides it: two crowds with neither holding most of the people, or three with the largest under 85% */
  for(z=map.getZoom()+1;z<=16.5;z+=.5){Q=gather(set,z,g.at);Q.sort(function(a,b){return b.who.length-a.who.length});big=Q[0];I=[];Q.forEach(function(x){var e=L.bounds(I.concat([x]).map(function(y){return y.p})).getSize();if(e.x<W*2&&e.y<H*2)I.push(x)});part=big.who.length/g.who.length;if(!best||I.length>best.I.length)best={z:z,I:I};if(I.length>1&&part<.67||I.length>2&&part<.85){best={z:z,I:I};break}}
  z=best.z;I=best.I;var b=L.bounds(I.map(function(x){return x.p}));map.flyTo(map.unproject(b.getCenter().add([0,small?14:0]),z),z,{duration:.9});return}
 if(!list&&!g.tap&&map.getZoom()<15.9){map.flyTo([AT[g.at[0]][2],AT[g.at[0]][3]],16,{duration:.8});return}window.FamilyMap.place(g.at[0])}
function pad(z,side){return {paddingTopLeft:[side||56,90],paddingBottomRight:[side||56,small?130:110],maxZoom:z,duration:.9}}
function all(quick){var set=FT.pick(),B=[];Object.keys(HERE).forEach(function(a){if(HERE[a].some(function(k){return set[k]}))B.push([AT[a][2],AT[a][3]])});if(!B.length)return;if(quick)map.fitBounds(B,pad(11));else map.flyToBounds(B,pad(11))}
function path(k){who=k;$('trip').hidden=!k;if(k){$('trip').querySelector('b').textContent=name(k);var B=LIVES[k].map(function(e){return [AT[e.at][2],AT[e.at][3]]});map.flyToBounds(B,pad(B.length>1?15:11,small?98:150))}draw()}
function begin(){if(map)return true;if(!window.L&&document.readyState!=='complete'){window.addEventListener('load',function(){window.FamilyMap.show()},{once:true});return false}
 if(!window.L){$('count').textContent='The map needs an internet connection. Reload the page to try again.';return false}
 map=L.map('world-map',{zoomControl:false,attributionControl:false,scrollWheelZoom:false,zoomSnap:.25,zoomDelta:1,minZoom:1.5,maxZoom:18,maxBounds:[[-60,-190],[80,120]],maxBoundsViscosity:.6});
 L.control.attribution({position:'bottomleft',prefix:false}).addTo(map);
 street=L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,className:'warm',attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
 photo=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,attribution:'Pictures: Esri, Maxar'});
 lines=L.layerGroup().addTo(map);crowds=L.layerGroup().addTo(map);
 $('world-map').addEventListener('wheel',function(e){if(!e.ctrlKey&&!$('map').classList.contains('full'))return;e.preventDefault();map.setZoomAround(map.mouseEventToContainerPoint(e),map.getZoom()-e.deltaY/(e.ctrlKey?60:240),{animate:false})},{passive:false});
 map.setView([38,-10],3);map.on('zoomend',draw);map.on('resize',function(){small=window.innerWidth<700});return true}
$('sat').onclick=function(){var on=this.getAttribute('aria-pressed')!=='true';this.setAttribute('aria-pressed',String(on));this.textContent=on?'Map':'Satellite';map.removeLayer(on?street:photo);map.addLayer(on?photo:street)};
$('trip').querySelector('button').onclick=function(){path(null)};
window.FamilyMap={LIVES:LIVES,HERE:HERE,AT:AT,
 show:function(){if(!begin())return;map.invalidateSize();if(!map.started){map.started=true;all(true)}draw()},
 filter:function(){if(!map)return;who=null;$('trip').hidden=true;draw();all()},
 path:function(k){if(!LIVES[k]||!map)return false;if(!FT.pick()[k])FT.everyone();path(k);return true},
 zoom:function(d){map.setZoom(map.getZoom()+d)},all:function(){who=null;$('trip').hidden=true;draw();all()},size:function(){if(map){map.invalidateSize();all()}},
 state:function(){return {map:map,groups:groups,who:who}}};
})();
