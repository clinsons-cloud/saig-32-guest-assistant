"use strict";
const $=s=>document.querySelector(s);
const {icon,scene,portrait,mark}=Art;
const names=['简体中文','English','Deutsch','한국어','粵語'], locales=['zh-CN','en','de','ko','yue-HK'];
const ids=['zh','en','de','ko','yue'],shorts=['简中','EN','DE','한국어','粵語'];
const nav=['home','faq','travel','near','help'];
const phone='+862759325588';
function read(k,tab=false){try{return (tab?sessionStorage:localStorage).getItem('banov32.'+k)||''}catch{return ''}}
function storePref(k,v,tab=false){try{(tab?sessionStorage:localStorage).setItem('banov32.'+k,v)}catch{}}
function systemLang(lang){
  const code=(lang||'').toLowerCase().replace('_','-');
  if(/^(yue|zh-(?:hant-)?(?:hk|mo))/.test(code))return 4;
  if(code.startsWith('zh'))return 0;
  if(code.startsWith('de'))return 2;
  if(code.startsWith('ko'))return 3;
  return 1;
}
let lang=ids.indexOf(read('lang'));if(lang<0)lang=systemLang(navigator.language);
const languageHint=new URLSearchParams(location.search).get('lang');
if(ids.includes(languageHint))lang=ids.indexOf(languageHint);
const scheme=window.matchMedia('(prefers-color-scheme:dark)');
let dark=read('theme')?read('theme')==='dark':scheme.matches;
const tr=(key,v='',i=lang)=>(words[key]?.[i]||key).replace('{n}',String(v));
const safe=s=>String(s).replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
const drawing=k=>scene(k,dark);
const el=(key,body,cls='')=>'<button type="button" class="'+cls+'" data-act="'+key+'">'+body+'</button>';
const heading=(key,above='')=>'<div class="page-title">'+(above?'<span class="overline">'+above+'</span>':'')+'<h1>'+tr(key)+'</h1></div>';
const line=(attr,body,tail=icon('next',18))=>'<button class="line" type="button" '+attr+'><span>'+body+'</span>'+tail+'</button>';
const put=s=>$('#view').innerHTML=s;
const hint=s=>'<p class="muted">'+s+'</p>';
const helpNumber=()=>'<a class="action outlined phoneLink" href="tel:'+phone+'">'+icon('phone',18)+tr('reception')+'</a><div class="tiny">'+tr('phoneNote')+' · +86 27 5932 5588</div>';
const callActive=()=>['pending','seen','accepted'].includes(state.call?.state);
const helpButton=()=>el('call',icon('help',20)+tr(callActive()?'viewCall':'callNow'),'action');
let view='home', book, chats=[], currentGroup='meal', showCards=false, travelMode='all';
let state={desk:'',profile:null,routes:[],online:0,call:null,now:0}, stamp=0;
let visit=read('visit',true), inflight=0,busy=false,unreachable=false,toastClock;
let homeWarning='', serviceReason='service', openSheet='', openId='', offset=0;
const currentTime=()=>Math.floor((Date.now()+offset)/1000);
const minutes=()=>Math.floor((currentTime()+8*3600)%86400/60);
function toast(txt){
  clearTimeout(toastClock);$('#toast').textContent=txt;$('#toast').hidden=false;
  toastClock=setTimeout(()=>$('#toast').hidden=true,3500);
}
function sheet(name,html,id=''){
  openSheet=name;openId=id;
  $('#sheetBody').innerHTML='<div class="sheet-grip"></div>'+el('close',icon('close',20),'close-sheet')+html;
  $('#sheetBody .close-sheet').setAttribute('aria-label',tr('close'));
  if(!$('#sheet').open)$('#sheet').showModal();
  $('#sheet').scrollTop=0;
}
function closeSheet(){
  if($('#sheet').open)$('#sheet').close();
  openSheet='';openId='';
}
async function api(path,data=null,token=''){
  const options={cache:'no-store',referrerPolicy:'no-referrer'};
  if(data){
    options.method='POST';
    options.headers={'Content-Type':'application/json'};
    if(token)options.headers['X-Visit']=token;
    options.body=JSON.stringify(data);
  }
  const signal=new AbortController();options.signal=signal.signal;
  const timer=setTimeout(()=>signal.abort(),path==='/api/ask'?9900:5000);
  try{
    const response=await fetch(path,options);
    const result=await response.json();
    if(!response.ok)throw new Error(result.error||'network');
    return result;
  }finally{clearTimeout(timer)}
}
function errorText(err){return tr(words[err.message]?err.message:'network')}
function header(){
  document.documentElement.lang=locales[lang];
  document.documentElement.dataset.theme=dark?'dark':'light';
  document.title='BANOV · '+tr(view==='chat'?'askTitle':view);
  $('#head').innerHTML='<button class="brand" data-go="home" aria-label="'+tr('home')+'">'+mark+'<span>BANOV<small>W U H A N</small></span></button>'+
    '<div class="tools">'+(state.desk?el('seat',icon('qr',15)+state.desk,'deskBadge'):el('seat',icon('qr',20),'round'))+
    el('theme',icon(dark?'light':'dark',20),'round')+el('language',icon('lang',17)+shorts[lang],'region')+'</div>';
  $('#head [data-act=seat]').setAttribute('aria-label',state.desk?tr('table',state.desk):tr('untagged'));
  $('#head [data-act=theme]').setAttribute('aria-label',tr('theme'));
  $('#head [data-act=language]').setAttribute('aria-label',tr('language'));
}
function dock(){
  $('#tasks').innerHTML=nav.map(k=>'<button data-go="'+k+'" class="'+(view===k?'selected':'')+'" '+(view===k?'aria-current="page"':'')+'><span class="icon">'+icon(k==='faq'?'book':k)+
     ((k==='help'&&callActive())||(k==='travel'&&state.routes.some(r=>r.requests.some(a=>a.status==='pending')))?'<b class="dot"></b>':'')+'</span><span>'+tr(k)+'</span></button>').join('');
  $('#person').innerHTML=portrait;$('#person').setAttribute('aria-label',tr('askTitle'));
  $('#prompt').placeholder=tr('ask');$('#prompt').setAttribute('aria-label',tr('ask'));
  $('#send').innerHTML=icon('send',21);$('#send').setAttribute('aria-label',tr('send'));
}
function home(){
  const story=[['travel','travel','socialSub'],['banov','old','oldSub'],['li','near','nearSub']];
  const now=new Date((currentTime()+28800)*1000), weekend=[0,6].includes(now.getUTCDay());
  const hours=weekend?'07:00 – 10:30':'07:00 – 10:00';
  put((homeWarning?'<p class="warning">'+homeWarning+'</p>':'')+
    '<button data-act="dining" class="panorama">'+drawing('dining')+
    '<span class="panolabel"><span class="overline">'+tr('floor')+(state.desk?' · '+tr('table',state.desk):'')+'</span><strong>'+tr('food')+'</strong><small>'+tr('breakfastLabel')+' · '+hours+'</small></span><span class="go">'+icon('arrow',21)+'</span></button>'+
    '<div class="walkway"><svg class="trail" viewBox="0 0 340 349" preserveAspectRatio="none" aria-hidden="true"><path d="M78 18 Q227 39 258 167 T78 311" stroke="currentColor" fill="none" stroke-dasharray="3 6" stroke-width="1.5" stroke-linecap="round"/></svg>'+
    story.map(([art,key,sub],n)=>'<button class="stop stop'+n+'" data-act="'+key+'"><span class="oval">'+drawing(art)+'<span class="seal">'+icon(n===0?'travel':n===1?'book':'near',17)+'</span></span>'+
      '<span class="label"><span class="mini-index">0'+(n+1)+'<i></i></span><strong>'+tr(key)+'</strong><small>'+tr(sub)+'</small></span></button>').join('')+'</div>');
}
function placePic(k){
  const start=tr(k);
  sheet('picture','<div class="picture">'+drawing(k)+'</div><h2>'+start+'</h2><p class="muted">'+tr("picture")+' · '+tr(k,'',0)+'</p>',k);
}
function service(){
  const c=state.call;
  const seat=state.desk;
  const status=!c?'idle':c.station==='waiting'&&c.state==='pending'?'waiting':c.state;
  put(heading('help',tr('floor')+(seat?' · '+tr('table',seat):''))+
    '<section class="helpCard"><span class="bigBadge">'+icon(seat?'help':'qr',37)+'</span>'+
    '<h2 role="status">'+tr(seat?status:'scan')+'</h2>'+
    (!seat?hint(tr('scanHint')):((c?.ticket?'<p class="ticket">#'+c.ticket+(c.station!=='waiting'?' · '+tr(c.station):'')+'</p>':'')+
      (c?.handoff&&callActive()&&c.station!=='waiting'?hint(tr('transfer')):'')+
      (unreachable?'<p class="warning">'+tr('network')+'</p>':hint(state.online?tr('online',state.online):tr('noStaff')))+
      (callActive()?el('cancelCall',tr('stopCall'),'action ghost'):helpButton())))+
    '</section><section class="callOptions">'+helpNumber()+hint(tr('orderHint'))+'</section>');
}
function showLanguages(){
  sheet('language','<h2>'+tr('language')+'</h2><div class="rows">'+names.map((name,i)=>line('data-lang="'+i+'" lang="'+locales[i]+'"',name,i===lang?icon('check'):'')).join('')+'</div>');
}
function redraw(){
  header();dock();
  ({home,faq,travel,near,help:service,chat,old})[view]();
}
function go(page){
  closeSheet();view=page;redraw();
  $('#view').scrollTop=0;
}
function updateStatus(next,check=false){
  const prev=state;
  state=next;stamp=Date.now();
  if(next.now)offset=next.now*1000-Date.now();
  const callChange=JSON.stringify(prev.call)!==JSON.stringify(state.call);
  const routeChange=JSON.stringify([prev.routes,prev.profile])!==JSON.stringify([state.routes,state.profile]);
  if(prev.desk!==state.desk){
    if(openSheet==='post'||openSheet==='consent'||openSheet==='apply')closeSheet();
    redraw();return;
  }
  if(routeChange||callChange)dock();
  if(view==='help'&&(callChange||prev.online!==state.online||!check))service();
  if(view==='travel'&&(routeChange||!check))travel();
  if(view==='chat'&&callChange)chat();
  if(check&&callChange&&view!=='help'&&state.call?.state)toast(tr(state.call.state));
  if(check&&routeChange&&view==='travel'&&state.routes.some(x=>x.status==='accepted'&&!prev.routes.some(y=>y.id===x.id&&y.status==='accepted')))toast(tr('joined'));
  if(check&&routeChange&&view!=='travel'&&state.routes.some(x=>x.requests.some(r=>r.status==='pending')))toast(tr('applicants'));
}
async function act(data,check=false){
  if(!visit||busy)return false;
  if(!check)busy=true;
  const id=++inflight;
  try{
    const next=await api('/api/guest',data,visit);
    if(id!==inflight)return false;
    const recover=unreachable;
    unreachable=false;
    updateStatus(next,check&&!recover);
    return true;
  }catch(err){
    if(id!==inflight)return false;
    if(err.message==='expired'){
      visit='';storePref('visit','',true);homeWarning=tr('expired');
      updateStatus({desk:'',profile:null,call:null,online:0,routes:[]});
    }
    if(!check)toast(errorText(err));
    if(check||errorText(err)===tr('network')){
      unreachable=true;if(view==='help')service();
    }
    return false;
  }finally{if(!check)busy=false}
}
async function ring(reason='service'){
  if(!state.desk||callActive()){go('help');return}
  if(busy)return;
  const result=await act({action:'ring',ticket:state.call?.ticket||0,reason});
  go('help');if(!result&&unreachable)toast(tr('network'));
}
function setLanguage(i){
  if(lang!==i){lang=i;storePref('lang',ids[i]);homeWarning='';}
  closeSheet();redraw();
}
function setDark(v,persist=true){
  dark=v;if(persist)storePref('theme',v?'dark':'light');
  redraw();
}

async function dispatch(event){
  const btn=event.target.closest('button');
  if(!btn||btn.disabled)return;
  const a=btn.dataset, key=a.act;
  if(a.lang!==undefined)return setLanguage(Number(a.lang));
  if(a.picture)return placePic(a.picture);
  if(a.go){
    if(a.go==='help')return ring();
    if(a.go==='faq'){currentGroup='meal';showCards=false}
    if(a.go==='travel')travelMode='all';
    if(a.go!=='help')serviceReason='service';
    go(a.go);return;
  }
  if(key==='close')return closeSheet();
  if(key==='theme')return setDark(!dark);
  if(key==='language')return showLanguages();
  if(key==='seat'){
    sheet('seat','<h2>'+tr('floor')+'</h2>'+
      (state.desk?'<p class="ticket">'+tr('table',state.desk)+' · '+tr(state.desk==='A08'?'window':'inside')+'</p>':hint(tr('scan')))+hint(tr('scanHint'))+hint(tr('privacy'))+helpNumber());
    return;
  }
  if(key==='dining'){showCards=false;currentGroup='meal';go('faq');return}
  if(['old','travel','near'].includes(key)){go(key);return}
  if(key==='call')return ring(serviceReason);
  if(key==='cancelCall'){
    await act({action:'cancel',ticket:state.call.ticket,reason:'service'});return;
  }
  if(key==='ask'){go('chat');$('#prompt').focus();return}
  if(handleChat(a))return;
  await handleTravel(a,btn);
}
async function begin(){
  const hash=new URLSearchParams(location.hash.slice(1));
  if(hash.has('pass')){
    window.history.replaceState(null,'',location.pathname);
    visit='';storePref('visit','',true);
  }
  header();dock();put('<div class="loader">'+mark+'</div>');
  const mapReady=loadStreets().catch(()=>{streetData=null});
  book=await api('/api/book');
  if(hash.has('pass')){
    try{
      const r=await api('/api/enter',{code:hash.get('pass'),staff:false});
      visit=r.access;storePref('visit',visit,true);
    }catch(err){homeWarning=errorText(err)}
  }
  if(visit)await act({action:'beat'},true);
  await mapReady;
  redraw();
  document.addEventListener('click',dispatch);
  // iOS may resize only the visual viewport when opening the keyboard.
  if(window.visualViewport){
    const adapt=()=>{
      const v=window.visualViewport;
      if(v.scale===1){
        $('#phone').style.height=v.height+'px';
        $('#phone').style.transform='translateY('+Math.max(0,v.offsetTop)+'px)';
      }
    };
    window.visualViewport.addEventListener('resize',adapt);
    window.visualViewport.addEventListener('scroll',adapt);
    adapt();
  }
  $('#sheet').addEventListener('click',e=>{if(e.target===$('#sheet'))closeSheet()});
  $('#sheet').addEventListener('cancel',()=>{openSheet='';openId=''});
  $('#ask').addEventListener('submit',e=>{e.preventDefault();askNow()});
  scheme.addEventListener('change',e=>{if(!read('theme'))setDark(e.matches,false)});
  let checking=false;
  async function refresh(){
    if(checking||!visit||document.hidden||busy)return;
    checking=true;
    try{await act({action:'beat'},true)}finally{checking=false}
  }
  setInterval(()=>{if(Date.now()-stamp>=(view==='travel'||callActive()?1400:11000))refresh()},900);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
}
begin().catch(()=>{put('<section class="helpCard"><p>'+tr('network')+'</p>'+el('retry',tr('retry'),'action')+helpNumber()+'</section>');$('[data-act=retry]').onclick=()=>location.reload()});
