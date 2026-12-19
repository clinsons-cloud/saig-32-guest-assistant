// Loaded only by the explicit local rehearsal. Each person has an independent
// code and the ordinary API. The visitor still needs to opt in. No auto-accept.
import {api, visit, guest, at, riverTrip, towerTrip} from './transport.js';
const staff = (token,action='beat',ticket=0)=>api('staff',{action,ticket},token);
const codeOf = item => new URLSearchParams(new URL(item.url).hash.slice(1)).get('pass');
const cast = [
  ['AT','de','family','familyGuide',riverTrip()],
  ['DE','de','family','kids',riverTrip().slice(0,2)],
  ['CH','de','family','taxi',riverTrip()],
  ['HK','yue','family','meal',riverTrip()],
  ['GB','en','students','taxi',towerTrip()],
  ['DE','de','students','guide',riverTrip()],
  ['FR','en','family','kids',towerTrip()],
  ['CH','de','family','kids',riverTrip().slice(0,2)],
  ['CA','en','friends','coffee',[at('banov',570)]],
  ['DE','de','family','familyGuide',riverTrip().map(s=>at(s.place,s.minute+20))],
  ['AT','de','family','coffee',[at('banov',550)]]
];
const tag='banov.journey.rehearsal.v1';
const state=JSON.parse(sessionStorage.getItem(tag)||'{"people":[],"team":{}}');
const write=()=>sessionStorage.setItem(tag,JSON.stringify(state));
export const actors = {offers:new Map(), posts:new Map()};
let work;
export function pulse(){
  if(!work) work=refresh().finally(()=>{work=null});
  return work;
}
async function refresh(){
  const {codes}=await api('codes');
  if(!state.user) {
    state.user=(await visit(codeOf(codes.A08))).access;
    write();
  }
  for (const k of ['window','inside','terrace','lobby']){
    let actor=state.team[k];
    if(actor?.off){actors.posts.delete(k);continue}
    let reply;
    if(actor){
      try {reply=await staff(actor.token)}
      catch(e){if(!['offline','expired'].includes(e.message))throw e}
    }
    if(!reply){
      actor=state.team[k]={token:(await api('enter',{code:codeOf(codes[k]),staff:true})).access};
      write();
      reply=await staff(actor.token,'start');
    }
    actors.posts.set(k,reply);
  }
  const owned=new Map();
  for (const [i,[region,language,party,share,stops]] of cast.entries()){
    let who=state.people[i], reply;
    if(who){
      try {reply=await guest(who)}
      catch(e){if(e.message!=='expired')throw e}
    }
    if(!reply?.desk){
      who=state.people[i]=(await visit(codeOf(codes.B03))).access;
      write();
      reply=await guest(who);
    }
    if(!reply.profile){
      reply=await guest(who,'join',{region,language,party,consent:true});
    }
    let item=reply.routes.find(r=>r.own&&r.state==='open');
    if(!item){
      const kind=share==='coffee'?'coffee':'walk';
      reply=await guest(who,'publish',{kind,stops,day:1,seats:share==='taxi'?3:4,share});
      item=reply.routes.find(r=>r.own&&r.state==='open');
    }
    if(item)owned.set(item.id,{item,who});
  }
  actors.offers=owned;
  return state.user;
}
export async function keepUser(){
  const user=await pulse();
  try {if((await guest(user)).desk) return user}
  catch(e){if(e.message!=='expired')throw e}
  state.user=null;write();
  return pulse();
}
export async function staffAction(station,action,ticket){
  if(work)await work;
  const actor=state.team[station];
  const reply=await staff(actor.token,action,ticket);
  if(action==='stop'||action==='start'){actor.off=!reply.active;write()}
  if(reply.active)actors.posts.set(station,reply);else actors.posts.delete(station);
}
export async function replyTo(id,action,application){
  await pulse();
  const actor=actors.offers.get(id);
  if(!actor)throw Error('updated');
  await guest(actor.who,action,{id,application});
  await pulse();
}
export async function requestSeat(route){
  // The second household still has to request seats. The person who posted
  // the trip must separately confirm in the guest view.
  const i=cast.findIndex(([region,lang,party])=>region!==route.profile.region &&
    party===route.profile.party&&lang===route.profile.language);
  const alt=cast.findIndex(([,lang,party])=>party===route.profile.party&&lang===route.profile.language);
  const index=i<0?alt:i;
  if(index<0)throw Error('noFit');
  await guest(state.people[index],'apply',{id:route.id,people:Math.min(route.left,route.profile.party==='family'?2:1)});
}

// Only the loopback rehearsal can import this module. No guest markup contains side panels.
export function mount(ui){
  const {$,T,btn,primary,link,bi,picture,crewArt,paint,panel,refreshSheet,changed,go,where,inCall,homeCrew}=ui;
  $('.phone').insertAdjacentHTML('beforebegin','<aside class="side" id="hotel"></aside>');
  $('.phone').insertAdjacentHTML('afterend','<aside class="side" id="roles"></aside>');
  let report={}, demoTab='staff';
  function world(){
    return `<section class="bh"><details class="bh-world"><summary><span class="bh-t">${T('vision')}</span>${bi('plus')}</summary>
      <div class="bh-world__in"><h3>${T('tableCity')}</h3><p class="motto">${T('motto')}</p><p>${T('visionText')}</p>
      <div class="bh-trio">${['lhp','customs','lake'].map((x,i)=>`<a href="#" data-a="category:${['food','shop','experience'][i]}">${picture(x,'')}${T(['foodK','shopK','experienceK'][i])}</a>`).join('')}</div>
      <ul class="bh-links"><li>${bi('link')}<span>${T('partners')}</span><em class="bh-maybe">${T('future')}</em></li></ul>
      ${btn('calc','同一层楼，试算 1 到 100 条线路')+btn('hotel','查看酒店经营视角 ↗','btn txt')}</div></details></section>`;
  }
  // The following two panels are shown only to the local demonstrator.
  // Hypothetical model only. Nothing here is written to the event counters.
  const assumptions={routes:10,orders:1,fee:12,cost:50,area:100,hours:4};
  function projected(){
    const {routes,orders,fee,cost,area,hours}=assumptions;
    const completed=routes*orders,net=completed*fee-cost;
    const fmt=n=>n.toLocaleString('zh-CN',{maximumFractionDigits:2});
    return `<div class="calcNums"><div>日净贡献<b>${fmt(net)} 元</b></div>
      <div>单位面积增量<b>${fmt(net/area)} 元/㎡·日</b></div>
      <div>每工时完成<b>${fmt(completed/hours)} 单</b></div></div>
      <p class="tiny">同一楼面 · ${fmt(routes)} 条线路 × 每条 ${fmt(orders)} 单 × ${fmt(fee)} 元服务费 − ${fmt(cost)} 元新增日成本</p>`;
  }
  function calculator(){
    const fields=[['orders','每条日核销数',0],['fee','每单服务费（元）',0],['cost','新增日成本（元）',0],['area','使用面积（㎡）',1],['hours','日投入工时',1]];
    panel('一楼不扩建，服务能走多远？',`<p class="eyebrow">假设试算 · 全部数字可以改，与演练统计分开</p>
      <p class="small">一桌住客拼成德语讲解团，合作方确认履约后才算一单。没有签约或核销就把每条日核销数设成 0。</p>
      <form id="calc"><label class="scrub">数字线路 <b id="routesCount">${assumptions.routes} 条</b>
        <input aria-label="数字线路" name="routes" type="range" min="1" max="100" value="${assumptions.routes}"></label>
        <div id="estimate">${projected()}</div>
        <div class="calcFields">${fields.map(([k,s,min])=>`<label>${s}<input name="${k}" type="number" min="${min}" max="100000" step="1" value="${assumptions[k]}" required></label>`).join('')}</div></form>
      <p class="tiny">活动方、餐厅或平台负责履约。假设成本包含人力和维护，扩展时需一起调整。100 条线路是设计空间，实际客流、签约、核销和利润尚未验证。</p>`,'calculator');
    $('#calc').oninput=()=>{
      const form=$('#calc');
      if(!form.checkValidity()){$('#estimate').textContent='请检查输入范围';return}
      for(const [key,value] of new FormData(form))assumptions[key]=Number(value);
      $('#routesCount').textContent=assumptions.routes+' 条';
      $('#estimate').innerHTML=projected();
    };
  }
  function hotel(){
    const m=report.summary||{},q=report.agent?.counts||{};
    const nums=[['已答复',(q.local||0)+(q.model||0)+(q.fallback||0)],['到桌完成',m.served],['确认同行',m.agreements],['拼讲解成组',m.guides]];
    const kinds=[['餐饮',m.food],['购物',m.shop],['体验',m.experience],['讲解',m.guide]];
    return `<div class="hotelPane"><div class="eyebrow">巴公房子　/　酒店视角</div>
      <h2>一张餐桌<br>连接一座城</h2>
      <p><b>物理空间有限，数字空间无限</b><br>服务从一楼延伸到住客的整趟行程</p>
      <div class="metricGrid">${nums.map(([k,v])=>`<div><b>${v||0}</b>${k}</div>`).join('')}</div>
      <p class="tiny">本机演练 · 今日答复按进程计，其他按数据库计。同行只计双方确认，讲解按组去重</p>
      <h3>住客沿途在看什么</h3>
      ${kinds.map(([k,n])=>`<div class="statRow"><span>${k}</span><meter min="0" max="${Math.max(1,...kinds.map(x=>x[1]||0))}" value="${n||0}"></meter>${n||0}</div>`).join('')}
      <p class="tiny">详情打开次数 · 外部入口点击 ${m.partner||0} 次</p>
      ${btn('calc','从 1 条到 100 条 · 试算人效与坪效','btn ink')}<details><summary>无限想象 · 看酒店怎么受益</summary>
      <p>不同国家的两家人在这里相识，合请一位德语讲解。当地服务商承接预订。若双方签约并能核对成交，酒店才可能得到服务费。</p>
      <p>把这一条行程扩展到 100 条，仍能从同一张餐桌出发。可复用的是语言、路线和合作入口。服务质量和收益要逐项核算。</p>
      <p class="tiny">人效看每个工时完成多少次服务。坪效看每平方米实际增加的净收益。都要扣除维护和服务成本。尚无酒店实绩。</p></details>
      <p class="tiny">未接酒店或平台订单，点击和同行确认均不计营收</p>
      ${link('/host?view=events','核对运行日志')}</div>`;
  }
  function roleButtons(){
    const {info}=ui;
    const c=info.call;
    const items=[...actors.offers.values()].filter(x=>x.item.requests.length);
    const other=items.map(({item:r})=>`<div class="persona"><b>${T(r.profile.region,'',0)} · ${T('share_'+r.share,'',0)}</b>
      ${r.requests.map(a=>`<p>${T(a.profile.region||'OTHER','',0)} · ${a.people} 人</p>
        ${a.status==='pending'?`<div class="pair">${primary('other:accept:'+r.id+':'+a.id,'同意同行')}${btn('other:decline:'+r.id+':'+a.id,'婉拒')}</div>`:
         `<p>已同意 · 相认码 <b>${r.meet}</b></p>`}`).join('')}</div>`).join('');
    const live=inCall();
    const unit=c?.station;
    const current=live?`<div class="ticket">
      <div class="eyebrow">${T(unit,'',0)} · ${T(c.state,'',0)} ${c.handoff?' · 转派':''}</div>
      <h2>${info.desk} 桌</h2><p>一楼 · ${T(where(),'',0)} · #${c.ticket}</p>
      ${unit==='waiting'?'请安排岗位先上线':c.state==='accepted'?primary('staff:'+unit+':arrive','确认到桌'):`<div class="btns">${c.state==='pending'?btn('staff:'+unit+':received','确认收到'):''}${primary('staff:'+unit+':accept','接单')}${homeCrew().length>1?btn('staff:'+unit+':transfer','转给同事'):''}</div>`}</div>`:
      `<p>${c?.state==='arrived'?'已到 '+info.desk+' 桌 · #'+c.ticket:c?.state==='cancelled'?'本次呼叫已取消':'等候餐桌呼叫'}</p>`;
    return `<div class="controlPanel bh"><div class="eyebrow">本机演练 · 虚构角色</div>
      <div class="flow">${btn('role:staff','现场员工',demoTab==='staff'?'on':'')}${btn('role:family','对方家庭'+(items.length?' · '+items.length:''),demoTab==='family'?'on':'')}</div>
      ${demoTab==='staff'?current+`<div class="roster">${['window','terrace','inside','lobby'].map(k=>{
        const active=actors.posts.has(k);
        return `<div data-state="${live&&unit===k?'coming':'near'}">${crewArt(k)}<div><b>${T(k,'',0)}</b><small>${!active?'已下线':unit===k&&live?'正在响应':k===where()?'本区当班':'可支援'}</small></div>${btn('staff:'+k+':'+(active?'stop':'start'),active?'下线':'上线','text')}</div>`;
      }).join('')}</div>`:other||'<p>住客申请后，由同行方在这里决定是否接受。发起自己的行程也可以在「我的邀请」里演练。</p>'}
      <p class="tiny">样例岗位和家庭使用独立会话。接单、到桌和同意同行都要手动操作</p>
      ${btn('hotel','酒店视角 · 人效与坪效','btn txt')}</div>`;
  }
  function side(){
    paint($('#hotel'),hotel());paint($('#roles'),roleButtons());
    if(ui.openPanel?.kind==='staff')refreshSheet(roleButtons());
    if(ui.openPanel?.kind==='hotel')refreshSheet(hotel());
  }
  function showRoles(type){demoTab=type;side();panel('切换演练角色',roleButtons(),'staff')}
  async function getReport(){
    report=await api('host');side();
  }
  async function action(a,x,y,z){
    if(a==='calc')return calculator();
    if(a==='hotel'){await getReport();return panel('酒店经营视角',hotel(),'hotel')}
    if(a==='roles'||a==='switchFamily'){
      if(a==='switchFamily')await pulse();
      return showRoles(a==='switchFamily'?'family':'staff');
    }
    if(a==='role'){demoTab=x;return side()}
    if(a==='staff'){
      if(ui.busy)return;
      await staffAction(x,y,ui.info.call?.ticket||0);
      changed(await guest(ui.user));await getReport();return;
    }
    if(a==='other'){
      await replyTo(+y,x,+z);changed(await guest(ui.user));go('trip','mine');await getReport();return;
    }
    if(a==='askSeat'){
      await requestSeat(ui.info.routes.find(r=>r.id===+x));
      changed(await guest(ui.user));return;
    }
  }

  function offerControls(r){
    if(r.status==='pending'&&actors.offers.has(r.id))return btn('switchFamily','演练 · 由对方确认申请');
    if(r.own&&r.state==='open'&&!r.requests.length&&r.left)return btn('askSeat:'+r.id,'演练 · 邀请另一方申请');
    return '';
  }
  return {actors,keepUser,pulse,world,side,action,getReport,offerControls,
    select(type){demoTab=type},staffButton:()=>btn('roles','演练 · 查看现场服务员端','btn txt')};
}
