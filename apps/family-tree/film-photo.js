/* Paints a family film made of old photographs, prints, maps and documents (gino.html, maria.html and amanda.html). It has the same calls as film-draw.js, so film-player.js runs either one.
   A scene is a list of shots: [name, sentence it starts on, seconds after that sentence starts]. A name is a picture in FamilyFilm.pics, a map in FamilyFilm.maps, a document in FamilyFilm.docs or a wall of portraits in FamilyFilm.walls.
   Pictures come from the archives' own sites. One that does not load is passed over and the one before it stays. */
window.FamilyFilmDraw=function(canvas,ART){
 var F=window.FamilyFilm,PIC=F.pics,MAP=F.maps,DOC=F.docs,WALL=F.walls||{},GEO=window.FamilyFilmMap,cx=canvas.getContext('2d',{alpha:false}),W=0,H=0,D=1,TALL=false,soft=1,BL=1.8,INK='#33261a',RED='#a5341f',BLUE='#174f7a',
 calm=window.matchMedia('(prefers-reduced-motion:reduce)'),names=Object.keys(ART),tmp=[0,1,2].map(function(){return document.createElement('canvas')});
 function clamp(x){return x<0?0:x>1?1:x}function smooth(x){x=clamp(x);return x*x*(3-2*x)}
 function el(c){var e=document.createElement('div');e.className=c;canvas.parentNode.appendChild(e);return e}
 var credit=el('credit'),who=el('who'),chap=el('chap');[who,chap].forEach(function(e){e.appendChild(document.createElement('b'));e.appendChild(document.createElement('span'))});
 /* ---- loading: the next pictures in film order, three at a time, each trying its addresses in turn ---- */
 var LINE=[],IM={},busy=0,now=0;names.forEach(function(n,i){ART[n].shots.forEach(function(s){var k=pic(s[0]);if(k)LINE.push([i,k]);if(WALL[s[0]])WALL[s[0]].items.forEach(function(q){LINE.push([i,q[0]])})})});
 function pic(n){return PIC[n]?n:DOC[n]?DOC[n].back:WALL[n]?WALL[n].back:null}
 function src(k){return PIC[k].src}
 function pump(){for(var j=0;j<LINE.length&&busy<3;j++){var q=LINE[j];if(q[0]<now||q[0]>now+5)continue;var key=src(q[1])[0];if(IM[key]===undefined)fetchOne(key,src(q[1]),0)}}
 function fetchOne(key,list,i){IM[key]=0;busy++;var m=new Image(),done=false;m.referrerPolicy='no-referrer';m.decoding='async';
  function end(ok){if(done)return;done=true;busy--;if(ok){IM[key]=m;until=performance.now()+BL*1000+200;if(!looping){looping=true;requestAnimationFrame(refresh)}pump();return}if(i+1<list.length)fetchOne(key,list,i+1);else{IM[key]=null;pump()}}
  m.onload=function(){if(m.naturalWidth<40){end(false);return}(m.decode?m.decode():Promise.resolve()).then(function(){end(true)},function(){end(true)})};m.onerror=function(){end(false)};setTimeout(function(){end(false)},25000);m.src=list[i]}
 function image(n){var k=pic(n);return k&&IM[src(k)[0]]||null}
 /* ---- finished pieces, kept while they are near ---- */
 var made={},kept=[];
 function keep(k,f){var i=kept.indexOf(k);if(i<0){var c=f();if(!c)return null;made[k]=c;kept.push(k);while(kept.length>14)delete made[kept.shift()]}else if(i<kept.length-1){kept.splice(i,1);kept.push(k)}return made[k]}
 function sheet(w,h){var c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));var x=c.getContext('2d');x.imageSmoothingQuality='high';return [c,x]}
 function part(k){var m=image(k),r=PIC[pic(k)].cut;return [m,m.naturalWidth*r[0],m.naturalHeight*r[1],m.naturalWidth*r[2],m.naturalHeight*r[3]]}
 var ZM=1.1;
 function photo(k){return keep('p'+k,function(){if(!image(k))return null;var q=part(k),s=Math.max(W/q[3],H/q[4])*ZM,w=q[3]*s,h=q[4]*s,f=Math.min(1,Math.sqrt(4e6/(w*h))),o=sheet(w*f,h*f);o[1].drawImage(q[0],q[1],q[2],q[3],q[4],0,0,o[0].width,o[0].height);return o[0]})}
 /* the same picture out of focus and darker, behind something smaller */
 function haze(x,k){var m=image(k);if(!m){x.fillStyle='#2a2118';x.fillRect(0,0,W,H);return}var q=part(k),o=sheet(28,28*H/W),s=Math.max(o[0].width/q[3],o[0].height/q[4]);o[1].drawImage(q[0],q[1],q[2],q[3],q[4],(o[0].width-q[3]*s)/2,(o[0].height-q[4]*s)/2,q[3]*s,q[4]*s);
  x.drawImage(o[0],0,0,W,H);x.fillStyle='#17110bb8';x.fillRect(0,0,W,H)}
 function framed(k){return keep('f'+k,function(){var m=image(k);if(!m)return null;var o=sheet(W,H),x=o[1],q=part(k),s=Math.min(W*(TALL?.94:.8)/q[3],H*(TALL?.7:.54)/q[4]),w=q[3]*s,h=q[4]*s,l=(W-w)/2,t=H*(TALL?.5:.405)-h/2;haze(x,k);x.save();x.shadowColor='#000b';x.shadowBlur=26*D;x.shadowOffsetY=8*D;x.fillStyle='#000';x.fillRect(l,t,w,h);x.restore();x.drawImage(q[0],q[1],q[2],q[3],q[4],l,t,w,h);return o[0]})}
 function paper(x,l,t,w,h,a,b){var g=x.createRadialGradient(l+w/2,t+h/2,Math.min(w,h)*.2,l+w/2,t+h/2,Math.max(w,h)*.72);g.addColorStop(0,a);g.addColorStop(1,b);x.fillStyle=g;x.fillRect(l,t,w,h);
  var q=11,n=Math.min(2600,w*h/900);for(var i=0;i<n;i++){q=(q*7919+104729)%1000003;var X=l+q/1000003*w;q=(q*7919+104729)%1000003;var Y=t+q/1000003*h;x.fillStyle=i%3?'#6b4a2212':'#fff8e018';x.fillRect(X,Y,(1+i%4)*D,(1+i%3)*D)}}
 /* ---- maps, like an old chart, from real coastlines ---- */
 function merc(a){return Math.log(Math.tan(Math.PI/4+a*Math.PI/360))*180/Math.PI}
 function view(m){var b=m.box,x0=b[0],x1=b[2],y0=merc(b[1]),y1=merc(b[3]),pw=W*(m.sheet?.93:TALL?.86:.8),ph=H*(TALL?.66:.62),s=Math.min(pw/(x1-x0),ph/(y1-y0)),ox=W/2-(x0+x1)/2*s,oy=H*(TALL?.53:.45)+(y0+y1)/2*s;return function(p){return [ox+p[0]*s,oy-merc(p[1])*s]}}
 function trace(x,L,P,close){L.r.forEach(function(r){var a=0,b=0;for(var i=0;i<r.length;i+=2){a+=r[i];b+=r[i+1];var q=P([a/L.n,b/L.n]);if(i)x.lineTo(q[0],q[1]);else x.moveTo(q[0],q[1])}if(close)x.closePath()})}
 function chart(n){return keep('m'+n,function(){var m=MAP[n],o=sheet(W,H),x=o[1],P=view(m);paper(x,0,0,W,H,'#e4ddc4','#c3b48e');x.lineJoin='round';x.save();if(m.sheet){var a=P([m.box[0],m.box[3]]),z=P([m.box[2],m.box[1]]);x.beginPath();x.rect(a[0],a[1],z[0]-a[0],z[1]-a[1]);x.clip()}
  function coast(L,sea){x.beginPath();trace(x,L,P,true);if(!sea){[[15,.10],[9,.14],[4,.2]].forEach(function(z){x.strokeStyle='rgba(63,96,104,'+z[1]+')';x.lineWidth=z[0]*D;x.stroke()});x.fillStyle='#d3bd8c'}else x.fillStyle='#d8d3bd';x.fill();x.strokeStyle='#4a3826';x.lineWidth=(sea?.8:1.15)*D;x.stroke()}
  m.land.forEach(function(l){coast(GEO.land[l])});if(m.inland){coast(GEO.land.lakes,true);x.beginPath();trace(x,GEO.states,P);x.strokeStyle='#4a382655';x.lineWidth=.9*D;x.stroke();x.beginPath();trace(x,GEO.border,P);x.strokeStyle='#4a3826';x.lineWidth=1.6*D;x.setLineDash([9*D,4*D,2*D,4*D]);x.stroke();x.setLineDash([])}
  x.textAlign='center';x.textBaseline='middle';(m.names||[]).forEach(function(a){var q=P([a[1],a[2]]);x.font='italic '+(a[3]||20)*D*(TALL?.8:1)+'px Georgia,serif';x.fillStyle=a[4]||'#4a382699';a[0].split('|').forEach(function(t,i){x.fillText(t,q[0],q[1]+i*24*D)})});
  x.restore();if(m.sheet){x.strokeStyle=INK;[[0,1.2],[5,2.6]].forEach(function(q){var e=q[0]*D;x.lineWidth=q[1]*D;x.strokeRect(a[0]-e,a[1]-e,z[0]-a[0]+e*2,z[1]-a[1]+e*2)})}
  var g=x.createRadialGradient(W/2,H/2,Math.min(W,H)*.4,W/2,H/2,Math.hypot(W,H)*.6);g.addColorStop(0,'#3a240a00');g.addColorStop(1,'#3a240a8c');x.fillStyle=g;x.fillRect(0,0,W,H);return o[0]})}
 function along(p){var L=[0];for(var i=1;i<p.length;i++)L.push(L[i-1]+Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]));return L}
 function curve(p){if(p.length<3)return p;var o=[];for(var i=0;i<p.length-1;i++){var a=p[Math.max(0,i-1)],b=p[i],c=p[i+1],d=p[Math.min(p.length-1,i+2)];for(var j=0;j<14;j++){var t=j/14,u=t*t,v=u*t;o.push([.5*(2*b[0]+(c[0]-a[0])*t+(2*a[0]-5*b[0]+4*c[0]-d[0])*u+(3*b[0]-a[0]-3*c[0]+d[0])*v),.5*(2*b[1]+(c[1]-a[1])*t+(2*a[1]-5*b[1]+4*c[1]-d[1])*u+(3*b[1]-a[1]-3*c[1]+d[1])*v)])}}o.push(p[p.length-1]);return o}
 function at(M,c){return c?(M.l[c[0]]===undefined?0:M.l[c[0]])+(c[1]||0):-9}
 function mapShot(x,n,M,z){var m=MAP[n],P=view(m);x.save();x.translate(W/2*(1-z),H/2*(1-z));x.scale(z,z);x.drawImage(chart(n),0,0);
  (m.ways||[]).forEach(function(w){var t=smooth((M.s-at(M,w.from))/(w.time||5));if(calm.matches&&t>0)t=1;if(t<=0)return;var p=curve(w.way.map(P)),L=along(p),end=L[L.length-1]*t,i=1;x.beginPath();x.moveTo(p[0][0],p[0][1]);while(i<p.length&&L[i]<=end){x.lineTo(p[i][0],p[i][1]);i++}var h=p[Math.min(i,p.length)-1];
   if(i<p.length){var k=(end-L[i-1])/(L[i]-L[i-1]||1);h=[p[i-1][0]+(p[i][0]-p[i-1][0])*k,p[i-1][1]+(p[i][1]-p[i-1][1])*k];x.lineTo(h[0],h[1])}
   x.strokeStyle='#f3ead0aa';x.lineWidth=6*D;x.lineCap='round';x.stroke();x.strokeStyle=w.ink==='blue'?BLUE:RED;x.lineWidth=2.8*D;x.setLineDash([9*D,6*D]);x.stroke();x.setLineDash([]);if(t<1){x.beginPath();x.arc(h[0],h[1],5*D,0,7);x.fillStyle=w.ink==='blue'?BLUE:RED;x.fill()}});
  (m.dots||[]).forEach(function(d){var o=smooth((M.s-at(M,d.from))/1.1);if(o<=0)return;var q=P(d.at),f=(d.size||19)*D*(TALL?.88:1);x.globalAlpha=o;if(!d.bare){x.beginPath();x.arc(q[0],q[1],5.5*D,0,7);x.fillStyle=d.ink==='blue'?BLUE:RED;x.fill();x.lineWidth=2*D;x.strokeStyle='#f8f0da';x.stroke()}
   x.font='bold '+f+'px Georgia,serif';x.textBaseline='middle';var s=d.side||'r';x.textAlign=s==='r'?'left':s==='l'?'right':'center';var X=q[0]+(s==='r'?12*D:s==='l'?-12*D:0),Y=q[1]+(s==='t'?-20*D:s==='b'?20*D:0);x.lineWidth=5*D;x.strokeStyle='#efe5cbe6';x.lineJoin='round';
   d.text.split('|').forEach(function(t,i,a){var y=Y+(s==='t'?(i-a.length+1):s==='b'?i:i-(a.length-1)/2)*f*1.2;x.strokeText(t,X,y);x.fillStyle=INK;x.fillText(t,X,y)});x.globalAlpha=1});x.restore()}
 /* ---- documents: a sheet of paper over the picture ---- */
 function wrap(x,t,w){var o=[],l='';t.split(' ').forEach(function(a){if(l&&x.measureText(l+' '+a).width>w){o.push(l);l=a}else l=l?l+' '+a:a});o.push(l);return o}
 function docShot(x,n,M,z){var d=DOC[n],w=Math.min(W*.86,(TALL?370:620)*D),f=(TALL?18:H/D<480?16:23)*D,pad=f*1.5,L=[],h=pad,o=sheet(1,1)[1];
  function add(t,font,size,cue,gap,alt){o.font=font+size+'px Georgia,serif';wrap(o,t,w-pad*2).forEach(function(q){L.push([q,font+size+'px Georgia,serif',h+size*.7,cue,alt]);h+=size*1.38});h+=gap}
  add(d.title,'',f*1.25,null,d.sub?0:f*.6);if(d.sub)add(d.sub,'italic ',f*.92,null,f*.7);d.rows.forEach(function(r){add(r[0],'',f,r[1],f*.22,r[2])});if(d.foot){h+=f*.35;add(d.foot,'italic ',f*.84,d.footAt||null,0)}h+=pad*.8;
  x.drawImage(keep('d'+n,function(){if(!image(n)&&IM[src(d.back)[0]]!==null)return null;var q=sheet(W,H);haze(q[1],n);return q[0]})||blank(n),0,0);
  var l=(W-w)/2,t=H*(TALL?.52:.46)-h/2;x.save();x.translate(W/2*(1-z),H/2*(1-z));x.scale(z,z);x.save();x.shadowColor='#000a';x.shadowBlur=30*D;x.shadowOffsetY=10*D;x.fillStyle='#efe4c8';x.fillRect(l,t,w,h);x.restore();
  x.drawImage(keep('s'+n,function(){var q=sheet(w,h);paper(q[1],0,0,w,h,'#f3ead1','#dccb9f');return q[0]}),l,t,w,h);x.textAlign='left';x.textBaseline='middle';
  L.forEach(function(q){var a=q[3]?smooth((M.s-at(M,q[3]))/1):1;if(a<=0)return;x.globalAlpha=a;x.font=q[1];x.fillStyle=q[4]?RED:INK;x.fillText(q[0],l+pad,t+q[2])});x.globalAlpha=1;x.restore()}
 /* ---- a wall of portraits, each put up as it is named: [picture, name, line under it, [sentence, seconds]]; a wide picture is mounted whole ---- */
 function wallShot(x,n,M,z){var d=WALL[n],I=d.items,k=I.length,cols=TALL?(k<5?2:3):k<8?k:Math.ceil(k/2),rows=Math.ceil(k/cols),f=(TALL?(cols>2?13:16):H/D<480?13:18)*D,two=I.some(function(q){return q[2]}),under=f*(two?2.7:1.6),cw=W*(TALL?.95:.92)/cols,ch=H*(TALL?.62:.6)/rows,w=Math.min(cw*.86,(ch-under)/1.33),h=w*1.33,top=H*(TALL?.49:.44)-(h+under)*rows/2-(rows-1)*f*.4;
  x.drawImage(keep('d'+n,function(){if(!image(n)&&IM[src(d.back)[0]]!==null)return null;var q=sheet(W,H);haze(q[1],n);return q[0]})||blank(n),0,0);x.save();x.translate(W/2*(1-z),H/2*(1-z));x.scale(z,z);x.textAlign='center';x.textBaseline='middle';
  I.forEach(function(q,i){var a=smooth((M.s-at(M,q[3]))/1.3);if(a<=0)return;var r=Math.floor(i/cols),inrow=Math.min(cols,k-r*cols),X=W/2+(i%cols-(inrow-1)/2)*Math.min(cw,w*1.18),Y=top+r*(h+under+f*.8),b=4*D;x.globalAlpha=a;
   x.drawImage(keep('w'+q[0],function(){var o=sheet(w+2*b,h+2*b),y=o[1];y.fillStyle='#f3ead1';y.fillRect(0,0,o[0].width,o[0].height);if(image(q[0])){var v=part(q[0]),s=Math.max(w/v[3],h/v[4]),sw=w/s,sh=h/s;if(sw<v[3]*.62){s=w/v[3];y.fillStyle='#d9c9a4';y.fillRect(b,b,w,h);y.drawImage(v[0],v[1],v[2],v[3],v[4],b,b+(h-v[4]*s)/2,w,v[4]*s)}else y.drawImage(v[0],v[1]+(v[3]-sw)/2,v[2]+(v[4]-sh)*.25,sw,sh,b,b,w,h)}else{if(IM[src(q[0])[0]]!==null)return null;y.fillStyle='#d3bd8c';y.fillRect(b,b,w,h)}return o[0]})||blank(),X-w/2-b,Y-b,w+2*b,h+2*b);
   x.fillStyle='#f6ecd8';x.font=f+'px Georgia,serif';x.fillText(q[1],X,Y+h+b+f*.95);if(q[2]){x.font='italic '+f*.88+'px Georgia,serif';x.fillText(q[2],X,Y+h+b+f*2.1)}});x.globalAlpha=1;x.restore()}
 function blank(){var c=tmp[2];if(c.width!==W||c.height!==H){c.width=W;c.height=H;var x=c.getContext('2d');x.fillStyle='#2a2118';x.fillRect(0,0,W,H)}return c}
 /* ---- one shot; u runs from 0 to 1 while it is on screen, dur is how long that is ---- */
 function whole(n){var e=part(n);return PIC[n].whole||e[4]*W/e[3]>H*2.6}
 function canShow(n){return MAP[n]||DOC[n]||WALL[n]||!!image(n)}
 function shot(x,n,M,u,dur,i){if(calm.matches)u=.5;
  if(MAP[n]){mapShot(x,n,M,1+.035*u);return}if(DOC[n]){docShot(x,n,M,1+.02*u);return}if(WALL[n]){wallShot(x,n,M,1+.02*u);return}
  var p=PIC[n];if(whole(n)){var c=framed(n),z=1+.05*u;x.drawImage(c,W/2*(1-z),H/2*(1-z),W*z,H*z);return}
  var q=photo(n),r=p.cut,m=image(n),aw=m.naturalWidth*r[2],ah=m.naturalHeight*r[3],s=Math.max(W/aw,H/ah),back=i%2,k=back?1.085-.07*u:1.015+.07*u,w=aw*s*k,h=ah*s*k,sx=w-W,sy=h-H,fx=p.at?p.at[0]:.5,fy=p.at?p.at[1]:.42,
   go=Math.min(sx*.92,W*.034*dur)/(sx||1),up=Math.min(sy*.9,H*.022*dur)/(sy||1),a=back?.5-u:u-.5;if(sx<W*.16)go=0;if(sy<H*.16)up=0;
  function hold(f,g){return Math.max(g/2,Math.min(1-g/2,f))}
  x.drawImage(q,-sx*(hold(fx,go)+a*go),-sy*(hold(fy,up)-a*up),w,h)}
 var late={};function dark(x){x.fillStyle='#2a2118';x.fillRect(0,0,W,H)}
 function warm(n){if(MAP[n]){chart(n);return}if(!PIC[n]||!image(n))return;if(whole(n))framed(n);else photo(n)}
 function starts(M){return ART[M.art].shots.map(function(s,i){return i?at(M,[s[1],s[2]]):0})}
 function scene(x,M,quiet){var A=ART[M.art].shots,T=starts(M),i=0;while(i+1<A.length&&M.s>=T[i+1])i++;
  function real(j){while(j>=0&&!canShow(A[j][0]))j--;return j}
  function one(c,j,al){var a=T[j]-(j?0:BL),b=(j+1<A.length?T[j+1]:M.long)+BL,n=A[j][0],u=clamp((M.s-a)/(b-a));if(al>=1){shot(c,n,M,u,b-a,j);return}var t=tmp[0];if(t.width!==W||t.height!==H){t.width=W;t.height=H}var y=t.getContext('2d');shot(y,n,M,u,b-a,j);c.globalAlpha=al;c.drawImage(t,0,0);c.globalAlpha=1}
  /* a picture that arrives late comes in with a dissolve too */
  var j=real(i),k=M.art+i,p=performance.now(),mix=i?smooth((M.s-T[i])/BL):1;if(j!==i)late[k]=0;else if(late[k]===0)late[k]=p;if(late[k]&&p-late[k]<BL*1000)mix=Math.min(mix,smooth((p-late[k])/BL/1000));
  if(j<0){for(j=i+1;j<A.length&&!canShow(A[j][0]);j++);if(j<A.length)one(x,j,1);else dark(x)}
  else if(j===i&&mix<1){if(real(i-1)>=0)one(x,real(i-1),1);else dark(x);one(x,i,mix)}else one(x,j,1);
  if(i+1<A.length&&T[i+1]-M.s<3)warm(A[i+1][0]);
  if(!quiet)words(M,A,T,i,j)}
 /* ---- words over the picture: what it is, who is meant, chapter titles ---- */
 var last={},inked=null;
 function set(e,k,o,f){o=Math.round(o*50)/50;var q=last[k]||(last[k]={});if(o>0&&q.f!==f.id){q.f=f.id;f()}if(q.o!==o){q.o=o;e.style.opacity=o}}
 function words(M,A,T,i,j){var z=ART[M.art],n=A[j]&&A[j][0],c=n&&(PIC[n]||MAP[n]||DOC[n]||WALL[n]),end=i+1<A.length?T[i+1]:M.long,o=c&&c.cap&&!z.end?Math.min(smooth((M.s-T[i]-.5)/.8),smooth((end-M.s-.05)/.7)):0,f=function(){credit.textContent=c.cap;credit.classList.toggle('fam',!!c.fam)};f.id=n;set(credit,'c',o,f);var on=!!MAP[n]&&(j===i?M.s>T[i]+BL*.5:true);if(on!==inked){inked=on;canvas.parentNode.parentNode.classList.toggle('chart',on)}
  var w=null,e=M.long;(z.who||[]).forEach(function(q,k){var t=at(M,[q[0],.1]);if(M.s>=t){w=q;w.t=t;var nx=z.who[k+1];e=Math.min(t+8.5,nx?at(M,[nx[0],0]):M.long,q[3]?at(M,[q[3],0]):M.long)}});
  f=function(){who.firstChild.textContent=w[1];who.lastChild.textContent=w[2]};f.id=w?w[1]+M.art:'';set(who,'w',w?Math.min(smooth((M.s-w.t)/.8),smooth((e-M.s)/.7)):0,f);
  f=function(){chap.firstChild.textContent=z.chap;chap.lastChild.textContent=z.kin||''};f.id=z.chap||'';set(chap,'t',z.chap?Math.min(smooth((M.s-.6)/1),smooth((M.l[0]-.1-M.s)/.8)):0,f)}
 /* a picture that arrives while the film stands still (the opening page, a pause) is painted in as well */
 var held=null,heldAt=0,own=false,until=0,looping=false;
 function refresh(){looping=false;if(!held||performance.now()-heldAt<120)return;own=true;api.paint.apply(api,held);own=false;if(performance.now()<until){looping=true;requestAnimationFrame(refresh)}}
 pump();
 var api={
  size:function(w,h,tall){var r=soft*Math.min(window.devicePixelRatio||1,2,Math.sqrt(2.4e6/Math.max(1,w*h)));w=Math.round(w*r);h=Math.round(h*r);if(w===W&&h===H)return;W=canvas.width=w;H=canvas.height=h;D=r;TALL=tall;made={};kept=[]},
  ready:function(n){now=Math.max(0,names.indexOf(n)-1);pump();ART[n].shots.forEach(function(s,i){if(i>2)return;setTimeout(function(){warm(s[0])},i*160)})},
  softer:function(){if(soft>.5){soft*=.78;return true}},
  paint:function(M,old,mix){if(!W)return;if(!own){held=[M,old,mix];heldAt=performance.now()}var i=names.indexOf(M.art);if(i!==now){now=i;pump()}cx.imageSmoothingQuality='high';
   if(old&&mix<1){scene(cx,old,true);var t=tmp[1];if(t.width!==W||t.height!==H){t.width=W;t.height=H}scene(t.getContext('2d'),M);cx.globalAlpha=smooth(mix);cx.drawImage(t,0,0);cx.globalAlpha=1}else scene(cx,M)},
  /* for the tests: which pictures have arrived */
  state:function(){return LINE.map(function(q){var v=IM[src(q[1])[0]];return [q[1],v?1:v===null?-1:0]})}};
 return api};
