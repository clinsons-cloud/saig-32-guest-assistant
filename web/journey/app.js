import {api, guest, visit, riverTrip, towerTrip, at} from './transport.js';
import {ids,short,names,t} from './labels.js';
import {places,timeOf,dayIndex,guide,guardian,icons,nations,along,matches,statusOrder} from './trips.js';

const $=q=>document.querySelector(q);
const assets=new URL('.',import.meta.url).pathname;
const siteRoot=new URL('../',import.meta.url).pathname;
// A scanner's in-app browser may disallow session storage. Keep this visit usable.
const memory=new Map();
function get(k){
  if(memory.has(k))return memory.get(k);
  try{return sessionStorage.getItem('journey.'+k)}catch{return null}
}
function put(k,v){
  memory.set(k,v);
  try{sessionStorage.setItem('journey.'+k,v)}catch{}
}
const params=new URLSearchParams(location.search);
const requested=params.get('lang');
let lang=ids.indexOf(ids.includes(requested)?requested:get('lang'));
if(lang<0)lang=ids.indexOf('en');
const T=(k,n='',i=lang)=>t(i,k,n);
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const bi=i=>`<svg class="bh-ic" aria-hidden="true"><use href="#bh-i-${i}"/></svg>`;
const familyPortrait=k=>`<svg viewBox="0 0 132 112" aria-hidden="true"><use href="#bh-family-${k}"/></svg>`;
const familyArt=()=>familyPortrait('de')+familyPortrait('at');
const crewArt=k=>`<svg class="bh-person" viewBox="0 0 80 88" aria-hidden="true"><use href="#bh-staff-${({window:'window',inside:'hall',terrace:'standby',lobby:'desk'})[k]}"/></svg>`;
const chime=`<svg class="bh-chime" viewBox="0 0 54 92" aria-hidden="true"><use href="#bh-chime"/></svg>`;
const btn=(a,h,c='btn')=>`<button type="button" class="${c}" data-a="${a}">${h}</button>`;
const chip=(a,h,on=false)=>`<button type="button" class="chip" aria-pressed="${!!on}" data-a="${a}">${h}</button>`;
const primary=(a,title)=>btn(a,title,'btn ink');
const link=(url,label)=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
const credits=()=>`<p class="tiny">${link(assets+'sources.html',T('credits'))}</p>`;
const hotelLine='tel:+862759325588';
const phone=()=>`<a class="btn callLink" href="${hotelLine}">${bi('phone')}${T('reception')}</a><p class="tiny">${T('phoneNote')} · +86 27 5932 5588</p>`;
const picture=(img,cls='photo')=>img?`<img class="${cls}" src="${assets}${img}.jpg" alt="">`:'';
const pick=(id,opts,sel,label)=>`<label class="pick">${label}<select name="${id}" aria-label="${label}">${opts.map(([v,h])=>`<option value="${v}" ${sel===v?'selected':''}>${h}</option>`).join('')}</select></label>`;
const options=keys=>keys.map(k=>[k,T(k||'optional')]);
const counter=(name,min,max,sel,label)=>pick(name,Array.from({length:max-min+1},(_,i)=>[min+i,T('people',min+i)]),sel,label);
let book, demo=null, user='', info={desk:'',team:[],routes:[]}, tab='home', sub='map', openPanel=null;
let city, busy=false, synching=false, edit, localFilter='', mapPromise;
let stale=false, lastRefresh=0, rev=0, problem='', faqGroup='';
let plan=JSON.parse(get('plan')||'null')||{stops:riverTrip(),day:1};
let filter={region:'',party:'',kind:'',match:false,spoken:false};
const now=()=>info.now||Math.floor(Date.now()/1000);
const day=d=>T(d?'nextDay':'today');
const when=r=>day(dayIndex(r.departure)-dayIndex(now()));
// A public sign can preselect a service location. It never grants a visit.
const seats=new Map([['A08','window'],['B03','inside']]);
const initialSeat=history.state?.serviceSeat??params.get('seat');
let seat=seats.has(initialSeat)?initialSeat:'';
const place=()=>info.desk||seat;
const where=()=>seats.get(place());
function receipt(){
  let value=get('receipt');
  if(!/^[a-f0-9]{32}$/.test(value||'')){
    value=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,'0')).join('');
    put('receipt',value);
  }
  return value;
}
async function staffInfo(action='team'){
  const ticket=action==='team'?0:info.call?.ticket||0;
  const token=action==='team'?get('receipt'):receipt();
  const result=await api('nearby',{action,desk:seat,ticket},token);
  return {...info,...result,desk:''};
}
const profile=()=>info.profile;
const my=()=>info.routes.filter(r=>r.own||['pending','accepted','declined','closed'].includes(r.status));
const inCall=()=>['pending','seen','accepted'].includes(info.call?.state);
const homeCrew=()=>stale?[]:info.team||[];
const tabs=[['home','home','home'],['trip','myTrip','trip'],['local','local','near'],['cards','navCards','card'],['story','navStory','story']];
const desired=()=>profile()?.language||(demo?'de':ids[lang]);
const flag=k=>k&&/^[A-Z]{2}$/.test(k)&&!['AS','NA','EU'].includes(k)?String.fromCodePoint(...[...k].map(x=>127397+x.charCodeAt(0)))+' ':'';
const who=p=>[p.region?flag(p.region)+T(p.region):'',T(p.party),T(p.language)].filter(Boolean).join(' · ');
function toast(x){
  $('.toast')?.remove();
  const node=document.createElement('div');node.className='toast';node.role='status';node.textContent=x;
  $('.phone').append(node);setTimeout(()=>node.remove(),1850);
}
function top(){
  document.documentElement.lang=['zh-CN','en','de','ko','zh-HK'][lang];
  document.title=T('header')+' · '+T('guestAssistant');
  document.documentElement.dataset.theme=get('theme')||'light';
  const q=$('#q')?.value||'';
  $('.proto').innerHTML=`<span>${T('header')} · ${demo?T('demo'):T(info.desk?'floor':'guestAssistant')}</span>${demo?btn('roles',T('demoTab'),''):''}`;
  $('.ask').innerHTML=`<form id="askForm"><span class="who">${WHO}</span><input id="q" maxlength="150" enterkeyhint="send" autocomplete="off" aria-label="${T('askTitle')}" placeholder="${T('ask')}"><button aria-label="${T('send')}">${ic('go')}</button></form>
    ${btn('langs',short[lang],'tool')}<button data-a="theme" class="tool" aria-label="${T('theme')}">${ic(get('theme')==='dark'?'sun':'moon')}</button>`;
  $('#q').value=q;
}
function seatChoice(){
  return `<div class="seatChoice"><span>${T('pickSeat')}</span>${[...seats].map(([n,k])=>
    btn('seat:'+n,`${T(k)} <b>${n}</b>`,'seatOption')).join('')}</div>`;
}
function teamLine(){
  if(stale||!lastRefresh)return '';
  const team=homeCrew();
  const faces=team.map(k=>`<span>${crewArt(k)}</span>`).join('');
  return `<button type="button" data-a="service" class="peopleBar">
    <span class="faces">${faces||bi('bell')}</span>
    <span>${T('onDuty',team.length)}<small>${team.length?team.map(k=>T(k)).join(' · '):[place(),T('offlineTeam')].filter(Boolean).join(' · ')}</small></span>
    ${ic('ch')}</button>`;
}
function dock(){
  const active=inCall(),c=info.call,desk=place(),team=homeCrew();
  const arrived=c?.state==='arrived'&&now()-c.changed<60;
  const choose=!desk&&team.length>0;
  let label=T('call'),line=desk&&team.length?T('nearest',T(team[0])):T('chooseSeat'),action='ring';
  if(stale){label=T('retry');line=T('network');action='retry'}
  else if(!lastRefresh){label=T('checking');line='';action='service'}
  else if(active){
    label=T(c.state);action='service';
    line=(c.handoff?T('handed')+' · ':'')+T(c.station);
  }else if(!team.length){
    action='phone';
  }else if(choose){action='service'}
  else if(arrived){line=T('arrived')+' · '+T('rinAgain')}
  const control=action==='phone'?`<div class="offlineCall">
    <button type="button" disabled>${bi('bell')}${T('call')}</button>
    <a href="${hotelLine}" title="${T('phoneNote')}">${bi('phone')}${T('deskLink')}</a></div>`:
    `<button type="button" class="bh-bell__btn" data-a="${action}">${bi('bell')}
    <span aria-live="polite"><b>${label}</b>${line}</span>${desk?`<span class="bh-bell__seat" style="flex:none">${desk}</span>`:''}</button>`;
  const html=`<div class="bh"><div class="bh-bell">${teamLine()}${choose?seatChoice():''}${control}</div></div>
    <nav class="nav">${tabs.map(([id,k,i])=>`<button data-a="go:${id}" ${tab===id?'aria-current="page"':''}>${ic(i)}<span>${T(k)}</span></button>`).join('')}</nav>`;
  paint($('.dock'),html);
  measure();
}
function measure(){$('.phone').style.setProperty('--dock',$('.dock').offsetHeight+'px')}
function paint(node,html){
  if(node.last===html)return;
  node.innerHTML=html;node.last=html;
}
function service(){
  const c=info.call,active=inCall(),team=homeCrew();
  const step=['pending','seen','accepted','arrived'].indexOf(c?.state);
  const desk=place();
  return `<div class="bh">
    ${desk?`<p class="seatSummary">${T('atTable')} · ${T(where())} <b>${desk}</b>
    ${!info.desk&&!active?btn('seat:',T('changeSeat'),'seatOption'):''}</p>`:seatChoice()}
    ${stale?btn('retry',T('network')+' · '+T('retry')):!lastRefresh?`<p>${T('checking')}</p>`:
      `<p>${T('onDuty',team.length)}${desk&&team.length?' · '+T('byArea'):''}</p>`}
    ${team.length?`<div class="teamGrid">${team.map((k,i)=>`<div data-state="${active&&k===c.station?'coming':'near'}">${crewArt(k)}<b>${T(k)}</b><small>${active&&k===c.station?T(c.state):desk?T(i?'backup':'first'):''}</small></div>`).join('')}</div>`:
      !stale&&lastRefresh?`<p>${T('noStaff')}</p>`:''}
    ${c?.ticket?`<p class="eyebrow">#${c.ticket}　${T(c.state)} · ${T(c.station)}</p>`:''}
    ${step>=0?`<ol class="progress">${['wait','seen','accepted','arrived'].map((x,i)=>`<li class="${step>=i?'reached':''}">${step>=i?'✓ ':''}${T(x)}</li>`).join('')}</ol>`:''}
    <div class="btns">${active?btn('cancel',T('stopCall')):desk&&team.length?primary('ring',T('call')):''}${phone()}</div>${demo?.staffButton()||''}</div>`;
}
// OpenDesign E: hotel first, then the guest's saved plan and companion search.
const stayIcons={
  arrival:'<svg class="be-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="8" cy="8" r="4.5"/><path d="M11.300 11.300 20 20M16 16l2.500-2.500M18.500 18.500l2-2"/></svg>',
  departure:'<svg class="be-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4H5v16h9M10 12h11M17 8l4 4-4 4"/></svg>',
  hours:'<svg class="be-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10h12v4a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM16 11h2a2.500 2.500 0 0 1 0 5h-2.500M8 7c-1-1.500 1-2 0-3.500M12 7c-1-1.500 1-2 0-3.500"/></svg>',
  luggage:'<svg class="be-icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="8" width="14" height="11" rx="2"/><path d="M9 8V4h6v4M9.500 11.500v4M14.500 11.500v4M8 19v2M16 19v2"/></svg>',
  faq:'<svg class="be-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16v11H11l-5 4v-4H4zM8 9h8M8 12h5"/></svg>',
  phone:'<svg class="be-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.500h3l1.500 4.500-2 2c1 2.500 3 4.500 5.500 5.500l2-2 4.500 1.500v3c0 1.500-1 2.500-2.500 2.500C10.500 20 4 13.500 3.500 6c0-1.500 1-2.500 2.500-2.500z"/></svg>',
  chevron:'<svg class="be-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>'
};
function stayHome(){
  const quick=['arrival','departure','hours','luggage'];
  return `<section class="be-hotel" aria-labelledby="be-hotel-name">
    <div class="be-hotel__stage">
      <div class="be-hotel__id">
        <h1 class="be-hotel__name" id="be-hotel-name">${T('header')}</h1>
        <p class="be-hotel__role">${T('guestAssistant')}</p>
      </div>
      <div class="be-hotel__photo">${picture('dome','')}</div>
    </div>
    <div class="be-hotel__desk">
      <div class="be-quick" role="group" aria-label="${T('faq')}">
        ${quick.map(k=>btn('answer:'+k,`<span class="be-quick__icon">${stayIcons[k]}</span><span>${T('quick_'+k)}</span>`,'be-quick__item')).join('')}
      </div>
      <div class="be-hotel__more">
        <button class="be-more" type="button" data-a="faq" aria-expanded="${!!faqGroup}" aria-controls="hotelQuestions">${stayIcons.faq}<span>${T('faq')}</span>${ic('ch')}</button>
        <a class="be-more be-more--desk" href="${hotelLine}" title="${T('phoneNote')}">${stayIcons.phone}<span>${T('deskLink')}</span></a>
      </div>
      <div id="hotelQuestions" ${faqGroup?'':'hidden'}>${faqGroup?faq():''}</div>
    </div>
  </section>`;
}
function tripPreview(){
  const p=profile(), family=p?p.party==='family':!!demo;
  const origin=p?who(p):demo?flag('DE')+T('sampleFamily'):'';
  const intro=family?T(!p?'sampleWish':filter.region==='crossN'?'wishCross':'under'):T('timeShare');
  const stops=plan.stops.map(({place})=>{
    const shortKey=place+'Mini';
    return T(shortKey)===shortKey?T(place):T(shortKey);
  });
  return `<section class="be-trip" aria-label="${T('myTrip')}">
    <button class="be-trip__plan" type="button" data-a="go:trip">
      <span class="be-trip__head"><span class="be-trip__title">${T('myTrip')}</span><span class="be-trip__day">${day(plan.day)} · ${timeOf(plan.stops[0].minute)}</span>${stayIcons.chevron}</span>
      <span class="be-route stops-${stops.length}">${stops.map(s=>`<span class="be-route__stop">${s}</span>`).join('')}</span>
    </button>
    <button class="be-trip__mates" type="button" data-a="go:people">
      <span class="be-trip__copy"><span class="be-trip__title">${T('peopleLine')} ↗</span>
        <span class="be-trip__meta">${origin?origin+'<br>':''}${intro}</span></span>
      ${family?`<span class="be-families" aria-hidden="true">${['de','at'].map(k=>`<span class="be-family be-family--${k}">${familyPortrait(k)}</span>`).join('')}</span>`:bi(p?.party==='students'?'student':'globe')}
    </button>
  </section>`;
}
function home(){
  return `<div class="be-home">${stayHome()}${tripPreview()}</div>
    <div class="pad">
      ${btn('go:local',T('around')+' ↗')}
      <div class="storyTease">${picture('then')}<div><b>${T('old')}</b>${btn('go:story',T('past')+' →','text')}</div></div>
    </div>`;
}

function trip(){
  return `<div class="flow">${[['map','tripLine'],['people','peopleLine'],['mine','hostMine']].map(([id,k])=>btn('sub:'+id,T(k)+(id==='mine'&&my().length?' '+my().length:''),sub===id?'on':'')).join('')}</div>`+
    (sub==='map'?itinerary():sub==='people'?people():mine());
}
function detour(){
  const have=plan.stops.map(s=>s.place);
  if(have.length>=5)return '';
  const nearby={banov:'li',museum:'lake',tower:'clock',han:'lake',clock:'li'};
  const position=have.findIndex(p=>nearby[p]&&!have.includes(nearby[p]));
  if(position<0)return '';
  const dest=nearby[have[position]];
  return `<div class="pad bh"><p class="eyebrow">${T('detour')} · ${T(have[position])}</p>${row('detour:'+position+':'+dest,'plus',T(dest),T('planEdit'))}</div>`;
}
function addDetour(index,place){
  edit=JSON.parse(JSON.stringify(plan));
  const minute=edit.stops[index].minute+(place==='li'?15:45);
  if(minute>=1440)return toast(T('schedule'));
  edit.stops.splice(index+1,0,at(place,minute));
  for(let i=index+2;i<edit.stops.length;i++)edit.stops[i].minute+=45;
  if(edit.stops.at(-1).minute>=1440)return toast(T('schedule'));
  editor();
}
function itinerary(){
  const stops=plan.stops;
  return `<div class="pad heading"><h1>${day(plan.day)} · ${timeOf(stops[0].minute)}</h1>${btn('edit',T('planEdit'),'text')}</div>
    <div class="mapwrap">
    <div class="mapbar">${btn('fit',ic('fit')+T('fit'),'')}${btn('zoom:in',ic('plus'),'')}${btn('zoom:out',ic('minus'),'')}</div>
    <div class="mapbox"><div id="map" aria-label="${T('tripLine')}"></div></div>
    <div class="attr">© ${link('https://www.openstreetmap.org/copyright','OpenStreetMap')} · ${T('mapHint')}</div>
    </div><div class="pad"><div class="pair">${primary('go:people',T('peopleLine'))}${btn('new',T('doNew'))}</div>
    ${stopRows(stops)}${btn('go:local',T('around')+' →')}</div>${rail(along(stops))}${detour()}`;
}
function stopRows(stops){
  return `<div class="schedule">${stops.map(({place,minute},i)=>`<button class="stopRow" data-a="stop:${place}"><span class="no">${i+1}</span><time>${timeOf(minute)}</time><b>${T(place)}</b>${ic('ch')}</button>`).join('')}</div>`;
}
async function mountMap(){
  const el=$('#map');if(!el)return;
  try{
    if(!mapPromise)mapPromise=fetch(assets+'streets.json').then(r=>r.json()).then(data=>{
      window.MAPDATA=data;return import('./city.js');
    });
    await mapPromise;
    if(el!==$('#map'))return;
    const stops=plan.stops.map(({place,minute})=>({place,name:T(place),ll:places[place].slice(0,2),t:timeOf(minute),
      dx:place==='museum'?-10:place==='lake'?10:0,hang:place==='clock'||place==='lake'||(place==='banov'&&plan.stops.some(s=>s.place==='li'))}));
    city=window.CityMap.make(el,{lang:['s','e','d','e','h'][lang],stops,wants:[],onStop:i=>showStop(stops[i].place)});
    city.map.on('resize',()=>city?.fit());
  }catch(e){mapPromise=null;el.textContent=T('network');console.error(e)}
}
function showStop(place){
  const [,,img,address,desc,url]=places[place];
  const isFact=book.facts[desc],index=plan.stops.findIndex(x=>x.place===place);
  const items=along([{place,minute:index<0?0:plan.stops[index].minute}]);
  panel(T(place),`${picture(img)}
    <p>${isFact?esc(isFact.texts[lang][1]):T(desc)}</p>
    ${url?`<p class="tiny">${link(url,T('source')+' · '+new URL(url).hostname)}</p>`:''}
    ${place==='banov'?tour23():''}
    <div class="address">${address}</div><div class="btns">
    ${city&&index>=0?btn('focus:'+index,T('street')):''}
    ${place==='museum'?primary('findGuide',bi('guide')+T('guideIn',T(desired()))):''}
    ${items.map(x=>btn('localItem:'+place+':'+x.kind,bi(x.icon)+T(x.title))).join('')}
    ${btn('go:people',T('peopleLine'))}${btn('go:local',T('around'))}</div>${credits()}`,'stop');
}
function tour23(){
  return `<div class="tour"><img src="${assets}bag.svg" alt="${T('illustration')}"><p class="tiny">${T('illustration')} · 23</p>
  <b>${T('play23')}</b><audio controls preload="none" src="${assets}bag-zh.mp3"></audio></div>`;
}
function editor(){
  panel(T('planEdit'),`<form id="editForm">
    <div class="quick">${chip('preset:1',T('preset1'))}${chip('preset:2',T('preset2'))}</div>
    ${pick('day',[[0,T('today')],[1,T('nextDay')]],edit.day,T('timeLabel'))}
    ${edit.stops.map(({place,minute},i)=>`<div class="editRow">${pick('stop'+i,options(Object.keys(places).slice(0,7)),place,T('stop',i+1))}
      <input type="time" aria-label="${T('timeLabel')}" name="time${i}" value="${timeOf(minute)}" required>${edit.stops.length>2?btn('del:'+i,'×','tool'):''}</div>`).join('')}
    <div class="btns">${edit.stops.length<5?btn('add','+ '+T('addStop')):''}
    <button class="btn ink">${T('save')}</button></div></form>`,'editor');
}
function readEdit(){
  const f=new FormData($('#editForm'));
  edit={day:Number(f.get('day')),stops:edit.stops.map((_,i)=>{
    const [h,m]=f.get('time'+i).split(':').map(Number);
    return at(f.get('stop'+i),60*h+m);
  })};
}
function commitPlan(value){
  plan=value;put('plan',JSON.stringify(value));
  localFilter='';go('trip','map');
}
function rail(items){
  return `<div class="bh"><div class="bh-city"><ul class="bh-rail">${items.map(x=>`<li><button class="bh-place" data-a="localItem:${x.place}:${x.kind}">
    ${x.img?picture(x.img,''):`<span class="tileArt">${bi(x.icon)}</span>`}<b>${T(x.title)}</b><span>${bi(x.icon)}${T(x.kind+'K')}</span>
    <small>${timeOf(x.minute)} · ${T(x.place)}</small></button></li>`).join('')}</ul></div></div>`;
}
function local(){
  const all=along(plan.stops),items=all.filter(x=>!localFilter||localFilter===x.kind);
  return `<div class="pad"><p class="eyebrow">${day(plan.day)} · ${T('myTrip')}</p><h1>${T('localLife')}</h1>
    <div class="quick">${['',...new Set(all.map(x=>x.kind))].map(k=>chip('category:'+k,k?T(k+'K'):T('all'),k===localFilter)).join('')}</div></div>
    ${rail(items)}${demo?.world()||''}${detour()}<div class="pad bh">
    ${items.map(x=>row('localItem:'+x.place+':'+x.kind,x.icon,T(x.title),timeOf(x.minute)+' · '+T(x.place))).join('')}
    ${btn('coffee',T('coffeeButton'),'btn ink')}${btn('edit',T('planEdit'),'btn txt')}${credits()}</div>`;
}
function row(key,i,title,subtitle){
  return btn(key,`<span class="bh-row__i">${bi(i)}</span><span class="bh-row__b"><span class="bh-row__t">${title}</span>${subtitle}</span>${bi('go')}`,'bh-row');
}
function localDetail(place,kind){
  const x=along([{place,minute:0}]).find(y=>y.kind===kind);
  if(!x)return;
  const term=x.term+(kind==='guide'?' '+T(desired(),'',0):'');
  const guideAction=kind==='guide'?primary('findGuide',T('guideIn',T(desired()))):'';
  panel(T(x.title),`${picture(x.img)}<b>${T(place)} · ${T(x.kind+'K')}</b>
    <div class="btns">${guideAction}${x.card?btn('card:'+x.card,T(x.card+'Card')+' · '+T('card')):btn('stop:'+place,T('more'))}</div>
    <div class="address"><span id="term">${term}</span>${btn('copy',T('copy'),'text')}</div>
    <p class="small">${T('toPartner')}</p>
    <div class="btns"><a class="btn" data-partner href="https://www.meituan.com/" rel="noreferrer noopener" target="_blank">${T('byCity')} ↗</a>
    ${btn('go:local',T('around'))}</div>`,'local');
  count(kind);
}
function count(kind){
  if(user&&info.desk)guest(user,'interest',{kind}).catch(()=>{});
}
function profileForm(intent='people'){
  if(!info.desk)return panel(T('peopleLine'),`<p>${T('guestNo')}</p>${phone()}`);
  const draftProfile=profile()||{region:demo?'DE':'',party:'family',language:desired()};
  panel(T('peopleLine'),`<form id="consentForm" data-intent="${intent}">
    <div class="pair">${pick('region',options(nations),draftProfile.region,T('origin'))}
      ${pick('language',options(ids),draftProfile.language,T('chosenLang'))}</div>
    <div class="pair">${pick('party',options(['family','students','solo','friends','couple']),draftProfile.party,T('chooseParty'))}
    ${pick('target',options(['all','crossN','sameN']),demo?'crossN':'all',T('intro'))}</div>
    <fieldset class="bh"><legend>${T('whatShare')}</legend><div class="choices">
    ${[['timeShare','globe'],['meetKids','family'],['share_guide','guide'],['share_taxi','car'],['share_meal','meal']].map(([v,icon])=>`<label>
     <input type="radio" name="wish" value="${v}" ${v===(intent==='guide'?'share_guide':'timeShare')?'checked':''}>
     <span>${bi(icon)}${T(v)}</span></label>`).join('')}</div></fieldset>
    <p class="small">${T('adult')} · ${T('consentInfo')}</p>
    <label class="tick"><input type="checkbox" required name="ok">${T('consent')}</label>
    <button class="btn ink">${T('joinBtn')}</button></form>`,'consent');
}
function filters(){
  const def=[['sameN','same','region'],['crossN','globe','region'],['family','family','party'],['students','student','party'],['same','guide','spoken']];
  return `<div class="bh-filter">${def.map(([v,i,key])=>`<button type="button" aria-pressed="${filter[key]===v}" data-a="filter:${key}:${v}">${bi(i)}${T(v)}</button>`).join('')}</div>
    <div class="quick">${[['','all'],['kids','meetKids'],['guide','share_guide'],['taxi','share_taxi'],['meal','share_meal'],['coffee','coffee']].map(([v,k])=>chip('filter:kind:'+v,T(k),filter.kind===v)).join('')}</div>`;
}
function people(){
  if(!profile())return `<div class="pad bh">
    <p class="eyebrow">${day(plan.day)} · ${plan.stops.map(s=>T(s.place)).join(' → ')}</p>
    <div class="bh-mate__art">${familyArt().replace('</svg>','</svg>'+chime)}</div>
    <h2>${T('intro')}</h2><p>${T('watch')}</p><div class="btns">
    ${primary('join',T('peopleLine'))}${btn('new',T('doNew'))}${btn('coffee',T('coffeeButton'))}</div></div>`;
  const p=profile();
  const rank=r=>Number(matches(r,plan,now(),p,{match:true}))*8+Number(r.profile.language===p.language)*4+
      Number(r.profile.party===p.party)*2+Number(guide(r.share));
  const list=info.routes.filter(r=>!r.own&&(!demo||demo.actors.offers.has(r.id))&&r.state==='open'&&matches(r,plan,now(),p,filter))
    .sort((a,b)=>rank(b)-rank(a));
  return `<div class="bh"><div class="bh-mates">
    <div class="me"><b>${who(p)}</b>${btn('leave',T('leave'),'text')}</div>
    <div class="pair">${btn('browse',T('allPlans'),filter.match?'btn':'btn ink')}${btn('match',T('matchPlan'),filter.match?'btn ink':'btn')}</div>
    ${filter.match?`<p class="tiny">${T('matching')}</p>`:''}
    ${filters()}
    ${list.length?list.map((r,i)=>offer(r,i===0)).join(''):`<div class="panel"><b>${T('noFit')}</b>${btn('browse',T('allPlans'),'btn txt')}</div>`}
    <div class="btns">${btn('new',bi('plus')+T('doNew'),'bh-btn bh-btn--line')}${btn('coffee',T('coffeeButton'))}</div></div></div>`;
}
function purpose(r){
  if(guide(r.share))return T('guideIn',T(r.profile.language));
  return T('share_'+r.share);
}
function offer(r,featured){
  const tag=`${when(r)} · ${timeOf(r.stops[0].minute)} · ${T('seatsLeft',r.left)}`;
  const action=r.status==='pending'?T('requested'):r.status==='accepted'?T('joined'):T('goMap');
  const main=r.stops.map(s=>T(s.place)).join(' → ');
  if(!featured||r.profile.party!=='family')return row('offer:'+r.id,icons[r.share],purpose(r),who(r.profile)+'<br>'+tag+'<br>'+main+(r.status?' · '+action:''));
  return `<article class="bh-mate"><div class="bh-mate__art">${familyArt().replace('</svg>','</svg>'+(r.share==='familyGuide'?chime:bi(icons[r.share])))}</div>
    <div class="bh-mate__body"><p class="bh-mate__from"><span>${T(profile().region||'mine')} × ${T(r.profile.region||'family')}</span>
    <span>${T('family')} · ${T(r.profile.language)}</span></p>
    <h3 class="bh-t">${r.share==='familyGuide'?T('chimes'):purpose(r)}</h3>
    ${r.share==='familyGuide'?`<div class="bh-facts"><span>${bi('guide')}${purpose(r)}</span></div>`:''}
    <p class="small">${main}</p><b class="small">${tag}</b>
    ${btn('offer:'+r.id,action+' →','bh-btn')}</div></article>`;
}

function showOffer(id){
  const r=info.routes.find(r=>r.id===id);
  if(!r)return toast(T('closed'));
  const min=guardian(r.share)?2:1;
  let form='';
  if(!r.own){
    if(r.status==='accepted'||r.status==='pending')form=btn('sub:mine',T(r.status==='accepted'?'joined':'requested'));
    else if(r.status==='declined')form=T('declined');
    else if(r.left<min)form=T('full');
    else if(guardian(r.share)&&profile()?.party!=='family')form=T('family_only');
    else if(guide(r.share)&&profile()?.language!==r.profile.language)form=T('sameLang');
    else form=`<form id="applyForm" data-id="${r.id}">${counter('people',min,r.left,Math.min(profile()?.party==='family'?2:min,r.left),T('howmany'))}
      <button class="btn ink">${T('apply')}</button></form>`;
  }
  panel(purpose(r),`<div class="eyebrow">${who(r.profile)}</div><b>${when(r)} · ${T('seatsLeft',r.left)}</b>
    ${stopRows(r.stops)}${guardian(r.share)?`<h3>${r.share==='kids'?T('soloLabel'):T('chimes')}</h3><p class="small">${T('watch')}</p>`:''}
    ${r.share==='kids'?kidActivity(r):''}${form}<p class="tiny">${T('notBooked')}</p>
    ${r.kind!=='coffee'?btn('copyPlan:'+id,T('setPlan')):''}`,'offer');
}
function publishForm(coffee=false){
  if(!profile())return profileForm(coffee?'coffee':'new');
  const child=profile().party==='family',museum=plan.stops.some(s=>s.place==='museum');
  const shares=[...(child&&museum?['familyGuide']:[]),...(child?['kids']:[]),'guide','taxi','meal','walk'];
  const share=shares.includes(filter.kind)?filter.kind:shares[0];
  panel(T(coffee?'coffeeButton':'doNew'),`<form id="postForm" data-kind="${coffee?'coffee':'walk'}">
    <p class="eyebrow">${who(profile())}</p>
    ${coffee?`<div class="pair">${pick('day',[[0,T('today')],[1,T('nextDay')]],plan.day,T('coffee'))}
      <label class="pick">${T('timeLabel')}<input type="time" name="time" value="09:30" required></label></div>
      <p>${T('coffeeTitle')} · ${T('coffeeWhen')}</p>`:
    `<div class="miniPlan">${day(plan.day)} · ${plan.stops.map(s=>timeOf(s.minute)+' '+T(s.place)).join(' → ')}</div>
    ${btn('edit',T('planEdit'),'text')}
    ${pick('share',shares.map(k=>[k,k==='kids'?T('meetKids'):T('share_'+k)]),share,T('whatShare'))}`}
    ${counter('seats',1,8,child?4:2,T('capacity'))}
    ${child?`<p class="small">${T('adult')}</p>`:''}
    <p class="tiny">${T('notBooked')}</p><button class="btn ink">${T('publishNow')}</button></form>`);
}
function mine(){
  return `<div class="pad"><div class="pair">${primary('new',T('newPlan'))}${btn('coffee',T('coffeeButton'))}</div>
    ${my().length?my().sort((a,b)=>(statusOrder[a.status]??0)-(statusOrder[b.status]??0)).map(mineItem).join(''):`<p class="panel">${T('quiet')}</p>`}
    ${btn('go:people',T('peopleLine'),'btn txt')}</div>`;
}
function playStop(r){
  return r.stops.find(s=>s.place==='museum')||r.stops.find(s=>s.place!=='banov')||r.stops[0];
}
function kidActivity(r){
  const meeting=playStop(r);
  return `<div class="miniActivity"><strong>${timeOf(meeting.minute)} · ${T(meeting.place)}</strong>
    <p>${T('shortGame')}</p><p>${T(meeting.place==='museum'?'aboutMuseum':'pairGame')}</p></div>`;
}
function icebreaker(r){
  const other=r.own?r.requests.find(a=>a.status==='accepted')?.profile:r.profile;
  const chosen=[...new Set([lang,ids.indexOf(profile()?.language),ids.indexOf(other?.language),0])].filter(i=>i>=0);
  panel(T('friendsTask'),`${kidActivity(r)}${chosen.map(i=>`<article class="fact"><span class="eyebrow">${names[i]}</span><h3>${T('firstHi','',i)}</h3></article>`).join('')}<p class="tiny">${T('adult')}</p>`);
}
function mineItem(r){
  const active=['pending','accepted'].includes(r.status);
  const card={guide:'guide',familyGuide:'guide',taxi:'ride',meal:'meal',coffee:'coffee'}[r.share];
  const title=r.own?T('host'):T(({accepted:'joined',pending:'requested'})[r.status]||r.status);
  const applicants=r.requests.map(a=>`<div class="personRequest"><p>${who(a.profile)} · ${T('people',a.people)}</p>
    ${a.status==='pending'?`<div class="pair">${primary('accept:'+r.id+':'+a.id,T('confirmAct'))}${btn('decline:'+r.id+':'+a.id,T('decline'))}</div>`:T('joined')}</div>`).join('');
  return `<article class="panel group"><p class="eyebrow">${title} · ${when(r)} · ${T('seatsLeft',r.left)}</p>
    <h3>${purpose(r)}</h3><p class="small">${who(r.profile)}</p><p>${r.stops.map(s=>timeOf(s.minute)+' '+T(s.place)).join(' → ')}</p>
    ${r.share==='kids'?kidActivity(r):''}${guardian(r.share)?`<p class="tiny">${T('adult')}</p>`:''}
    ${applicants}${r.meet?`<div class="agreement"><div class="code">${r.meet}</div>${T(r.share==='kids'?'activityGate':'meetFirst')}</div>`:''}
    ${r.state!=='open'?`<p>${T(r.state)}</p>`:''}
    ${r.meet&&guardian(r.share)?btn('friends:'+r.id,bi('family')+T('friendsTask')):''}
    ${r.meet&&card?primary('card:'+card+':'+r.profile.language,T(card+'Card')+' · '+T('card')):''}
    ${r.meet&&guide(r.share)?btn('localItem:museum:guide',T('cityGuide')):''}
    ${r.meet?`<p class="tiny">${T('notBooked')}</p>`:''}
    ${demo?.offerControls(r)||''}
    ${r.kind==='walk'?btn('copyPlan:'+r.id,T('setPlan'),'btn txt'):''}
    ${r.state!=='started'&&(active||r.own)?btn('end:'+r.id,T(r.own?'closePlan':'withdraw'),'btn txt'):''}
    </article>`;
}
const cardsList=['guide','ride','meal','diet','taxi','coffee','noodle','gift'];
function card(key,code=desired()){
  const index=lang||1;
  const request=i=>esc(T(key+'Ask',T(code,'',i),i));
  panel(T(key+'Card'),`${key==='guide'?pick('guideLang',options(ids),code,T('gLang')):''}
    <div class="showCN">${request(0)}</div><p class="say">${request(index)}</p>
    <div class="btns">${btn('go:local',T('localLife'))}${btn('go:people',T('peopleLine'))}</div>`,'card');
}
function fact(k){
  const item=book.facts[k], [name,url]=book.sources[item.source];
  const source=url?link(url,(lang===0||lang===4)?esc(name):new URL(url).hostname):T(item.source+'Source');
  const kind=({coffee:'coffee',address:'taxi',museum:'guide',noodles:'noodle',gift:'gift',diet:'diet',taxi:'taxi'})[k];
  return `<article class="fact"><p>${esc(item.texts[lang][1])}</p><p class="tiny">${T('source')} · ${source}</p>
    ${kind?btn('card:'+kind,T(kind+'Card'),'text'):''}
    ${['travel','museum'].includes(k)?btn('go:people',T('peopleLine'),'text'):''}
    ${['front','arrival','departure','bill','wake'].includes(k)?phone():''}</article>`;
}
function faq(){
  const groups=['stay','meal','facility','transport','near','story','together'];
  return `<div class="quick">${groups.map(k=>chip('group:'+k,T(k),faqGroup===k)).join('')}</div>
    ${Object.entries(book.facts).filter(([,f])=>f.group===faqGroup).map(([k,f])=>`<details class="question"><summary>${esc(f.texts[lang][0])}${ic('ch')}</summary>${fact(k)}</details>`).join('')}
    <div class="btns">${btn('go:cards',T('cards'))}${btn('service',T('team'))}</div>${credits()}`;
}
function showQuestions(group){
  faqGroup=group;
  if(tab!=='home')go('home');
  const body=$('#hotelQuestions'), toggle=$('[data-a="faq"]');
  toggle.setAttribute('aria-expanded',String(!!group));
  body.hidden=!group;
  body.innerHTML=group?faq():'';
  if(group) {
    toggle.scrollIntoView({block:'start'});
    body.querySelector('[aria-pressed="true"]').focus({preventScroll:true});
  } else {
    $('.view').scrollTop=0;
    toggle.focus({preventScroll:true});
  }
}
function cards(){
  return `<div class="pad"><h1>${T('cards')}</h1>
    <div class="btns">${cardsList.map(k=>btn('card:'+k,T(k+'Card'))).join('')}</div>
    ${btn('faq',T('faq'),'btn txt')}${credits()}</div>`;
}
function story(){
  return `<div class="pad"><h1>${T('old')}</h1><div class="thenNow">${picture('then')}${picture('balcony')}</div>
    ${fact('built')}${tour23()}${fact('brick')}${picture('lanling')}${fact('opening')}
    ${btn('go:trip',T('homeDay'))}${credits()}</div>`;
}
async function ask(text,forced){
  if(!text&&!forced)return showQuestions('stay');
  $('#q').value='';
  if(!forced&&sensitive(text))return panel(T('askTitle'),`<p>${T('blocked')}</p>${phone()}`);
  // The hours modifier is meaningful only with its breakfast topic.
  const topics=forced==='hours'?['breakfast','hours']:forced?[forced]:topicIds(text,book.topics);
  if(!forced&&/旅伴|结伴|伴遊|同行|拼车|拼車|小朋友|拼讲解|拼講解|夾導賞|同路|playmate|travel together|mitreis|spielkamerad|동행/i.test(text))return go('trip','people');
  if(!forced&&/找人|服务员|搵人|職員|waiter|kellner|직원/i.test(text))return showService();
  panel(T('askTitle'),T('working'),'asking');
  const turn=openPanel;
  let result;
  try{result=await api('ask',{lang:ids[lang],topics:topics.length?topics:['unknown']})}
  catch{result={ids:localPick(topics),source:'fallback'}}
  if(turn!==openPanel)return;
  panel(T('askTitle'),`<div class="quote">${esc(forced?book.facts[forced].texts[lang][0]:text)}</div>
    ${result.ids.length?result.ids.map(fact).join(''):`<p>${T('sorry')}</p>`}
    ${result.ids.length&&result.source!=='model'?`<p class="tiny">${T('offline')}</p>`:''}
    ${!result.ids.some(k=>['front','arrival','departure','bill','wake'].includes(k))?phone():''}
    ${btn('service',T('team'),'btn txt')}`);
  if(demo)await demo.getReport();
}

function panel(title,body,kind='detail'){
  close();$('.toast')?.remove();
  openPanel={kind,previous:document.activeElement};
  $('.phone').insertAdjacentHTML('beforeend',`<div class="scrim" data-a="close"></div>
    <section class="sheet up" role="dialog" aria-label="${esc(title)}">
    <div class="bar"><h2>${title}</h2><button class="x" data-a="close" aria-label="${T('close')}">${ic('x')}</button></div>
    <div id="sheetBody"></div></section>`);
  refreshSheet(body);$('.sheet .x').focus({preventScroll:true});
}
function refreshSheet(body){
  const old=$('.sheet').scrollTop;
  paint($('#sheetBody'),body);
  $('.sheet').scrollTop=old;
}
function close(){
  $('.scrim')?.remove();$('.sheet')?.remove();openPanel?.previous?.focus({preventScroll:true});openPanel=null;
}
function showService(){panel(T('team'),service(),'service')}
function render(reset=false){
  const v=$('.view'),y=v.scrollTop;
  if(city){city.map.remove();city=null}
  v.innerHTML=({home,trip,local,cards,story})[tab]()+'<div class="end"></div>';
  v.scrollTop=reset?0:y;
  dock();demo?.side();
  if($('#map'))mountMap();
}
function go(target,section='map'){
  close();$('.toast')?.remove();tab=target;sub=section;render(true);
}
function changed(result){
  const before=info;
  info=result;stale=false;lastRefresh=Date.now();
  const different=JSON.stringify(before.routes)!==JSON.stringify(info.routes)||JSON.stringify(before.profile)!==JSON.stringify(info.profile);
  if(different&&tab==='trip'&&sub!=='map')render(false);
  else dock();
  if(openPanel?.kind==='service')refreshSheet(service());
  demo?.side();
}
let lastPulse=0,lastReport=0;
async function sync(force=false){
  if(busy||synching||(!force&&document.hidden))return;
  const seq=rev;
  synching=true;
  try{
    if(demo&&Date.now()-lastPulse>5300){
      if(info.expires&&info.expires*1000<Date.now()+1000)user=await demo.keepUser();
      else await demo.pulse();
      lastPulse=Date.now();
    }
    let value=user?await guest(user):await staffInfo();
    if(seq!==rev)return;
    if(user&&!value.desk){
      // A timed-out social visit must not strand someone who needs help.
      info=value;
      value=await staffInfo();
    }
    if(seq===rev)changed(value);
    if(demo&&Date.now()-lastReport>3600){await demo.getReport();lastReport=Date.now()}
  }catch(e){
    if(seq!==rev)return;
    if(e.message==='expired'){user='';put('access','');info={desk:'',team:[],routes:[]};lastRefresh=0;render()}
    if(Date.now()-lastRefresh>6500){stale=true;dock();if(openPanel?.kind==='service')refreshSheet(service())}
  }finally{synching=false}
}
async function act(action,data={},after){
  const assist=!info.desk&&['ring','cancel'].includes(action);
  if(!assist&&!user)return showService();
  if(busy)return;
  busy=true;rev++;
  try{
    const result=assist?await staffInfo(action):await guest(user,action,data);
    changed(result);
    if(after)after(result);
    if(demo){
      if(['apply','withdraw','close','accept','decline'].includes(action))await demo.pulse();
      await demo.getReport();
    }
  } finally {busy=false}
}
function runSafely(fn){
  return async e=>{
    try{await fn(e)}
    catch(err){
      const k=err.message==='language'?'sameLang':err.message;
      toast(T(k)===k?T('network'):T(k));
      if(!['expired','noStaff','alreadyCalled','duplicate','closed','updated','full','family_only','sameLang','noFit','schedule','opt_in','limit','bad_request','network'].includes(k))console.error(err);
      await sync(true);
    }
  };
}

document.addEventListener('submit',runSafely(async e=>{
  e.preventDefault();
  const f=new FormData(e.target);
  if(e.target.id==='calc')return;
  if(e.target.id==='askForm')return ask($('#q').value.trim());
  if(e.target.id==='editForm'){
    readEdit();
    if(new Set(edit.stops.map(x=>x.place)).size!==edit.stops.length)return toast(T('unique'));
    if(edit.stops.some((s,i)=>!Number.isFinite(s.minute)||i&&s.minute<=edit.stops[i-1].minute))return toast(T('schedule'));
    return commitPlan(edit);
  }
  if(e.target.id==='consentForm'){
    const intent=e.target.dataset.intent;
    const party=f.get('party'),region=f.get('region'),language=f.get('language'),target=f.get('target');
    if(f.get('wish')==='meetKids'&&party!=='family')return toast(T('family_only'));
    const choice=({meetKids:'kids',share_guide:'guide',share_taxi:'taxi',share_meal:'meal'})[f.get('wish')]||'';
    return act('join',{party,region,language,consent:f.has('ok')},()=>{
      filter={region:region&&target!=='all'?target:'',party:party==='family'||party==='students'?party:'',kind:choice,match:false,spoken:choice==='guide'?'same':''};
      go('trip','people');
      if(intent==='new'||intent==='coffee')publishForm(intent==='coffee');
    });
  }
  if(e.target.id==='applyForm'){
    return act('apply',{id:Number(e.target.dataset.id),people:Number(f.get('people'))},()=>{demo?.select('family');go('trip','mine')});
  }
  if(e.target.id==='postForm'){
    const kind=e.target.dataset.kind,coffee=kind==='coffee',seats=Number(f.get('seats'));
    let stops=plan.stops,share=f.get('share'),day=plan.day;
    if(coffee){
      const [h,m]=f.get('time').split(':').map(Number);
      stops=[at('banov',h*60+m)];share='coffee';day=Number(f.get('day'));
    }
    if(guardian(share)&&seats<2)return toast(T('family_only'));
    if(share==='kids'){
      const target=playStop({stops});
      const start=stops.find(s=>s.place==='banov'&&s.minute<target.minute);
      stops=start?[start,target]:stops.slice(0,2);
    }
    return act('publish',{kind,share,seats,day,stops},()=>go('trip','mine'));
  }
}));
document.addEventListener('change',e=>{
  if(e.target.name==='guideLang')card('guide',e.target.value);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
document.addEventListener('click',runSafely(async e=>{
  if(e.target.closest('[data-partner]'))return count('partner');
  const trigger=e.target.closest('[data-a]');if(!trigger)return;
  e.preventDefault();
  const [a,x,y,z]=trigger.dataset.a.split(':');
  if(a==='close')return close();
  if(a==='go'){
    if(x==='home')faqGroup='';
    if(x!=='people')return go(x);
    go('trip','people');
    if(!profile())profileForm();
    return;
  }
  if(a==='sub')return go('trip',x);
  if(a==='theme'){
    put('theme',get('theme')==='dark'?'light':'dark');top();city?.theme();return;
  }
  if(a==='langs')return panel(T('language'),`<div class="btns">${names.map((n,i)=>btn('lang:'+i,n,i===lang?'btn ink':'btn')).join('')}</div>`);
  if(a==='lang'){
    lang=Number(x);put('lang',ids[lang]);close();
    const url=new URL(location.href);url.searchParams.set('lang',ids[lang]);history.replaceState(null,'',url);
    top();render();return;
  }
  if(a==='faq')return showQuestions(tab==='home'&&faqGroup?'':'stay');
  if(a==='group')return showQuestions(x);
  if(a==='answer')return ask('',x);
  if(a==='card')return card(x,y);
  if(a==='friends')return icebreaker(info.routes.find(r=>r.id===+x));
  if(a==='detour')return addDetour(Number(x),y);
  if(a==='edit'){edit=JSON.parse(JSON.stringify(plan));return editor()}
  if(a==='preset'){edit.stops=x==='1'?riverTrip():towerTrip();return editor()}
  if(a==='del'){readEdit();edit.stops.splice(+x,1);return editor()}
  if(a==='add'){
    readEdit();
    const place=Object.keys(places).slice(0,7).find(k=>!edit.stops.some(s=>s.place===k));
    edit.stops.push(at(place,Math.min(1439,edit.stops.at(-1).minute+75)));return editor();
  }
  if(a==='stop')return showStop(x);
  if(a==='focus'){close();$('#map')?.scrollIntoView({block:'center'});return city?.focus(+x)}
  if(a==='fit'){city?.fit();return}
  if(a==='zoom'){x==='in'?city?.map.zoomIn():city?.map.zoomOut();return}
  if(a==='category'){localFilter=x;return go('local')}
  if(a==='localItem')return localDetail(x,y);
  if(a==='copy'){
    const source=$('#term');
    try{await navigator.clipboard.writeText(source.textContent);toast(T('copyOk'))}
    catch{const selection=window.getSelection();selection.selectAllChildren(source)}
    return;
  }
  if(a==='join')return profileForm();
  if(a==='leave')return panel(T('leave'),`<p>${T('leaveCheck')}</p>${primary('leaveYes',T('confirmAct'))}`);
  if(a==='leaveYes')return act('leave',{},()=>{filter={region:'',party:'',kind:'',match:false,spoken:false};go('trip','people')});
  if(a==='offer')return showOffer(+x);
  if(a==='coffee'||a==='new')return publishForm(a==='coffee');
  if(a==='findGuide'){
    go('trip','people');
    if(!profile())return profileForm('guide');
    filter={kind:'guide',spoken:'same',region:'',party:'',match:false};return render(true);
  }
  if(a==='filter'){
    filter[x]=filter[x]===y?'':y;
    if(y==='coffee')filter.match=false;
    return render(false);
  }
  if(a==='match'||a==='browse'){
    filter=a==='match'?{...filter,match:true,kind:filter.kind==='coffee'?'':filter.kind}:{party:'',region:'',kind:'',spoken:'',match:false};return render(true);
  }
  if(a==='copyPlan'){
    const r=info.routes.find(item=>item.id===+x);
    if(!r)return toast(T('closed'));
    return commitPlan({stops:r.stops,day:dayIndex(r.departure)-dayIndex(now())});
  }
  if(a==='accept'||a==='decline')return act(a,{id:+x,application:+y},()=>go('trip','mine'));
  if(a==='end'){
    const r=info.routes.find(o=>o.id===+x);
    return panel(T(r.own?'closePlan':'withdraw'),`<p>${r.own?T('confirmClose'):purpose(r)}</p>${primary((r.own?'closePlan':'withdraw')+':'+x,T('confirmAct'))}`);
  }
  if(a==='closePlan'||a==='withdraw')return act(a==='closePlan'?'close':'withdraw',{id:+x},()=>go('trip','mine'));
  if(a==='service')return showService();
  if(a==='retry')return sync(true);
  if(a==='seat'){
    if(busy||info.desk||inCall()||(x&&!seats.has(x)))return;
    busy=true;rev++;
    const before=seat;
    seat=x;
    try{
      const value=await staffInfo();
      history.replaceState({...history.state,serviceSeat:seat},'');
      changed(value);
    }catch(e){seat=before;throw e}
    finally{busy=false}
    return;
  }
  if(a==='ring'||a==='cancel'){
    if(!place()||(a==='ring'&&(!homeCrew().length||inCall())))return showService();
    demo?.select('staff');
    return act(a,{ticket:info.call?.ticket||0,reason:'service'},showService);
  }
  if(demo)await demo.action(a,x,y,z);
}));
async function init(){
  book=await api('book');
  // The reusable lobby page never picks up a previous table in this tab.
  const lobby=location.pathname===siteRoot+'guest'||location.pathname===siteRoot+'guest/';
  const pass=lobby?null:new URLSearchParams(location.hash.slice(1)).get('pass');
  if(pass){
    history.replaceState(null,'',location.pathname+location.search);
    put('access','');
    try{put('access',(await visit(pass)).access)}
    catch{problem='invalid_qr'}
  }
  user=lobby?'':get('access');
  if(location.pathname==='/'&&book.rehearsal&&params.get('demo')==='1'&&!pass){
    const {mount}=await import('./rehearsal.js');
    demo=mount({
      $,T,btn,primary,link,bi,picture,crewArt,paint,panel,refreshSheet,changed,go,where,inCall,homeCrew,
      get info(){return info}, get openPanel(){return openPanel},
      get busy(){return busy}, get user(){return user}
    });
    user=await demo.keepUser();lastPulse=Date.now();
  }
  if(user){
    try{info=await guest(user);lastRefresh=Date.now()}
    catch(e){if(e.message!=='expired')throw e;put('access','');user='';problem='expired'}
  }
  if(demo)await demo.getReport();
  document.body.classList.toggle('rehearsal',!!demo);
  top();render(true);
  if(!info.desk)sync(true);
  if(problem)toast(T(problem));
  new ResizeObserver(measure).observe($('.dock'));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync(true)});
  setInterval(sync,2000);
}
init().catch(e=>{
  console.error(e);
  $('.view').innerHTML=`<div class="pad"><h2>${T('network')}</h2><a class="btn" href="${esc(location.pathname+location.search)}">${T('retry')}</a></div>`;
});
