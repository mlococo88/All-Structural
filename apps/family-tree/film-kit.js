/* The drawing kit of the family films: every scene in film-scenes.js and solanto-scenes.js is made of these pieces.
   Drawings fill x -300 to 1900, y 0 to 1250. Phones show only the middle, so the subject stays between x 500 and 1100, and above y 890. */
(function(){
var C={ink:'#15203b',blue:'#1f4aa8',deep:'#12306f',teal:'#2a8f9c',sky:'#8fc7dd',lemon:'#ffc93c',red:'#d8402f',cream:'#fff3d6',sand:'#e9c27a',olive:'#6b7f3a',rose:'#f08a6b',night:'#0e1a3d',skin:'#c98a5e',wood:'#8a5a33'};
var id=0;
function g(x,y,s,b,c,d){return '<g transform="translate('+x+' '+y+') scale('+(s||1)+')"><g'+(c?' class="'+c+'" style="animation-delay:-'+(d||0)+'s"':'')+'>'+b+'</g></g>'}
/* shown from sentence f on, and until sentence u */
function cue(f,b,wait,u,how){return '<g class="cue '+(how||'')+'" data-f="'+f+'"'+(u===undefined?'':' data-u="'+u+'"')+' style="transition-delay:'+(wait||0)+'s">'+b+'</g>'}
function R(x,y,w,h,f,r){return '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+f+'"'+(r?' rx="'+r+'"':'')+'/>'}
function O(x,y,r,f){return '<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+f+'"/>'}
function D(d,f,s,w){return '<path d="'+d+'" fill="'+(f||'none')+'"'+(s?' stroke="'+s+'" stroke-width="'+(w||6)+'" stroke-linecap="round" stroke-linejoin="round"':'')+'/>'}
function land(d,f){return D('M-300 '+d+' V1250 H-300Z',f)}
function sky(a,b){var k='s'+(++id);return '<defs><linearGradient id="'+k+'" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="'+a+'"/><stop offset=".62" stop-color="'+b+'"/></linearGradient></defs>'+R(-300,-60,2200,1320,'url(#'+k+')')}
function sun(x,y,r,f){var s='';for(var i=0;i<16;i++)s+='<path transform="rotate('+i*22.5+')" d="M-9 -'+(r+16)+' L0 -'+(r+58)+' L9 -'+(r+16)+'Z" fill="'+f+'"/>';return g(x,y,1,g(0,0,1,s,'spin')+O(0,0,r,f))}
function stars(){var s='',q=7;for(var i=0;i<80;i++){q=(q*73+41)%9973;var x=q%2100-250;q=(q*73+41)%9973;s+='<circle'+(i%4?'':' class="tw" style="animation-delay:-'+(i%7)+'s"')+' cx="'+x+'" cy="'+q%440+'" r="'+(2+i%3)+'" fill="'+C.cream+'"/>'}return s}
function moon(x,y,bg){return O(x,y,54,C.cream)+O(x+24,y-13,50,bg)}
function cloud(x,y,s,d){return g(x,y,s,'<g opacity=".72">'+R(-120,-16,240,42,'#fff',21)+O(-44,-20,38,'#fff')+O(20,-32,50,'#fff')+'</g>','drift',d)}
function gulls(x,y,s,f){return g(x,y,s,[[0,0],[70,-34],[132,8]].map(function(p){return D('M'+(p[0]-24)+' '+(p[1]-10)+' Q'+(p[0]-10)+' '+(p[1]-20)+' '+p[0]+' '+p[1]+' Q'+(p[0]+10)+' '+(p[1]-20)+' '+(p[0]+24)+' '+(p[1]-10),null,f||C.ink,5)}).join(''),'fly')}
function wave(y,f,n,c){var d='M-500 '+y;for(var i=0;i<26;i++)d+=' q50 -'+n+' 100 0';return '<g class="'+c+'">'+D(d+' V1250 H-500Z',f)+'</g>'}
function sea(y,a,b,c){return wave(y,a||C.teal,26,'w1')+wave(y+74,b||C.blue,30,'w2')+wave(y+166,c||C.deep,34,'w3')}
function house(x,y,w,h,f,lit){var c=lit?C.lemon:C.ink;return R(x,y-h,w,h,f)+R(x-6,y-h-14,w+12,16,C.red)+R(x+w*.38,y-58,w*.26,58,C.ink,8)+R(x+w*.16,y-h+26,w*.2,36,c,4)+R(x+w*.64,y-h+26,w*.2,36,c,4)}
function size(i){return [92+(i*37)%44,120+(i*53)%90]}
var WALL=[C.cream,C.rose,C.sand,C.sky,C.lemon];
function village(x,y,lit,n){var s='';for(var i=0;i<n;i++){var z=size(i);s+=house(x,y,z[0],z[1],WALL[i%5],lit);x+=z[0]+8}return s}
function hull(f){return D('M-150 -22 Q0 16 150 -22 L112 40 Q0 58 -112 40Z',f)+D('M-150 -22 Q0 16 150 -22 L146 -10 Q0 28 -146 -10Z',C.cream)+D('M-128 18 Q0 46 128 18 L122 28 Q0 54 -122 28Z',C.lemon)+O(112,0,11,C.cream)+O(114,0,5,C.ink)}
function boat(x,y,s,f,d,men){var b='';for(var i=0;i<(men||0);i++)b+=O(-60+i*48,-62,14,C.skin)+D('M'+(-75+i*48)+' -66 q15 -26 30 0Z',C.ink)+D('M'+(-78+i*48)+' -8 q18 -54 36 0Z',i%2?C.red:C.cream);return g(x,y,s,b+hull(f),'bob',d)}
function sail(x,y,s,f,d){return g(x,y,s,D('M0 0 V-190',null,C.ink,9)+D('M8 -186 Q124 -116 112 -22 L8 -22Z',f)+D('M-8 -166 Q-74 -96 -70 -22 L-8 -22Z',C.cream)+g(0,16,1,D('M-120 -22 Q0 10 120 -22 L88 34 Q0 48 -88 34Z',C.red)+D('M-120 -22 Q0 10 120 -22 L116 -10 Q0 22 -116 -10Z',C.lemon)),'bob',d)}
function ship(x,y,s,f,lamps){return g(x,y,s,'<g class="puff">'+O(-46,-226,24,C.cream)+O(-84,-262,34,C.cream)+O(-136,-292,42,C.cream)+'</g>'+R(-62,-190,38,90,f)+R(26,-190,38,90,f)+R(-62,-174,38,16,C.cream)+R(26,-174,38,16,C.cream)+R(-150,-104,300,52,lamps?C.sky:C.cream)+R(-150,-60,300,12,C.red)+[-124,-84,-44,-4,36,76,116].map(function(a){return O(a,-80,9,lamps?C.lemon:C.ink)}).join('')+D('M-240 -48 H250 L204 40 H-206Z',C.ink)+D('M-222 -4 H226 L218 12 H-216Z',f),'bob',1)}
function tuna(x,y,s,d){return g(x,y,s,D('M-100 0 Q-20 -52 90 0 Q-20 52 -100 0Z',C.night)+D('M-90 8 Q-10 44 84 4 Q-10 58 -90 8Z',C.sky)+D('M-92 0 L-146 -44 L-124 0 L-146 44Z',C.night)+D('M-10 -34 L-34 -70 L22 -34Z',C.lemon)+O(58,-6,6,C.cream),'swim',d)}
function castle(x,y,s,f,r){f=f||C.sand;r=r||C.rose;return g(x,y,s,R(-150,-150,274,170,f)+[-150,-90,-30,30,90].map(function(a){return R(a,-176,34,30,f)}).join('')+R(96,-250,84,270,r)+[94,126,158].map(function(a){return R(a,-272,24,28,r)}).join('')+R(-30,-70,58,90,C.ink,28)+R(126,-206,22,44,C.ink,10))}
/* f color of clothes; dress, hat, apron, pack, collar, bun; hold: something in the arms */
function man(x,y,s,o){o=o||{};var f=o.f||C.blue;return g(x,y,s,(o.pack?R(-58,-110,34,52,C.wood,9)+R(-58,-96,34,7,C.lemon):'')+(o.dress?D('M-30 -112 Q0 -132 30 -112 L62 0 H-62Z',f)+D('M-55 -18 H55',null,C.cream,5):D('M-32 -112 Q0 -132 32 -112 L30 -40 H-30Z',f)+R(-28,-44,24,44,C.ink)+R(4,-44,24,44,C.ink))+(o.apron?R(-22,-92,44,58,C.cream,4):'')+O(0,-146,24,C.skin)+(o.dress?D('M-26 -146 Q-26 -178 0 -176 Q26 -178 26 -146 Q14 -164 0 -162 Q-14 -164 -26 -146Z',C.ink)+O(0,-180,12,C.ink):o.hat?D('M-34 -158 H34 L24 -166 Q0 -192 -24 -166Z',o.hat):D('M-25 -148 Q-24 -174 0 -174 Q24 -174 25 -148 Q0 -162 -25 -148Z',C.ink))+(o.collar?D('M-28 -114 L0 -84 L28 -114 Q0 -126 -28 -114Z',C.cream):'')+(o.hold||''),o.c||'sway',o.d||0)}
var BABY=D('M-34 -92 Q0 -62 34 -92 Q38 -66 0 -56 Q-38 -66 -34 -92Z',C.cream)+O(24,-92,13,C.skin);
function church(x,y,s){return g(x,y,s,R(-90,-170,180,170,C.cream)+D('M-104 -168 L0 -250 L104 -168Z',C.red)+R(-28,-84,56,84,C.ink,28)+cue(1,R(-28,-84,56,84,C.lemon,28),.2)+O(0,-190,18,C.lemon)+R(-5,-300,10,52,C.cream)+R(-19,-286,38,9,C.cream))}
function palm(x,y,s,d){return g(x,y,s,D('M0 0 Q20 -120 4 -230',null,C.wood,18)+[[-120,-210],[-94,-286],[-14,-318],[84,-294],[126,-214]].map(function(p){return D('M4 -230 Q'+p[0]*.5+' '+(p[1]-34)+' '+p[0]+' '+p[1]+' Q'+p[0]*.4+' '+(p[1]+20)+' 4 -230Z',C.olive)}).join(''),'sway',d)}
function tripoli(){return R(40,520,250,130,C.sand)+R(300,480,240,170,C.rose)+R(560,300,54,350,C.cream)+R(548,360,78,16,C.red)+D('M556 302 L587 232 L618 302Z',C.teal)+R(660,430,220,220,C.sand)+D('M690 432 Q770 330 850 432Z',C.cream)+R(740,540,60,110,C.ink,30)+R(890,470,180,180,C.rose)+[920,980].map(function(a){return D('M'+a+' 580 V530 q22 -40 44 0 V580Z',C.ink)}).join('')+R(1080,420,130,230,C.cream)+R(1120,470,40,60,C.ink,20)+R(1220,500,300,150,C.sand)+R(1540,540,200,110,C.rose)+R(-160,560,190,90,C.cream)}
function light(x,y,s){return g(x,y,s,'<g class="beam">'+D('M0 -262 L-820 -440 L-820 -130Z','#ffe9a04d')+'</g>'+D('M-40 0 L-26 -230 H26 L40 0Z',C.cream)+D('M-36 -66 L-32 -128 H32 L36 -66Z',C.red)+R(-34,-242,68,14,C.ink)+R(-20,-284,40,44,C.lemon)+D('M-30 -282 L0 -318 L30 -282Z',C.red))}
function bunting(y){var s=D('M-300 '+y+' Q250 '+(y+120)+' 800 '+y+' T1900 '+y,null,C.ink,5),f=[C.red,C.blue,C.cream,C.teal];for(var i=0;i<36;i++){var x=-280+i*61,k=(((x+300)%1100)/1100),q=y+(x<800?1:-1)*240*k*(1-k);s+=D('M'+(x-20)+' '+q+' h40 l-20 50Z',f[i%4])}return s}
function statue(x,y,s){return g(x,y,s,R(-46,-90,92,90,C.sand)+R(-34,-116,68,28,C.cream)+D('M-26 -116 L-18 -214 Q0 -228 18 -214 L28 -116Z',C.teal)+D('M14 -206 L36 -286',null,C.teal,15)+O(0,-236,15,C.teal)+D('M-18 -244 L-24 -262 M-7 -250 L-9 -270 M7 -250 L9 -270 M18 -244 L24 -262',null,C.teal,5)+'<g class="tw">'+D('M36 -330 Q54 -302 38 -288 Q20 -302 36 -330Z',C.lemon)+'</g>')}
function towers(){var b='';[[150,190],[240,280],[330,220],[420,250],[500,330],[580,210],[1040,300],[1130,240],[1220,320],[1310,210],[1400,260]].forEach(function(p,i){b+=R(p[0],620-p[1],76,p[1]+20,WALL[(i*2+1)%5]);for(var k=0;k<5;k++)b+=R(p[0]+14,640-p[1]+k*38,16,20,C.ink)+R(p[0]+46,640-p[1]+k*38,16,20,(k+i)%3?C.ink:C.lemon)});return b}
function heart(x,y,s){return g(x,y,s,D('M0 34 C-62 -10 -34 -54 0 -22 C34 -54 62 -10 0 34Z',C.red),'beat')}
var K={C:C,g:g,cue:cue,R:R,O:O,D:D,land:land,sky:sky,sun:sun,stars:stars,moon:moon,cloud:cloud,gulls:gulls,wave:wave,sea:sea,house:house,size:size,WALL:WALL,village:village,hull:hull,boat:boat,sail:sail,ship:ship,tuna:tuna,castle:castle,man:man,BABY:BABY,church:church,palm:palm,tripoli:tripoli,light:light,bunting:bunting,statue:statue,towers:towers,heart:heart};
if(typeof module!=='undefined')module.exports=K;else window.FamilyFilmKit=K;
})();
