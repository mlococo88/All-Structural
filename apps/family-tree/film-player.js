/* Plays a family film: narration as the clock, drawings, photos, captions, timeline and buttons.
   The page provides FamilyFilm (scenes), FamilyFilmTimes (made with the recording) and FamilyFilmDraw. */
(function(){
var FILM=window.FamilyFilm,S=FILM.scenes,T=window.FamilyFilmTimes,$=function(i){return document.getElementById(i)},stage=$('stage'),art=$('art'),when=$('when'),voice=$('voice'),music=$('music'),
 draw=window.FamilyFilmDraw(art.firstElementChild,FILM.art),pic=[].slice.call(document.querySelectorAll('.photo'));
var at=-1,ln=-9,on=false,shown='',face=0,good={},lock=null,hide=0,frame=0,swap=null,tall=window.matchMedia('(max-aspect-ratio:1/1)'),BLEND=1.7;
/* The narration is the clock, smoothed so the drawings move evenly. If it cannot play, a plain clock runs the film. */
var clock={own:false,t:0,at:0};
function fall(){if(clock.own)return;clock.own=true;clock.t=voice.currentTime||clock.t;clock.at=performance.now()}
voice.addEventListener('error',fall);
function now(){var p=performance.now();if(on){var t=clock.t+(p-clock.at)/1000;if(!clock.own){var v=voice.currentTime,d=v-t;if(voice.readyState<3||voice.paused||Math.abs(d)>.35)t=v;else t+=d*.03}clock.t=t}clock.at=p;return clock.t}
/* photos that fail to load are skipped and the drawing stays */
S.forEach(function(s){(s.ph||[]).forEach(function(p){if(!p[0]||good[p[0]]!==undefined)return;good[p[0]]=0;var i=new Image();i.referrerPolicy='no-referrer';i.onload=function(){good[p[0]]=i.naturalWidth/i.naturalHeight||1};i.src=p[0]})});
function pos(t){var a=FILM.line;for(var i=1;i<a.length;i++)if(t<=a[i][0])return a[i-1][1]+(a[i][1]-a[i-1][1])*(t-a[i-1][0])/(a[i][0]-a[i-1][0]);return 99}
S.forEach(function(s,i){if(!i||s.quiet)return;var d=document.createElement('i');d.className=s.w;d.style.left=pos(s.t)+'%';$('line').appendChild(d)});
var mark=document.createElement('u');$('line').appendChild(mark);
function ends(i){return i+1<S.length?T.scenes[i+1].t:T.dur}
function moment(i,t){var q=T.scenes[i];return {art:S[i].art,s:t-q.t,long:ends(i)-q.t,l:q.l.map(function(x){return x-q.t-.12})}}
function find(t){var i=0,j=-1;while(i+1<S.length&&t>=T.scenes[i+1].t-.02)i++;var l=T.scenes[i].l;while(j+1<l.length&&t>=l[j+1]-.12)j++;return [i,j]}
/* swap remembers the scene on screen before a change, so every change is a dissolve, also after Back and Next */
function paint(t){var m=moment(at,t),mix=swap?(t-swap.t)/BLEND:1;if(mix>=1||mix<0)swap=null;draw.paint(m,swap&&moment(swap.i,swap.from+t-swap.t),mix)}
function label(s){var c=s.w+(s.y?'':' gone');if(!when.classList.contains('gone')&&!when.hidden)when.classList.add('gone');
 setTimeout(function(){if(S[at]!==s)return;when.hidden=false;if(s.y){when.querySelector('b').textContent=s.y;when.querySelector('span').textContent=FILM.side[s.w]+s.place}when.className=c},when.hidden?0:620)}
function scene(i,t){if(at>=0&&i!==at&&S[i].art!==S[at].art)swap={i:at,from:last,t:t};at=i;ln=-9;var s=S[i];label(s);mark.style.left=pos(s.t)+'%';$('low').hidden=$('bar').hidden=!!s.end;$('fin').classList.toggle('gone',!s.end);$('prev').disabled=!i;
 if(i+1<S.length)setTimeout(function(){if(at===i)draw.ready(S[i+1].art)},2600)}
function words(x){var c=$('cap');c.style.opacity=0;clearTimeout(words.w);words.w=setTimeout(function(){c.textContent=x;c.classList.toggle('long',x.length>125);c.style.opacity=1},c.textContent?190:0)}
function photos(t){var s=S[at],q=T.scenes[at],p=null;(s.ph||[]).forEach(function(x){var a=(s.say.length?q.l[x[2]]:q.t+x[2])+(x[3]||0);if((!x[0]||good[x[0]])&&t>=a)p=x});
 if(p&&!p[0]||t>ends(at)-.15)p=null;var u=p?p[0]:'';if(u===shown)return;shown=u;if(!p){pic[face].classList.remove('on');return}
 var n=pic[1-face],m=n.querySelector('img');m.src=u;m.alt=p[1];n.querySelector('figcaption').textContent=p[1];fitted(n,good[u]);
 (m.decode?m.decode():Promise.resolve()).catch(function(){}).then(function(){if(shown!==u)return;pic[face].classList.remove('on');face=1-face;n.classList.add('on')})}
/* a list of names, from the sentence given in `from`; the ones in `own` are marked */
var rolls=S.map(function(s){if(!s.names)return null;var d=document.createElement('div'),b=document.createElement('b');d.className='names';b.textContent=s.names.title;d.appendChild(b);
 s.names.list.forEach(function(x){var e=document.createElement('span');e.textContent=x;if(s.names.own.indexOf(x)>=0)e.className='own';d.appendChild(e)});stage.insertBefore(d,$('low'));return d});
function roll(t){rolls.forEach(function(d,i){if(d)d.classList.toggle('on',i===at&&t>=T.scenes[i].l[S[i].names.from]&&t<ends(i)-.2)})}
/* a photo's frame follows its own shape */
function fitted(n,r){var w=art.clientWidth,h=art.clientHeight,mw=tall.matches?w*.86:w*.42,mh=tall.matches?h-190:h*.6;n.style.width=Math.min(mw,Math.max(90,mh)*r)+24+'px'}
var last=0;
function show(t){var p=find(t);if(p[0]!==at)scene(p[0],t);if(p[1]!==ln){ln=p[1];words(ln<0?'':S[at].say[ln].replace('~',''))}photos(t);roll(t);paint(t);last=t}
var pace=16,before=0,slow=0;
function tick(p){if(!on)return;var d=p-before;before=p;if(d>0&&d<400){pace+=(d-pace)*.05;slow=pace>34?slow+1:0;if(slow>90){slow=0;pace=16;if(draw.softer())resize()}}var t=now();show(t);if(S[at].end&&t>=T.dur-.4){stop();return}frame=requestAnimationFrame(tick)}
function sync(t){try{if(Math.abs(music.currentTime-t)>.25)music.currentTime=t}catch(e){}}
function play(){now();on=true;$('play').textContent='Pause';
 if(!clock.own){var q=voice.play();if(q)q.catch(function(e){if(e&&e.name==='AbortError')return;fall()})}
 sync(clock.t);var m=music.play();if(m)m.catch(function(){});
 if(navigator.wakeLock)navigator.wakeLock.request('screen').then(function(l){if(on)lock=l;else l.release()}).catch(function(){});
 cancelAnimationFrame(frame);frame=requestAnimationFrame(tick);wake()}
function stop(){now();on=false;voice.pause();music.pause();$('play').textContent='Play';if(lock){lock.release();lock=null}wake()}
function seek(t){clock.t=t;clock.at=performance.now();if(!clock.own)voice.currentTime=t;sync(t);if(!on){show(t);swap=null;paint(t)}}
function hop(d){var i=Math.max(0,Math.min(S.length-1,at+(d<0&&clock.t-T.scenes[at].t>4?0:d)));seek(T.scenes[i].t+.01)}
function wake(){clearTimeout(hide);$('bar').classList.remove('away');if(on)hide=setTimeout(function(){if(on&&!$('bar').querySelector(':focus-visible'))$('bar').classList.add('away')},3200)}
function start(){$('open').classList.add('gone');$('fin').classList.add('gone');at=-1;swap=null;seek(0);play()}
$('go').onclick=start;$('again').onclick=start;
$('play').onclick=function(){if(on)stop();else play()};$('prev').onclick=function(){hop(-1);wake()};$('next').onclick=function(){hop(1);wake()};
$('tune').onclick=function(){music.muted=!music.muted;this.textContent=music.muted?'Music on':'Music off'};
$('leave').onclick=function(){location.href='index.html'};
if(!stage.requestFullscreen)$('full').hidden=true;
$('full').onclick=function(){if(document.fullscreenElement)document.exitFullscreen();else stage.requestFullscreen().then(function(){if(screen.orientation&&screen.orientation.lock)return screen.orientation.lock('landscape')}).catch(function(){})};
document.addEventListener('fullscreenchange',function(){$('full').textContent=document.fullscreenElement?'Exit full screen':'Full screen'});
stage.addEventListener('pointermove',wake);stage.addEventListener('pointerdown',wake);
document.addEventListener('keydown',function(e){if(!$('open').classList.contains('gone')||S[at].end)return;wake();var b=/^(BUTTON|A)$/.test(e.target.tagName);if(e.key===' '&&!b){e.preventDefault();$('play').click()}else if(e.key==='ArrowRight')$('next').click();else if(e.key==='ArrowLeft')$('prev').click()});
document.addEventListener('visibilitychange',function(){if(document.hidden&&on)stop()});
function resize(){draw.size(art.clientWidth,art.clientHeight,tall.matches);if(at>=0&&!on)paint(clock.t);if(shown)fitted(pic[face],good[shown])}
new ResizeObserver(resize).observe(art);
draw.size(art.clientWidth,art.clientHeight,tall.matches);
/* used by the tests to look at one moment */
window.FilmAt=function(t){seek(t)};
at=0;ln=-1;paint(5);$('low').hidden=$('bar').hidden=true;
})();
