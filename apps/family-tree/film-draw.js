/* Paints the film's drawings on a canvas. Each still piece is painted once and then only moved, so a phone
   redraws a few finished pictures per frame instead of every shape, and everything depends only on the film's time.
   FamilyFilmDraw(canvas, art) returns {size(w, h, tall), paint(now), under(then, amount), show()}:
   a moment is {art, s: seconds into the scene, long: its length, l: when each sentence starts, in the same seconds}. */
window.FamilyFilmDraw=function(canvas,ART){
 var cx=canvas.getContext('2d',{alpha:false}),layer=document.createElement('canvas'),lx=layer.getContext('2d'),W=0,H=0,K=1,OX=0,OY=0,VH=1069,box=null,soft=1,built={},order=[],PI=Math.PI,
 calm=window.matchMedia('(prefers-reduced-motion:reduce)'),lab=document.createElementNS('http://www.w3.org/2000/svg','svg');
 lab.setAttribute('aria-hidden','true');lab.setAttribute('style','position:absolute;left:-9999px;top:0;width:10px;height:10px;visibility:hidden');document.body.appendChild(lab);
 function smooth(x){x=x<0?0:x>1?1:x;return x*x*(3-2*x)}
 function glide(x){x=x<0?0:x>1?1:x;return 1-Math.pow(1-x,3)}
 function num(e,a){return parseFloat(e.getAttribute(a))||0}
 function matrix(e){var b=e.transform&&e.transform.baseVal;if(!b||!b.numberOfItems)return null;var m=b.consolidate().matrix;return [m.a,m.b,m.c,m.d,m.e,m.f]}
 function round(p,x,y,w,h,r){r=Math.min(r,w/2,h/2);p.moveTo(x+r,y);p.arcTo(x+w,y,x+w,y+h,r);p.arcTo(x+w,y+h,x,y+h,r);p.arcTo(x,y+h,x,y,r);p.arcTo(x,y,x+w,y,r);p.closePath()}
 /* svg element -> plain node */
 function read(e,grads){var n={t:matrix(e)},k=e.tagName.toLowerCase(),f=e.getAttribute('fill'),p;
  if(k==='defs'){Array.prototype.forEach.call(e.querySelectorAll('linearGradient'),function(q){grads[q.id]=Array.prototype.map.call(q.querySelectorAll('stop'),function(s){return [num(s,'offset'),s.getAttribute('stop-color')]})});return null}
  if(k==='g'){var st=e.getAttribute('style')||'',c=(e.getAttribute('class')||'').split(/\s+/).filter(Boolean);n.move=c;n.lag=-(parseFloat((st.match(/animation-delay:([-\d.]+)/)||[])[1])||0);n.wait=parseFloat((st.match(/transition-delay:([\d.]+)/)||[])[1])||0;
   if(e.hasAttribute('data-f'))n.f=num(e,'data-f');if(e.hasAttribute('data-u'))n.u=num(e,'data-u');if(e.hasAttribute('data-p'))n.way=e.getAttribute('data-p').split(' ').map(function(q){return q.split(',').map(Number)});n.op=e.hasAttribute('opacity')?num(e,'opacity'):1;
   n.kids=Array.prototype.map.call(e.children,function(q){return read(q,grads)}).filter(Boolean);n.still=!c.length&&n.kids.every(function(q){return q.still});n.box=e.getBBox();return n}
  n.still=true;n.fill=f==='none'?null:f;n.line=e.getAttribute('stroke');n.lw=num(e,'stroke-width');
  if(k==='text'){n.text=e.textContent;n.x=num(e,'x');n.y=num(e,'y');n.font=(e.getAttribute('font-style')||'')+' '+e.getAttribute('font-size')+'px Georgia,serif';n.box=e.getBBox();return n}
  p=new Path2D(k==='path'?e.getAttribute('d'):undefined);
  if(k==='rect'){if(num(e,'rx'))round(p,num(e,'x'),num(e,'y'),num(e,'width'),num(e,'height'),num(e,'rx'));else p.rect(num(e,'x'),num(e,'y'),num(e,'width'),num(e,'height'))}
  else if(k==='circle')p.arc(num(e,'cx'),num(e,'cy'),num(e,'r'),0,2*PI);
  if(f&&f.indexOf('url(')===0){n.grad=grads[f.slice(5,-1)];n.fill=null}
  n.p=p;n.box=e.getBBox();return n}
 /* paints a still node, shape by shape */
 function ink(n,c){c.save();if(n.t)c.transform.apply(c,n.t);
  if(n.kids){if(n.op<1){var o=document.createElement('canvas');o.width=c.canvas.width;o.height=c.canvas.height;var q=o.getContext('2d');q.setTransform(c.getTransform());n.kids.forEach(function(k){ink(k,q)});c.setTransform(1,0,0,1,0,0);c.globalAlpha=n.op;c.drawImage(o,0,0)}else n.kids.forEach(function(k){ink(k,c)})}
  else if(n.text){c.fillStyle=n.fill;c.font=n.font;c.textAlign='center';c.fillText(n.text,n.x,n.y)}
  else{if(n.grad){var g=c.createLinearGradient(0,n.box.y,0,n.box.y+n.box.height);n.grad.forEach(function(s){g.addColorStop(s[0],s[1])});c.fillStyle=g;c.fill(n.p)}else if(n.fill){c.fillStyle=n.fill;c.fill(n.p)}
   if(n.line){c.strokeStyle=n.line;c.lineWidth=n.lw;c.lineCap=c.lineJoin='round';c.stroke(n.p)}}
  c.restore()}
 function reach(n){var b=n.box,p=n.line?n.lw:0,x=[b.x-p,b.x+b.width+p],y=[b.y-p,b.y+b.height+p],t=n.t;if(!t)return [x[0],y[0],x[1],y[1]];
  var X=[],Y=[];x.forEach(function(a){y.forEach(function(c){X.push(t[0]*a+t[2]*c+t[4]);Y.push(t[1]*a+t[3]*c+t[5])})});return [Math.min.apply(null,X),Math.min.apply(null,Y),Math.max.apply(null,X),Math.max.apply(null,Y)]}
 /* neighbouring still nodes -> one finished picture, painted when first needed or by ready() a piece per frame */
 var todo=null;
 function picture(list,d,cut){var o={go:function(){o.go=null;var q=finish(list,d,cut);if(q){o.pic=q.pic;o.x=q.x;o.y=q.y;o.w=q.w;o.h=q.h}}};todo.push(o);return o}
 function finish(list,d,cut){var r=[1e9,1e9,-1e9,-1e9];list.forEach(function(n){var q=reach(n);r=[Math.min(r[0],q[0]),Math.min(r[1],q[1]),Math.max(r[2],q[2]),Math.max(r[3],q[3])]});
  r=[r[0]-9,r[1]-9,r[2]+9,r[3]+9];if(cut)r=[Math.max(r[0],box[0]),Math.max(r[1],box[1]),Math.min(r[2],box[2]),Math.min(r[3],box[3])];
  if(r[2]<=r[0]||r[3]<=r[1])return null;var c=document.createElement('canvas');c.width=Math.ceil((r[2]-r[0])*d);c.height=Math.ceil((r[3]-r[1])*d);var q=c.getContext('2d');q.setTransform(d,0,0,d,-r[0]*d,-r[1]*d);list.forEach(function(n){ink(n,q)});
  return {pic:c,x:r[0],y:r[1],w:c.width/d,h:c.height/d}}
 function plan(kids,d,cut){var out=[],run=[];function flush(){if(run.length){out.push(picture(run,d,cut));run=[]}}
  kids.forEach(function(n){if(n.still){run.push(n);return}flush();
   var s=n.t?Math.hypot(n.t[0],n.t[1]):1,slides=!n.move.every(function(m){return /^(cue|tw|beam|dimlast)$/.test(m)});
   if(/^w\d$/.test(n.move[0])){out.push(n);return}
   out.push({t:n.t,move:n.move,lag:n.lag,wait:n.wait,f:n.f,u:n.u,way:n.way,list:plan(n.kids,d*s,cut&&!n.t&&!slides)})});flush();return out}
 function make(name){if(built[name])return built[name];lab.innerHTML=ART[name]();var g={},k=Array.prototype.map.call(lab.children,function(e){return read(e,g)}).filter(Boolean);lab.textContent='';
  todo=[];built[name]=plan(k,K*1.06,true);order.push(name);while(order.length>3)delete built[order.shift()];return built[name]}
 /* movement: M is the moment being painted */
 function wavy(M,every,lag){return (1-Math.cos(2*PI*(M.s+lag)/every))/2}
 function from(n,j){return n.f===undefined?j:n.f}
 function since(M,j){return M.s-(M.l[j]===undefined?1e9:M.l[j])}
 /* a way is a list of stops: sentence (or -1 for the start of the scene), seconds after it, x, y */
 function place(M,w,t){var a=null,b;for(var i=0;i<w.length;i++){b=w[i];var u=(b[0]<0?0:M.l[b[0]]===undefined?1e9:M.l[b[0]])+b[1];if(t<u)return a?[a[1]+(b[2]-a[1])*(t-a[0])/(u-a[0]),a[2]+(b[3]-a[2])*(t-a[0])/(u-a[0])]:[b[2],b[3]];a=[u,b[2],b[3]]}return [a[1],a[2]]}
 function eased(M,w,t){var x=0,y=0;for(var i=0;i<7;i++){var q=place(M,w,t+(i-3)*.22);x+=q[0]/7;y+=q[1]/7}return [x,y]}
 var ACT={
  /* along its way, turned the way it is going (route) or level (slide) */
  route:function(c,M,n){var t=M.s-n.lag,a=eased(M,n.way,t),b=eased(M,n.way,t+.5),z=eased(M,n.way,t-.5),x=b[0]-z[0],y=b[1]-z[1];c.translate(a[0],a[1]);if(Math.abs(x)+Math.abs(y)>.5)n.turn=Math.atan2(y,x);c.rotate((n.turn||0)+.07*Math.sin(M.s*3+n.lag*2))},
  slide:function(c,M,n){var a=eased(M,n.way,M.s-n.lag);c.translate(a[0],a[1])},
  bob:function(c,M,n){var k=wavy(M,6.4,n.lag);c.translate(0,-9*k);c.rotate(-.024*k)},
  swim:function(c,M,n){var k=wavy(M,9,n.lag);c.translate(44*k,-9*k)},
  sway:function(c,M,n){c.rotate(.02*wavy(M,5.6,n.lag))},
  hop:function(c,M,n){var k=wavy(M,1.25,n.lag);c.translate(0,-11*k);c.rotate(.035*(k-.5))},
  rock:function(c,M){c.rotate(.075*Math.cos(2*PI*M.s/3.8))},
  beat:function(c,M){var k=1+.06*wavy(M,2.6,0);c.scale(k,k)},
  flame:function(c,M,n){c.scale(1,1+.05*wavy(M,1.7,n.lag))},
  spin:function(c,M){c.rotate(M.s*.05)},
  drift:function(c,M,n){c.translate(70*wavy(M,46,n.lag),0)},
  fly:function(c,M){var k=wavy(M,38,0);c.translate(130*k,-40*k)},
  puff:function(c,M){var p=(M.s%5.5)/5.5;c.translate(-60*p,-50*p);return .9*Math.sin(PI*p)},
  w1:function(c,M){c.translate(M.s*9%100,0)},w2:function(c,M){c.translate(-(M.s*11%100),0)},w3:function(c,M){c.translate(M.s*13%100,0)},
  arrive:function(c,M,n){c.translate(-620*(1-glide(M.s/(n.move[1]==='slow'?15:8))),0)},slow:function(){},
  near1:function(c,M){c.translate(-620*(1-glide(M.s/26)),0)},near2:function(c,M){c.translate(620*(1-glide(M.s/26)),0)},
  inl:function(c,M){c.translate(-620*(1-glide(M.s/14)),0)},inr:function(c,M){c.translate(620*(1-glide(M.s/14)),0)},
  leave:function(c,M,n){var x=Math.max(0,since(M,from(n,3)))/10;c.translate(-1500*x*x,0)},away:function(c,M,n){var x=Math.max(0,since(M,from(n,1)))/15;c.translate(-1500*x*x,0)},
  /* hauled up from sentence f; fish crossing the screen; a slow approach from the right */
  haul:function(c,M,n){c.translate(0,150*(1-smooth(since(M,from(n,1))/7)))},stream:function(c,M,n){c.translate((M.s*46+n.lag*100)%2700-700,14*Math.sin(M.s*.7+n.lag))},near:function(c,M){c.translate(760*(1-glide(M.s/17)),0)},smoke:function(c,M,n){var p=((M.s+n.lag)%9)/9;c.translate(50*p,-190*p);c.scale(1+p*1.6,1+p*1.6);return .55*Math.sin(PI*p)},
  sailout:function(c,M){c.translate(-1500*(1-glide(M.s/13)),0)},pass:function(c,M){c.translate(130*Math.min(1,Math.max(0,since(M,3))/9),0)},
  tw:function(c,M,n){return 1-.32*wavy(M,6.5,n.lag)},beam:function(c,M){return .55+.45*wavy(M,10,0)},dimlast:function(c,M){return 1-.78*smooth(since(M,3)/1.6)},
  cue:function(c,M,n){var a=n.f===0&&!n.wait?1e3:(n.f===0?M.s:since(M,n.f))-n.wait,o=smooth(a/1.2);if(n.u!==undefined)o*=1-smooth(since(M,n.u)/1.2);
   if(o>0&&!calm.matches){if(n.move[1]==='up')c.translate(0,26*(1-glide(a/1.4)));else if(n.move[1]==='walk')c.translate(-90*(1-glide(a/3)),0)}return o},up:function(){},walk:function(){}};
 function put(c,list,M,alpha){for(var i=0;i<list.length;i++){var n=list[i];if(n.go)n.go();if(n.go===null){if(!n.pic)continue;c.globalAlpha=alpha;c.drawImage(n.pic,n.x,n.y,n.w,n.h);continue}
  c.save();if(n.t)c.transform.apply(c,n.t);var a=alpha;for(var j=0;j<n.move.length;j++){var m=n.move[j];if(calm.matches&&!/^(cue|dimlast)$/.test(m))continue;var o=ACT[m]&&ACT[m](c,M,n);if(o!==undefined)a*=o}
  if(a>.004){if(n.list)put(c,n.list,M,a);else{c.globalAlpha=a;n.kids.forEach(function(k){c.fillStyle=k.fill;c.fill(k.p)})}}c.restore()}}
 function scene(c,M){var z=calm.matches?1:1+.05*smooth(M.s/Math.max(8,M.long)),y=VH*.62;c.setTransform(K*z,0,0,K*z,OX+K*800*(1-z),OY+K*y*(1-z));put(c,make(M.art),M,1);c.globalAlpha=1}
 return {
  size:function(w,h,tall){var r=soft*Math.min(window.devicePixelRatio||1,2.2,Math.sqrt(2.6e6/Math.max(1,w*h)));W=Math.round(w*r);H=Math.round(h*r);if(canvas.width===W&&canvas.height===H)return;canvas.width=layer.width=W;canvas.height=layer.height=H;
   VH=tall?930:1069;K=Math.max(W/1900,H/VH);OX=W/2-800*K;OY=H/2-VH/2*K;box=[-OX/K-20,-OY/K-20,(W-OX)/K+20,(H-OY)/K+20];built={};order=[]},
  ready:function(name){if(built[name])return;make(name);var q=todo;(function next(){var o=q.shift();if(o){if(o.go)o.go();requestAnimationFrame(next)}})()},
  /* a phone that cannot keep up gets a slightly softer picture */
  softer:function(){if(soft>.45){soft*=.75;return true}},
  /* one moment, or a dissolve: the new scene covers the old one, which stays whole underneath */
  paint:function(M,old,mix){if(!W)return;if(old&&mix<1){scene(cx,old);scene(lx,M);cx.setTransform(1,0,0,1,0,0);cx.globalAlpha=smooth(mix);cx.drawImage(layer,0,0);cx.globalAlpha=1}else scene(cx,M)}}};
