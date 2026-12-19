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
  const coord=k=>k==='museum'?[720,660]:points[k];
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
  const all=segments.flatMap(x=>x.pts);
  const axis=i=>all.map(p=>p[i]);
  const low=[0,1].map(i=>Math.min(...axis(i))), high=[0,1].map(i=>Math.max(...axis(i)));
  const scale=Math.min((WP-63)/(high[0]-low[0]||1),(HP-47)/(high[1]-low[1]||1));
  const toView=([x,y])=>[(x-(low[0]+high[0])/2)*scale+WP/2,(y-(low[1]+high[1])/2)*scale+HP/2];
  const d=pts=>'M'+pts.map(p=>toView(p).map(x=>x.toFixed(1)).join(' ')).join('L');
  const bins=[[],[]];
  for(const [major,pts] of roads){
    if(pts.every(p=>p[0]<low[0]-WP/scale||p[0]>high[0]+WP/scale||p[1]<low[1]-HP/scale||p[1]>high[1]+HP/scale))continue;
    bins[major===1?1:0].push(d(pts));
  }
  const route=segments.map(x=>'<path d="'+d(x.pts)+'" class="'+(x.cross?'cross':'street-route')+'"/>').join('');
  const river=d([[1600,-1000],[1170,-100],[958,280],[716,730],[382,1288],[198,1700],[560,1800],[1420,600],[1930,-1100]]);
  const labels=[];
  const buttons=marks.map((m,i)=>{
    const [x,y]=toView(m);
    let a=x,b=y;
    for(let step=0;step<16 && labels.some(([c,f])=>Math.hypot(a-c,b-f)<32);step++){
      const radius=32+12*Math.floor(step/6);
      a=Math.max(19,Math.min(WP-19,x+Math.cos(step*2.4)*radius));
      b=Math.max(18,Math.min(HP-18,y+Math.sin(step*2.4)*radius));
    }
    labels.push([a,b]);
    return '<button type="button" class="mapPin" aria-label="'+(i+1)+' '+tr(stops[i].place)+'" data-picture="'+stops[i].place+'" style="left:'+a/WP*100+'%;top:'+b/HP*100+'%">'+(i+1)+'</button>';
  }).join('');
  const links=labels.map(([x,y],i)=>{const [a,b]=toView(marks[i]);return x===a&&b===y?'':'<line x1="'+x+'" y1="'+y+'" x2="'+a+'" y2="'+b+'" stroke="var(--accent)" stroke-width="1.5"/>'}).join('');
  const bg= crosses?'<path d="M0 100Q110 86 187 96T344 98L344 137Q254 131 164 127T0 138Z" fill="var(--water)" opacity=".6"/>':
    '<path d="'+river+'Z" fill="var(--water)"/><path class="street" d="'+bins[0].join('')+'"/><path class="street mainroad" d="'+bins[1].join('')+'"/>';
  return '<div class="routeMap" aria-label="'+tr('mapLabel')+'"><svg viewBox="0 0 344 166" aria-hidden="true">'+bg+
    '<g class="routeRim">'+route+'</g><g class="routeInk">'+route+'</g>'+links+'</svg>'+buttons+
    '<span class="map-note">'+tr('mapLabel')+'</span></div><div class="credit">'+(crosses?tr('cross'):'<a href="https://www.openstreetmap.org/copyright" rel="noreferrer" target="_blank">© OpenStreetMap · ODbL</a>')+'</div>';
}
