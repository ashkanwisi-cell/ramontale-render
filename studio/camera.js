// کارگردان: از نام نما، زاویه و حرکت، جای واقعی دوربین را حساب می‌کند (سنسور ۳۶ میلی‌متر در ارتفاع قاب).
import {ease,bezier} from './anim.js';
export const FILL={ews:.1,ws:.19,mws:.27,ms:.35,mcu:.41,cu:.47,ecu:.85,macro:1.6}; // سهم سوژه از ارتفاع قاب؛ تا cu کل سوژه در ۴۹٪ آزاد بین نوشته‌ها جا می‌شود
export const ANGLES={eye:6,low:-3,high:32,top:80,iso:35.26,hero:2,three:16}; // ارتفاع دوربین به درجه
export const MOVES=['push','pull','truckL','truckR','up','down','arcL','arcR','crane','craneDown','panL','panR','tiltU','tiltD','zoom','hold'];
const R=Math.PI/180;
// shot: {on,size,angle|el,az,lens,fill,move:'arcR push',amount,offset,f,...} ؛ یا from/to خام
export function solve(shot,anchors,style){
  if(shot.from){const z=shot.size??'ms';return{at:k=>({p:lerp3(shot.from.p,(shot.to??shot.from).p,k,shot.arc),l:lerp3(shot.from.l,(shot.to??shot.from).l,k),mm:shot.from.mm+(((shot.to??shot.from).mm??shot.from.mm)-shot.from.mm)*k}),f:shot.f??style.fstop[z]}}
  const a=anchors[shot.on];if(!a)throw new Error(`شات ${shot.id}: لنگر «${shot.on}» در صحنه نیست. موجود: ${Object.keys(anchors).join('، ')}`);
  const size=shot.size??'ms',mm=shot.lens??style.lens[size],fill=shot.fill??FILL[size];if(!mm||!fill)throw new Error(`شات ${shot.id}: اندازه‌ی «${size}» ناشناخته است`);
  const D=(2*a.r/fill)*mm/36,el=shot.el??ANGLES[shot.angle??'three'],az=shot.az??0,am=shot.amount??1,o=shot.offset??[0,0],H=D*36/mm;
  const mv=(shot.move??'push').split(/\s+/),has=m=>mv.includes(m)?am:0;for(const m of mv)if(!MOVES.includes(m))throw new Error(`شات ${shot.id}: حرکت «${m}» ناشناخته است`);
  return{f:shot.f??style.fstop[size],at:k=>{const s=k-.5, // حرکت دور وسط شات متقارن است تا کادر طراحی‌شده وسط شات باشد
      A=(az+(has('arcR')-has('arcL'))*24*s)*R,E=(el+(has('crane')-has('craneDown'))*14*s)*R,d=D*(1-(has('push')-has('pull'))*.2*s+(has('crane')-has('craneDown'))*.12*s);
      const rx=Math.cos(A),rz=-Math.sin(A),dir=[Math.sin(A)*Math.cos(E),Math.sin(E),Math.cos(A)*Math.cos(E)],up=(has('up')-has('down'))*H*.16*s,tr=(has('truckR')-has('truckL'))*H*.16*s,pan=(has('panR')-has('panL'))*H*.14*s,ti=(has('tiltU')-has('tiltD'))*H*.14*s;
      const c=a.at?a.at:a.p,L=[c[0]-rx*o[0]*H*9/16,c[1]-o[1]*H,c[2]-rz*o[0]*H*9/16];
      return{p:[L[0]+dir[0]*d+rx*tr,L[1]+dir[1]*d+up,L[2]+dir[2]*d+rz*tr],l:[L[0]+rx*(tr+pan),L[1]+up+ti,L[2]+rz*(tr+pan)],mm:mm*(1+has('zoom')*.16*s)}}};
}
const lerp3=(a,b,k,arc=0)=>{const r=a.map((v,i)=>v+(b[i]-v)*k);if(arc){const x=b[2]-a[2],z=a[0]-b[0],n=Math.hypot(x,z)||1,s=Math.sin(k*Math.PI)*arc;r[0]+=x/n*s;r[2]+=z/n*s}return r};
export const curve=e=>Array.isArray(e)?bezier(...e):ease[e]??ease.smooth;
