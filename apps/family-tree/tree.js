/* The family tree: one drawing of everyone in people.js, with filters.
   Mario is at the trunk. Direct ancestors are cards on the branches; their brothers, sisters and those people's families
   hang beside them as a list of leaves. His wife Amanda's tree is the same drawing upside down, below the ground. Filters choose the side, how much family and how many generations; the round buttons
   on a card open or close that one branch. window.FamilyTree has what card.js needs. */
(function(){
var D=window.FamilyPeople,P=D.people,ROOT=D.root,$=function(i){return document.getElementById(i)};
/* ---- who is related to whom ---- */
var KID={},WED={};
function add(o,k,v){(o[k]=o[k]||[]);if(o[k].indexOf(v)<0)o[k].push(v)}
Object.keys(P).forEach(function(k){var p=P[k];if(p[7])add(KID,p[7],k);if(p[8])add(KID,p[8],k);if(p[7]&&p[8]){add(WED,p[7],p[8]);add(WED,p[8],p[7])}});
D.couples.forEach(function(c){add(WED,c[0],c[1]);add(WED,c[1],c[0])});
function yr(t){var m=/\b\d{3,4}\b/.exec(t);return m?+m[0]:0}
Object.keys(KID).forEach(function(k){KID[k].sort(function(a,b){return (yr(P[a][3])||9999)-(yr(P[b][3])||9999)})});
function parents(k){return [P[k][7],P[k][8]].filter(Boolean)}
function kids(k){return KID[k]||[]}
function weds(k){return WED[k]||[]}
function name(k){return (P[k][0]+' '+P[k][1]).trim()}
function years(k){var p=P[k],a=yr(p[3]),b=yr(p[5]);if(/after|before/.test(p[5]))b=/after|before/.exec(p[5])[0]+' '+b;return a&&b?a+' to '+b:a?'born '+a:b?'died '+b:''}
function sibs(k){var o=[];parents(k).forEach(function(q){kids(q).forEach(function(c){if(c!==k&&o.indexOf(c)<0)o.push(c)})});return o}
/* GEN: steps up from Mario, for direct ancestors; DOWN: the child each was reached through */
var GEN={},DOWN={},q0=[ROOT];GEN[ROOT]=0;
while(q0.length){var c0=q0.shift();parents(c0).forEach(function(x){if(GEN[x]===undefined){GEN[x]=GEN[c0]+1;DOWN[x]=c0;q0.push(x)}})}
/* HERS: the same for his wife, whose tree hangs below the ground */
var WIFE=D.partner,HERS={},q2=[WIFE];HERS[WIFE]=0;
while(q2.length){var c2=q2.shift();parents(c2).forEach(function(x){if(HERS[x]===undefined){HERS[x]=HERS[c2]+1;DOWN[x]=c2;q2.push(x)}})}
function line(k){return GEN[k]!==undefined||HERS[k]!==undefined}
function near(k){return GEN[k]!==undefined?GEN[k]:HERS[k]!==undefined?HERS[k]:99}
var DEEP=Math.max.apply(null,Object.keys(GEN).map(function(k){return GEN[k]}));
/* VIA: the next person on the shortest way back to Mario */
var VIA={},q1=[ROOT];VIA[ROOT]=null;
while(q1.length){var c1=q1.shift();parents(c1).concat(kids(c1),weds(c1)).forEach(function(x){if(VIA[x]===undefined){VIA[x]=c1;q1.push(x)}})}
function ups(k){var o={},q=[k];o[k]=0;while(q.length){var c=q.shift();parents(c).forEach(function(x){if(o[x]===undefined){o[x]=o[c]+1;q.push(x)}})}return o}
function blood(k,g){var u=ups(k),b=null;Object.keys(u).forEach(function(x){if(g[x]===undefined)return;var t=u[x]+g[x];if(!b||t<b[0]||(t===b[0]&&u[x]<b[1]))b=[t,u[x],g[x]]});return b?window.FamilyKin(b[2],b[1],P[k][2]):''}
function rel(k){if(k===ROOT)return 'Where this tree starts';if(k===WIFE)return "Mario's wife";var b=blood(k,GEN),her=P[WIFE][0];if(b)return "Mario's "+b;b=blood(k,HERS);if(b)return her+"'s "+b;
 var o='';weds(k).forEach(function(w){var h=blood(w,GEN),a=h?'':blood(w,HERS);if(!o&&(h||a)&&w!==ROOT&&w!==WIFE)o=(P[k][2]==='F'?'Wife':'Husband')+' of '+name(w)+', '+(h?'Mario':her)+"'s "+(h||a)});if(o)return o;
 return VIA[k]===undefined?'':'Related to '+(side(k)==='a'?her:'Mario')+' by marriage'}
function sure(k){return P[k][16]!==0}
/* not confirmed, or behind a parent link that is doubtful */
function doubt(k){if(!sure(k))return true;for(var z=VIA[k];z;z=VIA[k]){if(P[z][9]&&parents(z).indexOf(k)>=0||!sure(z))return true;k=z}return false}
/* which side of the family: 'd' dad's, 'm' mom's, 'a' Amanda's */
function side(k){while(k&&VIA[k]!==ROOT)k=VIA[k];return k===P[ROOT][7]?'d':k===P[ROOT][8]?'m':k===WIFE?'a':''}
/* ---- what is shown ---- */
/* the tree and the map keep their own choice of filters; the map starts with everyone */
var small=window.innerWidth<700,view='tree',FOR={tree:{side:'',who:0,gens:small?2:4},map:{side:'',who:2,gens:99}},F=FOR.tree,OPEN={up:{},out:{},fam:{}},mark='';
/* everyone with something to open on their card: a photo, or a record in records.js. LIT: they are flashing; it keeps what the tree looked like before */
var HAS={},LIT=null;Object.keys(P).forEach(function(k){if(P[k][14]&&P[k][14].length)HAS[k]=1});window.FamilyRecords.list.forEach(function(r){r[0].forEach(function(k){HAS[k]=1})});
function isOpen(t,k,d){return OPEN[t][k]!==undefined?OPEN[t][k]:d}
/* ---- layout, in drawing units ---- */
var CW=176,CH=92,PW=204,PH=36,ROW=43,IN=24,N,R,BOX;
/* the leaves beside a card: rows {k, l: level, t: '' brother, sister or child, 'w' husband or wife, 'f'/'m' father or mother of the row above, n: hidden relatives} */
function leaves(n){var a=n.k,rows=[],used={};used[a]=1;
 function push(k,l,t){used[k]=1;var r={k:k,l:l,t:t,n:0};rows.push(r);return r}
 function family(k){return weds(k).concat(kids(k)).filter(function(x){return !used[x]})}
 function fam(k,l){weds(k).forEach(function(w){if(!used[w]){push(w,l,'w');inlaws(w,l+1)}});kids(k).forEach(function(c){if(!used[c])one(c,l,'')})}
 function one(k,l,t){var r=push(k,l,t),f=family(k);r.any=f.length;if(!f.length||line(k))return;if(isOpen('fam',k,F.who>1))fam(k,l+1);else r.n=f.length}
 function inlaws(w,l){parents(w).forEach(function(x){if(!used[x]&&!line(x))push(x,l,P[x][2]==='F'?'m':'f')});
  weds(w).concat(kids(w)).forEach(function(x){if(used[x]||line(x))return;if(WED[w]&&WED[w].indexOf(x)>=0){push(x,l,'w');kids(x).forEach(function(c){if(!used[c])one(c,l+1,'')})}else one(x,l,'')});
  parents(w).forEach(function(x){kids(x).forEach(function(c){if(!used[c]&&!line(c))one(c,l,'')})})}
 weds(a).forEach(function(w){if(!line(w)){push(w,0,'w');inlaws(w,1)}});
 sibs(a).forEach(function(s){if(!used[s])one(s,0,'')});return rows}
function layout(){N=[];var seen={};
 function up(k,d,q,child,left){var n={k:k,d:d,q:q||!sure(k),c:child,left:left,rows:[]},ps=parents(k);N.push(n);
  if(k===ROOT)ps=ps.filter(function(x){return !F.side||x===P[ROOT][{d:7,m:8}[F.side]]});
  if(seen[k])n.dup=true;seen[k]=1;
  n.has=!n.dup&&ps.length>0;n.side=!n.dup&&(d>0||k===WIFE)?sibs(k).length+weds(k).filter(function(w){return !line(w)}).length:0;
  n.upOpen=n.has&&(!d||isOpen('up',k,d<F.gens));n.outOpen=n.side>0&&isOpen('out',k,F.who>0);
  if(n.outOpen)n.rows=leaves(n);
  var w=n.rows.length?PW+IN*Math.max.apply(null,n.rows.map(function(r){return r.l}))+50:0,l=CW/2+11+(left?w:0),r=CW/2+11+(left?0:w);n.w=w;
  var a=n.upOpen?ps.map(function(x,i){return up(x,d+1,n.q||!!P[k][9],n,P[x][2]!=='F')}):[];
  if(a[1]){var gap=0,i,A=a[0],Z=a[1];for(i=0;i<Math.min(A.R.length,Z.L.length);i++)gap=Math.max(gap,A.R[i]-Z.L[i]);
   gap=Math.max(gap,A.x-Z.x+CW+22);Z.s.forEach(function(m){m.x+=gap});Z.L=Z.L.map(function(v){return v+gap});Z.R=Z.R.map(function(v){return v+gap});
   n.x=(A.x+Z.x)/2;n.s=[n].concat(A.s,Z.s);n.L=[n.x-l];n.R=[n.x+r];
   for(i=0;i<Math.max(A.L.length,Z.L.length);i++){n.L.push(Math.min(i<A.L.length?A.L[i]:1e9,i<Z.L.length?Z.L[i]:1e9));n.R.push(Math.max(i<A.R.length?A.R[i]:-1e9,i<Z.R.length?Z.R[i]:-1e9))}}
  else if(a[0]){n.x=a[0].x;n.s=[n].concat(a[0].s);n.L=[n.x-l].concat(a[0].L);n.R=[n.x+r].concat(a[0].R)}
  else{n.x=0;n.s=[n];n.L=[-l];n.R=[r]}
  return n}
 var root=up(ROOT,0,false,null,true),his=N,hers=null,ends;R={};
 if(WIFE&&(!F.side||F.side==='a')){N=[];hers=up(WIFE,0,false,null,true);var dx=root.x-hers.x;N.forEach(function(n){n.x+=dx;n.down=true});ends=[stack(his),stack(N)];N=his.concat(N);
  BOX=[Math.min(Math.min.apply(null,root.L),Math.min.apply(null,hers.L)+dx)-30,ends[0]-60,Math.max(Math.max.apply(null,root.R),Math.max.apply(null,hers.R)+dx)+30,ends[1]+50]}
 else BOX=[Math.min.apply(null,root.L)-30,stack(N)-60,Math.max.apply(null,root.R)+30,170];
 /* the rows of one tree: his go up from the ground, hers go down from it; returns the far end */
 function stack(N){var band=[],gut=[],y=N[0].down?252:0,top=[],down=N[0].down;
 N.forEach(function(n){band[n.d]=Math.max(band[n.d]||CH,n.rows.length*ROW);if(n.c)gut[n.d]=Math.max(gut[n.d]||0,Math.abs(n.x-n.c.x))});
 band.forEach(function(h,d){var g=d?Math.max(118,Math.min(300,(gut[d]||0)*.2)):0;if(down){y+=g;top[d]=y;y+=h}else{y-=g+h;top[d]=y}});
 N.forEach(function(n){n.y=top[n.d]+CH/2;n.foot=top[n.d]+band[n.d];if(!R[n.k])R[n.k]=[n.x,n.y,n];
  n.rows.forEach(function(r,i){r.x=n.left?n.x-CW/2-30-r.l*IN-PW/2:n.x+CW/2+30+r.l*IN+PW/2;r.y=top[n.d]+PH/2+i*ROW;if(!R[r.k])R[r.k]=[r.x,r.y,n]})});
 return y}}
/* everyone the present filters let through, for the map */
function pick(){var was=[OPEN,N,R,BOX],set={};OPEN={up:{},out:{},fam:{}};layout();N.forEach(function(n){set[n.k]=1;n.rows.forEach(function(r){set[r.k]=1})});OPEN=was[0];N=was[1];R=was[2];BOX=was[3];return set}
/* ---- drawing ---- */
var svg=$('tree'),world=$('world');
function esc(t){return String(t).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;')}
function fit(t,max,z,least){while(t.length*z*.52>max&&z>least)z--;return z}
var TRUNK='M-84 128C-46 84 -40 40 -38 -20L38 -20C40 40 46 84 84 128C50 114 28 120 0 132C-26 120 -52 114 -84 128Z';
function draw(){layout();var s=7;function rnd(){s=(s*16807)%2147483647;return s/2147483647}
 var greens=['#a9c78c','#b8d29b','#9bbd80','#c3daa8','#aecb93'],H=[],lots=N.length>70;
 function f(v){return v.toFixed(0)}
 H.push('<ellipse cx="'+f(N[0].x)+'" cy="118" rx="'+f(Math.min(900,Math.max(300,(BOX[2]-BOX[0])*.4)))+'" ry="26" fill="#b9cfa0"/>');
 N.forEach(function(n){if(n.d<2)return;var i,k=lots?4:7;for(i=0;i<k;i++)H.push('<circle cx="'+f(n.x+(rnd()-.5)*220)+'" cy="'+f(n.y+(rnd()-.5)*150)+'" r="'+f(52+rnd()*42)+'" fill="'+greens[Math.floor(rnd()*5)]+'"/>');
  for(i=0;i<n.rows.length;i+=3)H.push('<circle cx="'+f(n.rows[i].x+(rnd()-.5)*120)+'" cy="'+f(n.rows[i].y+(rnd()-.5)*60)+'" r="'+f(70+rnd()*46)+'" fill="'+greens[Math.floor(rnd()*5)]+'"/>')});
 H.push('<g fill="#7a5636"><path transform="translate('+f(N[0].x)+' -10)" d="'+TRUNK+'"/>'+(N.some(function(n){return n.down})?'<path transform="translate('+f(N[0].x)+' 256) scale(1 -1)" d="'+TRUNK+'"/><ellipse cx="'+f(N[0].x)+'" cy="123" rx="82" ry="9"/>':''));
 var W=[0,56,38,26,18,13,10,8];
 N.forEach(function(n){if(!n.c)return;var x0=n.c.x,y0=n.down?n.c.foot-2:n.c.y-CH/2+8,x1=n.x,y1=n.down?n.y-CH/2+8:n.foot,m=(y0+y1)/2,w0=W[n.d]||7,w1=W[n.d+1]||6,L=[],Z=[],i,t,u,x,y,dx,dy,h,w;
  var cuts=Math.min(70,20+Math.round(Math.abs(x1-x0)/70));for(i=0;i<=cuts;i++){t=i/cuts;u=1-t;x=u*u*u*x0+3*u*u*t*x0+3*u*t*t*x1+t*t*t*x1;y=u*u*u*y0+3*u*u*t*m+3*u*t*t*m+t*t*t*y1;dx=6*u*t*(x1-x0);dy=3*u*u*(m-y0)+3*t*t*(y1-m);h=Math.sqrt(dx*dx+dy*dy)||1;w=(w0+(w1-w0)*t)/2;
   L.push((x-dy/h*w).toFixed(1)+' '+(y+dx/h*w).toFixed(1));Z.unshift((x+dy/h*w).toFixed(1)+' '+(y-dx/h*w).toFixed(1))}
  H.push('<path d="M'+L.concat(Z).join('L')+'Z"/>');if(n.down){if(n.c.foot-(n.c.y+CH/2)>1)H.push('<rect x="'+(x0-w0/2)+'" y="'+f(n.c.y)+'" width="'+w0+'" height="'+f(n.c.foot-n.c.y)+'"/>')}
  else if(y1-(n.y+CH/2)>1)H.push('<rect x="'+(x1-w1/2)+'" y="'+f(n.y)+'" width="'+w1+'" height="'+f(y1-n.y+1)+'"/>')});
 H.push('</g><g class="small">');
 if(!lots)N.forEach(function(n){if(n.d<2)return;for(var i=0;i<8;i++)H.push('<path d="M0 0C8 -14 26 -14 34 0C26 14 8 14 0 0Z" fill="'+['#6f9a55','#7fa963','#5f8a48'][i%3]+'" transform="translate('+f(n.x+(rnd()-.5)*240)+' '+f(n.y+(rnd()-.5)*165)+') rotate('+f(rnd()*360)+')"/>')});
 H.push('</g><g fill="none" stroke="#7a5636" stroke-width="4" stroke-linecap="round" class="small">');
 N.forEach(function(n){var last=[],g=n.left?1:-1;n.rows.forEach(function(r){var e=r.x+g*PW/2,x=e+g*13,from=r.l?last[r.l-1]:null;
   H.push('<path d="M'+f(x)+' '+f(from?from.y+PH/2:n.y)+'V'+f(r.y)+'H'+f(e)+(r.l?'':'M'+f(x)+' '+f(n.y)+'H'+f(n.x-g*CW/2))+'"/>');last[r.l]=r})});
 H.push('</g>');
 N.forEach(function(n){n.rows.forEach(function(r){var p=P[r.k],y=yr(p[3]),own=P[n.k][1],t,twice=line(r.k);
   var room=PW-26-(y?38:0),z,g=p[0].split(' '),i=g.length;
   /* long names lose their later given names before the letters get too small */
   do{t=(r.t==='w'?'& ':r.t==='f'?'father: ':r.t==='m'?'mother: ':'')+g.slice(0,i).join(' ')+(p[1]&&(p[1]!==own||r.t==='w')?' '+p[1]:'');z=fit(t,room,20,13)}while(--i>0&&z<16);if(t.length*z*.52>room)t=t.slice(0,Math.floor(room/z/.52)-1)+'\u2026';
   H.push('<g class="p k'+(n.q||!sure(r.k)?' q':'')+(r.t?' w':'')+(r.k===mark?' hit':'')+'" data-k="'+r.k+'" tabindex="0" role="button" aria-label="'+esc(name(r.k)+', '+rel(r.k)+(twice?', also on a branch of the tree':''))+'"><rect x="'+f(r.x-PW/2)+'" y="'+f(r.y-PH/2)+'" width="'+PW+'" height="'+PH+'" rx="18"/><text x="'+f(r.x-(y?17:0))+'" y="'+f(r.y+z*.34)+'" style="font-size:'+z+'px">'+esc(t)+'</text>'+(y?'<text class="y" x="'+f(r.x+PW/2-28)+'" y="'+f(r.y+5)+'">'+y+'</text>':'')+(p[14]&&p[14].length?'<circle cx="'+f(r.x+(n.left?1:-1)*(PW/2-12))+'" cy="'+f(r.y-PH/2+2)+'" r="7" fill="#5b4128"/>':'')+'</g>');
   if(r.any&&!line(r.k))H.push(knob('fam',r.k,r.x+(n.left?-1:1)*(PW/2+2),r.y,r.n?'+'+r.n:'\u2212',(r.n?'Show ':'Hide ')+'the family of '+name(r.k),!r.n))})});
 N.forEach(function(n){var k=n.k,p=P[k],y=years(k),a=p[0].replace(/ \(.*/,''),g=a.split(' ');if(a.charAt(0)==='(')a='(not known)';else if(g.length>2)a=g.slice(0,2).join(' ');var b=p[1]||a,x=n.x,z=fit(a,CW-14,27,16),v=fit(b,CW-14,27,15);
  H.push('<g class="p'+(n.q?' q':'')+(n.dup?' dup':'')+(k===ROOT?' me':'')+(k===mark?' hit':'')+'" data-k="'+k+'" tabindex="0" role="button" aria-label="'+esc(name(k)+', '+rel(k)+(n.q?', to confirm':'')+(n.dup?', shown a second time':''))+'"><rect x="'+f(x-CW/2)+'" y="'+f(n.y-CH/2)+'" width="'+CW+'" height="'+CH+'" rx="16"/>'
   +(p[1]?'<text x="'+f(x)+'" y="'+f(n.y-(y?17:5))+'" style="font-size:'+z+'px">'+esc(a)+'</text>':'')+'<text class="l" x="'+f(x)+'" y="'+f(n.y+(y?13:24))+'" style="font-size:'+v+'px">'+esc(b)+'</text>'+(y?'<text class="y" x="'+f(x)+'" y="'+f(n.y+37)+'">'+y+'</text>':'')
   +(p[14]&&p[14].length?'<g fill="#5b4128"><circle cx="'+f(x+CW/2-8)+'" cy="'+f(n.y-CH/2+6)+'" r="16"/><rect x="'+f(x+CW/2-17)+'" y="'+f(n.y-CH/2+1)+'" width="18" height="12" rx="3" style="fill:#fff;stroke:none"/><circle cx="'+f(x+CW/2-8)+'" cy="'+f(n.y-CH/2+7)+'" r="3.6"/></g>':'')+'</g>');
  if(n.has&&n.d)H.push(knob('up',k,x,n.y+(n.down?CH/2+13:-CH/2-2),n.upOpen?'\u2212':'+',(n.upOpen?'Hide':'Show')+' the parents of '+name(k),n.upOpen));
  if(n.side)H.push(knob('out',k,x+(n.left?-1:1)*(CW/2),n.y+CH/2-10,n.outOpen?'\u2212':'+'+n.side,(n.outOpen?'Hide':'Show')+' the brothers and sisters of '+name(k),n.outOpen))});
 world.innerHTML=H.join('');
 var set={};N.forEach(function(n){set[n.k]=1;n.rows.forEach(function(r){set[r.k]=1})});var c=Object.keys(set).length,all=Object.keys(VIA).length;
 $('count').textContent=c>=all?'Everyone: '+c+' people':'Showing '+c+' of '+all+' people';window.FamilyTree.shown=set;glow()}
/* the flashing frames lie in their own picture over the tree, so only that one layer fades and a phone need not repaint the tree */
function glow(){var o=[],who={};function ring(k,x,y,w,h,r){who[k]=1;o.push('<rect x="'+(x-w/2-5).toFixed(0)+'" y="'+(y-h/2-5).toFixed(0)+'" width="'+(w+10)+'" height="'+(h+10)+'" rx="'+r+'"/>')}
 if(LIT)N.forEach(function(n){if(HAS[n.k])ring(n.k,n.x,n.y,CW,CH,20);n.rows.forEach(function(r){if(HAS[r.k])ring(r.k,r.x,r.y,PW,PH,22)})});
 $('glow').firstElementChild.innerHTML=o.join('');if(LIT)$('count').textContent=lit(Object.keys(who).length)}
function lit(n){return 'Flashing '+n+(n===1?' person':' people')}
function knob(t,k,x,y,txt,say,open){var w=txt.length>1?txt.length*10+16:30;return '<g class="knob'+(open?' o':'')+'" data-t="'+t+'" data-j="'+k+'" tabindex="0" role="button" aria-label="'+esc(say)+'"><rect class="pad" x="'+(x-w/2-9).toFixed(0)+'" y="'+(y-24).toFixed(0)+'" width="'+(w+18)+'" height="48"/><rect x="'+(x-w/2).toFixed(0)+'" y="'+(y-15).toFixed(0)+'" width="'+w+'" height="30" rx="15"/><text x="'+x.toFixed(0)+'" y="'+(y+7).toFixed(0)+'">'+txt+'</text></g>'}
/* ---- moving around: V = [scale, x, y] ---- */
var V=[1,0,0],anim=0,calm=window.matchMedia('(prefers-reduced-motion:reduce)');
/* the part of the box the buttons leave free */
function free(){return svg.clientHeight-(small?58:0)}
function low(){return Math.min(.5,fitAll()[0])*.8}
function put(v){V=v;var at='translate('+v[1].toFixed(1)+' '+v[2].toFixed(1)+') scale('+v[0].toFixed(4)+')';world.setAttribute('transform',at);$('glow').firstElementChild.setAttribute('transform',at);var far=v[0]<.17;if(far!==svg.classList.contains('far')||$('tip').hidden===far){svg.classList.toggle('far',far);$('tip').hidden=!far}}
function hold(v){var w=svg.clientWidth,h=svg.clientHeight,s=v[0],m=70;return [s,Math.min(w-m-BOX[0]*s,Math.max(m-BOX[2]*s,v[1])),Math.min(h-m-BOX[1]*s,Math.max(m-BOX[3]*s,v[2]))]}
function glide(v){cancelAnimationFrame(anim);v=hold(v);if(calm.matches||document.hidden){put(v);return}var a=V.slice(),t0=performance.now();(function f(t){var x=Math.min(1,Math.max(0,(t-t0)/380)),e=x*x*(3-2*x),s=a[0]*Math.pow(v[0]/a[0],e);
  /* keep the path straight on screen while the scale changes */
  var k=Math.abs(v[0]-a[0])<1e-6?e:(s-a[0])/(v[0]-a[0]);put(x<1?[s,a[1]+(v[1]-a[1])*k,a[2]+(v[2]-a[2])*k]:v);if(x<1)anim=requestAnimationFrame(f)})(t0)}
function fitAll(){var w=svg.clientWidth,t=small?46:0,h=free()-t,s=Math.min(1,w/(BOX[2]-BOX[0]),h/(BOX[3]-BOX[1]));return [s,w/2-(BOX[0]+BOX[2])/2*s,t+h/2-(BOX[1]+BOX[3])/2*s]}
function zoom(f,x,y){if(x===undefined){x=svg.clientWidth/2;y=svg.clientHeight/2}var s=Math.max(low(),Math.min(2,V[0]*f));return [s,x-(x-V[1])*s/V[0],y-(y-V[2])*s/V[0]]}
function center(k,s){var r=R[k];return [s,svg.clientWidth/2-r[0]*s,free()/2-r[1]*s]}
/* move as little as possible to bring a part of the drawing into view */
function into(b){var s=V[0],w=svg.clientWidth,h=free(),m=14,x=V[1],y=V[2];
 if(b[0]*s+x<m)x=m-b[0]*s;else if(b[2]*s+x>w-m)x=Math.max(w-m-b[2]*s,m-b[0]*s);
 if(b[1]*s+y<m+34)y=m+34-b[1]*s;else if(b[3]*s+y>h-m)y=Math.max(h-m-b[3]*s,m+34-b[1]*s);
 if(x!==V[1]||y!==V[2])glide([s,x,y])}
function around(L,pw,ph){return [Math.min.apply(null,L.map(function(r){return r.x}))-pw/2-26,Math.min.apply(null,L.map(function(r){return r.y}))-ph/2-20,Math.max.apply(null,L.map(function(r){return r.x}))+pw/2+26,Math.max.apply(null,L.map(function(r){return r.y}))+ph/2+20]}
/* redraw, keeping one person where they are on the screen */
function redraw(k){var a=k&&R[k]&&[R[k][0]*V[0]+V[1],R[k][1]*V[0]+V[2]];draw();if(a&&R[k])put(hold([V[0],a[0]-R[k][0]*V[0],a[1]-R[k][1]*V[0]]))}
function filter(){if(view==='map'){press();window.FamilyMap.filter();return}OPEN={up:{},out:{},fam:{}};mark='';if(LIT)unfoldLit();draw();press();glide(fitAll())}
/* tree or map */
function look(v){if(v===view)return;view=v;F=FOR[v];$('map').setAttribute('data-view',v);$('sat').hidden=v!=='map';$('mario').hidden=v==='map';$('tip').hidden=true;if(v==='tree')$('trip').hidden=true;press();
 if(v==='map')window.FamilyMap.show();else{wide=0;if(LIT)unfoldLit();draw();put(hold(V[0]===1&&!V[1]?fitAll():V))}}
document.querySelectorAll('[data-look]').forEach(function(b){b.onclick=function(){look(b.getAttribute('data-look'))}});
function press(){document.querySelectorAll('[data-look]').forEach(function(b){b.setAttribute('aria-pressed',String(b.getAttribute('data-look')===view))});document.querySelectorAll('.key').forEach(function(b){b.hidden=b.getAttribute('data-for')!==view});document.querySelectorAll('[data-f]').forEach(function(b){b.setAttribute('aria-pressed',String(String(F[b.getAttribute('data-f')])===b.getAttribute('data-v')))})}
document.querySelectorAll('[data-f]').forEach(function(b){b.onclick=function(){var f=b.getAttribute('data-f'),v=b.getAttribute('data-v');F[f]=f==='side'?v:+v;filter()}});
/* open whatever hides this person */
function unfold(k){function branch(a){while(a=DOWN[a])if(DOWN[a])OPEN.up[a]=true}
 if(line(k))branch(k);else{var c=k,a;while(!line(VIA[c])){c=VIA[c];OPEN.fam[c]=true}a=weds(VIA[c]).indexOf(c)>=0?VIA[c]:DOWN[VIA[c]];branch(a);OPEN.out[a]=true}}
/* the way VIA leads to someone is not always the way they are drawn (two families joined by two marriages): find them in the fully open tree and open the rows above them */
function dig(k){var was=[OPEN,F.who,F.gens],to=null;OPEN={up:{},out:{},fam:{}};F.who=2;F.gens=99;layout();
 N.forEach(function(n){for(var i=0;!to&&i<n.rows.length;i++)if(n.rows[i].k===k){to=[n.k];for(var l=n.rows[i].l;i>=0;i--)if(n.rows[i].l<l){l=n.rows[i].l;to.push(n.rows[i].k)}return}});
 OPEN=was[0];F.who=was[1];F.gens=was[2];if(!to)return;var a=to.shift();OPEN.out[a]=true;to.forEach(function(x){OPEN.fam[x]=true});while(a=DOWN[a])if(DOWN[a])OPEN.up[a]=true}
function unfoldLit(){OPEN={up:{},out:{},fam:{}};Object.keys(HAS).forEach(function(k){if(VIA[k]!==undefined&&(!F.side||side(k)===F.side))unfold(k)})}
/* the Photos button: bring everyone with photos or records into view and flash them; pressed again, the tree goes back as it was */
$('flash').onclick=function(){var on=!LIT,was=LIT;this.setAttribute('aria-pressed',String(on));$('map').classList.toggle('lit',on);
 if(on){LIT={o:OPEN,v:V,f:JSON.stringify(FOR.tree)};if(view==='map'){window.FamilyMap.all();return}mark='';unfoldLit();draw();glide(fitAll());return}
 LIT=null;var same=was.f===JSON.stringify(FOR.tree);OPEN=same?was.o:{up:{},out:{},fam:{}};draw();if(view==='map')window.FamilyMap.show();else glide(same?was.v:fitAll())};
/* open whatever hides this person, then go to them */
function reveal(k){if(!P[k]||VIA[k]===undefined)return false;look('tree');if(F.side&&side(k)&&side(k)!==F.side){F.side='';press()}
 unfold(k);
 mark=k;draw();if(!R[k]){dig(k);draw()}if(!R[k])return false;glide(center(k,Math.max(V[0],small?.7:.8)));return true}
/* fingers, mouse and trackpad */
var T={},moved=false,g0=null,speed=[0,0,0];
function pts(){return Object.keys(T).map(function(i){return T[i]})}
function grip(){var p=pts();if(!p.length){g0=null;return}var r=svg.getBoundingClientRect(),x=(p[0][0]+(p[1]||p[0])[0])/2-r.left,y=(p[0][1]+(p[1]||p[0])[1])/2-r.top;g0={x:x,y:y,d:p[1]?Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1])||1:0,v:V.slice()}}
svg.addEventListener('pointerdown',function(e){if(e.button)return;cancelAnimationFrame(anim);if(!pts().length)moved=false;T[e.pointerId]=[e.clientX,e.clientY];speed=[0,0,e.timeStamp];grip()});
window.addEventListener('pointermove',function(e){if(!T[e.pointerId]||!g0)return;var o=T[e.pointerId];T[e.pointerId]=[e.clientX,e.clientY];var p=pts(),r=svg.getBoundingClientRect(),x=(p[0][0]+(p[1]||p[0])[0])/2-r.left,y=(p[0][1]+(p[1]||p[0])[1])/2-r.top;
 if(!moved&&!g0.d&&Math.hypot(x-g0.x,y-g0.y)<8)return;moved=true;svg.classList.add('drag');
 var s=g0.v[0];if(g0.d&&p[1])s=Math.max(low(),Math.min(2,s*Math.hypot(p[0][0]-p[1][0],p[0][1]-p[1][1])/g0.d));
 put(hold([s,x-(g0.x-g0.v[1])*s/g0.v[0],y-(g0.y-g0.v[2])*s/g0.v[0]]));var dt=Math.max(1,e.timeStamp-speed[2]);speed=[speed[0]*.6+.4*(e.clientX-o[0])/dt,speed[1]*.6+.4*(e.clientY-o[1])/dt,e.timeStamp]});
function lift(e){if(!T[e.pointerId])return;delete T[e.pointerId];if(pts().length){grip();return}g0=null;svg.classList.remove('drag');
 if(moved&&!calm.matches&&e.timeStamp-speed[2]<60&&Math.hypot(speed[0],speed[1])>.25){var l=performance.now(),vx=speed[0],vy=speed[1];(function f(t){var d=Math.min(40,t-l);l=t;put(hold([V[0],V[1]+vx*d,V[2]+vy*d]));var k=Math.pow(.994,d);vx*=k;vy*=k;if(Math.hypot(vx,vy)>.03)anim=requestAnimationFrame(f)})(l)}}
window.addEventListener('pointerup',lift);window.addEventListener('pointercancel',lift);
svg.addEventListener('wheel',function(e){var full=$('map').classList.contains('full');if(!e.ctrlKey&&!full)return;e.preventDefault();cancelAnimationFrame(anim);var r=svg.getBoundingClientRect();put(hold(e.ctrlKey?zoom(Math.exp(-e.deltaY/200),e.clientX-r.left,e.clientY-r.top):[V[0],V[1]-e.deltaX,V[2]-e.deltaY]))},{passive:false});
function act(e){var b=e.target.closest('[data-t]');if(b){var t=b.getAttribute('data-t'),j=b.getAttribute('data-j'),key='[data-t="'+t+'"][data-j="'+j+'"]';
  var on=!b.classList.contains('o');OPEN[t][j]=on;redraw(j);if(on&&R[j]){var n=R[j][2],L=t==='up'?N.filter(function(x){return x.c===n}):n.rows;if(L.length){if(t==='fam'){var i=0;while(L[i].k!==j)i++;var l=L[i].l,z=i+1;while(z<L.length&&L[z].l>l)z++;L=L.slice(i,z)}into(around(t==='up'?L.concat([n]):L,t==='up'?CW:PW,t==='up'?CH:PH))}}var again=world.querySelector(key);if(again&&e.type==='keydown')again.focus();return true}
 b=e.target.closest('[data-k]');if(b){window.FamilyTree.open(b.getAttribute('data-k'));return true}}
svg.addEventListener('click',function(e){if(moved){moved=false;return}if(svg.classList.contains('far')){var r=svg.getBoundingClientRect();glide(zoom((small?.5:.6)/V[0],e.clientX-r.left,e.clientY-r.top));return}act(e)});
svg.addEventListener('keydown',function(e){if((e.key==='Enter'||e.key===' ')&&act(e)){e.preventDefault();return}var m={ArrowLeft:[90,0],ArrowRight:[-90,0],ArrowUp:[0,90],ArrowDown:[0,-90]}[e.key];if(m){e.preventDefault();put(hold([V[0],V[1]+m[0],V[2]+m[1]]))}});
/* tabbing to someone off the edge brings them in */
svg.addEventListener('focusin',function(e){var b=e.target.closest('[data-k],[data-j]');if(!b||!e.target.matches(':focus-visible'))return;svg.scrollLeft=svg.scrollTop=0;var r=b.getBoundingClientRect(),q=svg.getBoundingClientRect();if(r.left<q.left||r.right>q.right||r.top<q.top||r.bottom>q.bottom)glide([V[0],V[1]+q.left+q.width/2-(r.left+r.right)/2,V[2]+q.top+q.height/2-(r.top+r.bottom)/2])});
$('in').onclick=function(){if(view==='map')window.FamilyMap.zoom(1);else glide(zoom(1.5))};$('out').onclick=function(){if(view==='map')window.FamilyMap.zoom(-1);else glide(zoom(1/1.5))};$('whole').onclick=function(){if(view==='map')window.FamilyMap.all();else glide(fitAll())};$('mario').onclick=function(){glide(center(ROOT,Math.max(V[0],small?.5:.6)))};
$('full').onclick=function(){var on=$('map').classList.toggle('full');document.documentElement.style.overflow=on?'hidden':'';this.textContent=on?'Exit full screen':'Full screen';this.setAttribute('aria-pressed',String(on));if(view==='map')window.FamilyMap.size();else glide(fitAll())};
document.addEventListener('keydown',function(e){if(e.key==='Escape'&&$('map').classList.contains('full')&&!$('card').open)$('full').click()});
/* the side panel: open beside the tree on a computer; on a phone it slides over part of it, and a choice that moves the view, or a tap on the tree, closes it */
(function(){var V=$('view'),po=$('po'),phone=window.matchMedia('(max-width:899px)');
 function shown(){return phone.matches?V.getAttribute('data-panel')==='open':V.getAttribute('data-panel')!=='shut'}
 function set(on){var had=$('panel').contains(document.activeElement);V.setAttribute('data-panel',on?'open':'shut');po.setAttribute('aria-expanded',String(on));if(on)$('pc').focus();else if(had)po.focus();if(!phone.matches&&window.FamilyMap&&view==='map')window.FamilyMap.size()}
 po.setAttribute('aria-expanded',String(shown()));phone.addEventListener('change',function(){V.removeAttribute('data-panel');po.setAttribute('aria-expanded',String(shown()))});
 po.onclick=function(){set(true)};$('pc').onclick=function(){set(false)};
 function done(){if(phone.matches&&shown())set(false)}
 ['whole','mario','full','flash'].forEach(function(i){$(i).addEventListener('click',done)});$('hits').addEventListener('click',done);
 $('map').addEventListener('click',function(e){if(phone.matches&&shown()){e.stopPropagation();set(false)}},true);
 document.addEventListener('keydown',function(e){if(e.key==='Escape'&&phone.matches&&shown()){e.stopImmediatePropagation();set(false)}},true);
 $('menu').addEventListener('click',function(e){if(e.target.closest('a,button')&&$('menu').hidePopover)$('menu').hidePopover()})})();
var wide=0;new ResizeObserver(function(){var w=svg.clientWidth;if(!w||w===wide)return;var first=!wide;small=window.innerWidth<700;if(!first)put(hold([V[0],V[1]+(w-wide)/2,V[2]]));wide=w}).observe(svg);
/* find a name */
function plain(t){return t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f']/g,'')}
var ids=Object.keys(P);
$('find').oninput=function(){var q=plain(this.value).split(/\s+/).filter(Boolean),H=$('hits');H.textContent='';if(!q.length)return;
 var L=ids.filter(function(k){var n=plain(name(k)+' '+(/(?:Known as|called) (\w+)/.exec(P[k][10])||['',''])[1]);return q.every(function(w){return n.indexOf(w)>=0})}).sort(function(a,b){return near(a)-near(b)});
 L.slice(0,8).forEach(function(k){var l=document.createElement('li'),b=document.createElement('button'),y=years(k),s=document.createElement('small');b.type='button';b.textContent=name(k)+(y?', '+y:'');s.textContent=rel(k);b.appendChild(s);b.onclick=function(){H.textContent='';$('find').value='';if(view==='map'?window.FamilyMap.path(k):reveal(k))$('map').scrollIntoView({block:'nearest'});else window.FamilyTree.open(k)};l.appendChild(b);H.appendChild(l)});
 if(L.length>8||!L.length){var m=document.createElement('li');m.textContent=L.length?'And '+(L.length-8)+' more. Keep typing.':'No one by that name.';H.appendChild(m)}};
$('find').onkeydown=function(e){if(e.key==='Enter'){var b=$('hits').querySelector('button');if(b){e.preventDefault();b.click()}}};
window.FamilyTree={P:P,ROOT:ROOT,GEN:GEN,line:line,VIA:VIA,name:name,years:years,rel:rel,parents:parents,kids:kids,weds:weds,sibs:sibs,sure:sure,doubt:doubt,side:side,pick:pick,look:look,has:HAS,lit:function(n){return n===undefined?!!LIT:lit(n)},everyone:function(){F.side='';F.who=2;F.gens=99;press()},yr:yr,add:add,reveal:reveal,draws:function(){return {N:N,R:R,BOX:BOX,V:V}}};
draw();press();put(fitAll());
window.FamilyTree.go=function(){var h=location.hash.slice(1);if(P[h])reveal(h);else if(h==='where')look('map')};
window.addEventListener('hashchange',window.FamilyTree.go);
})();
