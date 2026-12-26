/* Family tree posters, 34 x 22 inches. One sheet is an SVG of 3400 x 2200 units, 100 to the inch.
   Each poster is a sea chart with the tree growing out of the family's port. Names, dates and links come from people.js,
   coastlines from poster-map.js, towns from places.js, and pictures from people.js and the two films' picture lists.
   Lines stop at a person whose parents are marked doubtful. */
(function(){
var D=window.FamilyPeople,P=D.people,PH=D.photos,PL=window.FamilyPlaces,MAP=window.FamilyPosterMap,FILM=window.PosterFilms,NS='http://www.w3.org/2000/svg';
var CX=1700,CY=1650,KX=.985,INK='#1f2e38',SEA='#fbfdfc',SHOAL='#bfdfe9',LAND='#f0dda6',ROSE='#a3195b',BARK='#3a2c20',PAPER='#fffdf6';
/* photos: a key of people.js photos, or 'g:key' from Gino and Maria's film, 'a:key' from Amanda's. towns: place, side the name goes on */
var SETS={
dad:{root:'p559923',title:'How Gino Came to Be',map:'dad',rings:[60,172,166,160,155,150,146,143,139,136,124],leaf:'olive',
 towns:[['porticello','foot'],['palermo','l'],['termini','b'],['marettimo','b']],water:[['Tyrrhenian Sea',12.75,38.33,54]],lands:[['Sicily',12.98,37.93,54]],
 rose:[2740,1516],rz:88,credit:'Coastlines from Natural Earth.',
 photos:[['joe','Joseph D\u2019Acquisto (1928 to 2014), a cousin of Gino\u2019s mother'],'g:palermo','busand','busboat','g:nets','buspier','busgae','g:santelia','g:boats','shrine','g:solanto','g:porticello','g:fisherman','g:solunto','busrock','g:mending']},
mom:{root:'maria',title:'How Maria Came to Be',map:'mom',wood:2.3,keep:[[12.25,36.75,15.3,38.25]],rings:[70,290,280,270,265,250],leaf:'lemon',
 towns:[['tripoli','foot'],['favignana','l'],['licata','b'],['trapani','t']],water:[['Mediterranean Sea',17.35,35.6,60]],lands:[['Libya',14.2,32.2,54],['Tunisia',9.3,34.2,40],['Sicily',14.2,37.45,40]],
 rose:[2950,1480],credit:'Family photos from Domenico Ernandes\u2019s website and memoir. Coastlines from Natural Earth.',
 photos:['g:crossing','g:rita','g:mario','g:couple',['g:concetta','Francesca Arpaia with her daughter Concetta'],['g:orsolina','Orsola Ernandes, called Orsolina, Maria\u2019s grandmother'],['g:gabriele','Gabriele Ferrante, Maria\u2019s grandfather'],'g:house',['g:wedding','Peppino Ernandes, Orsolina\u2019s brother, and Francesca Salmeri, Tripoli, 1937'],'g:festival','g:square','g:seafront','g:mimma',['g:franca','Franca Ferrante, Rita\u2019s sister'],'g:a5',['g:fchurch','The church on Favignana where Domenico and Francesca married'],'g:castle','g:carriages','g:a2','g:a6','g:a7','g:a4']},
amanda:{root:'amanda',title:'How Amanda Came to Be',map:'amanda',flip:1,plate:1,rings:[56,142,138,132,126,120,116,112,109,106,103,101,99,94],leaf:'maple',cut:{gvcb:1},
 towns:[['gloucester','foot'],['quebeccity','l'],['riviereduloup','r'],['barrington','r'],['mexico','l'],['chatham','r'],['shelburne','r']],water:[['Gulf of Maine',-68.6,42.95,46],['Atlantic Ocean',-65.2,42.05,54]],lands:[['Nova Scotia',-65.0,44.35,34],['Maine',-69.0,45.6,40],['Quebec',-73.6,47.9,46]],
 rose:[2950,1480],credit:'Family photos from their obituaries and death notices. Coastlines from Natural Earth.',
 photos:[['gcon','Constance (Brown) Gossom, Amanda\u2019s grandmother'],'a:lane55',['gmad','Madeleine (Mado) Pellerin, Amanda\u2019s great-aunt'],['ggi','Gilbert Gossom, Amanda\u2019s great-uncle'],'a:capecod','dSig',['gsh','Shirley (Brown) Landergren, Amanda\u2019s great-aunt'],['gcy','Louise (Brown) Bedard, Amanda\u2019s great-aunt'],['gca','Carol (Brown) Landoni, Amanda\u2019s great-aunt'],'a:quebec33',['ggem','Germaine Pellerin, Amanda\u2019s great-aunt'],'a:halcove','dNS','pCha','a:norwich','a:drying','a:parrish','dMar',['gma','Mark Gossom, Gilbert\u2019s son']]}};
/* ---- small helpers ---- */
function yr(t){var m=/\b\d{3,4}\b/.exec(t);return m?+m[0]:0}
function when(t){var y=yr(t);return y?(/about/.test(t)?'c. ':/before/.test(t)?'before ':/after/.test(t)?'after ':'')+y:''}
function dates(p){var a=when(p[3]),b=when(p[5]);return a&&b?a+'\u2013'+b:a?'born '+a:b?'died '+b:''}
function sure(k){return P[k][16]!==0}
function given(p){if(p[0].charAt(0)==='(')return '(not known)';return p[0].replace(/ \(.*/,'').split(' ').slice(0,2).join(' ')}
function el(t,a,B,x){var e=document.createElementNS(NS,t);for(var k in a)e.setAttribute(k,a[k]);if(x!==undefined)e.textContent=x;if(B)B.appendChild(e);return e}
function f1(v){return Math.round(v*10)/10}
var seed=1;function rnd(){seed=(seed*16807)%2147483647;return seed/2147483647}
var pen=document.createElement('canvas').getContext('2d');
function wide(t,s,o){pen.font=(o&&o.i?'italic ':'')+(o&&o.b?'700 ':'400 ')+'100px "'+(o&&o.f||'Poster Sans')+'"';return pen.measureText(t).width*s/100}
function wrap(t,s,w,o){var L=[],c='';t.split(' ').forEach(function(x){var n=c?c+' '+x:x;if(c&&wide(n,s,o)>w){L.push(c);c=x}else c=n});if(c)L.push(c);return L}
/* ---- which parts of the sheet are taken: a grid of 10-unit squares ---- */
var GW=340,GH=220,full,text;
function spot(G,x,y,r){for(var i=Math.max(0,Math.floor((x-r)/10));i<=Math.min(GW-1,Math.floor((x+r)/10));i++)for(var j=Math.max(0,Math.floor((y-r)/10));j<=Math.min(GH-1,Math.floor((y+r)/10));j++)G[j*GW+i]=1}
function rect(G,x,y,w,h){for(var i=Math.max(0,Math.floor(x/10));i<=Math.min(GW-1,Math.floor((x+w)/10));i++)for(var j=Math.max(0,Math.floor(y/10));j<=Math.min(GH-1,Math.floor((y+h)/10));j++)G[j*GW+i]=1}
function taken(G,x,y,r){for(var i=Math.floor((x-r)/10);i<=Math.floor((x+r)/10);i++)for(var j=Math.floor((y-r)/10);j<=Math.floor((y+r)/10);j++)if(i<0||j<0||i>=GW||j>=GH||G[j*GW+i])return true;return false}
/* ---- the tree ---- */
function grow(S){var seen={},N=[],q=[{k:S.root,g:0,c:null,up:[]}];while(q.length){var n=q.shift(),p=P[n.k];N.push(n);if(n.c)n.c.up.push(n);n.dup=!!seen[n.k];n.sure=sure(n.k);n.cut=S.cut&&S.cut[n.k];if(n.dup||n.cut)continue;seen[n.k]=1;if(p[9]){n.stop=1;continue}
 (S.flip?[p[8],p[7]]:[p[7],p[8]]).forEach(function(x){if(P[x])q.push({k:x,g:n.g+1,c:n,up:[]})})}
 N.slice().reverse().forEach(function(n){n.leaves=n.up.length?n.up.reduce(function(a,x){return a+x.leaves},0):1});return N}
var SIZE=[0,34,30,26,22.5,20,18,16.6,15.6,15,14.6,14,13.4,13];
/* what is written on a twig: up is above it, dn the lines under it. above and below are how far the lettering reaches from the twig */
function label(n,S){var p=P[n.k],end=!n.up.length,len=(n.r1-n.r0)*(1-n.bend),r0=n.r1-len,room=end?Math.min(len*1.55,EDGE-r0):len-3,g=given(p),l=p[1],w=thick(n,S),fs=n.fs,o={b:1},one=(g+' '+l).trim(),up,dn,small=n.g<4?.86:.88;
 var d=n.dup?'also drawn elsewhere':n.cut?'her line goes on below':dates(p);
 if(!l||wide(one,fs,o)<=room){up=one;dn=d?[[d,1]]:[]}else{up=g;dn=[[l,0]];if(d){if(wide(l+'  ',fs,o)+wide(d,fs*small)<=room)dn[0].push(d);else dn.push([d,1])}}
 var k=Math.min(1,room/Math.max.apply(null,[wide(up,fs,o)].concat(dn.map(function(x){return x[1]===1?wide(x[0],fs*small):wide(x[0],fs,o)}))));if(k<1)fs=Math.max(fs*k,11);
 var W=wide(up,fs,o);dn.forEach(function(x){W=Math.max(W,x[1]===1?wide(x[0],fs*small):wide(x[0],fs,o)+(x[1]?wide('  '+x[1],fs*small):0))});
 var inside=fs*1.12<w&&n.sure,L={up:up,dn:dn,fs:fs,small:small,W:W,w:w,inside:inside};L.y0=inside?fs*.33:-(w/2+fs*.24+2);L.y1=w/2+fs*.82+2.5;L.above=inside?w/2:-L.y0+fs*.74;L.below=dn.length?L.y1+(dn.length-1)*fs*.93+fs*.24:w/2;return L}
var EDGE=1512;
function plan(S,N){var R,i,top=Math.max.apply(null,N.map(function(n){return n.g})),sweep=175*Math.PI/180,sum=S.rings.slice(0,top+1).reduce(function(a,b){return a+b},0),kr=Math.min(1.05,(EDGE-34)/sum),big=top<7?1.4:1,f,lo,hi,m;
 R=[S.rings[0]*kr];for(i=1;i<=top;i++)R[i]=R[i-1]+S.rings[i]*kr;S.top=top;
 function total(e){N.slice().reverse().forEach(function(n){if(!n.g){n.own=0}else n.own=(n.L.above+n.L.below+5)/n.rs+e*(n.up.length?.25:1);n.a=Math.max(n.own,n.up.reduce(function(a,x){return a+x.a},0))});return N[0].a}
 for(f=1.3;f>-.3;f-=.02){N.forEach(function(n){var z=SIZE[n.g]||13;n.fs=(f>0?13.6+(Math.max(z,13.6)-13.6)*f:13.6+f*8)*big;n.r0=n.g?R[n.g-1]:0;n.r1=R[n.g];n.bend=n.g<3?.48:n.g<5?.4:.29;n.rs=n.r0+(n.r1-n.r0)*n.bend;if(n.g)n.L=label(n,S)});if(total(0)<=sweep)break}S.f=f;
 lo=0;hi=1;for(i=0;i<40;i++){m=(lo+hi)/2;if(total(m)>sweep)hi=m;else lo=m}total(lo);S.slack=lo;
 (function place(n,a0){var t=n.up.reduce(function(a,x){return a+x.a},0),a=a0+(n.a-t)/2,c=[];n.up.forEach(function(x){place(x,a);a+=x.a;c.push(x.t)});if(!n.g)return;
  var mid=c.length?c.reduce(function(a,b){return a+b})/c.length:a0+n.a/2,right=a0+n.a/2>Math.PI/2,A=(right?n.L.above:n.L.below)/n.rs,B=(right?n.L.below:n.L.above)/n.rs,fr=n.a-A-B;if(!c.length)mid=a0+A+fr/2;n.t=Math.max(a0+A+Math.min(.004,fr/2),Math.min(a0+n.a-B-Math.min(.004,fr/2),mid))})(N[0],(Math.PI-sweep)/2);
 N[0].t=Math.PI/2;return R}
/* t runs from the left horizon over the top to the right one */
function at(r,t){return [CX-r*Math.cos(t)*KX,CY-r*Math.sin(t)]}
function ease(u){return u<=0?0:u>=1?1:u*u*(3-2*u)}
function path(n,m){var o=[],i,u;for(i=0;i<=m;i++){u=i/m;o.push(at(n.r0+(n.r1-n.r0)*u,n.c.t+(n.t-n.c.t)*ease(u/n.bend)))}return o}
function thick(n,S){return (2+3.1*Math.pow(n.leaves,.78))*(S.wood||1)}
function limb(L,w0,w1){var A=[],B=[],i,n=L.length;for(i=0;i<n;i++){var a=L[Math.max(0,i-1)],b=L[Math.min(n-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],h=Math.hypot(dx,dy)||1,w=(w0+(w1-w0)*i/(n-1))/2;A.push(f1(L[i][0]-dy/h*w)+' '+f1(L[i][1]+dx/h*w));B.unshift(f1(L[i][0]+dy/h*w)+' '+f1(L[i][1]-dx/h*w))}return 'M'+A.concat(B).join('L')+'Z'}
function side(L,o){var A=[],i,n=L.length;for(i=0;i<n;i++){var a=L[Math.max(0,i-1)],b=L[Math.min(n-1,i+1)],dx=b[0]-a[0],dy=b[1]-a[1],h=Math.hypot(dx,dy)||1;A.push(f1(L[i][0]-dy/h*o)+' '+f1(L[i][1]+dx/h*o))}return 'M'+A.join('L')}
/* ---- leaves, drawn pointing right from 0,0 ---- */
var LEAF={
olive:{len:30,col:['#7f8d52','#94a36a','#66753f','#a9b586'],d:['M0 0C8 -7 22 -6 30 0C22 6 8 7 0 0Z'],vein:'M2 0H27',fruit:['#3d3150','#5a6b2f'],fd:'M0 0m-6 0a6 7.5 0 1 0 12 0a6 7.5 0 1 0 -12 0',every:9},
lemon:{len:44,col:['#2f6d3f','#4a8a4b','#23573a','#6a9e55'],d:['M0 0C10 -14 32 -13 44 0C32 13 10 14 0 0Z'],vein:'M2 0H40',fruit:['#f4c61f','#f7d64a'],fd:'M-15 0C-15 -10 -8 -13 0 -13C8 -13 14 -9 17 -3L22 0L17 3C14 9 8 13 0 13C-8 13 -15 10 -15 0Z',every:3},
maple:{len:27,col:['#c43e1c','#dd6b1f','#e59a2c','#9c2a1a','#b9791f'],d:['M0 0L7 -1L5 -9L10 -8L13 -15L16 -11L22 -14L21 -8L27 -7L25 -3L32 0L25 3L27 7L21 8L22 14L16 11L13 15L10 8L5 9L7 1Z'],vein:'M0 0H27M10 0L15 -11M10 0L15 11',every:0}};
function leaf(B,S,x,y,a,s){var F=LEAF[S.leaf],c=F.col[Math.floor(rnd()*F.col.length)],g=el('g',{transform:'translate('+f1(x)+' '+f1(y)+') rotate('+f1(a)+') scale('+f1(s*10)/10+')'},B);el('path',{d:F.d[0],fill:c},g);el('path',{d:F.vein,stroke:PAPER,'stroke-width':.8,'stroke-opacity':.6,fill:'none'},g)}
/* ---- the sheet ---- */
function merc(a){return Math.log(Math.tan(Math.PI/4+a*Math.PI/360))*180/Math.PI}
function unmerc(y){return (Math.atan(Math.exp(y*Math.PI/180))*2-Math.PI/2)*180/Math.PI}
function chart(S,B){var M=MAP[S.map],i,X=function(o){return 1700+(o-M.at[0])*M.s},Y=function(a){return 1900-(merc(a)-merc(M.at[1]))*M.s};S.X=X;S.Y=Y;
 el('rect',{x:0,y:0,width:3400,height:2200,fill:'#fff'},B);var c=el('g',{'clip-path':'url(#sheet)'},B);el('rect',{x:0,y:0,width:3400,height:2200,fill:SEA},c);
 /* shallow water, then the lines that follow the shore */
 el('path',{d:M.land,fill:'none',stroke:'#e4f1f5','stroke-width':92,'stroke-linejoin':'round'},c);el('path',{d:M.land,fill:'none',stroke:SHOAL,'stroke-width':40,'stroke-linejoin':'round','stroke-opacity':.75},c);
 [[92,'#9cc7d6'],[89.6,'#e4f1f5'],[66,'#9cc7d6'],[63.8,'#e4f1f5'],[42,'#7fb4c8'],[39.6,'#cde6ee'],[22,'#6ba6bd'],[19.6,'#cde6ee']].forEach(function(s){el('path',{d:M.land,fill:'none',stroke:s[1],'stroke-width':s[0],'stroke-linejoin':'round'},c)});
 el('path',{d:M.land,fill:LAND,stroke:'#6d5a35','stroke-width':2.2,'stroke-linejoin':'round'},c);if(M.lakes)el('path',{d:M.lakes,fill:'#d5e9f0',stroke:'#7fa9b8','stroke-width':1},c);
 /* the lines of the compass, meeting where the tree divides */
 var r=el('g',{stroke:ROSE,'stroke-width':1.1,'stroke-opacity':.3,fill:'none'},c);for(i=0;i<32;i++){var a=i*Math.PI/16;if(i%16!==8||1)el('path',{d:'M'+CX+' '+CY+'L'+f1(CX+3000*Math.cos(a))+' '+f1(CY+3000*Math.sin(a)),'stroke-width':i%4?.9:1.6},r)}
 return c}
function frame(S,B){var M=MAP[S.map],a=50,b=68,W=3400,H=2200,g=el('g',{},B),step=M.s>800?1/12:M.s>220?.5:1,lab=M.s>800?.5:M.s>220?1:2;
 el('path',{d:'M0 0H3400V2200H0ZM'+a+' '+a+'V'+(H-a)+'H'+(W-a)+'V'+a+'Z',fill:'#fff','fill-rule':'evenodd'},g);
 el('rect',{x:a,y:a,width:W-2*a,height:H-2*a,fill:'none',stroke:INK,'stroke-width':3},g);el('rect',{x:b,y:b,width:W-2*b,height:H-2*b,fill:'none',stroke:INK,'stroke-width':1.4},g);
 function lon(x){return M.at[0]+(x-1700)/M.s}function lat(y){return unmerc(merc(M.at[1])+(1900-y)/M.s)}
 var o,i,x0,x1,n;for(i=Math.floor(lon(b)/step);i*step<lon(W-b);i++){x0=Math.max(b,S.X(i*step));x1=Math.min(W-b,S.X((i+1)*step));if(i%2===0&&x1>x0)[a,H-b].forEach(function(y){el('rect',{x:f1(x0),y:y+4,width:f1(x1-x0),height:b-a-8,fill:INK},g)})}
 for(i=Math.floor(lat(H-b)/step);i*step<lat(b);i++){x1=Math.min(H-b,S.Y(i*step));x0=Math.max(b,S.Y((i+1)*step));if(i%2===0&&x1>x0)[a,W-b].forEach(function(y){el('rect',{y:f1(x0),x:y+4,height:f1(x1-x0),width:b-a-8,fill:INK},g)})}
 function deg(v,p,q){var u=Math.abs(v),d=Math.floor(u+1e-6),m=Math.round((u-d)*60);return d+'\u00b0'+(m?(m<10?'0':'')+m+'\u2032':'')+(v<0?q:p)}
 for(o=Math.ceil(lon(b+60)/lab)*lab;o<lon(W-b-60);o+=lab)[b+17,H-b-7].forEach(function(y){el('text',{x:f1(S.X(o)),y:y,'class':'deg','text-anchor':'middle'},g,deg(o,'E','W'))});
 for(o=Math.ceil(lat(H-b-60)/lab)*lab;o<lat(b+60);o+=lab)[[b+8,'start'],[W-b-8,'end']].forEach(function(s){el('text',{x:s[0],y:f1(S.Y(o)+4),'class':'deg','text-anchor':s[1]},g,deg(o,'N','S'))})}
function clear(x,y,w,h){for(var j=Math.floor(y/10);j<=Math.floor((y+h)/10);j++)for(var i=Math.floor(x/10);i<=Math.floor((x+w)/10);i++)if(i<8||j<8||i>GW-9||j>GH-9||full[j*GW+i])return false;return true}
function names(S,B){var g=el('g',{},B);S.missed=[];
 S.towns.forEach(function(t){var p=PL.at[t[0]],x=S.X(p[3]),y=S.Y(p[2]),w=wide(p[0],21,{i:1});if(t[1]==='foot')return;var O={l:[-12,6,'end',-12-w],r:[12,6,'start',12],t:[0,-14,'middle',-w/2],b:[0,25,'middle',-w/2]},k=[t[1],'r','l','b','t'].filter(function(k){return clear(x+O[k][3]-3,y+O[k][1]-17,w+6,22)&&clear(x-6,y-6,12,12)})[0];if(!k){S.missed.push(t[0]);return}var o=O[k];
  el('circle',{cx:f1(x),cy:f1(y),r:6,fill:PAPER,stroke:ROSE,'stroke-width':2.6},g);el('text',{x:f1(x+o[0]),y:f1(y+o[1]),'class':'town','text-anchor':o[2]},g,p[0]);rect(full,x+o[3]-6,y+o[1]-20,w+12,28);rect(full,x-10,y-10,20,20)});
 S.lands.forEach(function(q){var fs=q[3],w=wide(q[0],fs,{f:'Poster Fell'})+q[0].length*fs*.12,x=S.X(q[1]),y=S.Y(q[2]),c=room(x,y,w+16,fs);if(!c||Math.hypot(c[0]-x,c[1]-y)>(q[4]||260)){S.missed.push(q[0]);return}var t=el('text',{x:f1(c[0]),y:f1(c[1]+fs*.32),'class':'landn','text-anchor':'middle','font-size':fs},g,q[0]);t.style.letterSpacing=(fs*.12)+'px';rect(full,c[0]-w/2-8,c[1]-fs*.55,w+16,fs*1.1)});
 (S.keep||[]).forEach(function(k){var x=S.X(k[0]),y=S.Y(k[3]);rect(full,x,y,S.X(k[2])-x,S.Y(k[1])-y)})}
function tree(S,N,R,B){var W=el('g',{},B),V=el('g',{},B),T=el('g',{},B),foot=[1700,1896],w0=thick(N[0],S);
 /* trunk and roots */
 var tr=[],i;for(i=0;i<=16;i++){var u=i/16;tr.push([foot[0]+Math.sin(u*3.1)*7,foot[1]+(CY-R[0]-foot[1])*u])}
 el('path',{d:limb(tr,w0*1.5,w0*.98),fill:BARK},W);el('ellipse',{cx:foot[0],cy:CY-R[0],rx:w0*.49,ry:w0*.34,fill:BARK},W);[-.36,-.2,-.02,.16,.33].forEach(function(o){el('path',{d:side(tr,w0*o*1.15),fill:'none',stroke:LAND,'stroke-width':1.7,'stroke-opacity':.55,'stroke-dasharray':(26+rnd()*40)+' '+(7+rnd()*9)+' '+(60+rnd()*30)+' 9'},W)});
 [[-1,1.5,34],[-1,.85,58],[1,.8,60],[1,1.5,36],[-1,.25,70],[1,.3,72]].forEach(function(q){var L=[],x1=foot[0]+q[0]*w0*(q[1]+.35),y1=foot[1]+q[2]*.62;for(var j=0;j<=10;j++){var v=j/10;L.push([foot[0]+q[0]*w0*.42*(1-v)+(x1-foot[0])*v*v*.9+(x1-foot[0])*v*.1,foot[1]-26+(y1-foot[1]+26)*Math.pow(v,.8)])}el('path',{d:limb(L,w0*.5,2),fill:BARK},W)});
 rect(full,1700-w0*2,CY-R[0]-20,w0*4,foot[1]-CY+R[0]+80);
 N.forEach(function(n){if(!n.c)return;var L=path(n,26),w=thick(n,S),a=Math.min(thick(n.c,S),w*1.35);
  if(n.sure)el('path',{d:limb(L,a,n.up.length?w:2.4),fill:BARK},W);else el('path',{d:side(L,0),fill:'none',stroke:BARK,'stroke-width':f1(Math.max(3,w*.8)),'stroke-dasharray':f1(Math.max(11,w*.95))+' '+f1(6+w*.16)},W);
  if(w>13&&n.sure)[-.33,.33].concat(w>34?[-.12,.14]:[]).forEach(function(o){if(!(n.fs*1.12<w&&Math.abs(o)<.3))el('path',{d:side(L,w*o),fill:'none',stroke:LAND,'stroke-width':1.3,'stroke-opacity':.5,'stroke-dasharray':(20+rnd()*34)+' '+(6+rnd()*8)+' '+(44+rnd()*30)+' 7'},W)});
  if(n.up.length&&n.sure)el('circle',{cx:f1(L[26][0]),cy:f1(L[26][1]),r:f1(w*.5),fill:BARK},W);L.forEach(function(p){spot(full,p[0],p[1],w/2+7)})});
 /* names */
 N.forEach(function(n){if(!n.c)return;var a=at(n.rs,n.t),b=at(n.r1,n.t),left=n.t<Math.PI/2,ang=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI;if(left)ang+=180;
  var len=Math.hypot(b[0]-a[0],b[1]-a[1]),T0=n.L,fs=T0.fs,w=T0.w,W2=T0.W,q=n.sure?'':' q',an=left?'end':'start',x0=left?-3:3,y=T0.y1,G=el('g',{transform:'translate('+f1(a[0])+' '+f1(a[1])+') rotate('+f1(ang)+')'},T);
  el('text',{x:x0,y:f1(T0.y0),'class':'nm'+(T0.inside?' in':'')+q,'font-size':f1(fs),'text-anchor':an},G,T0.up);
  T0.dn.forEach(function(x){var dt=x[1]===1,t=el('text',{x:x0,y:f1(y),'class':'nm'+(dt?' dt':'')+q,'font-size':f1(dt?fs*T0.small:fs),'text-anchor':an},G);if(dt||!x[1])t.textContent=x[0];else{el('tspan',{},t,x[0]);el('tspan',{'class':'dt','font-size':f1(fs*T0.small)},t,'  '+x[1])}y+=fs*.93});
  var ux=(b[0]-a[0])/len,uy=(b[1]-a[1])/len,nx=-Math.sin(ang*Math.PI/180),ny=Math.cos(ang*Math.PI/180),h0=-T0.above,h1=T0.below;n.end=Math.max(len,W2+4);n.tip=[a[0]+ux*n.end,a[1]+uy*n.end];n.dir=Math.atan2(uy,ux);n.over=W2-len;n.box=[a,ux,uy,nx,ny,W2,h0,h1];
  for(var v=0;v<=W2;v+=5)for(var h=h0;h<=h1;h+=4){if(!T0.inside&&Math.abs(h)<w/2)continue;var x=a[0]+ux*v+nx*h,yy=a[1]+uy*v+ny*h;spot(text,x,yy,1.5);spot(full,x,yy,9)}});
 /* leaves: along the twigs where there is no lettering, and at the ends */
 var F=LEAF[S.leaf],cnt=0,sc=S.rings.length<8?1.25:1;
 N.forEach(function(n){if(!n.c)return;var L=path(n,26),w=n.L.w,i,j;
  if(n.up.length===0){var q=n.tip,ex=[q[0]+Math.cos(n.dir)*26*sc,q[1]+Math.sin(n.dir)*26*sc];el('path',{d:'M'+f1(L[26][0])+' '+f1(L[26][1])+'L'+f1(ex[0])+' '+f1(ex[1]),stroke:BARK,'stroke-width':2.4,fill:'none','stroke-dasharray':n.sure?'none':'11 6'},W);
   (S.leaf==='maple'?[[0,0],[-38,9],[38,9],[-66,19],[66,19]]:[[0,0],[-34,8],[34,8],[-62,17],[62,17],[-40,24],[40,24]]).forEach(function(o){var a=n.dir*180/Math.PI+o[0]+(rnd()-.5)*18,x=ex[0]-Math.cos(n.dir)*o[1]*sc,y=ex[1]-Math.sin(n.dir)*o[1]*sc,s=(.82+rnd()*.4)*sc,m=[x+Math.cos(a*Math.PI/180)*F.len*s*.6,y+Math.sin(a*Math.PI/180)*F.len*s*.6];if(taken(text,m[0],m[1],7*s))return;leaf(V,S,x,y,a,s);spot(full,m[0],m[1],F.len*s*.55)});
   if(F.every&&++cnt%F.every===3){var fx=ex[0]-Math.cos(n.dir)*8+Math.sin(n.dir)*20*sc,fy=ex[1]-Math.sin(n.dir)*8-Math.cos(n.dir)*20*sc;if(!taken(text,fx,fy,12)){el('path',{d:F.fd,transform:'translate('+f1(fx)+' '+f1(fy)+') rotate('+f1(rnd()*60+60)+') scale('+sc+')',fill:F.fruit[cnt%2],stroke:BARK,'stroke-width':.8},V);spot(full,fx,fy,16)}}}
  for(i=2;i<26;i+=1)for(j=-1;j<2;j+=2){if(rnd()<S.bare)continue;var p=L[i],d=Math.atan2(L[i][1]-L[i-1][1],L[i][0]-L[i-1][0]),a=d+j*(.65+rnd()*.5),s=(.7+rnd()*.45)*sc,x=p[0]-Math.sin(d)*j*w*.45,y=p[1]+Math.cos(d)*j*w*.45,m=[x+Math.cos(a)*F.len*s*.55,y+Math.sin(a)*F.len*s*.55];
   if(taken(text,m[0],m[1],8*s))continue;leaf(V,S,x,y,a*180/Math.PI,s);spot(full,m[0],m[1],F.len*s*.5)}});
 return T}
/* the horizon: how many steps back each ring is */
function rings(S,N,R,B){var g=el('g',{},B),top=Math.max.apply(null,N.map(function(n){return n.g}));
 for(var i=1;i<=top;i++)el('path',{d:'M'+f1(CX-R[i]*KX)+' '+CY+'A'+f1(R[i]*KX)+' '+f1(R[i])+' 0 0 1 '+f1(CX+R[i]*KX)+' '+CY,fill:'none',stroke:ROSE,'stroke-width':.9,'stroke-opacity':.28,'stroke-dasharray':'2 5'},g);
 el('path',{d:'M'+f1(CX-R[top]*KX)+' '+(CY+8)+'H'+(CX-R[0]*KX-14)+'M'+f1(CX+R[top]*KX)+' '+(CY+8)+'H'+(CX+R[0]*KX+14),stroke:ROSE,'stroke-width':1.6,fill:'none'},g);
 for(i=0;i<=top;i++)[-1,1].forEach(function(s){var x=CX+s*(R[i]*KX);if(i)el('path',{d:'M'+f1(x)+' '+(CY+8)+'v9',stroke:ROSE,'stroke-width':1.6},g);if(!i)return;var m=CX+s*(R[i]+R[i-1])/2*KX,t=i===1?'parents':i===2?'grandparents':i===3?'great-grandparents':(i-2)+'x great';el('text',{x:f1(m),y:CY+27,'class':'gen','text-anchor':'middle','font-size':Math.min(18,(R[i]-R[i-1])*KX/wide(t,1.06,{i:1}))},g,t)});
 rect(full,CX-R[top]*KX,CY-4,2*R[top]*KX,40);rect(text,CX-R[top]*KX,CY+4,2*R[top]*KX,30)}
/* the nearest open water to where something would like to be */
function room(x,y,w,h,wet){var best=null,d=1e9;for(var j=10;j*10+h<2100;j+=1)for(var i=10;i*10+w<3290;i+=1){var c=Math.hypot(i*10+w/2-x,(j*10+h/2-y)*1.4);if(c>=d)continue;var ok=1;for(var b=j;ok&&b<=j+Math.ceil(h/10);b++)for(var a=i;a<=i+Math.ceil(w/10);a++)if(full[b*GW+a]){ok=0;break}if(ok&&wet)for(var q=0;ok&&q<=8;q++)if(wet(i*10+w*q/8,j*10+h*.2)||wet(i*10+w*q/8,j*10+h*.8))ok=0;if(ok){d=c;best=[i*10+w/2,j*10+h/2]}}return best}
function seas(S,B){var ln=new Path2D(MAP[S.map].land);function wet(x,y){return pen.isPointInPath(ln,x,y)}S.water.forEach(function(q){var fs=q[3],w=wide(q[0],fs,{f:'Poster Fell',i:1})+q[0].length*fs*.12,c=room(S.X(q[1]),S.Y(q[2]),w+20,fs,wet);if(!c){S.missed.push(q[0]);return}var t=el('text',{x:f1(c[0]),y:f1(c[1]+fs*.3),'class':'water','text-anchor':'middle','font-size':fs},B,q[0]);t.style.letterSpacing=(fs*.12)+'px';rect(full,c[0]-w/2-10,c[1]-fs*.55,w+20,fs*1.1)})}
function rose(S,B){var z=S.rz||112,c=room(S.rose[0],S.rose[1],z*2+70,z*2+90),i,g;if(!c)return;g=el('g',{transform:'translate('+f1(c[0])+' '+f1(c[1]+12)+')'},B);
 el('circle',{r:z,fill:'none',stroke:ROSE,'stroke-width':2},g);el('circle',{r:z-13,fill:'none',stroke:ROSE,'stroke-width':1},g);for(i=0;i<72;i++){var a=i*Math.PI/36,l=i%2?6:13;el('path',{d:'M'+f1(z*Math.cos(a))+' '+f1(z*Math.sin(a))+'L'+f1((z-l)*Math.cos(a))+' '+f1((z-l)*Math.sin(a)),stroke:ROSE,'stroke-width':1.4},g)}
 [[45,.62],[0,.92]].forEach(function(q){for(i=0;i<4;i++){var h=el('g',{transform:'rotate('+(i*90+q[0])+')'},g),t=z*q[1];el('path',{d:'M0 '+f1(-t)+'L'+f1(t*.15)+' '+f1(-t*.15)+'L0 0Z',fill:ROSE},h);el('path',{d:'M0 '+f1(-t)+'L'+f1(-t*.15)+' '+f1(-t*.15)+'L0 0Z',fill:PAPER,stroke:ROSE,'stroke-width':1.4},h)}});
 el('path',{d:'M0 '+(-z-30)+'l9 24l-9 -6l-9 6z',fill:ROSE},g);rect(full,c[0]-z-20,c[1]-z-30,z*2+40,z*2+70)}
/* title on the left of the trunk, key on the right */
function words(S,N,B){var g=el('g',{},B),u=N.filter(function(n){return n.g&&!n.dup}),old=u.filter(function(n){return yr(P[n.k][3])}).sort(function(a,b){return yr(P[a.k][3])-yr(P[b.k][3])})[0],o=P[old.k],root=P[S.root],x=120,y=1826,s=S.title.length>20?128:134;
 el('text',{x:x-4,y:y,'class':'title','font-size':s},g,S.title);var w=wide(S.title,s,{f:'Poster Fell'});
 var nm=(given(o)+' '+o[1]).trim(),L=[u.length+' ancestors. The earliest known birth is '+nm+(/s$/.test(nm)?'\u2019':'\u2019s')+', '+(/about/.test(o[3])?'about ':'in ')+yr(o[3])+'.'];if(S.cut)L.push('One line goes on for '+(longLine().length-1)+' more steps, to Charlemagne.');
 L.forEach(function(t,i){el('text',{x:x,y:y+50+i*36,'class':'sub'},g,t)});el('text',{x:x,y:y+46+L.length*36,'class':'credit'},g,S.credit);rect(full,x-20,y-s*.86,w+40,s+60+L.length*36);S.titleBox=[x,y,w];
 var K=[['full','A name on a solid twig comes from a record, an obituary or the family\u2019s own trees.'],['dash','A dashed twig still has to be confirmed.']];
 if(N.some(function(n){return n.dup}))K.push(['','\u201cAlso drawn elsewhere\u201d means cousins married, so that person has two places.']);
 K.push(['','A line stops where the next link is doubtful or nobody is known.'],['way',(S.flip?'Mothers grow to the left of each fork, fathers to the right.':'Fathers grow to the left of each fork, mothers to the right.')]);S.key=K;
 var kx=2560,ky=1790;K.forEach(function(k,i){var yy=ky+i*31;if(k[0]==='full')el('path',{d:'M'+kx+' '+(yy-6)+'h46',stroke:BARK,'stroke-width':5},g);if(k[0]==='dash')el('path',{d:'M'+kx+' '+(yy-6)+'h46',stroke:BARK,'stroke-width':3,'stroke-dasharray':'11 6'},g);if(k[0]==='way')el('path',{d:'M'+(kx+23)+' '+(yy+2)+'v-7l-15 -10m15 10l15 -10',stroke:BARK,'stroke-width':3,fill:'none'},g);
  el('text',{x:kx+60,y:yy,'class':'key'},g,k[1])});
 var kw=60+Math.max.apply(null,K.map(function(k){return wide(k[1],20)}));rect(full,kx-16,ky-28,kw+32,K.length*31+20);
 var M=MAP[S.map],nm=M.s/Math.cos(M.at[1]*Math.PI/180)/60,st=[1,2,5,10,20,50,100].filter(function(v){return v*nm*4<=420}).pop(),sy=ky+K.length*31+22;for(var j=0;j<4;j++)el('rect',{x:f1(kx+j*st*nm),y:sy,width:f1(st*nm),height:9,fill:j%2?PAPER:INK,stroke:INK,'stroke-width':1.4},g);for(j=0;j<5;j++)el('text',{x:f1(kx+j*st*nm),y:sy+29,'class':'deg','text-anchor':'middle'},g,j*st);el('text',{x:f1(kx+4*st*nm+24),y:sy+11,'class':'key'},g,'nautical miles, at '+PL.at[S.towns[0][0]][0]);rect(full,kx-20,sy-10,st*nm*4+320,50);
 /* the port */
 var p=PL.at[S.towns[0][0]],fx=S.plate?1880:1700,fy=S.plate?1836:1960,an=S.plate?'start':'middle';el('text',{x:fx,y:fy+34,'class':'root','text-anchor':an},g,given(root)+' '+root[1]);el('text',{x:fx+(S.plate?3:0),y:fy+66,'class':'port','text-anchor':an},g,p[0]+', '+p[1]);var rw=wide(given(root)+' '+root[1],62,{f:'Poster Fell'});rect(full,S.plate?fx-10:fx-rw/2-16,fy-24,rw+32,104)}
/* Amanda's long line, as knots on a log line along the foot of the sheet */
function longLine(){var k='gvcb',L=[k];function go(x){return !!P[x]&&(x==='gvk29'||go(P[x][7])||go(P[x][8]))}while(k!=='gvk29'){k=go(P[k][7])?P[k][7]:P[k][8];L.push(k)}return L}
function rope(S,B){if(!S.cut)return;var L=longLine();
 var g=el('g',{},B),x0=150,x1=3200,y=2070,st=(x1-x0)/(L.length-1),i,d='M'+x0+' '+y;for(i=0;i<L.length-1;i++)d+='q'+f1(st/2)+' '+(i%2?-7:7)+' '+f1(st)+' 0';
 el('path',{d:d,stroke:'#7d6236','stroke-width':8,fill:'none'},g);el('path',{d:d,stroke:'#e2c98c','stroke-width':4.4,fill:'none','stroke-dasharray':'7 4'},g);
 L.forEach(function(k,i){var p=P[k],x=x0+i*st,big=i===0||i===L.length-1;el('circle',{cx:f1(x),cy:y,r:big?12:8,fill:big?ROSE:'#7d6236',stroke:PAPER,'stroke-width':2},g);var G=el('g',{transform:'translate('+f1(x+(i===0?-8:i===L.length-1?-4:0))+' '+(y-16)+') rotate(-32)'},g),fs=big?19:14.5,n=(given(p)+' '+p[1]).trim(),y1=dates(p);el('text',{x:0,y:-1,'class':'nm','font-size':fs},G,n);if(y1&&i)el('text',{x:0,y:12,'class':'nm dt','font-size':fs*.82},G,y1)});
 el('text',{x:x0,y:y+36,'class':'key'},g,'The long way back: from Catherine de Baillon, one of the king\u2019s daughters, to Charlemagne. Published by the Baillon research group. Each knot is one step.');rect(full,80,y-120,3240,170);S.rope=L.length}
/* ---- pictures ---- */
function pics(S){return S.photos.map(function(k){var own='';if(typeof k!=='string'){own=k[1];k=k[0]}var m=/^([ga]):(.*)/.exec(k),q=m?FILM[m[1]].pics[m[2]]:null,p=q?{src:q.src,cut:q.cut,cap:q.cap}:PH[k]?{src:[PH[k][1]],cut:[0,0,1,1],cap:PH[k][0]}:null;if(p){p.k=k;if(own)p.cap=own}return p}).filter(Boolean)}
var GOT={};
function fetchPic(p){if(GOT[p.k])return GOT[p.k];return GOT[p.k]=new Promise(function(ok){var i=0;(function go(){if(i>=p.src.length)return ok(null);var m=new Image(),done=0,t=setTimeout(function(){if(!done){done=1;i++;go()}},20000);m.referrerPolicy='no-referrer';m.onload=function(){if(done)return;done=1;clearTimeout(t);ok({k:p.k,url:p.src[i],w:m.naturalWidth,h:m.naturalHeight,cut:p.cut,cap:p.cap})};m.onerror=function(){if(done)return;done=1;clearTimeout(t);i++;go()};m.src=p.src[i]})()})}
function hang(S,L,B){var g=el('g',{},B),I=new Int32Array((GW+1)*(GH+1)),i,j,put=[];
 function sum(){for(j=0;j<GH;j++)for(i=0;i<GW;i++)I[(j+1)*(GW+1)+i+1]=full[j*GW+i]+I[j*(GW+1)+i+1]+I[(j+1)*(GW+1)+i]-I[j*(GW+1)+i]}
 function free(x,y,w,h){return I[(y+h)*(GW+1)+x+w]-I[y*(GW+1)+x+w]-I[(y+h)*(GW+1)+x]+I[y*(GW+1)+x]===0}
 rect(full,0,0,3400,96);rect(full,0,2104,3400,96);rect(full,0,0,104,2200);rect(full,3296,0,104,2200);
 L.forEach(function(p,n){var ar=p.w*p.cut[2]/(p.h*p.cut[3]),best=null,area,z;
  for(z=n<S.big?430:n<S.big*2?350:290;z>=128&&!best;z*=.93){area=z*z;var w=Math.min(Math.sqrt(area*ar),560,Math.max(150*Math.min(1,ar),p.w*p.cut[2]/1.1)),h=w/ar,cl=wrap(p.cap,15,w-4,{i:1}),ch=cl.length*17+10,gw=Math.ceil((w+34)/10),gh=Math.ceil((h+ch+34)/10);sum();var top=-1;
   for(j=9;j+gh<GH-8;j++)for(i=9;i+gw<GW-8;i++)if(free(i,j,gw,gh)){var cx=(i+gw/2)*10,cy=(j+gh/2)*10,near=1e9;put.forEach(function(q){near=Math.min(near,Math.hypot(q[0]-cx,q[1]-cy))});var v=Math.min(near,900)+Math.abs(cx-1700)*.12;if(v>top){top=v;best={x:i*10+17,y:j*10+17,w:w,h:h,cl:cl,cx:cx,cy:cy}}}}
  if(!best){p.left=1;return}
  put.push([best.cx,best.cy]);rect(full,best.x-14,best.y-14,best.w+28,best.h+best.cl.length*17+30);p.at=best;
  var a=(rnd()-.5)*3,q=el('g',{transform:'rotate('+f1(a)+' '+f1(best.cx)+' '+f1(best.cy)+')'},g),b=7;el('rect',{x:f1(best.x-b),y:f1(best.y-b),width:f1(best.w+2*b),height:f1(best.h+2*b),fill:PAPER,stroke:'#8b7a55','stroke-width':1.2},q);
  var s=el('svg',{x:f1(best.x),y:f1(best.y),width:f1(best.w),height:f1(best.h),viewBox:[p.w*p.cut[0],p.h*p.cut[1],p.w*p.cut[2],p.h*p.cut[3]].map(f1).join(' '),preserveAspectRatio:'none'},q);el('image',{href:p.url,width:p.w,height:p.h,preserveAspectRatio:'none'},s);
  [[0,0,1,1],[1,0,-1,1],[0,1,1,-1],[1,1,-1,-1]].forEach(function(c){var X=best.x-b-3+c[0]*(best.w+2*b+6),Y=best.y-b-3+c[1]*(best.h+2*b+6);el('path',{d:'M'+f1(X)+' '+f1(Y)+'h'+30*c[2]+'l'+-30*c[2]+' '+30*c[3]+'z',fill:INK},q)});
  best.cl.forEach(function(t,m){el('text',{x:f1(best.x+best.w/2),y:f1(best.y+best.h+b+18+m*17),'class':'cap','text-anchor':'middle'},q,t)})});
 return put.length}
/* ---- draw one ---- */
var token=0;
function draw(id,box,tell){var S=SETS[id],my=++token;seed=4711;full=new Uint8Array(GW*GH);text=new Uint8Array(GW*GH);S.big=id==='mom'?8:4;S.bare=id==='mom'?.35:.42;
 var svg=el('svg',{viewBox:'0 0 3400 2200',role:'img','aria-label':S.title+', a family tree poster'});var df=el('defs',{},svg),cp=el('clipPath',{id:'sheet'},df);el('rect',{x:50,y:50,width:3300,height:2100},cp);
 var c=chart(S,svg),N=grow(S),R=plan(S,N);rings(S,N,R,c);tree(S,N,R,c);words(S,N,c);rope(S,c);names(S,c);rose(S,c);seas(S,c);var ph=el('g',{},c);frame(S,svg);box.textContent='';box.appendChild(svg);
 var L=pics(S),n=0;tell(0,L.length,false);S.N=N;S.R=R;
 Promise.all(L.map(function(p){return fetchPic(p).then(function(x){n++;if(my===token)tell(n,L.length,false);return x})})).then(function(A){if(my!==token)return;A=A.filter(Boolean);S.pictures=A;S.put=hang(S,A,ph);tell(n,L.length,true,A.length)})}
window.FamilyPoster={draw:draw,SETS:SETS,wide:wide};
})();
