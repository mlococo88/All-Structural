/* The card for one person, and the list of names. Uses window.FamilyTree (tree.js) and people.js. */
(function(){
var FT=window.FamilyTree,FM=window.FamilyMap,D=window.FamilyPeople,P=D.people,PH=D.photos,SR=D.sources,$=function(i){return document.getElementById(i)},card=$('card'),yr=FT.yr,name=FT.name,years=FT.years,ROOT=FT.ROOT,cur,
 FILMS={p559923:['gino.html','How Gino Came to Be'],maria:['maria.html','How Maria Came to Be'],amanda:['amanda.html','How Amanda Came to Be']};
function make(t,x,B,c){var e=document.createElement(t);if(x)e.textContent=x;if(c)e.className=c;if(B)B.appendChild(e);return e}
function para(t,c){return make('p',t,null,c)}
function heads(t,B){make('h3',t,B)}
function away(x,u,B){var a=make('a',x,B);a.href=u;a.target='_blank';a.rel='noopener';return a}
function btn(k,B){var b=make('button',name(k),B,'t');b.type='button';b.onclick=function(){open(k)};return b}
function group(t,L,B){if(!L.length)return;heads(t,B);var u=make('ul','',B);L.forEach(function(k){var l=make('li','',u),y=years(k);btn(k,l);if(y)l.appendChild(document.createTextNode(', '+y))})}
/* pictures come from other websites; one that does not load is left as a link */
/* the third value of a picture: 1 is a scan of an old paper, 2 a drawing or print, nothing is a photo */
function pictures(L,B){if(!L||!L.length)return;[['Photo','Photos'],['Old paper','Old papers'],['Picture','Pictures']].forEach(function(h,n){var M=L.filter(function(i){return (PH[i][2]||0)===n});if(M.length){heads(h[M.length>1?1:0],B);sheet(M,make('div','',B,n===1?'pics papers':'pics'))}})}
function sheet(L,d){
 L.forEach(function(i){var f=make('figure','',d),a=away('',PH[i][1],f),m=document.createElement('img');m.alt=PH[i][0];m.loading='lazy';m.referrerPolicy='no-referrer';m.onerror=function(){f.className='gone'};m.src=PH[i][1];a.appendChild(m);away(PH[i][0],PH[i][1],make('figcaption','',f))})}
/* old records that can be opened online; for one person, or all of them with names */
function records(L,B,who){var u=make('ul','',B);L.forEach(function(r){var l=make('li','',u),f=r[4];away(r[1],f?'https://www.familysearch.org/search/film/'+r[3]+'?i='+(f-1):r[3],l);
 l.appendChild(document.createTextNode('. '+r[2]+(f?', film '+r[3]+', picture '+f:'')+'.'));if(who){l.appendChild(document.createTextNode(' '));r[0].forEach(function(k){btn(k,l);l.appendChild(document.createTextNode(' '))})}})}
function site(u){return /findagrave/.test(u)?'Find a Grave page':/geneanet/.test(u)?'Geneanet page (another researcher\'s tree)':/search\/record/.test(u)?'Look for more records on FamilySearch (free account)':/familysearch/.test(u)?'FamilySearch record':/newspapers|legacy|dolan/.test(u)?'Obituary':/geni\.com/.test(u)?'Geni page (another researcher\'s tree)':'Link'}
function step(a,b){var s=P[a][2],f=s==='F',m=s==='M';
 if(FT.parents(b).indexOf(a)>=0)return f?'mother of':m?'father of':'parent of';
 if(FT.parents(a).indexOf(b)>=0)return f?'daughter of':m?'son of':'child of';
 return f?'wife of':m?'husband of':'married to'}
/* where someone lived; and everyone who lived in one place */
function lived(k,B){var L=FM.LIVES[k];if(!L)return;heads('Where they lived',B);var u=make('ul','',B);L.forEach(function(e){var l=make('li','',u),b=make('button',FM.AT[e.at][0],l,'t');b.type='button';b.onclick=function(){place(e.at)};l.appendChild(document.createTextNode(': '+e.t.join(', ')))});
 var m=make('button','Show on the map',B);m.type='button';m.onclick=function(){card.close();FT.look('map');FM.path(k);$('map').scrollIntoView({block:'nearest'})}}
function place(a){var L=FM.HERE[a],B=$('cb');cur=null;$('cs').hidden=true;$('cn').textContent=FM.AT[a][0];$('cr').textContent=FM.AT[a][1]+'. '+L.length+(L.length===1?' person':' people')+' in the family tree.';B.textContent='';pictures(window.FamilyPlaces.pics[a],B);var u=make('ul','',B);
 L.slice().sort(function(x,y){return (yr(P[x][3])||9999)-(yr(P[y][3])||9999)}).forEach(function(k){var l=make('li','',u);btn(k,l);l.appendChild(document.createTextNode(': '+FM.LIVES[k].filter(function(e){return e.at===a})[0].t.join(', ')))});show()}
FM.place=place;
function show(){if(!card.open)card.showModal();card.scrollTop=0}
function open(k){cur=k;var p=P[k],B=$('cb'),u;$('cn').textContent=name(k);$('cr').textContent=FT.rel(k);B.textContent='';$('cs').hidden=k===ROOT||FT.VIA[k]===undefined;
 var f=FILMS[k];if(f)make('a','Watch the film: '+f[1],make('p','',B)).href=f[0];
 if(!FT.sure(k))B.appendChild(para(/^gt/.test(k)?"In Amanda's tree, but only copied from other people's online trees. Not checked against any record.":'Found online. Not confirmed by the family yet.','un'));
 var b=[p[3],p[4]].filter(Boolean).join(', '),d=[p[5],p[6]].filter(Boolean).join(', ');
 if(b)B.appendChild(para('Born: '+b));if(d)B.appendChild(para('Died: '+d));if(p[10])B.appendChild(para(p[10],p[9]?'un':''));
 var z=FT.GEN[k]?FT.VIA[k]:null;while(z&&z!==ROOT){if(P[z][9]){B.appendChild(para('Doubtful: the line from here down to Mario has a weak link at '+name(z)+'. Tap that name below to see why.','un'));break}z=FT.VIA[z]}
 pictures(p[14],B);
 if(p[12].length){heads('Life',B);u=make('ul','',B);p[12].forEach(function(t){make('li',t,u)})}
 if(p[13].length)B.appendChild(para('Records on Ancestry ('+(/^g/.test(k)?'Amanda':'Gino')+'\'s login needed to see them): '+p[13].join(', ')+'.'));
 var old=window.FamilyRecords.list.filter(function(r){return r[0].indexOf(k)>=0});if(old.length){heads(old.length>1?'Old records':'Old record',B);records(old,B);B.appendChild(para('Should open on FamilySearch, which asks for a free account.','from'))}
 lived(k,B);
 group('Parents',FT.parents(k),B);var w=FT.weds(k);group(w.length>1?'Married, or had children with':P[k][2]==='F'?'Husband':P[k][2]==='M'?'Wife':'Husband or wife',w,B);group('Children',FT.kids(k),B);group('Brothers and sisters',FT.sibs(k),B);
 if(k!==ROOT&&FT.VIA[k]!==undefined){heads('How they connect to Mario',B);u=make('ul','',B);for(var c=k;FT.VIA[c];c=FT.VIA[c]){var l=make('li','',u);btn(c,l);l.appendChild(document.createTextNode(', '+step(c,FT.VIA[c])+' '+name(FT.VIA[c])))}}
 var L=(p[15]||[]).map(function(i){return SR[i]}).concat(p[11].map(function(x){return [site(x),x]}));
 if(p[1]&&!/^\(/.test(p[0]+p[1])&&!/\(/.test(p[1])&&(p[3]||p[5]||p[11].length)){var fs='https://www.familysearch.org/en/search/record/results?q.givenName='+encodeURIComponent(p[0])+'&q.surname='+encodeURIComponent(p[1]);L.push([site(fs),fs])}
 if(L.length){heads('Links',B);u=make('ul','',B);L.forEach(function(x){away(x[0],x[1],make('li','',u))})}
 if(/^gt/.test(k))B.appendChild(para("From Amanda's own family tree on Ancestry.",'from'));if(/^p\d/.test(k))B.appendChild(para(k==='p900001'?"From his brother Stefano's obituary.":"From Gino's own family tree on Ancestry.",'from'));
 show()}
FT.open=open;
$('cx').onclick=function(){card.close()};
$('cs').onclick=function(){card.close();FT.reveal(cur);$('map').scrollIntoView({block:'nearest'})};
card.addEventListener('click',function(v){if(v.target===card)card.close()});
/* every name, by last name */
var G={};Object.keys(P).forEach(function(k){FT.add(G,P[k][1].charAt(0)==='('?'Last name unknown':P[k][1]||'Last name unknown',k)});
Object.keys(G).sort(function(a,b){return G[b].length-G[a].length||a.localeCompare(b)}).forEach(function(s){var d=make('details','',$('all'));make('summary',s+' ('+G[s].length+')',d);d.addEventListener('toggle',function(){if(d.childNodes.length>1)return;var u=make('ul','',d);
 G[s].sort(function(a,b){return (yr(P[a][3])||9999)-(yr(P[b][3])||9999)}).forEach(function(k){var l=make('li','',u),y=years(k);btn(k,l);if(y)l.appendChild(document.createTextNode(', '+y))})})});
/* every place, busiest first */
var list=make('ul','',$('places'));Object.keys(FM.HERE).sort(function(a,b){return FM.HERE[b].length-FM.HERE[a].length}).forEach(function(a){var l=make('li','',list),b=make('button',FM.AT[a][0],l,'t');b.type='button';b.onclick=function(){place(a)};l.appendChild(document.createTextNode(', '+FM.AT[a][1]+': '+FM.HERE[a].length))});
var box=$('photos');
[['Rita and Mario Peritore',['rita','mario']],['Orsolina and Gabriele Ferrante',['both','ors','gab']],['The Ernandes family of Favignana',['dom','fra','house','pep','pepe','pepw','pepb','pepv','pepk','pepl','gi1','gi2']],["Rita's brother, sisters and their families",['mim','gae','dfe','luc','frn','anth']],["Gino's side of the family",['joe','busand','busgae','busboat','buspier','busrock']],["Amanda's side of the family",['gcon','ggi','gcy','gsh','gca','gma','gmad','ggem']],["Kings in Amanda's line",['kaPh2','kiPh2','kiL7','kiL6','kiPh1','kiH1','kiR2','kiHC','kiLS','kiCB','kmLP','kiLP','kaCh','kiCh','pCha']],["Old papers from Amanda's side",['dNS','dBap','dLand','d1667','dSig','dMar','d1681','dBur','dMarle']],['Places on Gino\'s side',['shrine','elia','elia2','coast','solan']],["Places on Maria's side",['sq','ch','fest','sea']]].forEach(function(r){
 var d=make('details','',box);make('summary',r[0]+' ('+r[1].length+')',d);d.addEventListener('toggle',function(){if(d.childNodes.length<2){pictures(r[1],d);d.querySelector('h3').remove()}})});
var od=make('details','',$('records'));make('summary','The records ('+window.FamilyRecords.list.length+')',od);records(window.FamilyRecords.list,od,true);
FT.go();
})();
