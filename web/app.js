'use strict';
const $ = selector => document.querySelector(selector);
const userLanguages=navigator.languages?.length?navigator.languages:[navigator.language];
function matchLocale(tag){
  const code=String(tag||'').toLowerCase().replaceAll('_','-');
  if(/^yue\b|^zh-.*\b(hk|mo)\b/.test(code))return 4;
  return ['zh','en','de','ko'].indexOf(code.split('-')[0]);
}
let lang=userLanguages.map(matchLocale).find(v=>v>=0)??1;
try{let val=localStorage.getItem('banov.lang');if(/^[0-4]$/.test(val))lang=Number(val)}catch{}
const t=key=>copy[key][lang],menu=['home','stay','travel','near','help'];
const glyphs=[
'M3 10 12 3l9 7v10h-6v-7H9v7H3Z',
'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 3v-3a2 2 0 0 1-2-2V7a3 3 0 0 1 3-3ZM7 9h9M7 13h6',
'M14 20v-2a5.5 5.5 0 0 0-11 0v2M8.5 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM15 4a3 3 0 0 1 0 6M16 13c3 .5 5 2.5 5 5v2',
'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13Zm0-16a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
'M3 17h18M5 17v-2a7 7 0 0 1 14 0v2M2 21h20M12 8V5M10 5h4M5 7 3 5M19 7l2-2'];
const icon=i=>'<svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+glyphs[i]+'"/></svg>';
const translation=key=>lang===0?copy[key][1]:t(key);
const link=id=>'<a href="'+sources[id-1]+'" target="_blank" rel="noreferrer">'+t('source')+' 〔'+id+'〕</a>';
const button=(id,label,cls='')=>'<button type="button" data-action="'+id+'" class="'+cls+'">'+label+'</button>';
const tabs=(keys,selected,prefix='')=>'<div class="phoneActions">'+keys.map(k=>button(prefix+k,t(k),selected===k?'selected':'')).join('')+'</div>';
const callout=s=>'<div class="alert">'+s+'</div>';
const panel=(head,text,other='')=>'<div class="phoneCard"><b>'+head+'</b><p>'+text+'</p>'+other+'</div>';
const splash=(n)=>'<div class="headpic">'+pic(n)+'</div>';
const title=k=>'<h3>'+t(k)+'</h3>';
let beanChoice='cardCoffee',noSugar=false;
let page='home', spot=0, opted=false, tab='breakfast', route='routeOpen', path='routes', results=[];
let service='idle', assigned='', dispatch=0, busy=false;
const desks=['A08','B03'];
const area=()=>t(['table','lobby','noTable'][spot]);
const active=()=>['pending','redirect','accepted'].includes(service);
const note=s=>'<small>'+s+'</small>';
const telButton=()=>button('phone',t('transfer'),'action32 quiet');
const homeView=()=>{
 const entries=[['breakfast','breakfast',0],['travel','travel',1],['story','story',2],['near','near',3]];
 return '<div class="between"><span class="location">'+area()+'</span><small>WUHAN</small></div>'+
 '<div class="stops"><svg aria-hidden="true" viewBox="0 0 200 360" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%;z-index:-1"><path d="M51 44C190 76 187 139 107 177S-12 276 157 320" stroke="#af975e" stroke-width="1.4" stroke-dasharray="4 5" fill="none"/></svg>'+
 entries.map(([action,key,art],i)=>button(action,pic(art)+'<span><span class="kicker">0'+(i+1)+'　↗</span>'+t(key)+(i===2?'<span class="storyLink">'+t('storyLine')+'</span>':'')+'</span>','stop')).join('')+'</div>'
}
function phoneView(){
 return splash(0)+title('transfer')+panel(t('hotelNumber'),'<strong>+86 27 5932 5588</strong>')+'<div class="msg" lang="zh-CN">您好，请帮我转接前台</div>'+note(t('connect'))+callout(t('preview'))
}
const cardList={latte:['latteOrder',copy.latteOrder[0]],black:['blackOrder',copy.blackOrder[0]],guide:['explain','请问能安排德语讲解吗？两家人一起听，怎么收费？'],ride:['car','请问我们可以拼车吗？一共多少钱？'],eat:['share','可以帮我们安排一桌，分开结账吗？'],coffee:['order',copy.order[0]],cardCoffee:['cardAsk',copy.cardAsk[0]],taxi:['driver',copy.driver[0]]};
function stayView(){
 const open=Object.hasOwn(cardList,tab);
 const opts=tabs(['breakfast','checkin','bill'],tab);
 const cards='<b>'+t('cards')+'</b>'+tabs(['guide','ride','eat','coffee','cardCoffee','taxi'],tab);
 let body='';
 if(open){
 const [key,cn]=cardList[tab];
 const extraSugar=noSugar&&['latte','black'].includes(tab);
 body='<span class="reply">'+t('show')+'</span><div class="msg" lang="zh-CN">'+cn+(extraSugar?' '+copy.unsweet[0]:'')+'</div><p>'+translation(key)+(extraSugar?' '+translation('unsweet'):'')+'</p>'+note(t(['latte','black','coffee','cardCoffee'].includes(tab)?'productHint':'infoOnly'));
 }else if(tab==='bill')body=panel(t('hotelNumber'),'+86 27 5932 5588')+telButton();
 else if(tab==='checkin')body=panel(t('checkin'),t('hours'))+note(link(1));
 else body=panel(t('menu'),t('times'))+note(link(1));
 return title('stay')+opts+(open?cards+body:body+cards)
}
function socialView(){
 let labels=tabs(['routes','light'],path);
 if(!opted||spot===2){
 return title('travel')+labels+splash(1)+panel(t(path==='routes'?'posted':'invite'),t('consent'))+
 (spot===2?callout(t('scan')):button('join',t('join'),'action32 strong'))
 }
 let content=path==='routes'?
 note(t('example')+' · '+t('route1'))+
 panel(t('route1'),t('stops'),'<p class="routeInfo">'+t(route==='confirmed'?'filled':'family')+'</p>')+
 tabs(['draft','routeOpen','apply','confirmed'],route,'stage-')+
 callout(({draft:t('ready')+' · '+t('draft'),routeOpen:t('apply')+' · '+t('family'),apply:t('applying')+' · '+t('waiting'),confirmed:t('together')+' · '+t('withdraw')})[route])+
 button('guide',t('guide')+'　↗','action32'):
 splash(1)+panel('Mina · '+t('example'),t('interests'))+callout(t('invite'))+note(t('onsite'));
 return title('travel')+labels+content+button('leave',t('leave'),'action32 quiet')
}
function productView(){
 const name=beanChoice==='coffee'?'coffeeLabel':beanChoice==='cardCoffee'?'plain':beanChoice;
 return title('product')+splash(1)+panel(t(name),t('productHint'))+button(beanChoice,t('orderService'),'action32 strong')+button('near',t('near'),'action32')
}
function nearby(){
 return title('near')+splash(3)+panel(t('oldstreet'),t('stroll'))+note(link(5))+panel(t('bistro'),t('offer'))+note(link(2))+tabs(['cardCoffee','taxi','ride'],null)
}

function helpView() {
  let body;
  if (spot===2) body=callout(t('noSeat'));
  else if (busy) body=note(t('check'));
  else if (service==='idle') body=button('bell',t('ring'),'action32 strong');
  else body=panel(t(service),service==='pending'?t('queued'):t('example')+' · '+area())+
    (active()?button('cancel',t('cancel'),'action32'):button('bell',t('ring'),'action32 strong'));
  return title('help')+splash(0)+'<b class="location">'+area()+'</b>'+body+telButton();
}

// Only the fixed desk code, operation and current ticket number leave the browser.
async function updateDesk(action) {
  if (busy || !desks[spot]) return;
  busy=true;
  render();
  try {
    const options=action ? {
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action, ticket:dispatch})
    } : {};
    const res=await fetch('/api/desks/'+desks[spot],{...options,signal:AbortSignal.timeout(4500)});
    if (!res.ok && res.status!==409) throw Error('Service unavailable');
    const data=await res.json();
    service=data.state;
    dispatch=data.ticket;
    assigned=data.team;
  } catch {
    service='offline';
  } finally {
    busy=false;
    render();
  }
}

function staff() {
  const desk=$('#desk'), locked=active();
  $('#spot').disabled=busy;
  const st=busy?'正在核实':({idle:'暂无呼叫',pending:'等待接单',redirect:'转派待接',accepted:'已接单',cancelled:'已撤销',arrived:'已到桌',offline:'状态未确认'})[service];
  const seat=['餐厅 · A08 桌','大堂 · B03 桌','未知位置'][spot];
  let hint=spot===2?'普通链接不附桌号。请选择餐厅或大堂。':'在住客端点“人工服务”，这里会显示桌号与负责的班组。';
  if(service==='offline') hint='请确认本机演练服务已启动，然后刷新状态。';
  else if(dispatch) hint='演练 #'+dispatch+'　'+seat+'　→　'+assigned;
  let actions='';
  if(!busy && spot!==2){
    if(['pending','redirect'].includes(service)) actions=button('accept','员工接单','primary')+
      (service==='pending'?button('escalate','演练转派'):'');
    if(service==='accepted') actions=button('arrive','确认到桌','primary');
    actions+=button('refresh','刷新状态');
  }
  desk.innerHTML='<div class="between"><b>员工端 · 本机演练</b><span class="status">'+st+
    '</span></div><p></p><div class="actions">'+actions+'</div>';
  desk.querySelector('p').textContent=hint;
  $('#guide').textContent=locked?'本桌已有呼叫。切换桌号不会撤销请求。':'“住店问答”可出示双语卡。“结伴旅行”展示路线与咖啡邀约样例。';
}

function match(text){
 const q=text.toLowerCase().trim();
 const a=[];const add=(type,what,go)=>{if(!a.some(v=>v[2]===go))a.push([type,what,go])};
 if(/证件|證件|护照|護照|身份证|身份證|passport|ausweis|reisepass|여권|[0-9]{6}|[a-z]\d{5}/iu.test(q))return 'privacy';
 const bean=/咖啡|coffee|café|cafe|kaffee|커피|latte|拿铁|拿鐵|美式|americano|아메리카노|라테|라떼|鮮奶咖啡|espresso/.test(q);
 const sugar=/不加糖|无糖|無糖|走糖|不放糖|不要糖|no sugar|unsweetened|without sugar|ohne zucker|무가당|설탕/.test(q);
 const landmark=/老街|街道|建筑|建築|紅磚|红砖|老楼|老樓|拍照|散步|附近|风景|旅行|逛|景点|看景|街景|黎黄|黎黃|street|photo|old town|brick|walk|nearby|altstadt|backstein|spazieren|옛 거리|산책|벽돌|주변/.test(q);
 const buddy=/同伴|同游|一起|一齐|一齊|邀约|邀約|结伴|結伴|伴儿|旅伴|拼途|搭子|路线|路線|同行|拼团|friend|together|someone|companion|partner|mitreis|begleitung|gemeinsam|동행|함께|친구/.test(q);
 if(/前台|账单|帳單|電話|电话|接待处|phone|bill|front desk|rezeption|rechnung|telefon|프런트|전화|요금/.test(q))add('service','transfer','phone');
 if(/呼叫|到桌|服务员|人工|服務員|搵職員|help|call staff|service rufen|직원/.test(q))add('service','inform','how');
 if(/早餐|早饭|早飯|breakfast|frühstück|조식/.test(q))add('info','breakfast','breakfast');
 if(/入住|退房|check[ -]?(in|out)|anreise|abreise|체크/.test(q))add('info','checkin','checkin');
 if(/拼车|拼車|夾車|ride|carpool|fahrt teil|동승|같이 타/.test(q))add('service','ride','ride');
 if(/拼饭|拼飯|一齊食|share a table|tisch teil|같이 식사/.test(q))add('service','eat','eat');
 if(/讲解|講解|導賞|guide|führung|해설/.test(q))add('service','guide','guide');
 if(/司机|司機|酒店地址|打车|的士|返店|返酒店|taxi|driver|zurück|택시/.test(q))add('service','taxi','taxi');
 if(/历史|歷史|故事|建成|哪一年|过去|往事|以前|history|built|originally|geschichte|erbaut|gebaut|역사|완공/.test(q))add('info','story','story');
 if(bean){
  beanChoice=/拿铁|拿鐵|latte|라떼|라테|鮮奶咖啡/.test(q)?'latte':/美式|americano|아메리카노/.test(q)?'black':sugar?'coffee':'cardCoffee';noSugar=sugar;
  const drink=beanChoice==='cardCoffee'?'plain':beanChoice==='coffee'?'coffeeLabel':beanChoice;
  add('service','orderService',beanChoice);add('product',drink,'product')
 }
 if(landmark)add('info','oldstreet','nearStreet');
 if(buddy)add('friend',opted?(bean?'recoBuddy':'route1'):'travel',bean?'goLight':'goRoute');
 if(/购物|商店|商品|甜品|甜點|西餐|dessert|restaurant|디저트|맛집/.test(q))add('product','bistro','near');
 if(!a.length)return 'unknown';
 return a.slice(0,6)
}
function suggested(){
 if(typeof results==='string')return title('matches')+callout(t(results))+button('stay',t('stay'),'action32')+button('how',t('inform'),'action32');
 return title('suggest')+'<div class="lookup">'+results.map(([k,item,go])=>{
 const hint=k==='product'?note(t('checkAvail')):k==='friend'?note(opted?t('matched'):t('getIn')):'';
 return button(go,'<b>'+t(k)+'</b><span>'+t(item)+hint+'</span>')
 }).join('')+'</div>'
}
function render(){
 const root=$('#phone');root.lang=t('locale');$('#langs').value=lang;$('#spot').value=spot;
 const node=$('#sketch');
 const views={home:homeView,stay:stayView,product:productView,near:nearby,travel:socialView,help:helpView,phone:phoneView,results:suggested,
 story:()=>splash(2)+title('story')+panel(t('storyLine'),t('storyText'))+note(link(4)+'　'+link(3))+button('home',t('home'),'action32'),
 how:()=>title('help')+panel(area(),spot===2?t('noSeat'):t('how'))+telButton()};
 node.innerHTML=views[page]();
 $('#tasks').setAttribute('aria-label',t('guestTab'));
 $('#tasks').innerHTML=menu.map((k,i)=>{
 const yes=page===k||page==='story'&&i===0||page==='product'&&i===3||['phone','how'].includes(page)&&i===4;
 return '<button type="button" data-key="'+k+'" data-live="'+(i===4&&active())+'" '+(yes?'aria-current="page"':'')+'>'+icon(i)+'<span>'+t(k)+'</span></button>'
 }).join('');
 $('#tasks button[data-key=help]').title=spot===2?t('noSeat'):active()?t(service):t('bellHint');
 $('#prompt').placeholder=t('prompt');$('#prompt').title=t('privacy');$('#prompt').setAttribute('aria-label',t('prompt'));
 $('#send').setAttribute('aria-label',t('send'));$('#assistNote').textContent=t('demo');
 staff()
}
function openTask(k) {
 if(k==='help'||k==='bell'){
   page='help';
   if (spot!==2 && !active() && !busy) return updateDesk('ring');
 } else if(k==='refresh') return updateDesk();
 else if(['accept','escalate','arrive','cancel'].includes(k)){
   page='help';
   return updateDesk(k);
 }
 else if(menu.includes(k)){page=k;if(k==='stay')tab='breakfast';if(k==='travel')path='routes'}
 else if(k==='join'&&spot!==2)opted=true;
 else if(k==='leave'){opted=false;route='routeOpen';path='routes';results=[]}
 else if(k==='routes'||k==='light'){path=k}
 else if(k.startsWith('stage-'))route=k.slice(6);
 else if(k==='goLight'||k==='goRoute'){page='travel';path=k==='goLight'?'light':'routes'}
 else if(k==='nearStreet')page='near';
 else if(['story','phone','how'].includes(k))page=k;
 else if(['breakfast','checkin','bill'].includes(k)||Object.hasOwn(cardList,k)){tab=k;page='stay'}
 render()
}
function resetSpot(n) {
  beanChoice='cardCoffee'; noSugar=false; spot=n; tab='breakfast';
  opted=false; path='routes'; route='routeOpen'; page='home';
  service='idle'; assigned=''; dispatch=0; results=[]; $('#prompt').value='';
  render();
  if (spot!==2) updateDesk();
}
$('#spot').onchange=e=>{if(!busy)resetSpot(+e.target.value)};
$('#reset').onclick=()=>{page='home'; $('#prompt').value=''; render()};
$('#langs').onchange=e=>{lang=+e.target.value;try{localStorage.setItem('banov.lang',lang)}catch{}render()};
$('#preview').addEventListener('click',e=>{
 const target=e.target.closest('[data-key],[data-action],[data-example]');if(!target)return;
 if(target.dataset.example){
   $('#prompt').value=t(target.dataset.example==='mix'?'mixed':'meal');$('#ask').requestSubmit();
   if(matchMedia('(max-width:740px)').matches)$('#phone').scrollIntoView({block:'start'});
 }else openTask(target.dataset.key||target.dataset.action)
});
$('#ask').onsubmit=e=>{
 e.preventDefault();const el=$('#prompt');if(!el.value.trim())return;
 results=match(el.value);el.value='';el.blur();page='results';render()
};
resetSpot(0);
