"use strict";
const $=s=>document.querySelector(s);
const {mark,icon}=Art;
const labels={window:'窗边区',inside:'内厅',terrace:'露台支援',lobby:'大堂支援',A08:'窗边双人桌',B03:'内侧四人桌'};
const reasons={service:'到桌服务',breakfast:'早餐咨询',question:'咨询转人工',coffee:'茶咖需求',transport:'出行协助'};
const states={pending:'新呼叫',seen:'已收到',accepted:'已接单',arrived:'已到桌',cancelled:'住客已取消'};
const host=document.body.dataset.role==='host';
const safe=s=>String(s).replace(/[&<>"']/g,a=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[a]));
let night=false;
function theme(){
  document.documentElement.dataset.theme=night?'dark':'light';
  $('#appearance').innerHTML=icon(night?'light':'dark');
}
theme();$('#appearance').onclick=()=>{night=!night;theme()};
$('#opMark').innerHTML=mark;
let badge='',locationName='',active=false,mode='desks',lock=false,last='',latestCards='';
function note(s=''){$('#opNote').textContent=s}
async function request(path,data){
  const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),5500);
  try{
    const req=await fetch('/api/'+path,{method:data?'POST':'GET',headers:data?{'X-Visit':badge,'Content-Type':'application/json'}:{},
      body:data?JSON.stringify(data):undefined,cache:'no-store',signal:ctl.signal});
    const json=await req.json();
    if(!req.ok)throw Error(json.error);
    return json;
  }finally{clearTimeout(timer)}
}
function drawCodes(data){
  const crew=mode==='workers';
  const list=crew?Object.keys(data.codes).filter(n=>!['A08','B03'].includes(n)):['A08','B03'];
  const signature=mode+list.map(k=>data.codes[k].expires+data.codes[k].url).join();
  if(signature===latestCards)return;
  latestCards=signature;
  $('#cards').innerHTML='<p class="muted">'+(crew?'员工仅在本机点按钮打开，再主动上线。重新配对会替换该岗位的旧设备。':'每位住客都能扫码。桌号随呼叫发送，结伴旅行另需本人同意。')+'</p><div class="squares">'+list.map(k=>{
    const x=data.codes[k],name=(crew?'当班 · ':k+'　')+labels[k];
    return '<article class="codeCard"><h2>'+name+'</h2>'+(crew||data.base.startsWith('http://127.')?'':'<svg class="code" aria-label="'+name+'二维码" viewBox="0 0 '+x.qr.size+' '+x.qr.size+'" shape-rendering="crispEdges"><path d="'+x.qr.path+'"/></svg>')+
      '<a class="action" data-target="'+k+'" href="'+safe(x.url)+'" target="_blank" rel="noopener noreferrer">'+(crew?'打开员工端':'打开住客端')+icon('source',18)+'</a></article>';
  }).join('')+'</div>';
}
async function refreshHost(){
  if(lock||document.hidden)return;lock=true;
  try{
    const info=await request('host');
    $('#generalCode').hidden=!info.scan||info.base.startsWith('https://');
    $('#scope').textContent=!info.scan?'下方桌位仅供本机演示。打印固定住客码请用右上角「员工工具」。':
      info.base.startsWith('https://')?'右上角「员工工具」可打印固定住客码。员工仅在本机配对。':'下方餐桌码仅限同一可信局域网，5 分钟轮换。请从右上角「员工工具」打印固定住客码。';
    $('#onlineCount').textContent=info.online.length+' 人在线'+(info.online.length?' · '+info.online.map(x=>labels[x]).join(' / '):'');
    $('#modelName').textContent=info.agent.model||'本地资料';
    $('#modelHits').textContent=info.agent.counts.model||0;
    $('#fallbackHits').textContent=(info.agent.counts.local||0)+(info.agent.counts.fallback||0);
    $('#handoffs').textContent=info.agent.counts.handoff||0;
    const summary=info.summary||{};
    if($('#journeyReport'))$('#journeyReport').textContent=Object.entries({served:'到桌完成',plans:'开放行程',agreements:'同意同行',guides:'合请讲解成组',partner:'外部入口点击'}).map(([k,v])=>v+' '+(summary[k]||0)).join('　·　');
    $('#eventStream').textContent=info.events.join('\n');
    if(mode!=='events'){
      const c=await request('codes');if(mode!=='events')drawCodes(c);
    }
    note();
  }catch{note('服务未连接，请检查启动终端。')}finally{lock=false}
}
function choose(s){
  mode=s;
  document.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('on',b.dataset.mode===s));
  $('#cards').hidden=s==='events';
  $('#events').hidden=s!=='events';
  if(s!== 'events')$('#cards').innerHTML='';
  latestCards='';refreshHost();
}
function viewInbox(info){
  active=info.active;
  const txt=JSON.stringify(info);
  if(txt===last)return;
  const fresh=info.tickets.some(x=>x.state==='pending');
  if(fresh&&navigator.vibrate)navigator.vibrate(160);
  last=txt;
  document.title=(info.tickets.some(x=>['pending','seen'].includes(x.state))?'● 有新呼叫':'当班服务')+' · BANOV';
  $('#staffHead').textContent=labels[info.station]+'服务台';
  $('#station').innerHTML='<div class="topline"><strong>'+(active?'已上线 · '+info.online+' 人当班':'尚未上线')+'</strong>'+
    '<button class="compact '+(active?'ghost':'fill')+'" data-op="'+(active?'stop':'start')+'">'+(active?'下线':'开始当班')+'</button></div>';
  $('#inbox').innerHTML=info.tickets.map(x=>{
    const pending=['pending','seen'].includes(x.state);
    const time=new Date(x.opened*1000).toLocaleTimeString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false});
    return '<article class="work '+(pending?'attention':'')+'"><div class="topline"><span class="overline">'+states[x.state]+'</span><span>'+time+' · #'+x.ticket+'</span></div>'+
      '<h2>'+x.desk+' 桌</h2><p>'+labels[x.desk]+'　·　'+reasons[x.reason]+(x.handoff?'　·　转派':'')+'</p>'+
      (pending?'<div class="inline">'+(info.online>1?'<button class="action outlined" data-op="transfer" data-ticket="'+x.ticket+'">转交同事</button>':'')+
      '<button class="action" data-op="accept" data-ticket="'+x.ticket+'">接单</button></div>':
      x.state==='accepted'?'<button class="action" data-op="arrive" data-ticket="'+x.ticket+'">确认到桌</button>':'')+'</article>';
  }).join('')||'<div class="empty">'+icon('help',48)+'<strong>'+(active?'等待桌边呼叫':'上线后接收本区呼叫')+'</strong></div>';
}
async function update(action,ticket=0){
  if(!badge||lock)return;
  lock=true;
  try{
    let info=await request('staff',{action,ticket});
    viewInbox(info);note();
    for(const t of info.tickets.filter(x=>x.state==='pending')){
      if(document.hidden)break;
      const now=await request('staff',{action:'received',ticket:t.ticket});viewInbox(now);
    }
    sessionStorage.setItem('banov32.on',active?'1':'0');
  }catch(e){
    if(e.message==='expired'||e.message==='offline'){
      active=false;sessionStorage.removeItem('banov32.on');$('#station').innerHTML='';$('#inbox').innerHTML='';
      $('#staffHead').textContent='请重新配对';note('当班凭证已失效或已有另一台设备接班。');
    }else note(e.message==='updated'?'订单状态已变化，请核对最新状态。':'请求未确认，请检查网络。');
  }finally{lock=false}
}
async function pair(){
  const hash=new URLSearchParams(location.hash.slice(1));
  if(hash.has('pass')){
    history.replaceState(null,'',location.pathname);
    for(const key of ['staff','station','on'])sessionStorage.removeItem('banov32.'+key);
    try{
      const info=await request('enter',{code:hash.get('pass'),staff:true});
      badge=info.access;locationName=info.target;
      sessionStorage.setItem('banov32.staff',badge);sessionStorage.setItem('banov32.station',locationName);
    }catch{note('配对码不可用或已失效，请从本机管理页重新配对。');return}
  }else{
    badge=sessionStorage.getItem('banov32.staff')||'';locationName=sessionStorage.getItem('banov32.station');
  }
  if(!badge)return;
  if(sessionStorage.getItem('banov32.on')==='1')await update('beat');
  else viewInbox({active:false,station:locationName,tickets:[]});
  document.addEventListener('click',e=>{
    const btn=e.target.closest('[data-op]');if(btn&&!lock)update(btn.dataset.op,Number(btn.dataset.ticket||0));
  });
  setInterval(()=>{if(active)update('beat')},1400);
  document.addEventListener('visibilitychange',()=>{if(active&&!document.hidden)update('beat')});
}
if(host){
  document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>choose(b.dataset.mode));
  choose(new URLSearchParams(location.search).get('view')==='events'?'events':'desks');setInterval(refreshHost,2200);
}else pair();
