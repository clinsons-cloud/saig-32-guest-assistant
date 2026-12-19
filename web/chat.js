// Service topics are detected on the device. The network body contains only approved IDs.
const sections=['meal','stay','facility','transport','near','story','together'];
const cards=['taxi','coffee','diet','guide','ride','meal','noodle','gift'];
const linkCard={address:'taxi',taxi:'taxi',airport:'taxi',coffee:'coffee',diet:'diet',museum:'guide',noodles:'noodle',gift:'gift'};
const groups={hotel:'Ctrip',trip:'Trip.com',map:'AMap',heritage:'Wuhan.gov.cn',opening:'Wuhan.gov.cn',
              walk:'Wuhan.gov.cn',metro:'Wuhan.gov.cn',river:'Wuhan.gov.cn',museum:'Wuhan.gov.cn',airport:'Wuhan.gov.cn'};
let showing='',tourLanguage=1,requestNo=0;
function sourceLink(s){
  const [name,url]=book.sources[s];
  return url?'<a href="'+safe(url)+'" class="source" target="_blank" rel="noreferrer" title="'+safe(name)+'">'+
    tr('source')+' · '+(lang===0||lang===4?name:groups[s])+icon('source',14)+'</a>':'<small class="source">'+tr(s+'Source')+'</small>';
}
function factBody(k){
  const data=book.facts[k];
  return '<p>'+data.texts[lang][1]+'</p>'+sourceLink(data.source)+
    (['airport','station'].includes(k)?sourceLink('metro'):'')+(linkCard[k]?el('card-'+linkCard[k],icon('card',18)+tr('card'),'compact'):'')+
    (k==='travel'?el('travel',icon('travel',18)+tr('travel'),'compact'):'')+
    (['front','arrival','departure','bill','wake'].includes(k)?helpNumber():'')+
    (['help','diet','coffee','lift','table'].includes(k)?helpButton():'');
}
function faq(){
  const pane=showCards?'<div class="card-grid">'+cards.map(k=>el('card-'+k,icon(k==='coffee'?'coffee':'card',23)+
    '<span>'+tr(k+'Card')+'</span>'+icon('next',15),'cardTile')).join('')+'</div>':
    '<div class="filters">'+sections.map(k=>el('group-'+k,tr(k),currentGroup===k?'chip on':'chip')).join('')+'</div>'+
    '<div class="rows">'+Object.entries(book.facts).filter(([,it])=>it.group===currentGroup).map(([k,it])=>
        '<details '+(k==='breakfast'?'open':'')+'><summary>'+it.texts[lang][0]+icon('down',18)+'</summary><div class="answer">'+factBody(k)+'</div></details>').join('')+'</div>';
  put(heading('faq')+'<div class="switch">'+el('faq-pane',tr('questions'),showCards?'':'active')+el('card-pane',tr('cards'),showCards?'active':'')+'</div>'+pane+
      '<section class="callOptions">'+helpButton()+helpNumber()+'</section>');
}
function demand(k,update=false){
  if(!update)tourLanguage=lang===0?1:lang;
  const choice=k==='guide'?'<label class="selectRow">'+tr('cardLang')+'<select id="guideLang">'+ids.map((id,i)=>
    '<option value="'+i+'" '+(i===tourLanguage?'selected':'')+'>'+tr(id)+'</option>').join('')+'</select></label>':'';
  const req=i=>tr(k+'Ask',tr(ids[tourLanguage],'',i),i);
  sheet('demand','<span class="overline">'+tr('cardHint')+'</span><h2>'+tr(k+'Card')+'</h2>'+choice+
    '<div class="demand"><strong lang="zh-CN">'+req(0)+'</strong><hr><div lang="'+locales[lang||1]+'">'+req(lang||1)+'</div></div>',k);
  if(k==='guide')$('#guideLang').onchange=e=>{tourLanguage=Number(e.target.value);demand(k,true)};
}
function old(){
  put(heading('old')+'<button class="landscape" data-picture="banov">'+drawing('banov')+icon('pic',20)+'</button>'+
    ['built','brick','opening'].map((id,i)=>'<article class="chapter"><div class="overline">'+['1901 — 1910','01 + 02','2024'][i]+'</div><h2>'+
    book.facts[id].texts[lang][0]+'</h2>'+factBody(id)+'</article>').join(''));
}
function near(){
  put(heading('near')+'<section class="placeList">'+[['li','walk'],['river','river'],['museum','museum'],['coffee','coffee'],['dining','noodles'],['banov','gift']].map(([k,f])=>
    '<article class="placeEntry"><button class="miniPic" data-picture="'+k+'" aria-label="'+tr('picture')+'">'+drawing(k)+'</button><details><summary>'+
    book.facts[f].texts[lang][0]+icon('down',18)+'</summary><div class="answer">'+factBody(f)+'</div></details></article>').join('')+'</section>'+
    el('travel',icon('route')+tr('travel'),'action'));
}
function sensitive(text){
  const cleaned=text.normalize('NFKC');
  return /(?:证件|證件|身份证|身份證|护照|護照|签证号|通行证|港澳证|住址|卡号|信用卡|密码|密碼|房号|房號|passport|identification|id[ -]?(card|number)|reisepass|ausweis|여권|신분증|주민등록|비밀번호|객실 번호|@|https?:|[\d０-９](?:[\s./-]*[\d０-９]){5,}|\b[a-z]{1,3}[0-9]{4,}\b)/iu.test(cleaned);
}
function topicIds(raw,topics){
  const norm=s=>s.normalize('NFKC').toLowerCase().replace(/[\u2010-\u2015\u2019().,;?!'"，。？！、_-]+/gu,' ').replace(/\s+/g,' ').trim();
  const text=norm(raw);
  const found=[];
  for(const [id,[,patterns]] of Object.entries(topics)){
    let first=1e6;
    for(let word of patterns){
      word=norm(word);
      if(!word)continue;
      const index=/^[a-z]+( [a-z]+)*$/.test(word)&&!['allerg','vegetar','spazier','raucher','öffnungszeit'].includes(word)
        ?(' '+text+' ').indexOf(' '+word+' '):text.indexOf(word);
      if(index>=0&&index<first)first=index;
    }
    if(first!==1e6)found.push({id,first});
  }
  let keys=found.sort((a,b)=>a.first-b.first).map(o=>o.id);
  if(keys.includes('unknown')&&keys.includes('breakfast')&&keys.includes('included')&&/room rate|房价含早|房費包/.test(text))keys=keys.filter(k=>k!=='unknown');
  if(keys.includes('unknown'))return ['unknown'];
  if(keys.includes('breakfast')&&/点餐|點餐|点单|點單|怎么点|order|bestell|주문/.test(text)&&!/几点|when|close|时间|几时/.test(text))keys=keys.filter(k=>k!=='hours');
  return keys.slice(0,12);
}
function chat(){
  put('<div class="titleRow">'+heading('askTitle')+el('clearChat',icon('close',19),'round')+'</div>'+hint(tr('privacy'))+
    '<div class="chat-log">'+chats.map(turn=>{
      const items=turn.reply?.ids||[];
      let body=turn.blocked?hint(tr('blocked'))+helpNumber():turn.wait?'<p class="thinking">'+tr('working')+'</p>':
        items.length?items.map(k=>'<div class="answer">'+factBody(k)+'</div>').join('')+(turn.reply.source==='model'?'':hint(tr('offline'))):'<p>'+tr('sorry')+'</p>';
      if(!turn.blocked&&!turn.wait){
        const requested=new Set();
        if(turn.keys.includes('ride'))requested.add('ride');
        if(turn.keys.includes('mealshare'))requested.add('meal');
        for(const id of requested)body+=el('card-'+id,tr(id+'Card'),'compact');
        if((turn.keys.includes('travel')&&!items.includes('travel'))||turn.keys.includes('ride')||turn.keys.includes('mealshare')){
          if(!items.includes('travel'))body+=el('travel',tr('travel'),'compact');
        }
        if(!items.includes('help')&&!items.some(k=>['diet','coffee','lift','table'].includes(k)))body+=helpButton();
        if(!items.length&&!items.includes('front'))body+=helpNumber();
      }
      return (turn.blocked?'':'<div class="question">'+safe(turn.raw)+'</div>')+'<div class="response">'+portrait+'<article>'+body+'</article></div>';
    }).join('')+'</div><div class="promptList">'+['breakfast','luggage','built','travel'].map(k=>el('prompt-'+k,book.facts[k].texts[lang][0],'chip')).join('')+'</div>');
  if(chats.length){
    const last=document.querySelector('.response:last-child');
    if(last)$('#view').scrollTop=last.offsetTop-88;
  }
}
function localPick(keys){
  if(keys.includes('unknown'))return [];
  const list=keys.filter(k=>book.facts[k]&&(!['hours','included'].includes(k)||keys.includes('breakfast')))
    .filter(k=>k!=='breakfast'||!keys.some(t=>t==='included'||t==='hours'))
    .filter(k=>k!=='restaurant'||!keys.some(t=>['coffee','breakfast','table','diet'].includes(t)))
    .filter(k=>k!=='walk'||!keys.some(t=>['metro','airport','station','river','museum'].includes(t)));
  if(keys.includes('ride')||keys.includes('mealshare'))list.unshift('travel');
  if(keys.includes('sugar')&&!keys.includes('coffee'))list.push('coffee');
  return [...new Set(list)].slice(0,3);
}
async function askNow(force){
  const field=$('#prompt');
  const raw=force?book.facts[force].texts[lang][0]:field.value.trim();
  if(!raw){go('chat');field.focus();return}
  field.value='';field.blur();
  const blocked=sensitive(raw);
  const keys=blocked?[]:force?[force,...(['hours','included'].includes(force)?['breakfast']:[])]:topicIds(raw,book.topics);
  const turn={raw:blocked?'':raw,blocked,keys,wait:!blocked};
  chats=chats.slice(-4);chats.push(turn);
  serviceReason=keys.includes('breakfast')?'breakfast':keys.includes('coffee')?'coffee':keys.some(k=>['metro','airport','taxi'].includes(k))?'transport':'question';
  closeSheet();view='chat';redraw();
  if(blocked)return;
  try{turn.reply=await api('/api/ask',{lang:ids[lang],topics:keys})}
  catch{turn.reply={ids:localPick(keys),source:'fallback'}}
  turn.wait=false;
  if(view==='chat'&&chats.includes(turn))chat();
}
function handleChat(a){
  const key=a.act||'';
  if(key==='faq-pane'||key==='card-pane'){
    showCards=key==='card-pane';faq();
  }else if(key.startsWith('group-')){
    currentGroup=key.slice(6);faq();$('#view').scrollTop=0;
  }else if(key.startsWith('card-'))demand(key.slice(5));
  else if(key.startsWith('prompt-'))askNow(key.slice(7));
  else if(key==='clearChat'){chats=[];go('home')}
  else return false;
  return true;
}
