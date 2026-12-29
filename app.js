'use strict';
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const norm=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();

/* ---------- Jazyk ---------- */
const pl=(n,a,b,c)=>n===1?a:n>=2&&n<=4?b:c;
const nf=n=>n.toLocaleString('sk-SK',{maximumFractionDigits:2});
const T=n=>nf(n)+' '+pl(n,'tréning','tréningy','tréningov');
const M=n=>nf(n)+' '+pl(n,'minúta','minúty','minút');
const W=n=>n+' '+pl(n,'týždeň','týždne','týždňov');
const MON=['január','február','marec','apríl','máj','jún','júl','august','september','október','november','december'];
const DAT=['januáru','februáru','marcu','aprílu','máju','júnu','júlu','augustu','septembru','októbru','novembru','decembru'];
const cap=s=>s[0].toUpperCase()+s.slice(1);
const DAYS=['nedeľa','pondelok','utorok','streda','štvrtok','piatok','sobota'];

/* ---------- Dátumy ---------- */
const p2=n=>String(n).padStart(2,'0');
const iso=d=>d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate());
const dt=s=>{const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d,12);};
const today=()=>iso(new Date());
const fd=s=>{const d=dt(s);return d.getDate()+'. '+(d.getMonth()+1)+'. '+d.getFullYear();};
const add=(s,n)=>{const d=dt(s);d.setDate(d.getDate()+n);return iso(d);};
const monday=s=>add(s,-((dt(s).getDay()+6)%7));

/* ---------- Čísla ---------- */
const pn=s=>{const t=String(s).replace(/\s/g,'').replace(',','.');if(!/^\d*\.?\d*$/.test(t)||!/\d/.test(t))return null;return Math.min(99999,Math.round(+t*100)/100);};
const iv=n=>n==null?'':String(n).replace('.',',');

/* ---------- Databáza ---------- */
let db;
const S={w:[],p:[],custom:[],settings:{goal:3,rest:90},draft:null};
const openDb=()=>new Promise((ok,no)=>{const r=indexedDB.open('brani-trening',1);
  r.onupgradeneeded=()=>{const d=r.result;for(const n of['w','p'])if(!d.objectStoreNames.contains(n))d.createObjectStore(n,{keyPath:'id'});if(!d.objectStoreNames.contains('kv'))d.createObjectStore('kv');};
  r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
const tx=f=>new Promise((ok,no)=>{const t=db.transaction(['w','p','kv'],'readwrite');t.oncomplete=()=>ok();t.onerror=t.onabort=()=>no(t.error);f(n=>t.objectStore(n));});
const rd=(st,key)=>new Promise((ok,no)=>{const o=db.transaction(st).objectStore(st),r=key?o.get(key):o.getAll();r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
const fail=()=>toast('Uloženie sa nepodarilo. Skús to znova.');
const kv=(k,v)=>tx(s=>s('kv').put(v,k)).catch(fail);
let dTimer;
const saveDraft=now=>{clearTimeout(dTimer);if(now)return kv('draft',S.draft);dTimer=setTimeout(()=>kv('draft',S.draft),200);};
const sortW=()=>S.w.sort((a,b)=>b.date.localeCompare(a.date)||b.created-a.created);

/* ---------- Výpočty ---------- */
const vol=w=>w.exercises.reduce((a,e)=>a+e.sets.reduce((b,s)=>b+(s.reps||0)*(s.kg||0),0),0);
const sum=(a,f)=>a.reduce((x,y)=>x+f(y),0);
const inMonth=(y,m)=>{const k=y+'-'+p2(m+1);return S.w.filter(w=>w.date.startsWith(k));};
const weekCount=mon=>{const e=add(mon,6);return S.w.filter(w=>w.date>=mon&&w.date<=e).length;};
function streak(){let m=monday(today()),n=0;if(weekCount(m)>=S.settings.goal)n++;m=add(m,-7);while(weekCount(m)>=S.settings.goal){n++;m=add(m,-7);}return n;}
function best(name,list=S.w){const k=norm(name);let kg=0,reps=0;for(const w of list)for(const e of w.exercises)if(norm(e.name)===k)for(const s of e.sets){if(!s.reps)continue;kg=Math.max(kg,s.kg||0);if(!s.kg)reps=Math.max(reps,s.reps);}return{kg,reps};}
const setTxt=s=>s.reps==null?(s.kg?iv(s.kg)+' kg':'–'):s.reps+' × '+(s.kg?iv(s.kg)+' kg':'vlastná váha');
function lastTime(name,d){const k=norm(name);for(const w of S.w){if(w.id===d.editId||w.date>d.date)continue;const e=w.exercises.find(e=>norm(e.name)===k&&e.sets.length);if(e)return{w,e};}}

/* ---------- Cviky ---------- */
const EX={'Hrudník':['Tlak na lavičke','Tlak na šikmej lavičke','Tlak s jednoručkami','Rozpažovanie s jednoručkami','Kliky','Kliky na bradlách'],
'Chrbát':['Mŕtvy ťah','Zhyby','Príťahy činky v predklone','Príťahy jednoručky','Sťahovanie hornej kladky','Príťahy spodnej kladky'],
'Nohy':['Drep s činkou','Predný drep','Bulharský drep','Legpress','Výpady','Rumunský mŕtvy ťah','Predkopávanie','Zakopávanie','Hip thrust','Výpony na lýtka'],
'Ramená':['Tlak nad hlavu','Upažovanie s jednoručkami','Predpažovanie s jednoručkami','Face pull'],
'Ruky':['Bicepsový zdvih s činkou','Bicepsový zdvih s jednoručkami','Kladivový zdvih','Sťahovanie kladky na triceps','Francúzsky tlak'],
'Brucho':['Skracovačky','Zdvíhanie nôh vo vise','Ruský twist']};

/* ---------- Ikony ---------- */
const I=p=>`<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const IC={dnes:I('<path d="M2 12h20M6 6v12M18 6v12M9.5 8.5v7M14.5 8.5v7"/>'),kal:I('<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 2v5M16 2v5"/>'),stat:I('<path d="M5 21v-7M12 21V4M19 21V10"/>'),plan:I('<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>'),set:I('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="3"/><circle cx="8" cy="17" r="3"/>'),l:I('<path d="M15 5l-7 7 7 7"/>'),r:I('<path d="M9 5l7 7-7 7"/>'),x:I('<path d="M6 6l12 12M18 6L6 18"/>')};

/* ---------- Pomôcky UI ---------- */
let tt;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),3200);}
function ask(msg,yes,red){return new Promise(ok=>{const d=$('#dlg');d.innerHTML=`<p>${esc(msg)}</p><button class="btn ${red?'red':'pri'}" data-v="1">${esc(yes)}</button><button class="btn" data-v="">Zrušiť</button>`;
  d.onclick=e=>{const b=e.target.closest('[data-v]');if(b)d.close(b.dataset.v);};d.oncancel=()=>{d.returnValue='';};d.returnValue='';d.onclose=()=>ok(d.returnValue==='1');d.showModal();});}
const step=(id,v,st,lab,cls='')=>`<div class="stp ${cls}"><button data-a="stp" data-d="-${st}" aria-label="${lab}: menej">−</button><input data-n="${id}" value="${iv(v)}" inputmode="${st%1?'decimal':'numeric'}" autocomplete="off" aria-label="${lab}"><button data-a="stp" data-d="${st}" aria-label="${lab}: viac">+</button></div>`;
const wCard=w=>`<button class="card" data-a="detail" data-id="${esc(w.id)}"><div class="row"><h3 class="pre">${esc(w.plan||'Tréning')}</h3><strong>${w.minutes} min</strong></div><p class="mut sm">${fd(w.date)}${w.exercises.length?' · '+w.exercises.length+' '+pl(w.exercises.length,'cvik','cviky','cvikov'):''}</p></button>`;

/* ---------- Obrazovky ---------- */
let tab='dnes',cal=today().slice(0,7),sel=null,q='',sy=+today().slice(0,4),sm=+today().slice(5,7)-1,exSel='';
function barbell(n,g){ // každý tréning = jeden kotúč na činke
  const k=Math.min(g,14),done=Math.min(k,n),c=160,w=k>7?9:14,h=[76,68,60,54,48,44,40];let s=`<path d="M8 46H312" stroke="#5b6a60" stroke-width="6" stroke-linecap="round"/>`;
  for(let i=0;i<k;i++){const side=i%2?1:-1,j=i>>1,x=c+side*(46+j*(w+4))-(side<0?w:0),H=h[j];s+=`<rect x="${x}" y="${46-H/2}" width="${w}" height="${H}" rx="4" fill="${i<done?'var(--ac)':'var(--card2)'}" stroke="${i<done?'var(--ac)':'var(--line)'}"/>`;}
  return `<svg class="bar" viewBox="0 0 320 92" role="img" aria-label="${n} z ${g}">${s}</svg>`;}
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone;
const V={
dnes(){const t=today(),n=weekCount(monday(t)),g=S.settings.goal,st=streak(),d=S.draft,td=S.w.filter(w=>w.date===t);
return `<div class="top"><div><h1>Ahoj, Brani!</h1><p class="mut">${cap(DAYS[dt(t).getDay()])}, ${fd(t)}</p></div><button class="ib" data-a="settings" aria-label="Nastavenia">${IC.set}</button></div>
${!standalone()&&matchMedia('(pointer:coarse)').matches?`<button class="card" data-a="install"><h3>Najprv si pridaj appku na plochu</h3><p class="mut sm">Tréningy zapisuj až v nej. Ťukni sem a uvidíš postup.</p></button>`:''}
<div class="card"><div class="row"><h3>Tento týždeň</h3><strong class="${n>=g?'up':''}">${n} z ${g}</strong></div>${barbell(n,g)}<p class="mut sm">${n>=g?'Cieľ splnený, skvelá práca!':'Do cieľa chýba ešte '+T(g-n)+'.'}${st?' Séria: '+W(st)+'.':''}</p></div>
${d?`<button class="card" data-a="resume" style="box-shadow:inset 0 0 0 2px var(--ac)"><h3>${d.kind==='plan'?'Rozpísaný plán':'Rozpísaný tréning'}</h3><p class="mut sm">Ťukni a pokračuj tam, kde si prestal.</p></button>`:''}
<button class="btn pri" data-a="new">Zapísať tréning</button>
<h2>Dnes</h2>${td.length?td.map(wCard).join(''):'<p class="mut">Dnes ešte nemáš zapísaný tréning.</p>'}
${S.w.some(w=>w.date<t)?'<h2>Posledné tréningy</h2>'+S.w.filter(w=>w.date<t).slice(0,3).map(wCard).join(''):''}`;},
kal(){const[y,m]=cal.split('-').map(Number),off=(new Date(y,m-1,1).getDay()+6)%7,len=new Date(y,m,0).getDate(),t=today(),on=new Set(S.w.map(w=>w.date));
let c=['Po','Ut','St','Št','Pi','So','Ne'].map(x=>`<span>${x}</span>`).join('')+'<i></i>'.repeat(off);
for(let i=1;i<=len;i++){const s=cal+'-'+p2(i);c+=`<button data-a="day" data-d="${s}" class="${on.has(s)?'on':''} ${s===t?'td':''}" ${s>t?'disabled':''} aria-label="${fd(s)}${on.has(s)?', tréning':''}">${i}</button>`;}
return `<div class="top"><h1>Kalendár</h1></div><div class="mon"><button class="ib" data-a="cal" data-d="-1" aria-label="Predchádzajúci mesiac">${IC.l}</button><strong>${cap(MON[m-1])} ${y}</strong><button class="ib" data-a="cal" data-d="1" aria-label="Nasledujúci mesiac">${IC.r}</button></div><div class="cal">${c}</div>
<h2>Hľadať v tréningoch</h2><input class="in" id="q" type="search" placeholder="Poznámka, plán alebo cvik" aria-label="Hľadať v tréningoch" value="${esc(q)}"><div id="res" style="margin-top:12px">${results()}</div>`;},
stat(){const L=inMonth(sy,sm),py=sm?sy:sy-1,pm=(sm+11)%12,P=inMonth(py,pm),mi=sum(L,w=>w.minutes),pmi=sum(P,w=>w.minutes),v=sum(L,vol);
const now=+today().slice(0,4),y0=Math.min(now,sy,...S.w.map(w=>+w.date.slice(0,4)));let ys=[];for(let y=Math.max(now,sy);y>=y0;y--)ys.push(y);
const dif=(n,f)=>n===0?'rovnako':(n>0?'+':'−')+f(Math.abs(n));
const Y=[...Array(12)].map((_,i)=>inMonth(sy,i)),pc={};S.w.filter(w=>w.date.startsWith(sy+'-')&&w.plan).forEach(w=>{const k=norm(w.plan);(pc[k]??={n:0,l:w.plan}).n++;});
const top=Object.values(pc).sort((a,b)=>b.n-a.n).slice(0,5),names=usedEx();if(!names.some(n=>norm(n)===norm(exSel)))exSel=names[0]||'';
const n=S.w.length,all=sum(S.w,w=>w.minutes),st=streak(),B=[[n>=1,'1','Prvý tréning'],[n>=10,'10','10 tréningov'],[n>=50,'50','50 tréningov'],[n>=100,'100','100 tréningov'],[n>=250,'250','250 tréningov'],[all>=1000,'1000','1 000 minút']];
return `<div class="top"><h1>Štatistiky</h1></div><div class="mon"><button class="ib" data-a="sm" data-d="-1" aria-label="Predchádzajúci mesiac">${IC.l}</button><select class="in" id="sm" aria-label="Mesiac">${MON.map((x,i)=>`<option value="${i}" ${i===sm?'selected':''}>${cap(x)}</option>`).join('')}</select><select class="in" id="sy" aria-label="Rok">${ys.map(y=>`<option ${y===sy?'selected':''}>${y}</option>`).join('')}</select><button class="ib" data-a="sm" data-d="1" aria-label="Nasledujúci mesiac">${IC.r}</button></div>
<div class="g3"><div class="card"><p class="big">${L.length}</p><p class="mut sm">${pl(L.length,'tréning','tréningy','tréningov')}</p></div><div class="card"><p class="big">${nf(mi)}</p><p class="mut sm">${pl(mi,'minúta','minúty','minút')}</p></div><div class="card"><p class="big">${L.length?Math.round(mi/L.length):'–'}</p><p class="mut sm">min priemerne</p></div></div>
<div class="card" style="margin-top:8px"><div class="row"><span class="mut">Zdvihnutá váha</span><strong>${nf(Math.round(v))} kg</strong></div></div>
<p class="mut sm">${L.length||P.length?`Oproti ${DAT[pm]}: ${dif(L.length-P.length,T)}, ${dif(mi-pmi,M)}.`:'V tomto mesiaci zatiaľ nie je žiadny tréning.'}</p>
<h2>Tréningy v roku ${sy}</h2><div class="card">${bars(Y.map(a=>a.length),'Počet tréningov po mesiacoch')}</div>
<h2>Minúty v roku ${sy}</h2><div class="card">${bars(Y.map(a=>sum(a,w=>w.minutes)),'Počet minút po mesiacoch')}</div>
<h2>Pokrok v cviku</h2>${names.length?`<select class="in" id="exsel" aria-label="Cvik">${names.map(x=>`<option ${norm(x)===norm(exSel)?'selected':''}>${esc(x)}</option>`).join('')}</select><div class="card" style="margin-top:8px">${progress(exSel)}</div>`:'<p class="mut">Keď zapíšeš prvý cvik, uvidíš tu svoj pokrok.</p>'}
<h2>Najčastejšie plány v roku ${sy}</h2><div class="card">${top.length?'<ul class="lst">'+top.map(x=>`<li><span>${esc(x.l)}</span><strong>${x.n}×</strong></li>`).join('')+'</ul>':'<p class="mut">Zatiaľ žiadne plány.</p>'}</div>
<h2>Odznaky</h2><div class="g3">${B.map(b=>`<div class="card bd ${b[0]?'on':''}"><b>${b[1]}</b><p class="sm ${b[0]?'':'mut'}">${b[2]}</p></div>`).join('')}</div>${st?`<p class="mut sm" style="margin-top:12px">Aktuálna séria: ${W(st)} so splneným cieľom.</p>`:''}`;},
plan(){return `<div class="top"><h1>Plány</h1></div><button class="btn pri" data-a="newplan" style="margin-bottom:16px">Vytvoriť plán</button>${S.p.length?S.p.map(p=>`<div class="card"><button data-a="editplan" data-id="${esc(p.id)}" style="width:100%;text-align:left;padding:0"><h3 class="pre">${esc(p.name)}</h3><p class="mut sm pre">${p.exercises.map(e=>esc(e.name)).join(', ')||'Bez cvikov'}</p></button><button class="btn" style="margin-top:12px" data-a="startplan" data-id="${esc(p.id)}">Začať tréning</button></div>`).join(''):'<p class="mut">Zatiaľ tu nemáš žiadny plán. Vytvor si prvý a cviky sa ti pri tréningu vyplnia samy.</p>'}`;}
};
const usedEx=()=>{const m=new Map();for(const w of S.w)for(const e of w.exercises)if(e.sets.some(s=>s.reps)&&!m.has(norm(e.name)))m.set(norm(e.name),e.name);return[...m.values()].sort((a,b)=>a.localeCompare(b,'sk'));};
function results(){if(!q.trim())return'';const k=norm(q),r=S.w.filter(w=>norm([w.notes,w.plan,...w.exercises.map(e=>e.name)].join(' ')).includes(k));return r.length?r.slice(0,50).map(w=>wCard(w)+(norm(w.notes).includes(k)?`<p class="mut sm pre" style="margin:-4px 4px 14px">${esc(w.notes)}</p>`:'')).join(''):'<p class="mut">Nič sa nenašlo.</p>';}
function bars(a,lab){const mx=Math.max(...a,1);return `<svg class="ch" viewBox="0 0 336 140" role="img" aria-label="${lab}: ${a.map((v,i)=>MON[i]+' '+v).join(', ')}">${a.map((v,i)=>{const h=v?Math.max(3,v/mx*96):2,x=i*28+4;return `<rect x="${x}" y="${118-h}" width="20" height="${h}" rx="4" fill="${v?'var(--ac)':'var(--line)'}"/>${v?`<text class="v" x="${x+10}" y="${112-h}">${v}</text>`:''}<text x="${x+10}" y="135">${i+1}</text>`;}).join('')}</svg>`;}
function progress(name){const k=norm(name),b=best(name),by={},kgMode=b.kg>0;for(const w of S.w)for(const e of w.exercises)if(norm(e.name)===k)for(const s of e.sets){if(!s.reps)continue;const v=kgMode?s.kg||0:s.reps;by[w.date]=Math.max(by[w.date]||0,v);}
const d=Object.keys(by).filter(x=>by[x]>0).sort().slice(-20),v=d.map(x=>by[x]),u=kgMode?' kg':'';
let g='';if(d.length>1){const lo=Math.min(...v),hi=Math.max(...v),t0=+dt(d[0]),t1=+dt(d.at(-1)),X=i=>22+(+dt(d[i])-t0)/(t1-t0)*292,Yy=x=>hi===lo?62:98-(x-lo)/(hi-lo)*72,P=v.map((x,i)=>[X(i),Yy(x)]);
g=`<svg class="ch" viewBox="0 0 336 140" role="img" aria-label="Vývoj: ${d.map((x,i)=>fd(x)+' '+iv(v[i])+u).join(', ')}"><path d="M${P.map(p=>p.map(z=>z.toFixed(1)).join(' ')).join('L')}" fill="none" stroke="var(--ac)" stroke-width="3" stroke-linejoin="round"/>${P.map(p=>`<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="var(--ac)"/>`).join('')}<text class="v" x="${P[0][0]+6}" y="${P[0][1]-10}">${iv(v[0])}</text><text class="v" x="${P.at(-1)[0]-4}" y="${P.at(-1)[1]-10}">${iv(v.at(-1))}</text><text x="8" y="132" style="text-anchor:start">${fd(d[0])}</text><text x="330" y="132" style="text-anchor:end">${fd(d.at(-1))}</text></svg>`;}
return `<div class="row"><span class="mut">Osobný rekord</span><strong class="big up">${kgMode?iv(b.kg)+' kg':b.reps+' opak.'}</strong></div>${g||'<p class="mut sm" style="margin-top:8px">Graf sa zobrazí po druhom tréningu s týmto cvikom.</p>'}`;}

/* ---------- Vrstvy (formulár, detail, výber…) ---------- */
const stack=[];
const O={
form(){const d=S.draft,P=d.kind==='plan';return `<div class="sheet"><div class="hd"><button class="ib" data-a="close" aria-label="Späť">${IC.l}</button><h1>${P?(d.editId?'Upraviť plán':'Nový plán'):(d.editId?'Upraviť tréning':'Nový tréning')}</h1></div>
${P?`<label for="nm">Názov plánu</label><input class="in" id="nm" data-f="plan" maxlength="80" value="${esc(d.plan)}" placeholder="Napr. Hrudník a triceps">`:
`<label for="nm" style="margin-top:4px">Tréningový plán</label><input class="in" id="nm" data-f="plan" maxlength="80" value="${esc(d.plan)}" placeholder="Čo si trénoval?">${S.p.length?`<div class="chips">${S.p.map(p=>`<button class="chip" data-a="useplan" data-id="${esc(p.id)}" aria-pressed="${norm(p.name)===norm(d.plan)}">${esc(p.name)}</button>`).join('')}</div>`:''}
<div class="lb">Trvanie v minútach</div>${step('min',d.minutes,5,'Trvanie v minútach','l')}<div class="chips">${[30,45,60,90].map(x=>`<button class="chip" data-a="min" data-v="${x}">${x} min</button>`).join('')}</div>
<label for="dd">Dátum</label><input class="in" id="dd" type="date" data-f="date" max="${today()}" value="${esc(d.date)}">`}
<h2>Cviky</h2>${d.exercises.map((e,i)=>{const l=P?null:lastTime(e.name,d);return `<div class="card ex"><div class="row"><h3 class="pre">${esc(e.name)}</h3><button class="x" data-a="delex" data-i="${i}" aria-label="Odstrániť cvik ${esc(e.name)}">×</button></div>${l?`<p class="last">Naposledy (${fd(l.w.date)}): ${l.e.sets.map(setTxt).join(', ')}</p>`:''}
${e.sets.length?`<div class="set h"><i></i><span>opakovania</span><span>váha (kg)</span><i></i></div>`:''}${e.sets.map((s,j)=>`<div class="set"><span>${j+1}</span>${step(`r-${i}-${j}`,s.reps,1,'Opakovania')}${step(`k-${i}-${j}`,s.kg,2.5,'Váha v kg')}<button class="x" data-a="delset" data-i="${i}" data-j="${j}" aria-label="Odstrániť sériu ${j+1}">×</button></div>`).join('')}
<div class="g2" style="margin-top:12px"><button class="btn" style="margin:0" data-a="addset" data-i="${i}">${e.sets.length?'Kopírovať sériu':'Pridať sériu'}</button>${P?'':`<button class="btn" style="margin:0" data-a="rest">Pauza</button>`}</div></div>`;}).join('')||`<p class="mut" style="margin-bottom:12px">${P?'Pridaj cviky, ktoré do plánu patria.':'Cviky sú nepovinné. Stačí aj plán a trvanie.'}</p>`}
<button class="btn" data-a="pick">Pridať cvik</button>
${P?'':`<div class="lb">Ako náročné to bolo? (nepovinné)</div><div class="chips">${[1,2,3,4,5].map(x=>`<button class="chip" data-a="feel" data-v="${x}" aria-pressed="${d.feel===x}" aria-label="Náročnosť ${x} z 5">${x}</button>`).join('')}</div><p class="mut sm" style="margin-top:6px">1 = ľahké, 5 = maximum</p>
<label for="nt">Poznámky</label><textarea class="in" id="nt" data-f="notes" maxlength="5000" placeholder="Ako to išlo?">${esc(d.notes)}</textarea>`}
<button class="btn red" style="margin-top:20px" data-a="discard">${d.editId?'Zahodiť zmeny':P?'Zahodiť plán':'Zahodiť tréning'}</button>
${P&&d.editId?`<button class="btn red" data-a="delplan" data-id="${esc(d.editId)}">Vymazať plán</button>`:''}</div><div class="ft"><div><button class="btn pri" data-a="save">${P?'Uložiť plán':'Uložiť tréning'}</button></div></div>`;},
pick(){return `<div class="sheet"><div class="hd"><button class="ib" data-a="close" aria-label="Späť">${IC.l}</button><h1>Vybrať cvik</h1></div><input class="in" id="pq" type="search" maxlength="80" placeholder="Hľadať alebo napísať vlastný" aria-label="Hľadať cvik"><div id="pl">${pickList('')}</div></div>`;},
detail(id){const w=S.w.find(w=>w.id===id);if(!w)return'';const v=vol(w);return `<div class="sheet"><div class="hd"><button class="ib" data-a="close" aria-label="Späť">${IC.l}</button><h1 class="pre">${esc(w.plan||'Tréning')}</h1></div><p class="mut">${cap(DAYS[dt(w.date).getDay()])}, ${fd(w.date)}</p><div class="g3" style="margin:14px 0"><div class="card"><p class="big">${w.minutes}</p><p class="mut sm">${pl(w.minutes,'minúta','minúty','minút')}</p></div><div class="card"><p class="big">${w.feel||'–'}</p><p class="mut sm">náročnosť</p></div><div class="card"><p class="big">${nf(Math.round(v))}</p><p class="mut sm">kg spolu</p></div></div>
${w.exercises.map(e=>`<div class="card"><h3 class="pre">${esc(e.name)}</h3><ul class="lst" style="margin-top:6px">${e.sets.map((s,i)=>`<li><span class="mut">${i+1}. séria</span><strong>${setTxt(s)}</strong></li>`).join('')}</ul></div>`).join('')}
${w.notes?`<div class="card"><p class="mut sm">Poznámky</p><p class="pre">${esc(w.notes)}</p></div>`:''}<button class="btn" data-a="edit" data-id="${esc(id)}">Upraviť</button><button class="btn red" data-a="del" data-id="${esc(id)}">Vymazať</button></div>`;},
day(d){const L=S.w.filter(w=>w.date===d);return `<div class="sheet"><div class="hd"><button class="ib" data-a="close" aria-label="Späť">${IC.l}</button><h1>${cap(DAYS[dt(d).getDay()])}, ${fd(d)}</h1></div>${L.map(w=>wCard(w)+(w.exercises.length?`<p class="mut sm pre" style="margin:-4px 4px 14px">${w.exercises.map(e=>esc(e.name)+': '+(e.sets.map(setTxt).join(', ')||'–')).join('\n')}</p>`:'')).join('')||'<p class="mut" style="margin-bottom:16px">V tento deň nemáš zapísaný tréning.</p>'}<button class="btn pri" data-a="new" data-d="${d}">Zapísať tréning</button></div>`;},
settings(){return `<div class="sheet"><div class="hd"><button class="ib" data-a="close" aria-label="Späť">${IC.l}</button><h1>Nastavenia</h1></div><div class="lb">Cieľ: tréningy za týždeň</div>${step('goal',S.settings.goal,1,'Tréningy za týždeň','l')}<div class="lb">Pauza medzi sériami v sekundách</div>${step('rest',S.settings.rest,15,'Pauza v sekundách','l')}
<h2>Záloha</h2><p class="mut" style="margin-bottom:12px">Tréningy sa ukladajú samy, len v tomto telefóne. Zálohu potrebuješ pri výmene telefónu. Ak appku vymažeš bez zálohy, tréningy sa stratia.</p><button class="btn" data-a="export">Zálohovať do súboru</button><button class="btn" data-a="import">Obnoviť zo zálohy</button><input type="file" id="file" accept=".json,application/json" hidden>
<h2>Appka na ploche</h2><button class="btn" data-a="install">Ako pridať appku na plochu</button></div>`;},
install(){return `<div class="sheet"><div class="hd"><button class="ib" data-a="close" aria-label="Späť">${IC.l}</button><h1>Pridať na plochu</h1></div><div class="card"><h3>iPhone</h3><ol><li>Otvor odkaz v Safari.</li><li>Ťukni na Zdieľať.</li><li>Vyber „Pridať na plochu“ a potvrď.</li></ol></div><div class="card"><h3>Android</h3><ol><li>Otvor odkaz v Chrome.</li><li>Ťukni na menu s tromi bodkami.</li><li>Vyber „Pridať na plochu“ alebo „Inštalovať aplikáciu“.</li></ol></div><p class="mut">Potom appku otváraj vždy z plochy. Na iPhone sa tréningy zapísané v Safari do appky na ploche neprenesú.</p></div>`;}
};
function pickList(s){const k=norm(s),f=a=>a.filter(x=>norm(x).includes(k));let h='';const all=[...Object.values(EX).flat(),...S.custom];
if(k&&!all.some(x=>norm(x)===k))h+=`<button class="btn pri" style="margin-top:12px" data-a="addcustom">Pridať „${esc(s.trim())}“</button>`;
const grp=(t,a,c)=>a.length?`<h2>${t}</h2>`+a.map(x=>`<div class="pick"><button data-a="choose" data-v="${esc(x)}">${esc(x)}</button>${c?`<button class="x" data-a="delcustom" data-v="${esc(x)}" aria-label="Odstrániť ${esc(x)} zo zoznamu">×</button>`:''}</div>`).join(''):'';
return h+grp('Moje cviky',f(S.custom),1)+Object.entries(EX).map(([t,a])=>grp(t,f(a))).join('');}

function render(){
  $('#view').innerHTML=V[tab]();
  $('#nav').innerHTML=[['dnes','Dnes'],['kal','Kalendár'],['stat','Štatistiky'],['plan','Plány']].map(([k,l])=>`<button data-a="tab" data-v="${k}" ${k===tab?'aria-current="page"':''}>${IC[k]}${l}</button>`).join('');
}
function over(){const o=$('#overlay'),t=stack.at(-1);o.hidden=!t;$('#view').inert=$('#nav').inert=!!t;document.body.style.overflow=t?'hidden':'';if(t){o.innerHTML=O[t.n](t.a);o.scrollTop=t.s||0;}else o.innerHTML='';}
function open(n,a){const t=stack.at(-1);if(t)t.s=$('#overlay').scrollTop;stack.push({n,a});history.pushState({o:stack.length},'');over();}
const refresh=()=>{const t=stack.at(-1);if(t)t.s=$('#overlay').scrollTop;over();};
let closeCb;const close=cb=>{closeCb=cb;history.back();};
addEventListener('popstate',()=>{if($('#dlg').open)$('#dlg').close('');stack.pop();if(stack.at(-1)?.n==='form'&&!S.draft)stack.pop();if(stack.at(-1)?.n==='detail'&&!S.w.some(w=>w.id===stack.at(-1).a))stack.pop();render();over();const f=closeCb;closeCb=null;f&&f();});

async function begin(d){ // jeden rozpísaný záznam naraz
  if(S.draft&&!await ask('Máš rozpísaný záznam. Chceš ho zahodiť a začať nový?','Zahodiť a začať',1))return;
  S.draft=d;saveDraft(true);open('form');}
const clone=o=>JSON.parse(JSON.stringify(o));
const newW=(date,p)=>({kind:'w',date:date||today(),plan:p?.name||'',minutes:null,notes:'',feel:null,exercises:p?clone(p.exercises):[]});
async function save(){const d=S.draft;
  d.plan=d.plan.trim();
  if(d.kind==='plan'){if(!d.plan)return toast('Zadaj názov plánu.');}
  else{if(!d.minutes)return toast('Zadaj trvanie tréningu.');if(!d.date||d.date>today())return toast('Zadaj platný dátum.');
    if(d.exercises.some(e=>e.sets.some(s=>s.kg&&!s.reps)))return toast('Pri niektorej sérii chýbajú opakovania.');}
  const ex=d.exercises.map(e=>({name:e.name,sets:d.kind==='plan'?e.sets:e.sets.filter(s=>s.reps)}));
  clearTimeout(dTimer);
  if(d.kind==='plan'){const p={id:d.editId||uid(),name:d.plan,exercises:ex};
    try{await tx(s=>{s('p').put(p);s('kv').put(null,'draft');});}catch{return fail();}
    const i=S.p.findIndex(x=>x.id===p.id);i<0?S.p.push(p):S.p[i]=p;S.draft=null;close();toast('Plán je uložený.');return;}
  const old=S.w.find(w=>w.id===d.editId),w={id:d.editId||uid(),date:d.date,plan:d.plan,minutes:Math.round(d.minutes),notes:d.notes.trim(),feel:d.feel,exercises:ex,created:old?.created||Date.now()};
  const others=S.w.filter(x=>x.id!==w.id),rec=!old&&ex.find(e=>{const a=best(e.name,others),b=best(e.name,[w]);return a.kg?b.kg>a.kg:a.reps&&b.reps>a.reps;});
  try{await tx(s=>{s('w').put(w);s('kv').put(null,'draft');});}catch{return fail();}
  S.w=[...others,w];sortW();S.draft=null;stopRest();close();toast(rec?'Nový osobný rekord: '+rec.name+'!':'Tréning je uložený.');
  navigator.storage?.persist?.().catch(()=>{});}

/* ---------- Pauza ---------- */
let rEnd=0,rInt,ac;
function stopRest(){clearInterval(rInt);rEnd=0;$('#timer').hidden=true;}
function tick(){const s=Math.ceil((rEnd-Date.now())/1000);if(s<=0){stopRest();toast('Pauza skončila, ide sa ďalej!');navigator.vibrate?.([200,100,200]);try{[0,.25].forEach(t=>{const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=880;g.gain.value=.2;o.connect(g).connect(ac.destination);o.start(ac.currentTime+t);o.stop(ac.currentTime+t+.15);});}catch{}return;}
  $('#rt').textContent=Math.floor(s/60)+':'+p2(s%60);}
function startRest(){try{ac??=new AudioContext();ac.resume();}catch{}rEnd=Date.now()+S.settings.rest*1000;$('#timer').innerHTML='<b id="rt" role="timer"></b><button data-a="r15">+15 s</button><button data-a="rstop">Ukončiť</button>';$('#timer').hidden=false;clearInterval(rInt);rInt=setInterval(tick,250);tick();}

/* ---------- Záloha ---------- */
async function exportData(){const name='trening-zaloha.json',txt=JSON.stringify({app:'brani-trening',version:1,date:today(),workouts:S.w,plans:S.p,custom:S.custom,settings:S.settings});
  const f=new File([txt],name,{type:'application/json'});
  if(matchMedia('(pointer:coarse)').matches&&navigator.canShare?.({files:[f]})){try{await navigator.share({files:[f]});return;}catch(e){if(e.name==='AbortError')return;}}
  const u=URL.createObjectURL(f),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),10000);toast('Záloha je pripravená.');}
function clean(j){ // zo súboru preberáme len platné údaje
  if(j?.app!=='brani-trening'||!Array.isArray(j.workouts)||!Array.isArray(j.plans))throw 0;
  const num=(x,m=99999)=>typeof x==='number'&&x>=0&&x<=m?x:null,str=(x,n)=>typeof x==='string'?x.slice(0,n):'';
  const exs=a=>(Array.isArray(a)?a:[]).map(e=>({name:str(e?.name,80),sets:(Array.isArray(e?.sets)?e.sets:[]).map(s=>({reps:num(s?.reps),kg:num(s?.kg)}))})).filter(e=>e.name);
  const okD=s=>/^\d{4}-\d\d-\d\d$/.test(s)&&iso(dt(s))===s;
  const w=j.workouts.map(x=>{if(!okD(x?.date)||!num(x.minutes))throw 0;return{id:str(x.id,40)||uid(),date:x.date,plan:str(x.plan,80),minutes:x.minutes,notes:str(x.notes,5000),feel:[1,2,3,4,5].includes(x.feel)?x.feel:null,exercises:exs(x.exercises),created:num(x.created,1e15)||0};});
  return{w,p:j.plans.map(x=>({id:str(x?.id,40)||uid(),name:str(x?.name,80)||'Plán',exercises:exs(x?.exercises)})),custom:(Array.isArray(j.custom)?j.custom:[]).map(x=>str(x,80)).filter(Boolean),settings:{goal:Math.min(14,Math.max(1,Math.round(num(j.settings?.goal)||3))),rest:Math.max(5,Math.min(900,num(j.settings?.rest)||90))}};}
async function importData(file){let d;try{d=clean(JSON.parse(await file.text()));}catch{return toast('Tento súbor nie je platná záloha.');}
  if(!await ask(`Záloha obsahuje ${T(d.w.length)}. Nahradí všetko, čo je teraz v appke.`,'Obnoviť zálohu',1))return;
  try{await tx(s=>{s('w').clear();s('p').clear();d.w.forEach(x=>s('w').put(x));d.p.forEach(x=>s('p').put(x));s('kv').put(d.custom,'custom');s('kv').put(d.settings,'settings');s('kv').put(null,'draft');});}catch{return fail();}
  Object.assign(S,d,{draft:null});sortW();close();toast('Záloha je obnovená.');}

/* ---------- Udalosti ---------- */
function setNum(inp){const v=pn(inp.value),[k,i,j]=inp.dataset.n.split('-'),d=S.draft;
  if(k==='goal'){S.settings.goal=Math.min(14,Math.max(1,Math.round(v||1)));kv('settings',{...S.settings});}
  else if(k==='rest'){S.settings.rest=Math.min(900,Math.max(5,Math.round(v||5)));kv('settings',{...S.settings});}
  else{if(!d)return;if(k==='min')d.minutes=v==null?null:Math.min(1440,Math.round(v));else d.exercises[i].sets[j][k==='r'?'reps':'kg']=k==='r'&&v!=null?Math.round(v):v;saveDraft();}}
function getNum(inp){const[k,i,j]=inp.dataset.n.split('-');return k==='goal'||k==='rest'?S.settings[k]:k==='min'?S.draft.minutes:S.draft.exercises[i].sets[j][k==='r'?'reps':'kg'];}
const A={
tab(b){tab=b.dataset.v;q='';render();scrollTo(0,0);},
new(b){begin(newW(b.dataset.d));},
resume(){open('form');},
startplan(b){begin(newW(null,S.p.find(p=>p.id===b.dataset.id)));},
newplan(){begin({kind:'plan',plan:'',exercises:[]});},
editplan(b){const p=S.p.find(p=>p.id===b.dataset.id);begin({kind:'plan',editId:p.id,plan:p.name,exercises:clone(p.exercises)});},
edit(b){const w=S.w.find(w=>w.id===b.dataset.id);begin({kind:'w',editId:w.id,...clone({date:w.date,plan:w.plan,minutes:w.minutes,notes:w.notes,feel:w.feel,exercises:w.exercises})});},
async del(b){const id=b.dataset.id;if(!await ask('Naozaj vymazať tento tréning? Nedá sa to vrátiť.','Vymazať',1))return;
  const dd=S.draft?.editId===id;try{await tx(s=>{s('w').delete(id);if(dd)s('kv').put(null,'draft');});}catch{return fail();}S.w=S.w.filter(w=>w.id!==id);if(dd)S.draft=null;close();toast('Tréning je vymazaný.');},
async delplan(b){const id=b.dataset.id;if(!await ask('Naozaj vymazať tento plán? Zapísané tréningy zostanú.','Vymazať',1))return;clearTimeout(dTimer);
  try{await tx(s=>{s('p').delete(id);s('kv').put(null,'draft');});}catch{return fail();}S.p=S.p.filter(p=>p.id!==id);S.draft=null;close();toast('Plán je vymazaný.');},
async discard(){if(!await ask('Naozaj zahodiť, čo si tu zapísal?','Zahodiť',1))return;S.draft=null;saveDraft(true);stopRest();close();},
close(){close();},save,
detail(b){open('detail',b.dataset.id);},day(b){open('day',b.dataset.d);},settings(){open('settings');},install(){open('install');},pick(){open('pick');setTimeout(()=>$('#overlay').scrollTop=0);},
async useplan(b){const p=S.p.find(p=>p.id===b.dataset.id),d=S.draft;if(d.exercises.length&&!await ask('Nahradiť zapísané cviky cvikmi z plánu?','Nahradiť'))return;d.plan=p.name;d.exercises=clone(p.exercises);saveDraft();refresh();},
min(b){S.draft.minutes=+b.dataset.v;$('[data-n=min]').value=b.dataset.v;saveDraft();},
feel(b){const v=+b.dataset.v;S.draft.feel=S.draft.feel===v?null:v;saveDraft();refresh();},
addset(b){const s=S.draft.exercises[b.dataset.i].sets;s.push(s.length?{...s.at(-1)}:{reps:null,kg:null});saveDraft();refresh();},
delset(b){S.draft.exercises[b.dataset.i].sets.splice(b.dataset.j,1);saveDraft();refresh();},
async delex(b){const e=S.draft.exercises[b.dataset.i];if(e.sets.some(s=>s.reps||s.kg)&&!await ask(`Odstrániť cvik „${e.name}“?`,'Odstrániť',1))return;S.draft.exercises.splice(b.dataset.i,1);saveDraft();refresh();},
choose(b){const d=S.draft,l=d.kind==='w'&&lastTime(b.dataset.v,d);d.exercises.push({name:b.dataset.v,sets:[l?{...l.e.sets[0]}:{reps:null,kg:null}]});saveDraft();close();},
addcustom(){const v=$('#pq').value.trim();S.custom.push(v);S.custom.sort((a,b)=>a.localeCompare(b,'sk'));kv('custom',S.custom);A.choose({dataset:{v}});},
async delcustom(b){if(!await ask(`Odstrániť „${b.dataset.v}“ zo zoznamu? Zapísané tréningy zostanú.`,'Odstrániť',1))return;S.custom=S.custom.filter(x=>x!==b.dataset.v);kv('custom',S.custom);$('#pl').innerHTML=pickList($('#pq').value);},
rest(){startRest();},rstop(){stopRest();},r15(){rEnd+=15000;tick();},
cal(b){const[y,m]=cal.split('-').map(Number);cal=iso(new Date(y,m-1+ +b.dataset.d,1,12)).slice(0,7);render();},
sm(b){const d=new Date(sy,sm+ +b.dataset.d,1);sy=d.getFullYear();sm=d.getMonth();render();},
stp(b){const i=b.parentNode.querySelector('input'),st=+b.dataset.d;i.value=iv(Math.max(0,Math.round(((getNum(i)||0)+st)*100)/100));setNum(i);i.value=iv(getNum(i));},
export:exportData,import(){$('#file').click();}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)A[b.dataset.a](b);});
document.addEventListener('input',e=>{const t=e.target;if(t.dataset.n&&!['goal','rest'].includes(t.dataset.n))setNum(t);
  else if(t.dataset.f&&S.draft){S.draft[t.dataset.f]=t.value;saveDraft();}
  else if(t.id==='q'){q=t.value;$('#res').innerHTML=results();}
  else if(t.id==='pq')$('#pl').innerHTML=pickList(t.value);});
document.addEventListener('change',e=>{const t=e.target;if(t.dataset.n){setNum(t);t.value=iv(getNum(t));}
  else if(t.id==='sm'){sm=+t.value;render();}else if(t.id==='sy'){sy=+t.value;render();}else if(t.id==='exsel'){exSel=t.value;render();}
  else if(t.dataset.f==='date'&&stack.at(-1)?.n==='form')refresh();
  else if(t.id==='file'&&t.files[0]){importData(t.files[0]);t.value='';}});
document.addEventListener('focusin',e=>{if(e.target.dataset.n)e.target.select();});
let seen=today();
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(S.draft&&db)saveDraft(true);}else if(db&&seen!==today()){seen=today();if(!stack.length)render();}});

(async()=>{
  try{db=await openDb();
    [S.w,S.p]=await Promise.all([rd('w'),rd('p')]);sortW();
    S.custom=await rd('kv','custom')||[];S.settings={...S.settings,...await rd('kv','settings')};S.draft=await rd('kv','draft')||null;
  }catch{$('#view').innerHTML='<h1>Ukladanie nefunguje</h1><p style="margin-top:12px">Appka nemá prístup k úložisku. Ak používaš anonymné okno, otvor ju v bežnom okne.</p>';return;}
  render();
  if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
