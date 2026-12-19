// Render local street geometry with the route fitted to the screen. ODbL attribution stays visible.
let streetData;
async function loadStreets(){
  const req=await fetch('/streets.json');
  if(!req.ok)throw Error('network');
  streetData=await req.json();
}
function routeMap(stops){
  if(!streetData||stops.length<2)return '';
  const {roads,points,legs}=streetData;
  const crosses=stops.some(s=>s.place==='museum');
  const WP=344,HP=166;
  // The museum is an inset across the river, not a routed walking leg.
  const museum=[0,0];
  const coord=k=>k==='museum'?museum:points[k];
  const marks=stops.map(x=>coord(x.place));
  const segments=[];
  for(let i=1;i<stops.length;i++){
    const a=stops[i-1].place,b=stops[i].place;
    if([a,b].includes('museum')){
      segments.push({pts:[coord(a),coord(b)],cross:true});
    }else{
      const leg=legs[[a,b].sort().join('-')][1];
      segments.push({pts:a<b?leg:[...leg].reverse(),cross:false});
    }
  }
  const all=segments.flatMap(x=>x.pts).filter(p=>p!==museum);
  const axis=i=>all.map(p=>p[i]);
  const low=[0,1].map(i=>Math.min(...axis(i))), high=[0,1].map(i=>Math.max(...axis(i)));
  const localW=crosses?220:WP;
  const scale=Math.min((localW-68)/Math.max(120,high[0]-low[0]),(HP-52)/Math.max(120,high[1]-low[1]));
  const toView=p=>p===museum?[295,131]:[(p[0]-(low[0]+high[0])/2)*scale+localW/2,(p[1]-(low[1]+high[1])/2)*scale+HP/2];
  const d=pts=>'M'+pts.map(p=>toView(p).map(x=>x.toFixed(1)).join(' ')).join('L');
  const bins=[[],[]];
  for(const [major,pts] of roads){
    if(pts.every(p=>p[0]<low[0]-WP/scale||p[0]>high[0]+WP/scale||p[1]<low[1]-HP/scale||p[1]>high[1]+HP/scale))continue;
    bins[major===1?1:0].push(d(pts));
  }
  const route=segments.map(x=>'<path d="'+d(x.pts)+'" class="'+(x.cross?'cross':'street-route')+'"/>').join('');
  const river=d([[1600,-1000],[1170,-100],[958,280],[716,730],[382,1288],[198,1700],[560,1800],[1420,600],[1930,-1100]]);
  // Each pin is a time label. Keep boxes apart and link displaced ones to their stop.
  const labels=[];
  const centers=marks.map(toView);
  const buttons=centers.map(([x,y],i)=>{
    let fit=null;
    for(const sign of [1,-1]){
      const xs=[Math.max(46,Math.min(WP-46,x+26*sign)),46,130,214,298];
      const ys=[Math.max(20,Math.min(HP-20,y)),20,62,104,146];
      for(const a of xs)for(const b of ys){
        if(labels.some(t=>Math.abs(t.a-a)<87&&Math.abs(t.b-b)<35))continue;
        const pin=a-26*sign;
        const blocked=centers.slice(i+1).filter(([u,v])=>Math.abs(u-a)<54&&Math.abs(v-b)<28).length;
        const score=Math.hypot(pin-x,b-y)+blocked*48+(sign===1?0:0.2);
        if(!fit||fit.score>score)fit={a,b,pin,sign,score};
      }
    }
    // Dense routes have at most five stops. Fall back to a 3 × 4 grid.
    if(!fit){
      for(const a of [46,172,298])for(const b of [20,62,104,146]){
        if(!labels.some(t=>Math.abs(t.a-a)<85&&Math.abs(t.b-b)<33))fit={a,b,pin:a-26,sign:1};
      }
    }
    const {a,b,sign}=fit;labels.push(fit);
    const time=hhmm(stops[i].minute);
    return '<button type="button" class="mapPin'+(sign<0?' before':'')+'" aria-label="'+(i+1)+' · '+time+' · '+tr(stops[i].place)+'" data-picture="'+stops[i].place+'" style="left:'+a/WP*100+'%;top:'+b/HP*100+'%"><b>'+(i+1)+'</b><time>'+time+'</time></button>';
  }).join('');
  const links=labels.map(({pin,b},i)=>{
    const [x,y]=centers[i];
    return Math.hypot(pin-x,b-y)<8?'':'<path d="M'+x+' '+y+'L'+pin+' '+b+'" stroke="var(--accent)" stroke-width="1.8" stroke-dasharray="2 2"/><circle cx="'+x+'" cy="'+y+'" r="3" fill="var(--accent)"/>';
  }).join('');
  const bg='<path class="street" d="'+bins[0].join('')+'"/><path class="street mainroad" d="'+bins[1].join('')+'"/>'+
    (crosses?'<path d="M286 -2Q266 74 176 168H346V-2Z" fill="var(--water)"/><path d="M351 7Q304 83 228 168H351Z" fill="var(--map)"/>':'<path d="'+river+'Z" fill="var(--water)"/>');
  return '<div class="routeMap" aria-label="'+tr('mapLabel')+'"><svg viewBox="0 0 344 166" aria-hidden="true">'+bg+
    '<g class="routeRim">'+route+'</g><g class="routeInk">'+route+'</g>'+links+'</svg>'+buttons+
    '</div><div class="credit"><span>'+(crosses?tr('cross'):tr('mapLabel'))+'</span><a href="https://www.openstreetmap.org/copyright" rel="noreferrer" target="_blank">© OpenStreetMap · ODbL</a></div>';
}
