/* Husboken och guldet. Ett utforskande pusselspel på plan 3, Norra Hamngatan 14.
   Du är fröken Prym och börjar i Miss Pryms rum, 309. Gå runt i planritningen, öppna dörrar,
   undersök rummen, hitta husbokens sex försvunna sidor och lös gåtorna om husets historia och logik.
   Främlingen är en blinkning till temat i Paulo Coelhos roman Djävulen och fröken Prym
   (frestelse och guld). Egna formuleringar, inga citat. */
(()=>{
const root=document.getElementById('guldjakt');
if(!root)return;
const $=s=>root.querySelector(s);
const NS='http://www.w3.org/2000/svg';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pick=a=>a[Math.floor(Math.random()*a.length)];
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Våningen ----------
   Koordinater i planritningens pixlar (1940×1054), samma som Martins planlösning.
   t: free = ledigt kontor, let = uthyrt, common = gemensamt, open = öppen yta, off = hör inte till Avantgardet.
   d: dörrens vägg (t/b/l/r), k: korridoren dörren leder till, x: dörrens läge längs väggen om inte mitten. */
const CORR={W:{v:1,at:235,a:164,b:738},S:{v:0,at:738,a:235,b:1190},C:{v:1,at:1190,a:655,b:738},E:{v:0,at:655,a:1190,b:1590}};
const ROOMS=[
 ['355','Kontor 355',292,112,432,216,'free','l','W'],['353','Kontor 353',290,228,437,325,'free','l','W'],
 ['351','Kontor 351',262,335,440,455,'free','l','W'],['350','Kontor 350',268,465,445,548,'free','l','W'],
 ['349','Kontor 349',70,240,168,340,'free','r','W'],['348','Kontor 348',72,345,205,447,'free','r','W'],
 ['347','Kontor 347',80,452,210,553,'free','r','W'],['346','Kontor 346',85,565,205,660,'free','r','W'],
 ['345','Kontor 345',95,665,205,768,'free','r','W'],
 ['340','Kontor 340',283,772,388,900,'free','t','S'],['339','Kontor 339',395,772,500,900,'free','t','S'],
 ['327','Kontor 327',510,772,608,900,'free','t','S'],['326','Kontor 326',614,772,720,900,'free','t','S'],
 ['336','Kontor 336',450,560,598,690,'free','b','S'],['335','Kontor 335',603,560,722,690,'free','b','S'],
 ['325','Kontor 325',731,772,841,897,'let','t','S'],['324','Kontor 324',847,772,934,897,'let','t','S'],
 ['318','Sammanträdesrum 318',1227,707,1478,897,'let','t','E',1420],['309','Miss Pryms rum, 309 (Grevinnans kammare)',1492,737,1666,897,'let','t','E',1580],
 ['344','Konferensrummet',98,772,276,903,'common','t','W',235],['341','Kopieringen',278,560,443,690,'common','b','S',360],
 ['328','Entrén',728,583,838,690,'common','b','S'],['315','Konferensrummet, som vi kallar köket',977,457,1108,690,'common','b','S',1042],['313','Köket',1112,562,1232,640,'common','b','E',1200],
 ['321','De tysta rummen',1027,772,1220,897,'common','t','S',1123],['311','Väntrummet',1372,447,1456,540,'common','b','E'],
 ['301','Trapphallen vid andra entrén',1480,450,1650,545,'common','b','E',1540],['312','Hallen vid första entrén',1236,562,1370,650,'open','b','E',1300],
 ['306','Salongerna',1650,88,1870,240,'off'],['305','Salongerna',1650,255,1890,535,'off'],
 ['304','Salongerna',1668,550,1905,895,'off'],['307','Köket vid salongerna',1465,88,1640,305,'off']
];
const R={};
for(const [id,n,x1,y1,x2,y2,t,d,k,x] of ROOMS){
 const r={id,n,x1,y1,x2,y2,t,cx:(x1+x2)/2,cy:(y1+y2)/2};
 if(d){
  const c=CORR[k];let D,C;
  if(d==='t'||d==='b'){const dx=x??r.cx;D=[dx,d==='t'?y1:y2];C=[dx,c.at]}
  else{const dy=x??r.cy;D=[d==='l'?x1:x2,dy];C=[c.at,dy]}
  Object.assign(r,{side:d,k,D,C});
 }
 R[id]=r;
}
R['309'].own=true; /* uthyrt, men det är fröken Pryms eget rum */
const locked=r=>r.t==='let'&&!r.own;

/* ---------- Graf för att gå ---------- */
const NODES={},ADJ={};
const key=p=>p[0]+','+p[1];
function node(p,extra){const k=key(p);if(!NODES[k]){NODES[k]={k,x:p[0],y:p[1],...extra};ADJ[k]=[]}else Object.assign(NODES[k],extra);return k}
function link(a,b,room){ADJ[a].push({to:b,room});ADJ[b].push({to:a,room})}
(function buildGraph(){
 const on={W:[],S:[],C:[],E:[]};
 const add=(c,p)=>on[c].push(node(p));
 for(const c in CORR){const o=CORR[c];add(c,o.v?[o.at,o.a]:[o.a,o.at]);add(c,o.v?[o.at,o.b]:[o.b,o.at])}
 for(const r of Object.values(R)){
  if(!r.D)continue;
  add(r.k,r.C);
  node(r.D,{door:r.id});r.dk=key(r.D);
  node([r.cx,r.cy],{inside:r.id});r.ck=key([r.cx,r.cy]);
  link(key(r.C),r.dk);link(r.dk,r.ck,r.id);
 }
 for(const c in on){
  const o=CORR[c],ks=[...new Set(on[c])].sort((a,b)=>o.v?NODES[a].y-NODES[b].y:NODES[a].x-NODES[b].x);
  for(let i=1;i<ks.length;i++)link(ks[i-1],ks[i]);
 }
})();

/* ---------- Innehåll ----------
   Sidorna ur husboken. Fakta om huset kommer från sajtens historik (Higab, Wikipedia, Svenskt kvinnobiografiskt lexikon).
   kind: choice = flerval, dial = rattar. Byt gärna text och gåtor här. */
const PAGES=[
 {id:1,year:'1746',title:'Elden',img:'fasad',
  text:'Den här sidan luktar fortfarande rök. Huset brann ner till grunden 1746. Änkan som hade ärvt det tio år tidigare, kommerserådinnan, lät bygga upp det igen i sten. Sju år efter branden stod det klart.',
  q:'Du står i ruinerna. En byggmästare räcker fram ritningarna och frågar vem som har beställt huset. Vad svarar du?',
  kind:'choice',opts:['Brigitta Sahlgren','Gustav III','Göteborgs stad'],ok:0},
 {id:2,year:'1773',title:'Kungens natt',img:'trappa',
  text:'En sida ur en gästbok. Tjugo år efter att huset stod klart kom en kung till Göteborg och valde att sova här, hos greven som samlade konst. Räkna ut året och ställ in det på mässingsratten.',
  q:'Ställ ratten på året då kungen sov i huset.',
  kind:'dial',set:'0123456789',answer:'1773'},
 {id:3,year:'1873',title:'Initialerna',img:'hall',
  text:'En handskriven faktura. Två handelsmän, Johannes Johansson och Johan Christopher Carlander, inredde kontor i huset och lät sätta sina initialer över ytterdörren. De sitter kvar än i dag.',
  q:'Porten är låst med fyra bokstavsrattar. Ställ in initialerna.',
  kind:'dial',set:'ABCGJOS',answer:'JJCC'},
 {id:4,year:'lag',title:'Conways lag',img:'korridor',
  text:'En sida med Miss Pryms handstil i marginalen: Ett system blir format som organisationen som bygger det. Hur människorna pratar med varandra syns i det de bygger. Lagen formulerades av Melvin Conway på 1960-talet.',
  q:'Tre team som aldrig pratar med varandra ska bygga husets nya bokningssystem. Vad får de, enligt Conways lag?',
  kind:'choice',opts:['Ett system i tre delar som har svårt att prata med varandra','Ett sömlöst system i ett enda stycke','Ett system helt utan fel'],ok:0},
 {id:5,year:'lag',title:'Brooks lag',img:'skarmar',
  text:'En sida med en kaffefläck och Miss Pryms handstil: Ett försenat mjukvaruprojekt blir inte klart fortare av att man sätter in fler personer. Det blir senare. Fred Brooks skrev om det på 1970-talet. Under texten står första raden om var kistan står.',
  q:'Husets nya bokningssystem är två veckor sent. Chefen vill sätta in fem nya utvecklare i morgon. Vad säger Brooks lag?',
  kind:'choice',opts:['Det blir ännu senare, eftersom de nya måste läras upp och alla måste prata med fler','Det blir klart fem gånger fortare','Det spelar ingen roll hur många som jobbar'],ok:0},
 {id:6,year:'lag',title:'Det uthyrda',img:'konf-ljus',
  text:'Sista sidan, med husets egen lag i marginalen: Det som redan är någon annans tar man inte. Under den står andra raden om var kistan står.',
  q:'Om guldet låg i ett uthyrt rum skulle du inte få ta det. Men guldet får du ta. Vad följer?',
  kind:'choice',opts:['Guldet ligger inte i ett uthyrt rum','Guldet ligger i ett uthyrt rum','Det går inte att veta'],ok:0}
];
const LOOK={
 '309':[['Titta dig omkring','Du vänder dig långsamt runt i rummet: dörren ut mot hallen, skrivborden, vågen på skåpet och fåtöljerna vid fönstret.','v:rum309'],
        ['Skrivbordet med de gröna lamporna','Under det rosa tangentbordet ligger en lapp: ”Husboken i konferensrummet saknar sex sidor. Den som hittar dem hittar också kistan.”','rum309-salong'],
        ['Vågen på skåpet','En gammal mässingsvåg. Den ena skålen är tom, den andra också. Den väger ändå jämnt. Kanske är det så man ska tänka: väg varje val innan du gör det.','rum309-vagen'],
        ['Fåtöljerna vid fönstret','Två röda fåtöljer, en flaska som väntar på något att fira. Härifrån ser du ljuset från kanalen.','rum309-fatoljer']],
 '301':[['Flipperspelet','Ett gammalt flipperspel med racerbilar blinkar vid andra entrén. Kulan ligger redo. Du drar i fjädern, och lamporna lyser upp: high score står fortfarande på någon som heter MP.','flipper'],['Stentrappan','Trappan har burits upp och ned sedan 1700-talet. Någon har ritat en liten krona i ledstångens damm.'],['Brevlådorna','Fyra namn: Matic Tribe, Miss Prym, Pixpax och Ghostar. Plats för fler.']],
 '344':[['Det långa bordet','Här har boksamtal, frukostseminarier och nätverksträffar hållits. Stolarna står fortfarande lite snett efter den senaste.']],
 '315':[['Fönstret med smidesgallret','Järnet slingrar sig i spiraler framför rutan, och bakom bladen på den stora växten skymtar gården. Vi kallar rummet för köket, fast det egentligen är konferensrummet.','koket-fonster'],['Förstärkaren i hörnet','En Marshall-förstärkare står och väntar på nästa fest. Den är avstängd, men det surrar ändå lite i rummet.','konferens-koket'],['Det långa bordet','Här äter vi lunch och håller möten. Någon har glömt en kaffekopp.','konferens-koket']],
 '313':[['Matic Tribe-skylten','Skylten lyser på väggen i köket. Matic Tribe sitter i huset, precis som Miss Prym.'],['Framrummet','Ett långt bord, en skärm på väggen och dörren in till köket till vänster.','framrummet'],['Kaffemaskinen','Kaffe och te ingår i hyran. Maskinen surrar nöjt.']],
 '328':[['Sadeln','En riktig ridsadel står på en bock i förrummet, bredvid en klädbetjänt. Ingen vet riktigt varför. Alla tycker att den ska stå kvar.','entre-forrum'],['Badrummet','Schackrutigt golv, två handfat och ett högt fönster. Det praktiska är löst.','badrum'],['Hatthyllan','En löparjacka hänger kvar efter förra löparlunchen.'],['Nyckelskåpet','Krokarna är numrerade efter rummen. Nycklarna till 318, 324 och 325 saknas, de rummen är uthyrda. På kroken för 309 hänger en nyckel med en liten guldfärgad etikett: Miss Prym.']],
 '341':[['Skrivaren','Skrivaren ingår i hyran. Den har just skrivit ut en tom sida.'],['Papperskorgen','Ett hopskrynklat utkast till en hyresannons.']],
 '321':[['Läslampan','I de tysta rummen hörs bara kanalen.']],
 '312':[['Soffan under skärmen','Två stora vita soffor, en skärm som lyser blått och papperslyktor i taket. Här sjunker man ner efter en lång dag.','hall-entre2'],['Äggstolen','Längst in i hallen står en äggstol, vänd mot väggen. Den som sätter sig där hör bara sina egna tankar.','hall-entre1'],['Anslagstavlan','Nästa event, en lista över vem som tar med fika, och en lapp: ”Lediga rum finns. Fråga oss.”']]
};
const SPOTS=['Skrivbordslådan','Under mattan','Bakom tavlan','Fönsternischen','Bokhyllan','Elementet'];
const EMPTY=['Bara dammråttor och en bortglömd laddare.','Ingenting. Men ljuset är fint här på eftermiddagen.','En gammal hyresavi från förra seklet, inget mer.','Tomt. Rummet väntar på någon som vill flytta in.'];
const IMG={free:['rum1','rum-eget','rum-skrivbord','skrivbord','arbetsplats','soffrum','rum-dorr','hornet'],
 '301':'trappa','344':'konferens','315':'konferens-koket','313':'framrummet','328':'entre-forrum','341':'kork','321':'fonster','311':'soffa','312':'rum312','309':'rum309-salong'};

/* Ledtrådar om kistans rum: två påståenden som tillsammans bara passar ett rum. */
const FREE=ROOMS.filter(r=>r[6]==='free').map(r=>r[0]);
const isPrime=n=>{for(let i=2;i*i<=n;i++)if(n%i===0)return false;return n>1};
const dsum=n=>String(n).split('').reduce((a,b)=>a+ +b,0);
const ZONE=id=>['345','346','347','348','349'].includes(id)?'v':['350','351','353','355'].includes(id)?'n':['326','327','339','340'].includes(id)?'s':'m';
const PRED=[
 ['rummet ligger i raden längst till vänster på ritningen',id=>ZONE(id)==='v'],
 ['rummet ligger i den övre vänstra flygeln',id=>ZONE(id)==='n'],
 ['rummet ligger längs den nedre korridoren, på fönstersidan',id=>ZONE(id)==='s'],
 ['rummet ligger mellan kopieringen och entrén',id=>ZONE(id)==='m'],
 ['rummets nummer är ett primtal',id=>isPrime(+id)],
 ['rummets nummer är jämnt',id=>+id%2===0],
 ['rummets nummer är udda',id=>+id%2===1],
 ...[7,8,9,11,12,13,14,15,16].map(n=>[`siffrorna i rummets nummer blir ${n} tillsammans`,id=>dsum(id)===n])
];
function cluesFor(target){
 const pairs=[];
 PRED.forEach((p,i)=>PRED.forEach((q,j)=>{if(j<=i||!p[1](target)||!q[1](target))return;
  if(FREE.filter(id=>p[1](id)&&q[1](id)).length===1)pairs.push([p[0],q[0]])}));
 return pairs.length?pick(pairs):null;
}

/* ---------- Tillstånd ---------- */
let S,busy=false;
function newGame(){
 let chest,clues;
 do{chest=pick(FREE);clues=cluesFor(chest)}while(!clues);
 const common=Object.keys(LOOK).filter(id=>id!=='344'&&id!=='309').flatMap(id=>LOOK[id].map((_,i)=>id+':'+i));
 const holders=[...shuffle(common).slice(0,3),...shuffle(FREE.filter(id=>id!==chest)).slice(0,3).map(id=>id+':0')];
 const spots={};for(const id of FREE)spots[id]=pick(SPOTS);
 const pageAt={};shuffle(holders).forEach((k,i)=>pageAt[k]=PAGES[i].id);
 S={here:R['309'].ck,code:Array.from({length:4},()=>Math.floor(Math.random()*10)),chest,clues,spots,pageAt,
  found:new Set(),inserted:new Set(),solved:new Set(),looked:new Set(),open:new Set(['309','312']),
  steps:0,doors:0,sold:false,over:false,dial:[],cd:null};
 svg.querySelector('#gjTag').classList.remove('gone');
 drawBoard();placeP(true);drawBook();
 enter('309',true);
}

/* ---------- Ritning ---------- */
const svg=$('#gjSvg');
function el(n,a,p){const e=document.createElementNS(NS,n);for(const k in a)e.setAttribute(k,a[k]);(p||svg).appendChild(e);return e}
function build(){
 el('defs',{}).innerHTML='<pattern id="gjHatch" width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="16" height="16" fill="rgba(232,55,41,.35)"/><line x1="0" y1="0" x2="0" y2="16" stroke="#c4291d" stroke-width="4"/></pattern><pattern id="gjHatchK" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="14" stroke="#201e1f" stroke-width="2"/></pattern>';
 for(const r of Object.values(R)){
  const e=el('rect',{x:r.x1,y:r.y1,width:r.x2-r.x1,height:r.y2-r.y1,class:'gj-r '+r.t+(r.own?' own':''),'data-id':r.id,role:'button',tabindex:r.t==='off'?-1:0,'aria-label':label(r)});
  r.el=e;
  e.addEventListener('click',()=>go(r.id));
  e.addEventListener('keydown',ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();ev.stopPropagation();go(r.id)}});
  if(r.t==='let'){el('text',{x:r.cx,y:r.cy+(r.own?48:18),class:'gj-lt'+(r.own?' own':'')}).textContent=r.id;el('text',{x:r.cx,y:r.cy+(r.own?72:50),class:'gj-lt gj-lt2'+(r.own?' own':'')}).textContent=r.own?'miss prym':'uthyrt'}
 }
 for(const r of Object.values(R)){
  if(!r.D||r.t==='open')continue;
  const h=r.side==='t'||r.side==='b',w=h?Math.min(44,(r.x2-r.x1)*.45):14,ht=h?14:Math.min(44,(r.y2-r.y1)*.45);
  r.door=el('rect',{x:r.D[0]-w/2,y:r.D[1]-ht/2,width:w,height:ht,class:'gj-door'+(locked(r)?' locked':'')});
 }
 el('text',{id:'gjTag',x:R['311'].cx,y:R['311'].y1+30,class:'gj-tagt'}).textContent='främlingen';
 const p=el('g',{id:'gjP','aria-hidden':'true'});el('circle',{r:24},p);el('text',{y:2},p).textContent='P';
}
function label(r){return r.own?'Rum 309, Miss Pryms rum, uthyrt. Här börjar du.':r.t==='let'?`${r.n}, uthyrt och stängt`:r.t==='off'?`${r.n}, hör inte till Avantgardet`:r.t==='free'?`${r.n}, ledigt kontor`:r.n}
function codeStr(){return S.code.map((d,i)=>S.solved.has(i+1)||S.sold?d:'_').join(' ')}
function drawBoard(){
 for(const r of Object.values(R)){
  if(r.door)r.door.classList.toggle('open',S.open.has(r.id));
  if(r.t==='free'||r.t==='common')r.el.classList.toggle('seen',S.open.has(r.id));
  r.el.classList.toggle('chest',S.over&&r.id===S.chest);
 }
 $('#gjPages').textContent=`${S.found.size}/${PAGES.length}`;
 $('#gjCode').textContent=codeStr();
 $('#gjSteps').textContent=S.steps;
}
function placeP(instant){
 const n=NODES[S.here],p=svg.querySelector('#gjP');
 if(instant){p.style.transition='none';requestAnimationFrame(()=>requestAnimationFrame(()=>p.style.transition=''))}
 p.style.transform=`translate(${n.x}px,${n.y}px)`;
}

/* ---------- Gå ---------- */
function path(from,to){
 const prev={[from]:null},q=[from];
 while(q.length){const a=q.shift();if(a===to)break;
  for(const {to:b,room} of ADJ[a]){if(b in prev)continue;if(room&&!S.open.has(room))continue;prev[b]=a;q.push(b)}}
 if(!(to in prev))return null;
 const out=[];for(let k=to;k!==from;k=prev[k])out.unshift(k);return out;
}
function walk(steps,done){
 if(!steps||!steps.length){done&&done();return}
 busy=true;const p=svg.querySelector('#gjP');
 const next=()=>{
  if(!steps.length){busy=false;done&&done();return}
  const a=NODES[S.here],b=NODES[steps.shift()];
  const ms=Math.max(120,Math.hypot(b.x-a.x,b.y-a.y)*1.1);
  p.style.transitionDuration=ms+'ms';S.here=b.k;S.steps++;placeP();$('#gjSteps').textContent=S.steps;
  setTimeout(next,still()?0:ms);
 };
 next();
}
function go(id){
 if(busy)return;
 const r=R[id];
 if(r.t==='off'){view(`<span class="md">## ${esc(r.n.toLowerCase())}</span><p>Salongerna hör inte till Avantgardet. Dörrarna dit är stängda.</p>`);return}
 if(S.over&&!locked(r)){ending();return}
 if(NODES[S.here].inside===id){enter(id);return}
 if(locked(r)){walk(path(S.here,r.dk),show);return}
 const target=S.open.has(id)?r.ck:r.dk;
 walk(path(S.here,target),show);
}

/* ---------- Förstapersonsvyn: var står jag och vart kan jag gå? ---------- */
const ARW=(a,b)=>{const dx=b.x-a.x,dy=b.y-a.y;return Math.abs(dx)>Math.abs(dy)?(dx>0?'→':'←'):(dy>0?'↓':'↑')};
function corrOf(n){return n.x===235?'W':n.y===738?'S':'E'}
function show(){
 const n=NODES[S.here];
 if(n.inside)return enter(n.inside);
 if(n.door)return doorView(n.door);
 corridorView();
}
const PEEK={'324':['rum324','Genom dörrspringan skymtar två skrivbord, en soffa och ett fönster mot en tegelvägg.'],'325':['rum325b','Här sitter Matic Tribe och Pixpax. Dörren står på glänt, och du ser en grå matta, skrivbord och ett högt fönster mot tegelfasaden.']};
function lockedView(id){
 const r=R[id];
 if(id==='318')return view(`<span class="md">## 318 · uthyrt</span><h3>Sammanträdesrummet <span class="serif">är uthyrt</span><span class="dot">.</span></h3><p>Här jobbar redan någon, så du knackar inte. Men genom springan vid dörren ser du in: skrivbord på stora mattor, stuckatur i taket och en öppen spis med en hög, guldinramad spegel. I spegeln syns ett annat rum, ljust och med ett långt bord. Det ser ut som konferensrummet.</p>`,'rum318-salong');
 view(`<span class="md">## ${esc(r.id)} · uthyrt</span><h3>${esc(r.n)} <span class="serif">är uthyrt</span><span class="dot">.</span></h3><p>Dörren är låst. Här jobbar redan någon, och fröken Prym knackar inte. Det som redan är någon annans tar man inte.${PEEK[id]?' '+PEEK[id][1]:''}</p>`,PEEK[id]?PEEK[id][0]:'rum-dorr');
}
function doorView(id){
 const r=R[id];
 if(locked(r))return lockedView(id);
 if(id==='309')return view(`<span class="md">## dörren till 309</span><h3>Salongen, eller <span class="serif">Grevinnans kammare</span><span class="dot">.</span></h3><p>En grå spegeldörr med en mässingsskylt där det står Salong. I huset kallas rummet också Grevinnans kammare, kanske efter änkegrevinnan Sparre som flyttade in när huset stod klart 1753. I dag är det Miss Pryms rum.</p>`,'rum309-dorr-ute');
 if(!S.open.has(id))return atDoor(id);
 view(`<span class="md">## ${esc(r.n.toLowerCase())}</span><p>Dörren står på glänt.</p>`,'rum-dorr');
}
function corridorView(){
 const n=NODES[S.here],c=corrOf(n);
 const T={W:['Korridoren i flygeln','Smala golvbrädor och dörrar åt båda håll. Det luktar gammalt trä.','hall'],
  S:['Den långa korridoren','Korridoren löper längs hela huset. Golvet knarrar lite under fötterna.','korridor'],
  E:['Hallen vid första entrén','Korridoren vidgar sig till en lounge med vit soffa, ett olivträd och tavlor längs väggarna. Härifrån når du väntrummet, trapphallen och Miss Pryms rum.','rum312']}[c];
 view(`<span class="md">## ${esc(T[0].toLowerCase())}</span><h3>${esc(T[0])}<span class="dot">.</span></h3><p>${esc(T[1])}</p>`,T[2]);
}
function navList(){
 const a=NODES[S.here],out=[];
 if(a.inside){const r=R[a.inside];out.push({to:[r.dk,key(r.C)],t:'↩ lämna rummet'});return out}
 for(const {to,room} of ADJ[S.here]){
  const b=NODES[to];
  if(b.inside){if(S.open.has(b.inside))out.push({to:[to],t:'gå in i '+R[b.inside].n.toLowerCase(),main:1});continue}
  if(b.door){const r=R[b.door];out.push({to:[to],t:`${ARW(a,b)} dörren till ${r.n.toLowerCase()}${locked(r)?' (uthyrt)':''}`});continue}
  if(a.door){out.push({to:[to],t:'↩ tillbaka ut i korridoren'});continue}
  const d=ADJ[to].map(x=>NODES[x.to]).find(x=>x.door);
  out.push({to:[to],t:`${ARW(a,b)} gå vidare${d?' mot '+R[d.door].n.toLowerCase():''}`});
 }
 return out.sort((x,y)=>(y.main||0)-(x.main||0));
}
function atDoor(id){
 const r=R[id];
 view(`<span class="md">## ${esc(r.n.toLowerCase())}</span><h3>En stängd <span class="serif">dörr</span><span class="dot">.</span></h3><p>${r.t==='free'?'Ett ledigt kontor. Dörren är stängd men inte låst.':'Dörren till '+esc(r.n.toLowerCase())+' är stängd.'}</p><div class="gj__ch"><button class="pill solid" type="button" id="gjOpen">öppna dörren</button></div>`);
 const b=$('#gjOpen');b.onclick=()=>{S.open.add(id);S.doors++;drawBoard();walk([r.ck],()=>enter(id))};b.focus({preventScroll:true});
}

/* ---------- I rummen ---------- */
function spotsIn(id){
 if(LOOK[id])return LOOK[id].map((l,i)=>({k:id+':'+i,name:l[0],text:l[1],img:l[2]}));
 if(R[id].t==='free'){const a=[{k:id+':0',name:S.spots[id],text:pick(EMPTY)}];if(id===S.chest)a.push({k:'chest',name:'Den järnbeslagna kistan'});return a}
 return[];
}
function enter(id,first){
 const r=R[id];
 if(id==='311')return stranger();
 if(id==='344')return bookRoom();
 const img=r.t==='free'?IMG.free[FREE.indexOf(id)%IMG.free.length]:IMG[id];
 const sp=spotsIn(id);
 const intro=id==='309'
  ?(first?'Det här är Miss Pryms rum, nummer 309, som också kallas Grevinnans kammare. Det är uthyrt, och det är ditt. Lamporna lyser fortfarande grönt över skrivborden. Någon har lämnat något åt dig.':'Tillbaka i Miss Pryms rum. Allt är som du lämnade det.')
  :(r.t==='free'?'Ett ledigt kontor, ca 13 m² med plats för 4–6 personer. ':'')+(id===S.chest?'Mitt på golvet står en järnbeslagen kista med ett kodlås. ':'');
 view(`<span class="md">## ${esc(r.n.toLowerCase())}</span><h3>${id==='309'?'Miss Pryms <span class="serif">rum</span>':esc(r.n)}<span class="dot">.</span></h3>
  <p>${intro} Vad vill du undersöka?</p>
  <div class="gj__ch">${sp.map((s,i)=>`<button class="pill${S.looked.has(s.k)?' dim':''}" type="button" data-s="${i}">${esc(s.name.toLowerCase())}</button>`).join('')}</div>`,img);
 root.querySelectorAll('#gjView [data-s]').forEach(b=>b.onclick=()=>look(id,sp[+b.dataset.s]));
}
function look(id,s){
 if(s.k==='chest')return chest();
 S.looked.add(s.k);
 const pg=S.pageAt[s.k];
 let h=`<p><b>${esc(s.name)}.</b> ${esc(s.text)}</p>`;
 if(pg&&!S.found.has(pg)&&!S.sold){S.found.add(pg);const P=PAGES[pg-1];
  h=`<p><b>${esc(s.name)}:</b> där ligger en vikt, gulnad sida. Överst står det <b>${esc(P.year)} · ${esc(P.title)}</b>.</p><p>Den ser ut att höra hemma i husboken i konferensrummet.</p>`}
 drawBoard();drawBook();
 enter(id);
 if(s.img)setPic(s.img);
 $('#gjView .gj__txt').insertAdjacentHTML('beforeend',`<div class="gj__found">${h}</div>`);
}

/* ---------- Husboken ---------- */
function bookRoom(){
 S.found.forEach(p=>S.inserted.add(p));drawBook();
 const left=PAGES.filter(P=>S.inserted.has(P.id)&&!S.solved.has(P.id));
 view(`<span class="md">## konferensrummet</span><h3>Husboken<span class="dot">.</span></h3>
  <p>Den ligger uppslagen på det långa bordet. ${S.sold?'Sidorna du gav bort har lämnat tomma kanter efter sig. Boken säger ingenting mer.':S.inserted.size?'Du lägger in sidorna du har hittat. När du läser en av dem blir rummet suddigt, och du står plötsligt någon annanstans.':'Sex sidor är utrivna. Utan dem tiger boken.'}</p>
  ${S.sold?'':`<div class="gj__ch gj__col">${left.map(P=>`<button class="pill solid" type="button" data-p="${P.id}">läs sidan ${esc(P.year)} · ${esc(P.title.toLowerCase())}</button>`).join('')}</div>`}
  ${S.solved.size===PAGES.length?'<p>Alla sidor är lösta. Boken har sagt allt den vet om kistan.</p>':''}`,'konferens');
 root.querySelectorAll('#gjView [data-p]').forEach(b=>b.onclick=()=>era(+b.dataset.p));
}
function era(id,wrong){
 const P=PAGES[id-1];
 let ui='';
 if(P.kind==='choice')ui=`<div class="gj__ch gj__col">${P.opts.map((o,i)=>`<button class="pill" type="button" data-a="${i}">${esc(o)}</button>`).join('')}</div>`;
 else{if(S.dial.p!==id){S.dial=P.answer.split('').map(()=>0);S.dial.p=id}
  ui=`<div class="gj__dials">${S.dial.map((v,i)=>`<button type="button" class="gj__dial" data-d="${i}" aria-label="ratt ${i+1}, visar ${P.set[v]}">${P.set[v]}</button>`).join('')}</div><div class="gj__ch"><button class="pill solid" type="button" id="gjTry">vrid om</button></div>`}
 view(`<span class="md">## husboken · ${esc(P.year)}</span><h3>${esc(P.title)}<span class="dot">.</span></h3><p class="gj__page">${esc(P.text)}</p><p><b>${esc(P.q)}</b></p>${wrong?'<p class="gj__err">Ingenting händer. Läs sidan en gång till.</p>':''}${ui}<div class="gj__ch"><button class="pill" type="button" id="gjBack">tillbaka till konferensrummet</button></div>`,P.img,true);
 root.querySelectorAll('#gjView [data-a]').forEach(b=>b.onclick=()=>+b.dataset.a===P.ok?solve(id):era(id,true));
 root.querySelectorAll('#gjView [data-d]').forEach(b=>b.onclick=()=>{const i=+b.dataset.d;S.dial[i]=(S.dial[i]+1)%P.set.length;b.textContent=P.set[S.dial[i]];b.setAttribute('aria-label',`ratt ${i+1}, visar ${P.set[S.dial[i]]}`)});
 const t=$('#gjTry');if(t)t.onclick=()=>S.dial.map(v=>P.set[v]).join('')===P.answer?solve(id):era(id,true);
 $('#gjBack').onclick=bookRoom;
}
function solve(id){
 S.solved.add(id);S.dial=[];drawBoard();drawBook();
 const msg=id<=4?`I marginalen träder en siffra fram: kistans kod, siffra ${id}, är <b>${S.code[id-1]}</b>.`
  :`Under texten syns en rad om kistans rum: <b>${esc(S.clues[id-5])}</b>.`;
 view(`<span class="md">## husboken</span><h3>Rummet <span class="serif">klarnar</span><span class="dot">.</span></h3><p>Du står i konferensrummet igen, med boken framför dig.</p><p>${msg}</p><div class="gj__ch"><button class="pill" type="button" id="gjBack">fortsätt</button></div>`,'konferens');
 $('#gjBack').onclick=bookRoom;
}
function drawBook(){
 if(!S)return;
 const rows=PAGES.map(P=>{const st=S.solved.has(P.id)?'löst':S.inserted.has(P.id)?'i boken':S.found.has(P.id)?'i fickan':'saknas';
  return `<li class="${st==='saknas'?'miss':''}"><span>${esc(P.year)} · ${esc(P.title.toLowerCase())}</span><i>${st}</i></li>`}).join('');
 $('#gjBook').innerHTML=`<span class="md">## husboken</span><ol class="gj__pages">${rows}</ol>
  <p class="gj__code">kistans kod: <b>${codeStr()}</b></p>
  ${S.solved.has(5)||S.solved.has(6)||S.sold?`<p class="gj__clue">kistans rum: ${S.sold?'<b>'+esc(R[S.chest].n.toLowerCase())+'</b>':[5,6].filter(i=>S.solved.has(i)).map(i=>esc(S.clues[i-5])).join(', och ')}</p>`:''}
  <p class="gj__keyl"><span><i class="k-own"></i>309, Miss Pryms rum</span><span><i class="k-let"></i>uthyrt, låst</span><span><i class="k-seen"></i>öppnat</span></p>`;
}

/* ---------- Främlingen ---------- */
function stranger(){
 if(S.sold){view(`<span class="md">## väntrummet</span><p>Stolen är tom. Bara en svag doft av guld och tobak finns kvar.</p>`,'soffa');return}
 const n=[...S.found].filter(p=>!S.inserted.has(p)).length;
 view(`<span class="md">## väntrummet</span><h3>Främlingen<span class="dot">.</span></h3>
  <p>En välklädd man sitter med benen i kors och en tjock bok i knät. Han ser ut att ha väntat på just dig.</p>
  <p>Han säger: ”Du behöver inte lösa några gåtor. Ge mig sidorna i din ficka, så säger jag koden och var kistan står. Ingen kommer att sakna några gamla papper.”</p>
  <div class="gj__ch">${n?`<button class="pill" type="button" id="gjSell">ge honom sidorna (${n})</button>`:''}<button class="pill solid" type="button" id="gjNo">${n?'behåll sidorna':'gå därifrån'}</button></div>
  ${n?'':'<p class="md">&gt; han vill ha sidor som du har i fickan, inte sådana som redan ligger i husboken.</p>'}`,'soffa');
 const s=$('#gjSell');if(s)s.onclick=()=>{S.sold=true;[...S.found].forEach(p=>{if(!S.inserted.has(p))S.found.delete(p)});
  drawBoard();drawBook();svg.querySelector('#gjTag').classList.add('gone');
  view(`<span class="md">## väntrummet</span><p>Han stoppar sidorna i sin bok och viskar koden: <b>${S.code.join(' ')}</b>. ”Kistan står i ${esc(R[S.chest].n.toLowerCase())}.” När du vänder dig om är stolen tom.</p>`,'soffa')};
 $('#gjNo').onclick=()=>view(`<span class="md">## väntrummet</span><p>Han ler och bläddrar vidare. ”Erbjudandet står kvar.”</p>`,'soffa');
}

/* ---------- Kistan och sluten ---------- */
function chest(){
 if(S.over)return ending();
 if(!S.cd)S.cd=[0,0,0,0];
 view(`<span class="md">## ${esc(R[S.chest].n.toLowerCase())} · kistan</span><h3>Fyra <span class="serif">mässingsrattar</span><span class="dot">.</span></h3><p>Locket är tungt och låset kallt. Vrid rattarna till rätt kod.</p>
  <div class="gj__dials">${S.cd.map((v,i)=>`<button type="button" class="gj__dial" data-d="${i}" aria-label="ratt ${i+1}, visar ${v}">${v}</button>`).join('')}</div>
  <div class="gj__ch"><button class="pill solid" type="button" id="gjTry">öppna kistan</button><button class="pill" type="button" id="gjBack">gå ut ur rummet</button></div><p class="gj__err" id="gjErr"></p>`,IMG.free[FREE.indexOf(S.chest)%IMG.free.length],'nonav');
 root.querySelectorAll('#gjView [data-d]').forEach(b=>b.onclick=()=>{const i=+b.dataset.d;S.cd[i]=(S.cd[i]+1)%10;b.textContent=S.cd[i];b.setAttribute('aria-label',`ratt ${i+1}, visar ${S.cd[i]}`)});
 $('#gjTry').onclick=()=>{if(S.cd.join('')===S.code.join(''))opened();else $('#gjErr').textContent='Låset rör sig inte.'};
 $('#gjBack').onclick=()=>enter(S.chest);
}
function opened(){
 view(`<span class="md">## kistan är öppen</span><h3>Guld<span class="dot">.</span></h3><p>Tackorna ligger på en bädd av gamla hyreskontrakt. På den översta har någon ristat in husets årtal, 1753.</p><p>Vad gör du?</p>
  <div class="gj__ch"><button class="pill solid" type="button" id="gjTake">ta guldet</button><button class="pill" type="button" id="gjLeave">låt guldet stanna i huset</button></div>`,'kanal','nonav');
 $('#gjTake').onclick=()=>ending(true);$('#gjLeave').onclick=()=>ending(false);
}
function ending(took){
 if(!S.over){S.over=true;S.took=took}
 drawBoard();
 const E=S.sold&&S.took?['Främlingens slut','Du har guldet, men husboken saknar sina sidor för alltid. Ingen kommer att minnas branden, kungen eller initialerna över porten. Främlingen vann sitt vad.']
  :S.sold?['Halvvägs','Du lät guldet ligga, men sidorna är borta. Huset står kvar, lite fattigare på minnen. Det är aldrig för sent att börja om.']
  :S.took?['Det gyllene slutet','Du löste varje gåta själv och går tillbaka till rum 309 med fickorna fulla. Husboken är hel igen, och någon gång kanske du berättar historien för nästa hyresgäst.']
  :['Det ljusa slutet','Du löste varje gåta och lät guldet stanna där det hörde hemma. Husboken är hel, och huset minns dig. I rum 309 lyser de gröna lamporna lite varmare. Främlingen förlorade sitt vad.'];
 view(`<span class="md">## slut</span><h3>${esc(E[0])}<span class="dot">.</span></h3><p>${esc(E[1])}</p><p class="md">&gt; ${S.steps} steg · ${S.doors} dörrar öppnade · ${S.solved.size} av ${PAGES.length} sidor lösta</p>
  <p>Det riktiga guldet i huset? Ett ledigt rum vid Stora Hamnkanalen, med kaffe, konferensrum och grannar som håller dörren öppen.</p>
  <div class="gj__ch"><a class="pill solid" href="#kontakt">boka visning →</a><button class="pill" type="button" id="gjAgain">spela igen</button></div>`,'nh14');
 $('#gjAgain').onclick=newGame;
}

/* ---------- Vyn ---------- */
const box=$('#gjView');
const VPOST={rum309:'rum309-dorr',rum318:'rum318'},VLAB={rum309:'Film från Miss Pryms rum, 309',rum318:'Film från sammanträdesrummet 318'};
function pic(img){
 if(!img)return'';
 if(img.startsWith('v:'))return`<div class="gj__pic"><video src="img/${img.slice(2)}.mp4" poster="img/${VPOST[img.slice(2)]}.jpg" muted playsinline loop ${still()?'':'autoplay'} aria-label="${VLAB[img.slice(2)]}"></video></div>`;
 return`<div class="gj__pic"><img src="img/${img}.jpg" alt=""></div>`;
}
function view(h,img,era){
 box.classList.toggle('era',era===true);
 const nav=era||!S||S.over?[]:navList();
 box.innerHTML=pic(img)+`<div class="gj__txt">${h}${nav.length?`<div class="gj__nav">${nav.map((n,i)=>`<button class="pill${n.main?' solid':''}" type="button" data-n="${i}">${esc(n.t)}</button>`).join('')}</div>`:''}</div>`;
 box.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{if(!busy)walk(nav[+b.dataset.n].to,show)});
}
function setPic(img){if(img.startsWith('v:')){}const p=box.querySelector('.gj__pic');const n=pic(img);if(p)p.outerHTML=n;else box.insertAdjacentHTML('afterbegin',n)}

/* ---------- Tangentbord ---------- */
const board=$('#gjBoard');
board.addEventListener('keydown',e=>{
 if(e.target!==board)return;
 const dir={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[e.key];
 if(e.key==='Enter'){e.preventDefault();const n=NODES[S.here];
  if(n.door&&S.open.has(n.door))walk([R[n.door].ck],show);else show();return}
 if(!dir||busy)return;e.preventDefault();
 const a=NODES[S.here];let best=null,bs=.5;
 for(const {to,room} of ADJ[S.here]){
  if(room&&!S.open.has(room))continue;
  const b=NODES[to],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1,s=(dx*dir[0]+dy*dir[1])/d;
  if(s>bs){bs=s;best=to}
 }
 if(best)walk([best],()=>{show();board.focus({preventScroll:true})});
});

build();
$('#gjNew').onclick=()=>{newGame();$('#gjStart').hidden=true};
newGame();
$('#gjGo').onclick=()=>{$('#gjStart').hidden=true;const v=box.querySelector('video');if(v)v.play().catch(()=>{});board.focus({preventScroll:true})};
})();
