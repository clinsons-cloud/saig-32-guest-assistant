// Original vector travel vignettes. They are illustrations, not photographs.
const Art=(()=>{
  const icons={
    home:'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z',
    book:'M12 6C8 3 5 4 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M6 9h2m-2 4h2m8-4h2m-2 4h2',
    travel:'M2 19v-2q1-4 6-4t6 4v2M16 13q5 0 6 4v2M8 4a3.3 3.3 0 1 0 .01 6.6A3.3 3.3 0 1 0 8 4M15 4a3.3 3.3 0 1 1 0 6.6',
    near:'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13ZM12 6a3 3 0 1 1-.01 6A3 3 0 1 1 12 6',
    help:'M3 16a9 9 0 0 1 18 0ZM2 19h20M9.5 4h5M12 4v3M6 11l1.8-1.4',
    arrow:'M5 12h14m-6-6 6 6-6 6',next:'m9 6 6 6-6 6',back:'m15 6-6 6 6 6',
    send:'M12 20V4M5 11l7-7 7 7',close:'m5 5 14 14m0-14L5 19',down:'m5 9 7 7 7-7',
    lang:'M12 2a10 10 0 1 1-.01 20A10 10 0 1 1 12 2M2 12h20M12 2c-5 5-5 15 0 20 5-5 5-15 0-20',
    dark:'M20.5 14A9 9 0 0 1 10 3.5 9 9 0 1 0 20.5 14Z',
    light:'M12 7a5 5 0 1 1-.01 10A5 5 0 1 1 12 7M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4M19 5l-1.4 1.4M5 19l1.4-1.4M19 19l-1.4-1.4',
    phone:'M5 3h4l1.7 5.1-2.3 1.7q1.8 4.7 6.1 6.1l1.8-2.5L21 15v4q0 2-2 2C9 21 3 14 3 5q0-2 2-2Z',
    plus:'M5 12h14M12 5v14',minus:'M5 12h14',tick:'m4 12 5 5L20 6',
    coffee:'M3 9h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zm14 1h2a3 3 0 0 1 0 6h-2M6 3v2m4-2v2m4-2v2',
    clock:'M12 3a9 9 0 1 1-.01 18A9 9 0 1 1 12 3M12 7v5l4 2',map:'m2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3ZM9 3v15m6-12v15',
    source:'M13 4h7v7m0-7L10 14M9 5H5Q3 5 3 7v12q0 2 2 2h12q2 0 2-2v-4',
    qr:'M3 3h7v7H3ZM6.5 6.5h.1M14 3h7v7h-7Zm3.5 3.5h.1M3 14h7v7H3Zm3.5 3.5h.1M14 14h3v3h4v4m-7-2v2h2m5-7v1',
    pic:'M3 4h18v16H3zM3 16l6-6 5 5 3-3 4 4M16 8h.01',route:'M5 20A2 2 0 1 0 5 16a2 2 0 0 0 0 4m2-2h9a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h9m-1-3 4 3-4 3',
    card:'M3 5h18v14H3zM7 10h10m-10 4h6',check:'M5 12l5 5L20 7',notice:'M12 8v5m0 3h.01M12 2a10 10 0 1 1-.01 20A10 10 0 1 1 12 2',
    upload:'M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6'
  };
  const icon=(id,w=22)=>'<svg aria-hidden="true" width="'+w+'" height="'+w+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+icons[id]+'"/></svg>';
  const mark='<svg class="mark" viewBox="0 0 40 44" aria-hidden="true"><path d="M1 43V21C1-6 39-6 39 21V43Z" fill="currentColor"/><path d="M6 38V21a14 14 0 0 1 28 0v17ZM6 21h28M14 38V21L10 11m16 27V21l4-10M20 7v31" stroke="var(--paper)" stroke-width="1.45" fill="none"/><circle cx="20" cy="21" r="3" fill="#d99a57"/></svg>';
  const portrait='<svg class="face" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="28" fill="#f2d5a4"/><path fill="#302a26" d="M14 34Q4 25 14 18C9 6 23 4 27 8 37 3 47 13 44 25q5 6-3 12l-10 6Z"/><path d="M6 46q18-17 41-3l4 2A28 28 0 0 1 6 46" fill="#125248"/><path fill="#e4a275" d="M23 31h10v11H23z"/><path d="M18 36l10 5 9-6 3 4-10 16h-4L16 39z" fill="#fffbeb"/><path fill="#be593e" d="M21 40l7 2 7-2-2 7-5-3-6 3Z"/><path fill="#f8c694" d="M15 22Q15 11 28 11t13 11v4q4-3 3 2t-5 3q-3 7-11 7T17 31q-5 0-5-5 0-3 4-1Z"/><path fill="#312c25" d="M14 25q6-1 8-10 8 9 19 8Q37 6 27 9T14 25"/><path stroke="#5a3428" stroke-width="1.6" stroke-linecap="round" d="M22 25v1.4M34 25v1.4m-9 5q3 3 6 0" fill="none"/><path stroke="#d9896f" stroke-width="1.7" d="M17 29h5m12 0h5"/><circle cx="41" cy="32" r="1.6" fill="#fff0c5"/></svg>';
  const times=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
  const p=(d,c,stroke='',w=1)=>'<path d="'+d+'" fill="'+c+'"'+(stroke?' stroke="'+stroke+'" stroke-width="'+w+'"':'')+'/>';
  const r=(x,y,w,h,c,z=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+z+'" fill="'+c+'"/>';
  const e=(x,y,a,b,c)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+a+'" ry="'+b+'" fill="'+c+'"/>';
  const g=(tr,body)=>'<g transform="'+tr+'">'+body+'</g>';
  const t=(x,y,s,body)=>g('translate('+x+' '+y+') scale('+s+')',body);
  const leaf=(x,y,a,color)=>g('translate('+x+' '+y+') rotate('+a+')',p('M0 0Q-11-9 3-22Q12-7 0 0',color));
  const tree=(x,y,s,col)=>t(x,y,s,p('M-3 2 0-90 3 2','#524a37')+times(12,i=>e(Math.cos(i*1.7)*26,-86+Math.sin(i*1.7)*29-(i%4)*5,24+i%4,24,[col,'#596f49','#849557','#9ca55e'][i%4]))+p('M0-84v46m0-16-17-17M0-35l21-31','none','#524f36',2));
  const arch=(x,y,w,h)=>'M'+x+' '+(y+h)+'v-'+(h-w/2)+'a'+w/2+' '+w/2+' 0 0 1 '+w+' 0v'+(h-w/2)+'Z';
  const win=(x,y,s=1,lit=false)=>t(x,y,s,p(arch(0,0,18,36),'#f2d9ac','#885238',1.1)+p(arch(2,2,14,32),lit?'#ffdf96':'#244c4c')+p('M9 2v33M2 12h14M2 23h14','none','#f1c994',1.3)+r(-2,35,22,2.5,'#f5d192'));
  function house(night=false){
    const side=(n,c,shade)=>r(0,0,n*37,155,c)+
      times(31,i=>r(0,i*5,n*37,.65,shade))+
      times(3,j=>r(0,3+52*j,n*37,3,'#f0c597')+times(n,i=>win(9+i*37,12+j*51,1,night&&((i+j)%3!==0))))+
      r(-2,-4,n*37+4,6,'#efc390')+r(-3,-9,n*37+6,5,'#713c31')+r(-3,-12,n*37+6,3,'#edc195');
    return g('matrix(1 -.24 0 1 -27 156)',side(8,'#bb6040','#994a36'))+
      g('matrix(1 .27 0 1 312 87)',side(6,'#98422e','#753c31'))+
      t(269,85,1,side(1.18,'#cf7956','#ad5c42')+r(0,-18,44,7,'#934634')+r(-3,-20,50,3,'#e9b089')+
        p('M1-19Q5-30 15-31L22-49 28-31Q40-27 43-19','#395353')+
        p('M0 107h44l-4 10H4Z','#224940')+p(arch(8,110,27,51),'#28443e','#ebbf90',2)+r(20,117,2,41,'#e5b982'))+
      r(-10,251,520,9,'#8d654b')+p('M0 260H500V320H0Z','#e3c899')+
      p('M0 299l450-34M83 259l27 53m154-53 71 58','none','#caa174',2);
  }
  function shore(night){
    return times(16,i=>r(i*31,135-(i*97)%62,30,115,i%3===1?'#799792':'#a3b5a0'))+
      p('M0 168Q77 139 158 159T480 145V300H0Z',night?'#386369':'#5b9d9a')+
      times(30,i=>r((i*41)%463,175+(i*11)%85,12+(i%3)*17,1.6,i%3===2?'#3f8380':'#efd69b'))+
      p('M0 126Q65 170 134 104Q222 168 339 104Q404 159 480 115','none','#b55a39',2)+
      [134,339].map(x=>r(x-4,100,8,81,'#a34f36')+r(x-7,97,14,7,'#f5c895')).join('')+
      r(0,153,480,7,'#884735')+times(23,i=>r(i*22,138+Math.cos(i)*9,1.2,15-Math.cos(i)*9,'#d0a379'))+
      t(210,202,1,p('M-18 0H53L42 11H-8Z','#f8e3b7')+r(1,-11,32,11,'#c45a38')+r(15,-23,2,13,'#584e40'))+
      p('M0 249H480V310H0Z','#dbb887')+r(0,236,480,4,'#435342')+times(13,i=>r(i*42,233,4,29,'#404d40'));
  }
  function arcade(id,night){
    const bg=r(0,0,500,300,'url(#sky'+id+')');
    return bg+e(361,69,28,28,night?'#f8dda3':'#ffdf9f')+
      p('M-10 112Q40 110 55 98Q84 67 133 95Q174 89 210 109L-10 115M300 135q42-30 89-19t120 9v13','#fff5da')+
      p('M145 55q8-4 13 2 5-10 13-9m-55-13q6-3 9 2 4-6 10-6','none','#475a52',2);
  }
  function coffee(){
    return e(0,21,77,20,'#af7953')+e(1,17,74,19,'#f5e6c9')+e(0,16,56,13,'#cab99b')+
       p('M30-19C78-40 65 15 31 2','none','#faf1db',8)+p('M-42-26Q-38 20 0 20T42-26Z','#ffefd2')+
       p('M-42-25Q-34 23 2 19L16 16Q-11 18-24-21','#dac6a6')+e(0,-25,43,13,'#fff9ef')+
       e(0,-25,36,10.5,'#552b1e')+e(-1,-24,31,8,'#9f522d')+
       p('M0-17Q-35-34 0-27Q32-33 0-17','#f8db9b')+
       p('M-6-44q-14-11-2-22M10-41q8-11-1-20','none','#fff5dbc0',3);
  }
  function flowers(){
    return p('M-5-48Q-45-109-39-126M3-50Q27-121 49-125M2-41Q-8-102 0-148','none','#455333',3)+
      times(9,i=>leaf(i%2?18:-15,-61-i*6,i%2?63:-63,i%2?'#2f5b45':'#607941'))+
      [[-38,-124],[0,-140],[43,-119],[-18,-98],[18,-108]].map(([x,y],i)=>t(x,y,i===1?1:.7,
        times(6,j=>e(8*Math.cos(j*1.047),8*Math.sin(j*1.047),7,7,i%2?'#ffcf74':'#ce5d38'))+e(0,0,5,5,'#fcefca'))).join('')+
      e(5,2,27,7,'#af885c')+p('M-13-57H13Q9-37 20-28Q29-14 12 2H-12Q-29-13-17-33Q-11-39-13-57','#578f79','#315947',2)+r(-15,-57,30,4,'#c89d59');
  }
  function diner(id,night){
    const frame=(x,w)=>r(x,0,w,300,'#1b4037')+r(x+3,0,2,302,'#d6a563')+r(x+w-5,0,2,302,'#9e7746');
    const pane=x=>p('M'+x+' 227V83a65 65 0 0 1 130 0v144','none','#183e35',12)+
      p('M'+(x+65)+' 21v195m-67-134h136m-68 0-46-43m46 43 46-43M'+x+' 143h130','none','#234a3c',4);
    return t(36,1,.92,house(night))+tree(130,222,.65,'#495e39')+tree(420,211,.66,'#284433')+
      p('M0 0H480V235H0Z M18 222V84a66 66 0 1 1 132 0v138Z M174 222V84a66 66 0 1 1 132 0v138Z M330 222V84a66 66 0 1 1 132 0v138Z','url(#wall'+id+')').replace('<path ','<path fill-rule="evenodd" ')+
      [19,175,331].map(pane).join('')+[0,151,307,463].map(x=>frame(x,17)).join('')+
      r(0,211,480,15,'#3b3224')+r(0,211,480,4,'#c8995b')+r(0,226,480,74,'#23463b')+
      [42,414].map(x=>t(x,0,1,r(0,0,3,65,'#46321e')+r(-5,56,13,10,'#c9a868')+p('M-3 63H7Q25 84 31 86H-29Q-17 82-3 63','#604b26')+e(1,87,29,5,'#f7bb62')+e(1,87,20,7,'#ffedb2'))).join('')+
      t(110,254,1,p(arch(-57,-94,108,125),'#253f33','#452e23',9)+p(arch(-51,-88,96,112),'#346051','#bb8d51',3)+times(7,i=>r(-36+i*12,-51,1,53,'#59806a')))+
      e(249,295,247,72,'#bc8554')+e(249,289,247,71,'url(#cloth'+id+')')+
      p('M8 286 139 225H188L69 300H0M289 299l101-65 53 17-65 48Z','#efd8a4')+
      e(117,265,51,13,'#b37b50')+e(120,261,52,14,'#fff5da')+
      t(120,251,.74,p('M-56 5Q-36-49 0-26 37-42 54 9Q27-5 0 11-32-5-56 5','#c57630')+times(5,i=>g('translate('+(i*19-40)+' '+(i===2?-6:-3)+') rotate('+(i*17-34)+')',e(0,0,13,16,'#e8a445')+p('M-6 9Q-12-12-3-15','none','#ffda85',4))))+
      t(244,247,.82,coffee())+t(362,247,.75,flowers())+
      p('M0 189l33 41 3 70H0M480 202l-30 40v58h30','#152e29')+
      times(12,i=>leaf(6+i%4*5,205+i*7,12+i*19,i%3?'#43643f':'#697940'));
  }
  function people(){
    return t(190,269,1,
      p('M-39 51-38-28Q-10-56 17-24L27 51','#a84931')+r(-19,-54,13,26,'#c88861')+
      e(-11,-57,16,21,'#e3a074')+p('M-28-57q-6 25-24 37 27 16 34-15l-1-22 25 2Q0-92-22-73','#432d20')+
      p('M-53-63Q-23-67-8-86 7-90 11-65l19 8q-22 8-83-6','#e8b864')+
      p('M-29-20Q3-22-3 36H-51Q-52-15-29-20','#e7a13c','#90462d',3)+
      p('M-43 0h35m-19-2v12','none','#fff0c9',3)+
      p('M15 44V-34Q35-54 72-40L92 44','#234944')+r(43,-65,17,29,'#b97554')+
      e(48,-70,18,24,'#bd7652')+p('M26-82Q32-104 53-95Q81-95 65-54L51-63V-78Q36-75 26-82','#2f2f2b')+
      p('M42-42Q38-53 50-47L72-42Q85-28 71-4H35Q20-32 42-42','#c76b42')+r(37,-21,45,53,'#bf5434',9)+
      p('M39-4h43m-28-3v10','none','#ffe097',3)+
      p('M-7-12 14 18 27-19 7-10 28-2','none','#f8e9bd',5));
  }
  function building(k,night){
    if(k==='museum'){
      return r(0,168,500,130,'#7da197')+r(0,192,500,8,'#cba267')+
       times(3,j=>t(j*160,62+(j===1?0:56),1,r(8,20,145,91,'#b18159')+times(8,i=>r(13+i*18,24,9,86,'#3d4844'))+
       p('M-8-5Q57 19 173-5L153 21H9Z','#374743','#263d37',2)+r(6,21,148,5,'#d8a75f')+
       r(17,-12,126,16,'#b38c67')+p('M0-24q78 19 159 0l-18 22H18Z','#2e4946')))+
       p('M0 224H480V310H0Z','#a5c2a9')+p('M120 300 215 178H266L383 300','#e7d2a9')+tree(62,238,1,'#355546')+tree(397,201,.95,'#667741');
    }
    if(k==='clock'){
      return shore(night)+g('translate(95 80)',r(16,46,232,130,'#cead80')+
        p('M0 45h258l-16-25H26Z','#5e6e54')+r(83,-7,89,115,'#d0b183')+r(95,-35,65,74,'#e4c991')+
        p('M93-34 104-53H151L162-34Z','#586d5a')+r(124,-67,4,15,'#6c7149')+
        e(128,-6,24,24,'#33433e')+e(128,-6,20,20,'#fff3ce')+p('M128-21V-6l11 7','none','#283b36',3)+
        times(10,i=>t(21+i*23,68,.88,win(0,0)))+r(9,108,239,9,'#9f7b56')+
        times(9,i=>r(25+26*i,120,15,55,'#40504a')+r(20+26*i,114,8,63,'#f4d8a0')));
    }
    if(k==='bank'||k==='station'){
      const st=k==='station';
      return r(0,246,480,60,'#c49f73')+r(45,104,390,145,'#dec798')+
       times(12,i=>win(53+i*32,122,1.14,night)+r(50+i*32,193,19,54,'#415551'))+
       r(40,100,400,14,'#b08a62')+r(40,172,400,9,'#a5764d')+
       (st?r(180,70,120,182,'#eac793')+p('M160 80 210 41H270L320 80','#314c49')+
           t(221,92,2.05,win(0,0,1,night))+p(arch(211,182,58,72),'#273f38','#9b5d45',5)+
           [67,359].map(x=>r(x,76,54,172,'#d7b781')+win(x+17,85)+win(x+17,139)+p('M'+(x-6)+' 76l33-55 33 55Z','#3c5752')).join(''):
         p('M28 100 240 35 452 100Z','#f6dbb2','#b69667',2)+
         p('M65 95 240 45 415 95Z','#bca071')+times(6,i=>r(89+58*i,112,19,135,'#fff0cb')+
         r(83+i*58,115,31,8,'#e9ca91')+r(83+i*58,238,31,8,'#e9ca91')))+tree(37,263,.91,'#697a47')+tree(447,268,1.2,'#486641');
    }
    if(k==='ping'){
      return r(0,95,480,164,'#af6643')+
        times(4,i=>p('M'+(120*i)+' 95l60-46 60 46Z','#ac5b3a','#f5c68f',5)+r(120*i+51,70,16,15,'#3f5048'))+
        times(3,y=>times(12,i=>r(i*40+6,102+y*49,27,38,'#f2bf87')+r(i*40+8,104+y*49,23,33,'#275051')+
        r(i*40+19,104+y*49,2,34,'#e7be90')+r(i*40+8,117+y*49,23,2,'#e7be90')))+
        r(0,249,480,51,'#dbbe92')+r(163,179,131,69,'#6a392a')+p(arch(175,182,106,67),'#293d39')+tree(103,254,.9,'#98562e')+tree(381,264,1.1,'#6c7538');
    }
    return r(0,230,500,70,'#ebcf96')+p('M195 230 130 300H326L279 230','#c6a679')+
      [false,true].map(left=>g(left?'translate(480 0) scale(-1 1)':'',g('matrix(.46 .29 0 .8 -23 -15)',house(night))+
      p('M0 139 129 187 158 219 0 185Z','#22594d')+times(6,i=>p('M'+(i*24)+' '+(i*9+141)+'l10 3 17 38-11-2Z','#f5e4b4'))+
      tree(192,250,.64,'#364f37')+tree(78,289,1.24,'#3a5d3e'))).join('')+t(194,204,.3,people());
  }
  let seq=0;
  function scene(k,night=false){
    const id='paper'+ ++seq;
    const grad=(key,a,b)=>'<linearGradient id="'+key+id+'" x1="0" y1="0" x2=".2" y2="1"><stop stop-color="'+a+'"/><stop offset="1" stop-color="'+b+'"/></linearGradient>';
    const defs='<defs>'+grad('sky',night?'#23454a':'#89bfbd',night?'#cb895f':'#ffe2ab')+grad('wall','#775137','#362f25')+grad('cloth','#fff8dc','#d6ae7a')+'</defs>';
    const fg=k==='dining'?diner(id,night):
      k==='banov'?house(night)+tree(38,271,1.12,'#465e39')+tree(450,261,.8,'#31533e'):
      k==='river'||k==='travel'?shore(night)+tree(15,261,1.42,'#3b5e42')+(k==='travel'?t(7,12,1,people()):tree(466,272,.72,'#586542')):
      k==='coffee'?r(0,128,485,173,'#bf8a53')+t(230,182,2,coffee())+t(97,141,.8,flowers()):
      building(k,night);
    return '<svg class="painting" role="presentation" viewBox="0 0 480 300" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">'+defs+arcade(id,night)+fg+
    (night?r(0,0,485,300,'#192d3633'):'')+'</svg>';
  }
  return {icon,portrait,scene,mark};
})();
