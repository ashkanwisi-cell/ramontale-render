// صحنه‌ی آزمون استایل: استکان کمرباریک روی سینی مسی. هر واحد = ۱۰ سانتی‌متر.
import {T,V,RoundedBoxGeometry,noise} from '../../kit.js';
export default async k=>{
  const G=-7.5;
  k.light('golden',{span:10});
  // باغ پشت سر
  k.farGroup(()=>{
  const soil=k.add(new T.CircleGeometry(300,48),k.std({color:'#486a22',roughness:1}),0,G,0);soil.rotation.x=-Math.PI/2;
  k.grass({y:G,x:[-34,34],z:[-75,-8],n:26000,h:[2,4],w:.32});
  k.flowers({y:G,x:[-26,26],z:[-48,-10],n:170,h:[4,6.5],r:1});
  k.trees([[-24,G,-78,9,.24],[-12,G,-90,10.5,.27],[1,G,-84,8.5,.21],[13,G,-90,10,.25],[25,G,-78,10,.29],[36,G,-92,11,.25],[-37,G,-92,11,.3],...Array.from({length:15},(_,i)=>[-35+i*5,G-3.2,-68-(i%3)*4,4.6+(i%4)*.5,.2+(i%5)*.025])],{leaf:.7,n:2300});
  });
  // میز چوبی
  const top=k.wood({light:[205,136,78],dark:[84,42,17],seed:3,planks:5,gloss:.4,rough:.44,size:1536,rep:[1.5,1]});
  const tb=k.add(new RoundedBoxGeometry(17,.7,8.4,4,.09),top,0,-.35,-.6);
  k.reflectors.push(top);
  // سینی مسی قلم‌زده: u دور سینی، v شعاع
  const engr=(g,w,h)=>{g.lineCap='round';const band=(y,a)=>{g.lineWidth=a;g.beginPath();g.moveTo(0,y*h);g.lineTo(w,y*h);g.stroke()};[.30,.325,.52,.70,.725,.9].forEach((y,i)=>band(y,i%2?3:7));
    const N=24,s=w/N;for(let i=0;i<N;i++){const x=i*s+s/2;
      g.lineWidth=5;for(const q of[-1,1]){g.beginPath();g.moveTo(x,.69*h);g.bezierCurveTo(x+q*s*.62,.66*h,x+q*s*.42,.56*h,x,.535*h);g.stroke();g.beginPath();g.moveTo(x,.665*h);g.bezierCurveTo(x+q*s*.32,.65*h,x+q*s*.2,.59*h,x,.57*h);g.stroke();
        g.beginPath();g.arc(x+q*s*.4,.55*h,s*.075,0,7);g.stroke()}
      g.beginPath();g.ellipse(x,.615*h,s*.06,h*.022,0,0,7);g.fill();
      for(let j=0;j<4;j++){g.beginPath();g.arc(i*s+j*s/4,.31*h,4,0,7);g.fill();g.beginPath();g.arc(i*s+j*s/4+s/8,.712*h,5,0,7);g.fill()}
      g.lineWidth=4;for(let j=0;j<3;j++){const a=i*s+j*s/3;g.beginPath();g.moveTo(a,.51*h);g.quadraticCurveTo(a+s/6,.40*h,a+s/3,.51*h);g.stroke();g.beginPath();g.moveTo(a+s/12,.505*h);g.quadraticCurveTo(a+s/6,.445*h,a+s/4,.505*h);g.stroke()}
      g.lineWidth=5;g.beginPath();g.moveTo(i*s,.505*h);g.quadraticCurveTo(x,.27*h,i*s+s,.505*h);g.stroke()}};
  const tray=k.metal('#d9733f',engr,{rough:.2,depth:2.6,w:4096,h:2048}); 
  const tr=k.group(.1,.02,-.35);
  k.add(k.lathe([[.001,.03],[.5,.03],[1,.03],[1.5,.03],[2,.03],[2.35,.032],[2.52,.05],[2.64,.16],[2.74,.21],[2.80,.2],[2.80,.16],[2.70,.05],[2.55,0],[1.2,0]],160,false,8,true),tray,0,0,0,tr);
  // نعلبکی چینی لاجوردی
  const cob='#143f9c';const sauc=k.ceramic('#fbf8ef',(g,w,h)=>{g.strokeStyle=g.fillStyle=cob;const N=14,s=w/N;for(const [y,a] of[[.80,16],[.835,5],[.50,8],[.475,3]]){g.lineWidth=a;g.beginPath();g.moveTo(0,h*y);g.lineTo(w,h*y);g.stroke()}
    for(let i=0;i<N;i++){const x=i*s+s/2;g.save();g.translate(x,.655*h);for(let p=0;p<8;p++){g.rotate(Math.PI/4);g.fillStyle=cob;g.beginPath();g.ellipse(0,-h*.062,11,h*.045,0,0,7);g.fill()}g.fillStyle='#e6a21a';g.beginPath();g.arc(0,0,13,0,7);g.fill();g.restore();
      g.strokeStyle='#2d8f86';g.lineWidth=6;for(const q of[-1,1]){g.beginPath();g.moveTo(x+q*s*.5,.52*h);g.bezierCurveTo(x+q*s*.22,.55*h,x+q*s*.7,.70*h,x+q*s*.5,.78*h);g.stroke()}g.fillStyle='#c8372d';for(const y of[.55,.75]){g.beginPath();g.arc(i*s,y*h,9,0,7);g.fill()}}});
  const hero=k.group(.1,.05,.35,1.5);
  k.add(k.lathe([[.001,.05],[.25,.05],[.36,.055],[.42,.08],[.56,.13],[.70,.165],[.735,.17],[.735,.155],[.6,.1],[.42,.03],[.34,0],[.2,.0]],128,true,6,true),sauc,0,0,0,hero);
  // استکان
  const out=[[.001,.02],[.2,.0],[.285,.015],[.315,.06],[.32,.13],[.29,.26],[.245,.42],[.24,.52],[.265,.66],[.315,.82],[.345,.97]],inn=[[.334,.985],[.322,.97],[.294,.82],[.244,.66],[.218,.52],[.222,.42],[.266,.26],[.294,.15],[.27,.105],[.001,.1]];
  const cup=k.group(0,.055,0,1.12,hero);
  const gl=k.add(k.lathe([...out,...inn],128),k.glass({thickness:.05}),0,0,0,cup);gl.castShadow=false;
  const ly=.80,liq=k.liquid({radius:.27*1.68,absorb:[.16,1.05,3.9],glow:'#b8420a',floor:.2});liq.uniforms.ct.value.set(.1,0,.35);
  const li=k.add(k.lathe([[.001,.108],[.26,.112],[.286,.15],[.259,.26],[.216,.42],[.212,.52],[.238,.66],[.286,ly-.01],[.290,ly+.006],[.278,ly-.004],[.2,ly-.006],[.001,ly-.006]],96),liq,0,0,0,cup);li.castShadow=true;
  // لبه‌ی طلایی استکان
  const gold=k.metal('#f0b545',null,{rough:.14});const rg=k.add(new T.TorusGeometry(.338,.0075,10,128),gold,0,.975,0,cup);rg.rotation.x=Math.PI/2;
  const wb=k.add(new T.TorusGeometry(.2425,.006,10,96),gold,0,.49,0,cup);wb.rotation.x=Math.PI/2;
  k.caustic({at:V(1.02,.085,.02),w:.95,l:1.5,angle:-Math.PI/2+.42,color:[1.5,.55,.1]});
  // قندان فیروزه‌ای با قند
  const bowl=k.ceramic('#12a4a8',(g,w,h)=>{const N=12,s=w/N;g.strokeStyle='#fdf6e2';g.fillStyle='#fdf6e2';for(const y of[.36,.72]){g.lineWidth=9;g.beginPath();g.moveTo(0,y*h);g.lineTo(w,y*h);g.stroke()}for(let i=0;i<N;i++){const x=i*s+s/2;g.lineWidth=7;for(const q of[-1,1]){g.beginPath();g.moveTo(x,.69*h);g.bezierCurveTo(x+q*s*.55,.6*h,x+q*s*.5,.45*h,x,.39*h);g.stroke()}g.fillStyle='#0b2f63';g.beginPath();g.ellipse(x,.55*h,s*.13,h*.075,0,0,7);g.fill();g.fillStyle='#f0b030';g.beginPath();g.arc(x,.55*h,12,0,7);g.fill();g.fillStyle='#fdf6e2';g.beginPath();g.arc(i*s,.54*h,11,0,7);g.fill()}});
  const bw=k.group(-1.28,.05,-.75,1.05);k.add(k.lathe([[.001,0],[.28,0],[.3,.05],[.42,.16],[.56,.34],[.62,.54],[.64,.6],[.61,.6],[.57,.5],[.45,.25],[.2,.12],[.001,.1]],96,true,6),bowl,0,0,0,bw);
  const sug=k.phys({...k.surface(256,(x,y)=>.45+noise(x*70,y*70)*.35+noise(x*140,y*140)*.25,h=>{const v=205+h*50;return[v,v,v*.985]},()=>.65,{bump:5}),color:'#ffffff',sheen:.4});
  const cube=(x,y,z,s,rx,ry,rz,p)=>{const c=k.add(new RoundedBoxGeometry(s,s*.8,s,3,s*.09),sug,x,y,z,p);c.rotation.set(rx,ry,rz)};
  [[-.22,.5,.12],[.16,.52,.2],[-.02,.5,-.22],[.28,.5,-.12],[-.3,.55,-.16],[.02,.74,.03],[-.2,.72,-.05],[.2,.74,-.06]].forEach(([x,y,z],i)=>cube(x,y,z,.27,k.rnd(-.4,.4),i*1.3,k.rnd(-.4,.4),bw));
  cube(-.72,.17,1.02,.27,0,.5,0,k.S);cube(-1.02,.17,.72,.27,0,1.1,0,k.S);
  // سماور برنجی در پس‌زمینه
  const br=k.metal('#e2a544',null,{rough:.17}),sm=k.group(1.5,0,-3.2,1.0);
  k.add(k.lathe([[.001,0],[.62,0],[.64,.1],[.5,.16],[.3,.3],[.27,.46],[.42,.56],[.72,.72],[.88,1.05],[.92,1.45],[.86,1.8],[.92,1.86],[.92,1.94],[.7,2.02],[.4,2.12],[.34,2.3],[.36,2.36],[.5,2.4],[.5,2.46],[.001,2.46]],128),br,0,0,0,sm);
  for(const q of[-1,1]){k.add(k.tube([[q*.86,1.25,0],[q*1.2,1.3,0],[q*1.25,1.6,0],[q*.88,1.7,0]],.05),br,0,0,0,sm)}
  k.add(k.tube([[0,.82,.75],[0,.8,1.08],[0,.72,1.2],[0,.6,1.22]],.075),br,0,0,0,sm);k.add(new T.SphereGeometry(.1,20,14),br,0,.98,1.08,sm);
  const pot=k.ceramic('#fbf4e6',(g,w,h)=>{for(let i=0;i<14;i++){const x=(i+.5)*w/14,y=h*(.29+(i%2?.06:-.04));for(let p=0;p<6;p++){g.fillStyle=p%2?'#d8385a':'#ee7d8f';g.beginPath();g.arc(x+Math.cos(p*1.05)*24,y+Math.sin(p*1.05)*24,24,0,7);g.fill()}g.fillStyle='#f6c945';g.beginPath();g.arc(x,y,13,0,7);g.fill();g.fillStyle='#3e8a4b';for(const q of[-1,1]){g.beginPath();g.ellipse(x+q*62,y+16,30,12,q*.5,0,7);g.fill()}}g.fillStyle='#c8963a';g.fillRect(0,h*.86,w,16)});
  const pt=k.group(0,2.46,0,1,sm);k.add(k.lathe([[.001,0],[.3,0],[.46,.14],[.52,.36],[.42,.6],[.26,.7],[.24,.74],[.3,.78],[.2,.88],[.05,.92],[.07,1],[.001,1.05]],96),pot,0,0,0,pt);k.add(k.tube([[-.44,.3,0],[-.72,.42,0],[-.86,.66,0]],.06),pot,0,0,0,pt);k.add(k.tube([[.44,.52,0],[.74,.56,0],[.72,.24,0],[.46,.18,0]],.04),pot,0,0,0,pt);
  // گلبرگ و غنچه روی میز، و گل محو جلوی لنز
  const pg=k.petal(.36,.44,.09);const pm=k.phys({color:'#e8507c',roughness:.55,side:2,sheen:1,sheenColor:new T.Color('#ffc0d4')});
  [[1.35,.02,1.75,.3],[1.0,.02,2.15,1.6],[-1.3,.02,2.0,2.2],[-.55,.02,2.35,.8],[1.75,.24,.75,1.1],[-1.62,.02,1.55,.4]].forEach(([x,y,z,a],i)=>{const p=k.add(pg,pm,x,y+.012,z);p.rotation.set(.05,a,.1);p.scale.setScalar(.85+i%3*.15)});
  const fl=k.group(-1.25,.62,4.9,.5);const fp=new T.SphereGeometry(1,24,14);const wp=k.phys({color:'#fff8ee',roughness:.5,side:2});for(let r=0;r<2;r++)for(let i=0;i<15;i++){const a=i/15*6.283+r*.2,p=k.add(fp,wp,Math.cos(a)*(.5-r*.13),r*.06,Math.sin(a)*(.5-r*.13),fl);p.scale.set(.42-r*.08,.03,.12);p.rotation.set(0,-a,.15+r*.25,'YXZ')}k.add(fp,k.std({color:'#f2b01a',roughness:.9}),0,.1,0,fl).scale.set(.24,.15,.24);k.add(k.tube([[0,0,0],[.1,-1.5,.1],[.1,-4,0]],.05),k.std({color:'#4f7a1e'}),0,0,0,fl);fl.rotation.set(.35,0,-.15);
  k.steam({at:V(.1,1.5,.35),h:2.1,w:.85,n:3,power:.5});
  k.motes({at:V(0,1.8,.5),size:6,n:45,r:.007});
  k.capture(V(.1,.95,.35),[cup]);
  // لنگرها: p مرکز، r نصف بلندی دیده‌شده، focus نقطه‌ی سطح جلویی
  return{anchors:{cup:{p:[.1,.92,.35],r:.86,focus:[.1,.95,.83]},set:{p:[.12,1.22,0],r:1.5,focus:[.1,.95,.83]},flower:{p:[-1.25,.62,4.9],r:.3},samovar:{p:[1.5,1.7,-3.2],r:1.8,focus:[1.5,1.4,-2.3]},sugar:{p:[-1.28,.45,-.75],r:.45,focus:[-1.2,.5,-.2]}}};
};
