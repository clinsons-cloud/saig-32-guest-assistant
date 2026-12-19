// Same restaurant only. Cards render the guest's own language and show no desk or names.
const places=['banov','li','river','clock','ping','museum','station','bank'];
const regions=['','KR','DE','CN','GB','US','JP','FR','AU','CA','AS','EU','NA','OTHER'];
const hhmm=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
const dayMinute=v=>Number(v.slice(0,2))*60+Number(v.slice(3,5));
const tag=t=>'<span class="tag">'+safe(t)+'</span>';
function select(name,list,chosen,label=tr,klass=''){
  return '<select name="'+name+'" class="'+klass+'">'+list.map(k=>'<option value="'+k+'" '+(String(k)===String(chosen)?'selected':'')+'>'+safe(label(k))+'</option>').join('')+'</select>';
}
function regionName(code){
  if(!code)return tr('optional');
  if(words[code])return tr(code);
  try{return new Intl.DisplayNames([locales[lang]],{type:'region'}).of(code)||code}catch{return code}
}
function profileView(p){
  return '<span class="tags">'+tag(tr(p.party))+tag(tr(p.language))+(p.region?tag(regionName(p.region)):'')+'</span>';
}
function stampForPlan(r){
  return '<div class="topline">'+(r.sample?'<span class="example">'+tr('sample')+'</span>':r.own?'<span class="example">'+tr('mine')+'</span>':r.status==='accepted'?'<span class="example">'+tr('joined')+'</span>':'<span>'+tr('host')+'</span>')+
    (!r.sample?'<span class="left">'+(r.state==='open'?(r.left?tr('seats',r.left):tr('full')):tr(r.state))+'</span>':'')+'</div>'+
    '<div class="identity">'+profileView(r.profile)+((!r.own&&!r.sample&&state.profile?.language===r.profile.language)?tag(tr('same')):'')+'</div>';
}
function sampleRoute(){
  const start=Math.min(1350,Math.ceil((minutes()+45)/15)*15);
  return {sample:true,kind:'walk',state:'open',seats:3,left:3,share:'walk',
    profile:{party:'family',language:lang===3?'ko':'de',region:lang===3?'KR':'DE'},
    stops:['banov','li','river'].map((place,i)=>({place,minute:start+[0,25,70][i]})),requests:[]};
}
function stopButtons(stops){
  return '<div class="schedule">'+stops.map((s,i)=>
    '<button type="button" data-picture="'+s.place+'" class="station"><time>'+hhmm(s.minute)+'</time><span class="number">'+(i+1)+'</span>'+
     '<span class="pointName">'+tr(s.place)+'</span><span class="thumbnail">'+drawing(s.place)+'</span>'+icon('next',16)+'</button>').join('')+'</div>';
}
function routeCard(r){
  const coffee=r.kind==='coffee';
  let html='<article class="plan" data-plan="'+(r.sample?'sample':r.id)+'">'+stampForPlan(r);
  if(coffee){
    html+='<button class="coffeePic" data-picture="coffee">'+drawing('coffee')+'<span><strong>'+hhmm(r.stops[0].minute)+'</strong>'+tr('coffeeTitle')+'</span></button>';
  }else{
    html+='<div class="routeTitle"><strong>'+tr('share_'+r.share)+'</strong><span>'+tr('stops',r.stops.length)+' · '+tr('today')+'</span></div>'+
       routeMap(r.stops)+stopButtons(r.stops);
  }
  const card={meal:'meal',guide:'guide',taxi:'ride',coffee:'coffee'}[r.share];
  html+='<details class="more"><summary>'+tr('more')+icon('down',16)+'</summary>'+
    hint(r.sample?tr('sampleNote'):coffee?tr('coffeeWhen'):tr('photoText'))+
    (!coffee?hint(tr('viewPicture')):'')+
    (card?el('card-'+card,icon('card',18)+tr(card+'Card'),'compact'):'')+'</details>';
  const newRequests=r.requests.filter(a=>a.status==='pending').length;
  if(newRequests)html=html.replace('<div class="topline">','<button type="button" data-act="review:'+r.id+'" class="review">'+icon('travel',16)+tr('applicants')+' · '+newRequests+icon('down',14)+'</button><div class="topline">');
  if(r.meet)html+='<div class="meeting">'+icon('tick',17)+tr('meet',r.meet)+'</div>';
  if(r.sample){
    if(state.profile)html+=el('useSample',tr('sampleBtn')+icon('arrow',18),'action outlined');
  }else if(r.own){
    if(r.requests.length)html+='<h3 class="requests">'+tr('applicants')+'</h3>'+r.requests.map(x=>
      '<div class="applicant">'+profileView(x.profile)+'<span>'+tr('people',x.people)+'</span>'+
      (x.status==='accepted'?'<b>'+tr('joined')+'</b>':'<div class="inline">'+el('decline:'+r.id+':'+x.id,tr('decline'),'ghost compact')+el('accept:'+r.id+':'+x.id,tr('confirm'),'compact fill')+'</div>')+'</div>').join('');
    if(r.state!=='started')html+=el('closePlan:'+r.id,tr('closePlan'),'text-action');
  }else if(['pending','accepted'].includes(r.status)){
    html+='<div class="rowEnd"><strong>'+tr(r.status==='pending'?'requested':'joined')+' · '+tr('people',r.people)+'</strong>'+
      (r.state!=='started'?el('withdraw:'+r.id,tr(r.status==='pending'?'withdraw':'quitRoute'),'text-action'):'')+'</div>';
  }else if(r.status==='declined')html+=hint(tr('declined'));
  else if(r.state==='open'&&r.left>0)html+=el('apply:'+r.id,tr('apply')+icon('arrow',18),'action');
  return html+'</article>';
}
function matchScore(r){
  if(r.own&&r.requests.some(x=>x.status==='pending'))return 200;
  if(r.status==='accepted')return 180;
  if(r.own)return 100;
  let n=0;
  const me=state.profile;
  if(!me)return n;
  if(r.profile.language===me.language)n+=4;
  if(me.region&&me.region===r.profile.region)n+=2;
  if(me.party===r.profile.party)n+=2;
  if(chats.at(-1)?.keys.includes('coffee')&&r.kind==='coffee')n+=3;
  if(chats.at(-1)?.keys.includes('museum')&&r.stops.some(s=>s.place==='museum'))n+=3;
  return n;
}
function travel(){
  const y=$('#view').scrollTop;
  const expanded=[...document.querySelectorAll('[data-plan] details[open]')].map(x=>x.parentNode.dataset.plan);
  const me=state.profile;
  let out='<div class="titleRow travelHeading">'+heading('travel')+(me?'<button data-act="me" class="round me" aria-label="'+tr('openProfile')+'">'+icon('travel',19)+'</button>':'')+'</div>';
  if(!me){
    out+='<div class="opt">'+icon(state.desk?'travel':'qr',23)+'<div><strong>'+tr(state.desk?'optTitle':'scan')+'</strong>'+
      hint(tr('optHint'))+'</div>'+(state.desk?el('join',tr('participate'),'compact fill'):'')+'</div>';
  }else{
    out+='<div class="compose">'+el('post',icon('route',18)+tr('publish'),'action')+el('coffeePost',icon('coffee',19)+tr('coffee'),'action outlined')+'</div>'+
      '<div class="filters travelFilters">'+['all','walk','coffee','mine'].map(k=>el('filter:'+k,tr(k),'chip '+(k===travelMode?'on':''))).join('')+'</div>';
  }
  const live=state.routes.filter(r=>travelMode==='all'||(travelMode==='mine'&&(r.own||r.status==='pending'||r.status==='accepted'))||travelMode===r.kind)
    .sort((a,b)=>matchScore(b)-matchScore(a)||a.stops[0].minute-b.stops[0].minute);
  if(live.length)out+=live.map(routeCard).join('');
  else if(me)out+=hint(tr('quiet'));
  if(!live.length&&['all','walk'].includes(travelMode))out+=routeCard(sampleRoute());
  if(!me)out+='<div class="coffeeIntro"><span class="miniPic">'+drawing('coffee')+'</span><div><strong>'+tr('coffeeTitle')+'</strong>'+hint(tr('coffeeWhen'))+'</div></div>';
  put(out);
  for(const plan of expanded){
    const el=document.querySelector('[data-plan="'+plan+'"] details');if(el)el.open=true;
  }
  $('#view').scrollTop=y;
}
function openConsent(){
  sheet('consent','<h2>'+tr('travel')+'</h2>'+hint(tr('optHint'))+'<form id="optform" class="fields">'+
    '<label>'+tr('chooseLang')+select('language',ids,ids[lang])+'</label>'+
    '<label>'+tr('chooseParty')+select('party',['solo','friends','couple','family'],'solo')+'</label>'+
    '<label>'+tr('chooseRegion')+select('region',regions,'',regionName)+'</label>'+
    '<label class="check"><input type="checkbox" name="consent" required><span>'+tr('consent')+'</span></label>'+
    '<button type="submit" class="action" disabled>'+tr('participate')+'</button></form>');
  const f=$('#optform');
  f.elements.consent.onchange=()=>f.querySelector('button').disabled=!f.elements.consent.checked;
  f.onsubmit=async e=>{
    e.preventDefault();const b=Object.fromEntries(new FormData(f));b.consent=f.elements.consent.checked;
    if(b.consent&&await act({action:'join',...b})){closeSheet();travelMode='all';travel()}
  };
}
function newPlan(coffee=false,example=false){
  const n=minutes();
  const start=Math.min(1439,Math.ceil((n+15)/5)*5);
  let draft=example?sampleRoute().stops:coffee?[{place:'banov',minute:start}]:
            [{place:'banov',minute:start},{place:'li',minute:Math.min(1439,start+25)},{place:'river',minute:Math.min(1439,start+65)}];
  const marks=[1,2,3,4,5,6,7,8];
  sheet('post','<h2>'+tr(coffee?'coffeeButton':'publish')+'</h2><p class="muted">'+tr('todayTime')+'</p>'+
    '<form id="postform" class="fields"><div id="editStops"></div>'+
    (!coffee?'<button type="button" id="extra" class="compact">'+icon('plus',16)+tr('addStop')+'</button>'+
      '<label>'+tr('whatShare')+select('share',['walk','taxi','meal','guide'],'walk',k=>tr('share_'+k))+'</label>':hint(tr('coffeeWhen')))+
    '<label>'+tr('capacity')+select('seats',marks,2,x=>tr('people',x))+'</label>'+
    '<p class="form-error" role="alert"></p><button class="action" type="submit">'+tr('publishNow')+icon('arrow',18)+'</button></form>');
  const form=$('#postform');
  function collect(){
    return draft.map((s,i)=>({place:coffee?'banov':form.elements['p'+i].value,minute:dayMinute(form.elements['m'+i].value)}));
  }
  function controls(){
    $('#editStops').innerHTML=draft.map((s,i)=>'<div class="editStop"><span class="number">'+(i+1)+'</span>'+
      '<label><span class="sr">'+tr('timeLabel')+'</span><input type="time" name="m'+i+'" value="'+hhmm(s.minute)+'" required></label>'+
      (coffee?'<span>'+tr('restaurant')+'</span>':'<label><span class="sr">'+tr('stop')+'</span>'+select('p'+i,places,s.place)+'</label>'+
        '<button data-remove="'+i+'" type="button" aria-label="'+tr('remove')+'" '+(draft.length===2?'disabled':'')+'>'+icon('minus',18)+'</button>')+'</div>').join('');
    if(!coffee)$('#extra').disabled=draft.length>=5;
  }
  controls();
  $('#editStops').onclick=e=>{
    const btn=e.target.closest('[data-remove]');if(!btn||draft.length<3)return;
    draft=collect();draft.splice(+btn.dataset.remove,1);controls();
  };
  if(!coffee)$('#extra').onclick=()=>{
    draft=collect();
    if(draft.length>=5)return;
    const next=places.find(k=>draft.every(s=>s.place!==k));
    draft.push({place:next,minute:Math.min(draft.at(-1).minute+40,1439)});controls();
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    const stops=collect();
    const fail=msg=>$('.form-error').textContent=tr(msg);
    if(new Set(stops.map(s=>s.place)).size!==stops.length)return fail('unique');
    if(stops.some((s,i)=>!Number.isInteger(s.minute)||s.minute<=(i?stops[i-1].minute:minutes())))return fail('schedule');
    const submitted=await act({action:'publish',kind:coffee?'coffee':'walk',stops,share:coffee?'coffee':form.elements.share.value,seats:+form.elements.seats.value});
    if(submitted){travelMode='all';closeSheet();travel();$('#view').scrollTop=0}
    else fail('updated');
  };
}
async function handleTravel(data,button){
  const [command,route,person]=(data.act||'').split(':');
  const id=Number(route);
  const r=state.routes.find(item=>item.id===id);
  switch(command){
    case 'join':openConsent();break;
    case 'me':sheet('leave','<h2>'+tr('openProfile')+'</h2>'+profileView(state.profile)+hint(tr('leaveCheck'))+el('leave',tr('leave'),'action'));break;
    case 'leave':if(await act({action:'leave'})){closeSheet();travelMode='all';travel()}break;
    case 'post':newPlan();break;
    case 'useSample':newPlan(false,true);break;
    case 'coffeePost':newPlan(true);break;
    case 'filter':travelMode=route;travel();break;
    case 'review':document.querySelector('[data-plan="'+id+'"] .requests')?.scrollIntoView({block:'center'});break;
    case 'apply':
      if(!r||!r.left){toast(tr('full'));return}
      sheet('apply','<h2>'+tr('apply')+'</h2>'+profileView(r.profile)+'<label class="selectRow">'+tr('howmany')+
         select('people',Array.from({length:r.left},(_,i)=>i+1),1,n=>tr('people',n))+'</label>'+
         el('sendApply:'+id,tr('apply'),'action'));
      break;
    case 'sendApply':
      if(await act({action:'apply',id,people:+$('#sheet select').value})){closeSheet();toast(tr('requested'))}
      else{closeSheet();await act({action:'beat'})}
      break;
    case 'accept':case 'decline':
      if(!await act({action:command,id,application:Number(person)}))await act({action:'beat'});
      break;
    case 'withdraw':await act({action:'withdraw',id});break;
    case 'closePlan':sheet('confirm','<h2>'+tr('closePlan')+'</h2>'+hint(tr('confirmClose'))+el('confirmClose:'+id,tr('confirmAct'),'action'));break;
    case 'confirmClose':if(await act({action:'close',id}))closeSheet();break;
  }
}
