// خانواده‌ی متریال‌های تکمیلی. چوب، سنگ، فلز قلم‌زده، سرامیک، شیشه و مایع در kit.js هستند.
import * as T from 'three';import {Studio,noise,fbm,clamp,smooth} from './kit.js';
const hash=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)};
export const worley=(x,y)=>{const i=Math.floor(x),j=Math.floor(y);let a=9,b=9;for(let u=-1;u<2;u++)for(let v=-1;v<2;v++){const d=Math.hypot(i+u+hash(i+u,j+v)-x,j+v+hash(j+v,i+u)-y);if(d<a){b=a;a=d}else if(d<b)b=d}return[a,b-a]};
const rgb=c=>{c=new T.Color(c);return[c.r,c.g,c.b].map(v=>255*(v<=.0031308?v*12.92:1.055*v**(1/2.4)-.055))};
const tone=(c,f)=>{const q=rgb(c);return h=>q.map(v=>clamp(v*f(h),0,255))};
Object.assign(Studio.prototype,{
  plastic(c,{rough=.38}={}){return this.phys({...this.surface(256,(x,y)=>.5+noise(x*120,y*120)*.2+fbm(x*5,y*5)*.2,tone(c,h=>.94+h*.1),h=>rough+h*.08,{bump:.5}),clearcoat:.25,clearcoatRoughness:.3})},
  // رنگ روی فلز یا چوب: لبه‌ی ساییده، خط نازک و گرد نشسته
  painted(c,{wear=.35,under='#6b665e',rough=.42}={}){const p=rgb(c),u=rgb(under);return this.phys({...this.surface(512,(x,y)=>{const w=fbm(x*6,y*6,6),s=noise(x*3+y*2,y*160);return clamp((w>.74-wear*.16?.12:.62)+w*.2-(s>.93?.1:0))},h=>h<.36?u.map(v=>v*(.8+h)):p.map(v=>v*(.8+h*.28)),h=>h<.36?.7:rough+(.8-h)*.3,{bump:2.2}),clearcoat:.35,clearcoatRoughness:.28})},
  brushed(c='#b9bcc0',{rough=.32}={}){const m=this.std({...this.surface(512,(x,y)=>.4+fbm(x*3,y*190,3)*.55,tone(c,h=>.86+h*.22),h=>rough+h*.16,{bump:.8}),metalness:1});m.metalness=1;this.reflectors.push(m);return m},
  rubber(c='#23252a'){return this.std(this.surface(256,(x,y)=>noise(x*90,y*90)*.6+fbm(x*6,y*6)*.4,tone(c,h=>.85+h*.35),h=>.78+h*.18,{bump:1.4}))},
  fabric(c,{threads=70,rep=null}={}){return this.phys({...this.surface(512,(x,y)=>{const a=Math.sin(x*threads*Math.PI*2),b=Math.sin(y*threads*Math.PI*2),o=(Math.floor(x*threads*2)+Math.floor(y*threads*2))%2;return clamp(.35+(o?Math.abs(a):Math.abs(b))*.45+noise(x*200,y*200)*.2)},tone(c,h=>.66+h*.5),()=>.95,{bump:2.6,rep}),sheen:.6,sheenRoughness:.6,sheenColor:new T.Color(c).lerp(new T.Color('#fff'),.5)})},
  paper(c='#f3ead6'){return this.std(this.surface(512,(x,y)=>fbm(x*60,y*60,4)*.7+fbm(x*4,y*4)*.3,tone(c,h=>.9+h*.14),()=>.92,{bump:1}))},
  concrete(c='#a7a39a'){return this.std(this.surface(512,(x,y)=>{const [d]=worley(x*26,y*26);return clamp(fbm(x*8,y*8,6)*.75+.2-(d<.13?.35:0))},tone(c,h=>.62+h*.62),h=>.8+h*.15,{bump:3.4}))},
  soil(c='#6a4a30'){return this.std(this.surface(512,(x,y)=>{const [d,e]=worley(x*18,y*18);return clamp(e*.7+fbm(x*30,y*30,4)*.5-d*.15)},tone(c,h=>.45+h*.95),()=>.97,{bump:6}))},
  cracked(c='#b98d5f'){return this.std(this.surface(512,(x,y)=>{const [,e]=worley(x*7+fbm(x*9,y*9)*.4,y*7+fbm(x*9+5,y*9)*.4);return clamp(smooth(0,.09,e)*.7+fbm(x*22,y*22,4)*.35)},tone(c,h=>.3+h*.85),()=>.94,{bump:7}))},
  skin(c='#e2723b',{bumps=46,rough=.36}={}){return this.phys({...this.surface(512,(x,y)=>{const [d]=worley(x*bumps,y*bumps);return clamp(.35+smooth(0,.45,d)*.45+fbm(x*5,y*5)*.2)},tone(c,h=>.78+h*.32),h=>rough+(1-h)*.15,{bump:2.2}),clearcoat:.45,clearcoatRoughness:.35,sheen:.2})},
  // آب باز: موج پیوسته در فضا و زمان، انعکاس محیط واقعی
  water(c='#0f4d57',{scale=1,rough=.05}={}){const u=this.wave=this.wave||{value:0},m=this.phys({color:c,roughness:rough,metalness:0,clearcoat:1,clearcoatRoughness:.03,ior:1.33});this.reflectors.push(m);
    m.onBeforeCompile=s=>{s.uniforms.uW=u;s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wpW;').replace('#include <begin_vertex>','#include <begin_vertex>\nwpW=(modelMatrix*vec4(position,1.)).xyz;');
      s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform float uW;varying vec3 wpW;').replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      {vec2 g=vec2(0.),p=wpW.xz*${(1/scale).toFixed(3)};for(int i=0;i<7;i++){float a=float(i)*2.4,f=1.6*pow(1.45,float(i));vec2 d=vec2(cos(a),sin(a));g+=d*cos(dot(p,d)*f+uW*sqrt(f)*1.6+a)*.05;}normal=normalize(normal-(viewMatrix*vec4(g.x,0.,g.y,0.)).xyz);}`).replace('#include <clearcoat_normal_fragment_begin>','vec3 clearcoatNormal=normal;')};return m}
});
