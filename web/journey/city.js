/* 真实街道地图渲染：OpenStreetMap 矢量数据（ODbL）+ Leaflet 交互（BSD-2）。全部离线内嵌，不请求瓦片服务器。 */
(function(){
const D=window.MAPDATA,[OX,OY]=D.o,Q=D.q,LI={s:0,h:1,e:2,d:3};
const wx=l=>(l+180)/360,wy=a=>{const s=Math.sin(a*Math.PI/180);return .5-Math.log((1+s)/(1-s))/(4*Math.PI)};
function dec(a){const n=a.length/2,o=new Float64Array(a.length);let x=0,y=0,b=[9,9,-9,-9];
  for(let i=0;i<n;i++){x+=a[2*i];y+=a[2*i+1];const X=wx(OX+x/Q),Y=wy(OY+y/Q);o[2*i]=X;o[2*i+1]=Y;
    if(X<b[0])b[0]=X;if(Y<b[1])b[1]=Y;if(X>b[2])b[2]=X;if(Y>b[3])b[3]=Y}
  return{p:o,b}}
const toLL=a=>{const r=[];let x=0,y=0;for(let i=0;i<a.length;i+=2){x+=a[i];y+=a[i+1];r.push([OY+y/Q,OX+x/Q])}return r};
const poly=a=>a.map(r=>({rings:r.map(dec)}));
const V={w:poly(D.w),p:poly(D.p),b:D.b.map(([h,r])=>({h,rings:[dec(r)]})),r:D.r.map(([c,n,t,L])=>({c,n,t,L:L.map(dec)})).sort((a,b)=>b.c-a.c),m:D.m.map(dec)};
const legs=D.legs.map(l=>({...l,ll:toLL(l.c),w:dec(l.c)}));
/* 水体与地标名称：四语 */
const WATER=[[114.3087,30.5905,['长江','長江','Yangtze River','Jangtse'],19,-54],[114.2915,30.5635,['长江','長江','Yangtze River','Jangtse'],19,-66],[114.2745,30.5665,['汉江','漢江','Han River','Han-Fluss'],13,0],[114.370,30.549,['东湖','東湖','East Lake','Donghu-See'],18,0],[114.3277,30.5703,['沙湖','沙湖','Sha Lake','Shahu-See'],14,0]];
const LAND=[[114.29705,30.54708,['黄鹤楼','黃鶴樓','Yellow Crane Tower','Kranichpagode'],12.6],[114.3597,30.5637,['湖北省博物馆','湖北省博物館','Hubei Provincial Museum','Provinzmuseum Hubei'],14],[114.2920,30.57858,['江汉关大楼','江漢關大樓','Customs House','Zollhaus Jianghanguan'],13.7],[114.29437,30.5886,['巴公房子','巴公房子','Banov Mansion','Banov-Haus'],14.6],[114.29447,30.58903,['八七会议会址','八七會議會址','August 7 Meeting Site','Stätte der 7.-August-Konferenz'],16],[114.29738,30.59080,['俄国领事馆旧址','俄國領事館舊址','Former Russian Consulate','Ehem. russisches Konsulat'],15.6],[114.28758,30.58644,['武汉美术馆','武漢美術館','Wuhan Art Museum','Kunstmuseum Wuhan'],14.8],[114.29553,30.59203,['圣母无原罪堂','聖母無原罪堂','Immaculate Conception Church','Kirche Mariä Empfängnis'],15.6],[114.41915,30.6096,['武汉站','武漢站','Wuhan Railway Station','Bahnhof Wuhan'],12],[114.3110,30.5332,['武昌站','武昌站','Wuchang Railway Station','Bahnhof Wuchang'],12.6],[114.3715,30.5652,['东湖听涛景区','東湖聽濤景區','Tingtao Scenic Area','Uferpark Tingtao'],14]];
const REG=[[114.283,30.599,['汉口','漢口','Hankou','Hankou']],[114.322,30.546,['武昌','武昌','Wuchang','Wuchang']]];
const css=k=>getComputedStyle(document.documentElement).getPropertyValue(k).trim();
const FONT='-apple-system,BlinkMacSystemFont,"PingFang SC","Noto Sans SC",sans-serif';
const City=L.Renderer.extend({options:{padding:.3,lang:'s'},
  _initContainer(){this._container=L.DomUtil.create('canvas','leaflet-zoom-animated');this.ctx=this._container.getContext('2d')},
  _destroyContainer(){L.DomUtil.remove(this._container);delete this._container;delete this.ctx},_updatePaths(){},_onZoomEnd(){},
  setLang(l){this.options.lang=l;this._map&&this._update()},
  _update(){if(this._map._animatingZoom&&this._bounds)return;L.Renderer.prototype._update.call(this);
    const b=this._bounds,s=b.getSize(),k=Math.min(2,devicePixelRatio||1),c=this._container;L.DomUtil.setPosition(c,b.min);
    c.width=k*s.x;c.height=k*s.y;c.style.width=s.x+'px';c.style.height=s.y+'px';
    const o=this._map.getPixelOrigin(),S=256*Math.pow(2,this._zoom);this.ctx.setTransform(k,0,0,k,0,0);this.draw(S,o.x+b.min.x,o.y+b.min.y,s.x,s.y,this._zoom)},
  draw(S,ox,oy,W,H,z){const g=this.ctx,li=LI[this.options.lang],vb=[ox/S,oy/S,(ox+W)/S,(oy+H)/S];
    const C={};['land','water','park','bld','road','case','main','maincase','text','wtext','halo','metro','house'].forEach(k=>C[k]=css('--m-'+k));
    const hit=b=>b[2]>=vb[0]&&b[0]<=vb[2]&&b[3]>=vb[1]&&b[1]<=vb[3];
    const path=(o,cl)=>{const p=o.p;g.moveTo(p[0]*S-ox,p[1]*S-oy);for(let i=2;i<p.length;i+=2)g.lineTo(p[i]*S-ox,p[i+1]*S-oy);cl&&g.closePath()};
    const fill=(A,c)=>{g.fillStyle=c;g.beginPath();for(const f of A)if(hit(f.rings[0].b))f.rings.forEach(r=>path(r,1));g.fill('evenodd')};
    g.fillStyle=C.land;g.fillRect(0,0,W,H);fill(V.p,C.park);fill(V.w,C.water);
    if(z>=14.2){fill(V.b.filter(b=>!b.h),C.bld)}
    g.lineCap=g.lineJoin='round';
    if(z>=12){g.strokeStyle=C.metro;g.lineWidth=z>14?2:1.3;g.setLineDash([7,4]);g.beginPath();V.m.forEach(m=>hit(m.b)&&path(m));g.stroke();g.setLineDash([])}
    const B=[5,4.3,3.4,2.5,2.2,1.5,1.6,.8],MIN=[0,0,0,12,13,13.4,13.6,15.4],wd=c=>B[c]*Math.pow(1.52,z-13.2);
    const R=V.r.filter(r=>z>=MIN[r.c]),stroke=(f,c,w)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();for(const r of R)if(f(r))r.L.forEach(l=>hit(l.b)&&path(l));g.stroke()};
    for(let c=7;c>=0;c--)stroke(r=>r.c===c&&!r.t,c<2||c===4?C.maincase:C.case,wd(c)+(z>14?2.2:1.5));
    for(let c=7;c>=0;c--)stroke(r=>r.c===c&&!r.t,c<2||c===4?C.main:C.road,wd(c));
    g.globalAlpha=.55;g.setLineDash([5,5]);stroke(r=>r.t&&r.c<5,C.maincase,Math.max(1.4,wd(2)*.6));g.setLineDash([]);g.globalAlpha=1;
    fill(V.b.filter(b=>b.h),C.house);
    for(const ps of[0,1])for(const l of this.options.routeLegs){g.strokeStyle=css(ps?'--m-route':'--m-routecase');g.lineWidth=ps?4.5:8;g.setLineDash(ps&&l.m==='foot'?[1,8]:[]);g.beginPath();path(l.w);g.stroke()}g.setLineDash([]);
    /* ---- 注记 ---- */
    const boxes=[],free=(x,y,w,h)=>{for(const b of boxes)if(x<b[2]&&x+w>b[0]&&y<b[3]&&y+h>b[1])return false;return true},take=(x,y,w,h)=>boxes.push([x,y,x+w,y+h]);
    (this.options.keep||[]).forEach(([lo,la,dx,hang])=>{const x=wx(lo)*S-ox,y=wy(la)*S-oy;take(x+dx-19,hang?y-4:y-44,38,48)});
    const txt=(t,x,y,c,f,hw)=>{g.font=f;g.lineWidth=hw||4;g.strokeStyle=C.halo;g.fillStyle=c;g.strokeText(t,x,y);g.fillText(t,x,y)};
    g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
    for(const[lo,la,n,sz,rot]of WATER){const x=wx(lo)*S-ox,y=wy(la)*S-oy,q=sz*(z<12.4?.8:1);if(x<0||y<0||x>W||y>H||!(rot?free(x-26,y-34,52,68):free(x-36,y-11,72,22)))continue;g.save();g.translate(x,y);g.rotate(rot*Math.PI/180);g.font='italic 600 '+q+'px Georgia,"Songti SC","Noto Serif CJK SC",serif';g.fillStyle=C.wtext;g.fillText(li<2?n[li].split('').join('\u2002'):n[li],0,0);g.restore();const w=g.measureText(n[li]).width+20;rot?take(x-30,y-40,60,80):take(x-w/2,y-12,w,24)}
    if(z<13.6)for(const[lo,la,n]of REG){const x=wx(lo)*S-ox,y=wy(la)*S-oy;if(free(x-34,y-12,68,24)){txt(n[li],x,y,C.text,'600 17px '+FONT,5);take(x-34,y-12,68,24)}}
    for(const[lo,la,n,mz]of LAND){if(z<mz)continue;const x=wx(lo)*S-ox,y=wy(la)*S-oy;if(x<-50||y<-20||x>W+50||y>H+20)continue;const f='600 12.5px '+FONT;g.font=f;const w=g.measureText(n[li]).width;
      for(const dy of[13,-14,30,-46]){if(free(x-w/2-2,y+dy-9,w+4,18)){g.fillStyle=C.text;g.beginPath();g.arc(x,y,3,0,7);g.fill();txt(n[li],x,y+dy,C.text,f);take(x-w/2-2,y+dy-9,w+4,18);break}}}
    if(z>=13.1)for(const s of D.s){const x=wx(OX+s[0]/Q)*S-ox,y=wy(OY+s[1]/Q)*S-oy;if(x<0||y<0||x>W||y>H)continue;const f='500 11.5px '+FONT,n=s[2+li];g.font=f;const w=g.measureText(n).width;
      if(!free(x-8,y-8,w+20,16))continue;g.fillStyle=C.wtext;g.beginPath();g.arc(x,y,6.5,0,7);g.fill();g.fillStyle=C.halo;g.font='700 8.5px '+FONT;g.fillText('M',x,y+.5);g.textAlign='left';txt(n,x+10,y,C.wtext,f);g.textAlign='center';take(x-8,y-8,w+20,16)}
    /* 沿路注记 */
    const LM=[12,12,12.6,13.7,99,15.2,15.2,16.4],seen={};
    for(let c=0;c<8;c++){if(z<LM[c])continue;for(const r of R){if(r.c!==c||r.n<0||(r.t&&c>1))continue;const name=D.n[r.n][li];const fs=c<2?13:12;g.font='600 '+fs+'px '+FONT;const ch=[...name],ws=ch.map(q=>g.measureText(q).width+(li<2?2:.35)),tw=ws.reduce((a,b)=>a+b,0);
      for(const l of r.L){if(!hit(l.b))continue;const p=l.p,P=[],cum=[0];for(let i=0;i<p.length;i+=2){const x=p[i]*S-ox,y=p[i+1]*S-oy;const k=P.length;if(k)cum.push(cum[k-1]+Math.hypot(x-P[k-1][0],y-P[k-1][1]));P.push([x,y])}
        const len=cum[cum.length-1];if(len<tw+10)continue;
        const at=d=>{let a=0,b=cum.length-1;while(b-a>1){const m=a+b>>1;cum[m]<=d?a=m:b=m}const t=(d-cum[a])/(cum[b]-cum[a]||1),A=P[a],E=P[b];return[A[0]+(E[0]-A[0])*t,A[1]+(E[1]-A[1])*t]};
        for(let s0=Math.min(30,(len-tw)/2);s0+tw<len;s0+=46){const m=at(s0+tw/2);if(m[0]<10||m[1]<10||m[0]>W-10||m[1]>H-10)continue;
          if((seen[r.n]||[]).some(q=>Math.hypot(q[0]-m[0],q[1]-m[1])<230))continue;
          const A=at(s0),E=at(s0+tw),vt=li<2&&Math.abs(E[1]-A[1])>Math.abs(E[0]-A[0])*1.15,fl=vt||Math.abs(E[0]-A[0])<6?E[1]<A[1]:E[0]<A[0];let d=fl?s0+tw:s0,G=[],ok=true,pa=null;
          for(let i=0;i<ch.length;i++){const h=ws[i]/2,c1=fl?d-h:d+h,u=at(c1-5),v=at(c1+5),q=at(c1);let an=Math.atan2(v[1]-u[1],v[0]-u[0])+(fl?Math.PI:0);if(pa!==null){let da=Math.abs(an-pa)%(2*Math.PI);da=Math.min(da,2*Math.PI-da);if(da>.42){ok=false;break}}pa=an;
            const dr=vt?an-Math.PI/2:an;
            if(!free(q[0]-7,q[1]-7,14,14)){ok=false;break}G.push([ch[i],q[0],q[1],dr]);d+=fl?-ws[i]:ws[i]}
          if(!ok)continue;g.strokeStyle=C.halo;g.fillStyle=C.text;g.lineWidth=3.6;
          for(const pass of[0,1])for(const[t,x,y,a]of G){g.save();g.translate(x,y);g.rotate(a);pass?g.fillText(t,0,0):g.strokeText(t,0,0);g.restore()}
          G.forEach(q=>take(q[1]-7,q[2]-7,14,14));(seen[r.n]=seen[r.n]||[]).push(m);break}}}}
  }});
window.CityMap={legs,
 make(el,{lang,stops,wants,onStop}){
  const map=L.map(el,{zoomControl:false,attributionControl:false,zoomSnap:0,minZoom:11.5,maxZoom:17.5,maxBounds:[[30.480,114.240],[30.665,114.435]],maxBoundsViscosity:1});
  const all=L.latLngBounds(stops.map(s=>s.ll));const PAD={paddingTopLeft:[38,55],paddingBottomRight:[46,54],animate:false};map.fitBounds(all,PAD);
  const names=stops.map(s=>s.place);
  const pairs=names.slice(1).map((n,i)=>names[i]+'-'+n);
  const routeLegs=legs.filter(l=>pairs.includes(l.pair));
  // Reserve a 44 px touch target around each number, including added stops
  // on the same block. The dot stays exactly at the original location.
  const occupied=[];
  const viewport=map.getSize();
  for(const stop of stops){
    const at=map.latLngToContainerPoint(stop.ll);
    const candidates=[];
    for(const hang of [Boolean(stop.hang),!stop.hang]){
      for(const dx of [stop.dx||0,0,12,-12,24,-24,45,-45,62,-62,88,-88]){
        const x=at.x+dx,y=at.y+(hang?22:-22);
        if(x<23||x>viewport.x-23||y<22||y>viewport.y-22)continue;
        const collisions=occupied.filter(p=>Math.abs(x-p.x)<44 && Math.abs(y-p.y)<44).length;
        candidates.push({x,y,dx,hang,cost:collisions*1000+Math.abs(dx-(stop.dx||0))+(hang===!!stop.hang?0:8)});
      }
    }
    const choice=candidates.sort((a,b)=>a.cost-b.cost)[0];
    if(choice){
      stop.dx=choice.dx;stop.hang=choice.hang;occupied.push(choice);
    }
  }
  const city=new City({lang,routeLegs,keep:stops.map(s=>[s.ll[1],s.ll[0],s.dx||0,s.hang])}).addTo(map);
  const mk=stops.map((s,i)=>L.marker(s.ll,{title:(i+1)+' · '+s.name+' · '+s.t,alt:(i+1)+' '+s.name+' '+s.t,keyboard:true,icon:L.divIcon({className:'pin',iconSize:[44,44],iconAnchor:[22-(s.dx||0),s.hang?0:44],html:`<svg class="leader" width="44" height="44" aria-hidden="true"><line x1="22" y1="22" x2="${22-(s.dx||0)}" y2="${s.hang?0:44}" stroke="var(--m-route)" stroke-width="2.5" /></svg><span class="no">${i+1}</span><i class="pt" style="left:${22-(s.dx||0)}px;top:${s.hang?0:44}px"></i>`})}).addTo(map).on('click',()=>onStop(i)));
  /* 想去的地点离酒店很近，放大到街巷级才显示，避免压住编号 */
  const wl=L.layerGroup((wants||[]).map(w=>L.marker(w.ll,{title:w.name,zIndexOffset:-1000,icon:L.divIcon({className:'pin want',iconSize:[44,44],iconAnchor:[22-(w.dx||0),22],html:'<span class="no">+</span>'})})));
  const wz=()=>map.getZoom()>=16?wl.addTo(map):wl.remove();map.on('zoomend',wz);wz();
  return{map,fit:()=>map.fitBounds(all,PAD),theme(){city._update()},focus(i){mk.forEach((m,k)=>m.getElement().classList.toggle('on',k===i));if(i!=null)map.setView(stops[i].ll,15.5,{animate:false})}}
 }};
})();
