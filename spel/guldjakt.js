/* Guldjakt i huset. Fröken Prym letar guld på plan 3, Norra Hamngatan 14.
   Fritt inspirerat av temat i Paulo Coelhos "Djävulen och fröken Prym":
   frestelse, guld och en bys moral. Egna formuleringar, inga citat. */
(()=>{
const root=document.getElementById('guldjakt');
if(!root)return;
const $=s=>root.querySelector(s);
const NS='http://www.w3.org/2000/svg';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* Rummen. Koordinater i planritningens pixlar (1940×1054), samma som Martins planlösning.
   t: free = ledigt kontor (här kan guldet ligga), let = uthyrt, common = gemensamt, off = hör inte till Avantgardet */
const ROOMS=[
 ['355','Kontor 355',292,112,432,216,'free'],['353','Kontor 353',290,228,437,325,'free'],
 ['351','Kontor 351',262,335,440,455,'free'],['350','Kontor 350',268,465,445,548,'free'],
 ['349','Kontor 349',70,240,168,340,'free'],['348','Kontor 348',72,345,205,447,'free'],
 ['347','Kontor 347',80,452,210,553,'free'],['346','Kontor 346',85,565,205,660,'free'],
 ['345','Kontor 345',95,665,205,768,'free'],['340','Kontor 340',283,772,388,900,'free'],
 ['339','Kontor 339',395,772,500,900,'free'],['327','Kontor 327',510,772,608,900,'free'],
 ['326','Kontor 326',614,772,720,900,'free'],['336','Kontor 336',450,560,598,690,'free'],
 ['335','Kontor 335',603,560,722,690,'free'],
 ['309','Rum 309',1492,737,1666,897,'let'],['318','Sammanträdesrum 318',1227,707,1478,897,'let'],
 ['324','Kontor 324',847,772,934,897,'let'],['325','Kontor 325',731,772,841,897,'let'],
 ['344','Konferensrummet',98,772,276,903,'common'],['315','Pausrummet',977,457,1108,690,'common'],
 ['311','Väntrummet',1372,447,1456,540,'common'],['312','Receptionen',1114,562,1598,688,'common'],
 ['328','Entrén',728,583,838,690,'common'],['322','Korridoren',509,707,1017,768,'common'],
 ['319','Korridoren vid 318',1020,707,1222,770,'common'],['321','De tysta rummen',1027,772,1220,897,'common'],
 ['341','Kopieringen',278,560,443,690,'common'],['301','Trapphallen',1480,450,1650,545,'common'],
 ['306','Salongerna',1650,88,1870,240,'off'],['305','Salongerna',1650,255,1890,535,'off'],
 ['304','Salongerna',1668,550,1905,895,'off'],['307','Köket i salongerna',1465,88,1640,305,'off']
];
const R=Object.fromEntries(ROOMS.map(([id,n,x1,y1,x2,y2,t])=>[id,{id,n,x1,y1,x2,y2,t,cx:(x1+x2)/2,cy:(y1+y2)/2}]));

/* Karaktärerna: typer ur bokens värld, med egna ord. g = guld, h = samvete, s = sökningar */
const PEOPLE={
 '311':{who:'Främlingen',tag:'främlingen',
  say:'En välklädd främling väntar i väntrummet. Han låter en guldtacka rulla över knogarna. ”Alla har ett pris, fröken Prym. Frågan är bara om någon har frågat dig ännu.”',
  ch:[{t:'Ta tackan och säg ingenting',g:1,h:-1,r:'Tackan är tyngre än den ser ut. Främlingen ler, som om han just vunnit ett vad med sig själv.'},
      {t:'Säg att du inte är till salu',h:1,r:'Han stoppar undan tackan. ”Vi får se hur länge det håller.” Du märker att du tror på det mer nu än nyss.'}]},
 '315':{who:'Den gamla vid fönstret',tag:'den gamla',
  say:'En gammal kvinna sitter vid fönstret i pausrummet. Hon säger att hon sett allt som hänt i huset sedan 1753. ”Två följer med främlingen, en ljus och en mörk. Vem lyssnar du på?”',
  ch:[{t:'På den ljusa',h:1,hint:1,r:'Hon nickar och pekar med kaffekoppen. ”Titta där det glimmar.” Ett av kontoren lyser svagt på ritningen.'},
      {t:'På den som lovar mest',h:-1,r:'Hon suckar. ”Då hittar du nog guld. Men inte ro.”'}]},
 '344':{who:'Prästen',tag:'prästen',
  say:'Prästen har bokat konferensrummet för ett allvarligt samtal. ”Om en enda människa fick bära priset för hela husets lycka, vore det verkligen fel?”',
  ch:[{t:'Ja, om alla andra vinner på det',g:1,h:-1,r:'Han svarar för fort att han håller med. På bordet ligger en guldtacka som ingen låtsas om. Den följer med dig ut.'},
      {t:'Ingen ska offras för någon annan',h:1,r:'Han blir tyst en lång stund. Sedan stryker han en rad i sina anteckningar.'}]},
 '312':{who:'Borgmästaren',tag:'borgmästaren',
  say:'Borgmästaren står i receptionen med en lista och en penna. ”Vi bestämmer det här tillsammans i kväll. Skriv på, så delar vi lika och ingen behöver veta vem som började.”',
  ch:[{t:'Skriv ditt namn på listan',g:1,h:-1,r:'Han viker listan och ger dig en tacka ”i förskott”. Pennan känns kall.'},
      {t:'Lämna tillbaka pennan',h:1,r:'”Du kommer att ångra dig”, säger han. Du tror inte det.'}]},
 '328':{who:'Värdshusvärdinnan',tag:'värdinnan',
  say:'Värdinnan i entrén bjuder på kaffe (det ingår, förstås) och sänker rösten. ”Alla pratar om guldet. Du vet väl var det ligger?”',
  ch:[{t:'Berätta allt du vet',h:-1,s:-2,r:'Ryktet hinner runt korridoren innan koppen är tom. Nu letar alla, och du förlorar två sökningar.'},
      {t:'Ta en kopp till och byt ämne',h:1,s:1,r:'Ni pratar om kanalen och om ljuset i fönstren i stället. Du får en extra sökning.'}]},
 '322':{who:'Smeden',tag:'smeden',
  say:'Smeden lutar sig mot väggen i korridoren och torkar händerna. ”Varje by behöver någon att skylla på. Varför inte den som kom sist?”',
  ch:[{t:'Peka ut den som kom sist',g:1,h:-1,r:'Han grymtar nöjt och trycker en tacka i din hand. Den är varm från smedjan, eller från något annat.'},
      {t:'Ställ dig bredvid den nya',h:1,r:'Han ser länge på dig och går sedan därifrån. Korridoren känns bredare.'}]}
};
const PLACES={
 '301':'Trapphallen. Härifrån kom du in. Stentrappan har burits upp och ned sedan 1700-talet.',
 '319':'Korridoren mot sammanträdesrummet. Inget guld, men vackra golv.',
 '321':'De tysta rummen. Här hör man bara kanalen. Inget guld, men god koncentration.',
 '341':'Kopieringen. Skrivaren ingår i hyran. Guldet gör det inte.'
};
const GOLD_N=5,SEARCH_N=9;
let S;

function newGame(){
 const free=ROOMS.filter(r=>r[6]==='free').map(r=>r[0]).sort(()=>Math.random()-.5);
 S={gold:0,found:0,heart:3,searches:SEARCH_N,here:'301',hidden:new Set(free.slice(0,GOLD_N)),done:new Set(),met:new Set(),hint:null,over:false};
 draw();move('301',true);
 msg(`<span class="md">## start</span><h3>Fröken Prym <span class="serif">kliver in</span><span class="dot">.</span></h3><p>Någon har gömt ${GOLD_N} guldtackor i husets lediga kontor. Du har ${SEARCH_N} sökningar på dig. I de gemensamma ytorna väntar människor som vill något av dig.</p><p>Klicka på ett rum för att gå dit. De röda rummen är uthyrda, där sitter redan någon och jobbar.</p>`);
}

/* SVG */
const svg=$('#gjSvg');
function el(n,a,p){const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);(p||svg).appendChild(e);return e}
function build(){
 const d=el('defs',{});
 d.innerHTML='<pattern id="gjHatch" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="16" height="16" fill="rgba(232,55,41,.35)"/><line x1="0" y1="0" x2="0" y2="16" stroke="#c4291d" stroke-width="4"/></pattern><pattern id="gjHatchK" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="14" stroke="#201e1f" stroke-width="2"/></pattern>';
 for(const r of Object.values(R)){
  const e=el('rect',{x:r.x1,y:r.y1,width:r.x2-r.x1,height:r.y2-r.y1,class:'gj-r '+r.t,'data-id':r.id,role:'button',tabindex:r.t==='off'?-1:0,'aria-label':label(r)});
  r.el=e;
  e.addEventListener('click',()=>go(r.id));
  e.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();go(r.id)}});
  if(r.t==='let'){const t=el('text',{x:r.cx,y:r.cy+18,class:'gj-lt'});t.textContent=r.id;const u=el('text',{x:r.cx,y:r.cy+50,class:'gj-lt gj-lt2'});u.textContent='uthyrt'}
 }
 for(const id in PEOPLE){
  const r=R[id],g=el('g',{class:'gj-tag','aria-hidden':'true'}),w=PEOPLE[id].tag.length*13.5+24;
  el('rect',{x:r.cx-w/2,y:r.cy-48,width:w,height:34},g);
  const t=el('text',{x:r.cx,y:r.cy-31},g);t.textContent=PEOPLE[id].tag;
  r.tagEl=g;
 }
 const p=el('g',{id:'gjP','aria-hidden':'true'});
 el('circle',{r:26},p);const t=el('text',{y:2},p);t.textContent='P';
}
function label(r){
 return r.t==='let'?`${r.n}, uthyrt`:r.t==='off'?`${r.n}, hör inte till Avantgardet`:r.t==='free'?`${r.n}, ledigt, sök efter guld`:PEOPLE[r.id]?`${r.n}, här finns ${PEOPLE[r.id].who.toLowerCase()}`:r.n;
}
function draw(){
 for(const r of Object.values(R)){
  if(r.t!=='free')continue;
  const done=S.done.has(r.id);
  r.el.classList.toggle('done',done&&!S.hidden.has(r.id));
  r.el.classList.toggle('gold',done&&S.hidden.has(r.id));
  r.el.classList.toggle('hint',S.hint===r.id&&!done);
 }
 for(const id in PEOPLE)R[id].tagEl.classList.toggle('met',S.met.has(id));
 $('#gjGold').textContent=S.gold;
 $('#gjHeart').textContent=S.heart;
 $('#gjSearch').textContent=S.searches;
}
function move(id,instant){
 const r=R[id],p=svg.querySelector('#gjP');
 if(instant){p.style.transition='none';requestAnimationFrame(()=>p.style.transition='')}
 p.style.transform=`translate(${r.cx}px,${r.cy+(PEOPLE[id]?24:0)}px)`;
 S.here=id;
}
const box=$('#gjMsg');
function msg(h){box.innerHTML=h}

function go(id){
 const r=R[id];
 if(r.t==='off'){msg(`<span class="md">## ${esc(r.n.toLowerCase())}</span><p>Salongerna hör inte till Avantgardet. Dörren är stängd, och fröken Prym vet när hon ska vända.</p>`);return}
 if(S.over&&r.t!=='let'){end();return}
 move(id);
 if(r.t==='let'){msg(`<span class="md">## ${esc(r.id)} · uthyrt</span><h3>${esc(r.n)} <span class="serif">är uthyrt</span><span class="dot">.</span></h3><p>Här jobbar redan en hyresgäst. Fröken Prym knackar lätt, säger hej och går vidare. Inget guld här, bara gott grannskap.</p><p class="md">&gt; uthyrda rum just nu: 309, 318, 324, 325</p>`);return}
 if(r.t==='free')return search(r);
 if(PEOPLE[id])return meet(id);
 msg(`<span class="md">## ${esc(r.n.toLowerCase())}</span><p>${esc(PLACES[id]||'Inget guld här.')}</p>`);
}
function search(r){
 if(S.done.has(r.id)){msg(`<span class="md">## ${esc(r.id)} · ledigt</span><p>Du har redan letat i ${esc(r.n.toLowerCase())}.</p>`);return}
 if(S.searches<=0){end();return}
 S.searches--;S.done.add(r.id);
 const hit=S.hidden.has(r.id);
 if(hit){S.gold++;S.found++;if(S.hint===r.id)S.hint=null}
 draw();
 msg(hit
  ?`<span class="md">## ${esc(r.id)} · ledigt · guld!</span><h3>En guldtacka <span class="serif">under golvtiljan</span><span class="dot">.</span></h3><p>Den låg i ${esc(r.n.toLowerCase())}, inlindad i en gammal hyresavi. ${S.found} av ${GOLD_N} hittade.</p>`
  :`<span class="md">## ${esc(r.id)} · ledigt</span><h3>Inget guld <span class="serif">i ${esc(r.n.toLowerCase())}</span><span class="dot">.</span></h3><p>Men rummet är ledigt: ca 13 m², plats för 4–6 personer, fönster mot gården eller kanalen. Det kan bli ditt.</p>`);
 if(S.searches===0||S.found===GOLD_N)setTimeout(end,1600);
}
function meet(id){
 const P=PEOPLE[id];
 if(S.met.has(id)){msg(`<span class="md">## ${esc(R[id].n.toLowerCase())}</span><p>${esc(P.who)} har sagt sitt. Nu är det upp till dig.</p>`);return}
 msg(`<span class="md">## ${esc(R[id].n.toLowerCase())}</span><h3>${esc(P.who)}<span class="dot">.</span></h3><p>${esc(P.say)}</p><div class="gj__ch">${P.ch.map((c,i)=>`<button class="pill" type="button" data-c="${i}">${esc(c.t)}</button>`).join('')}</div>`);
 box.querySelectorAll('[data-c]').forEach(b=>b.onclick=()=>choose(id,+b.dataset.c));
 box.querySelector('[data-c]').focus({preventScroll:true});
}
function choose(id,i){
 const c=PEOPLE[id].ch[i];
 S.met.add(id);S.gold+=c.g||0;S.heart+=c.h||0;S.searches=Math.max(0,S.searches+(c.s||0));
 if(c.hint){const left=[...S.hidden].filter(x=>!S.done.has(x));S.hint=left[0]||null}
 draw();
 msg(`<span class="md">## ${esc(PEOPLE[id].who.toLowerCase())}</span><p>${esc(c.r)}</p><p class="md">&gt; ${c.g?'+1 guld · ':''}${c.h>0?'+1 samvete':'−1 samvete'}${c.s?` · ${c.s>0?'+':'−'}${Math.abs(c.s)} sökning${Math.abs(c.s)>1?'ar':''}`:''}</p>`);
 if(S.searches===0)setTimeout(end,1600);
}
function end(){
 S.over=true;
 const tempted=S.gold-S.found;
 const v=S.heart>=6?['med rak rygg','Du lämnar huset med rak rygg. Främlingen förlorade sitt vad, och huset blev lite bättre av att du var där.']
  :S.heart<=1?['med tunga fickor','Fickorna är tunga, men du undviker din egen spegelbild i fönstren mot kanalen.']
  :['någonstans mittemellan','Lite guld, lite tvivel. Precis som de flesta av oss en vanlig tisdag.'];
 msg(`<span class="md">## slut på jakten</span><h3>Du gick ut <span class="serif">${v[0]}</span><span class="dot">.</span></h3><p>${S.gold} guldtackor, varav ${S.found} hittade och ${tempted} tagna av frestelse. Samvete: ${S.heart}.</p><p>${v[1]}</p><p>Det riktiga guldet i huset? Ett ledigt rum vid Stora Hamnkanalen, med kaffe, konferensrum och grannar som håller dörren öppen.</p><div class="gj__ch"><a class="pill solid" href="#kontakt">boka visning →</a><button class="pill" type="button" id="gjAgain">spela igen</button></div>`);
 box.querySelector('#gjAgain').onclick=newGame;
}

build();
$('#gjNew').onclick=newGame;
newGame();
})();
