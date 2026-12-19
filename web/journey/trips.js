// The map and short cards refer to the same stop IDs as the published schedule.
export const places={
  banov:[30.58858,114.29438,'dome','洞庭街73号 · 武汉风貌巴公邸酒店','built','https://www.wuhan.gov.cn/sy/whyw/202205/t20220525_1976737.shtml'],
  museum:[30.5640,114.3597,'bells','东湖路160号 · 湖北省博物馆','aboutMuseum','https://www.hbww.org.cn/zgzb/p/4695.html'],
  han:[30.5566,114.3355,'','楚河汉街地铁站','aboutHan'],
  lake:[30.5652,114.3690,'lake','东湖听涛景区','aboutLake','https://www.wuhan.gov.cn/zjwh/whrw/202601/t20260108_2708619.shtml'],
  tower:[30.54708,114.29705,'','黄鹤楼公园 · 武昌蛇山','aboutTower','https://ylj.wuhan.gov.cn/zwgk/zwxxgkzl_12298/jggk_12304/xsdwszjzz_12308/202001/t20200110_726398.shtml'],
  clock:[30.5789,114.2915,'customs','沿江大道 · 江汉关大楼','aboutClock'],
  li:[30.5900,114.2958,'lhp','黎黄陂路','walk'],
  river:[30.5859,114.2981,'','汉口江滩','river'],
  ping:[30.58467,114.2921,'','平和打包厂','walk'],
  station:[30.5962,114.29197,'','大智门火车站旧址','walk'],
  bank:[30.5829,114.2942,'','汉口汇丰银行旧址','walk']
};
export const dayIndex=n=>Math.floor((n+28800)/86400);
export const timeOf=m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
export const guardian=kind=>['kids','familyGuide'].includes(kind);
export const guide=kind=>['guide','familyGuide'].includes(kind);
export const icons={kids:'family',familyGuide:'guide',guide:'guide',taxi:'car',meal:'meal',coffee:'meal',walk:'globe'};
export const nations=['','DE','AT','CH','HK','FR','GB','US','CA','CN','KR','JP','AU','NL','OTHER'];
export const statusOrder={accepted:0,pending:1,declined:2,closed:3};
export function matches(route,plan,now,me,filter){
  const other=route.profile;
  if(filter.party&&filter.party!==other.party)return false;
  if(filter.kind==='guide'?!guide(route.share):filter.kind&&filter.kind!==route.share)return false;
  if(filter.region&&(!me.region||!other.region||me.region==='OTHER'||other.region==='OTHER'||
    ((me.region===other.region)!==(filter.region==='sameN'))))return false;
  if(filter.spoken&&me.language!==other.language)return false;
  if(!filter.match)return true;
  if(route.state!=='open'||!route.left||other.language!==me.language||route.kind==='coffee')return false;
  if(guardian(route.share)&&(me.party!=='family'||route.left<2))return false;
  if(dayIndex(route.departure)!==dayIndex(now)+plan.day)return false;
  // Sharing a starting table alone is not a route match.
  return route.stops.some(r=>r.place!=='banov'&&plan.stops.some(p=>p.place===r.place&&Math.abs(p.minute-r.minute)<=60));
}
// Only offer places along the current trip. External sites get no guest data.
export function along(stops){
  const suggestions={
    banov:[['food','tea','lhp','黎黄陂路 早餐 热干面','noodle'],['shop','giftStop','lanling','黎黄陂路 武汉茶叶 明信片','gift']],
    museum:[['guide','cityGuide','bells','湖北省博物馆 讲解','guide']],
    lake:[['experience','picnic','lake','东湖听涛 行吟阁',''],['food','eats','lake','东湖听涛 热干面','noodle']],
    tower:[['experience','viewTower','','黄鹤楼公园',''],['food','eats','','黄鹤楼 热干面','noodle']],
    clock:[['shop','giftStop','customs','江汉关 明信片 文创','gift']],
    han:[['food','eats','','楚河汉街 热干面','noodle'],['shop','giftStop','','楚河汉街 武汉伴手礼','gift']],
    li:[['food','tea','lhp','黎黄陂路 早餐','noodle']],
  };
  return stops.flatMap(({place,minute})=>(suggestions[place]||[]).map(([kind,title,img,term,card])=>
    ({place,minute,kind,title,img,term,card,icon:{guide:'guide',food:'meal',shop:'bag',experience:'boat'}[kind]})));
}
