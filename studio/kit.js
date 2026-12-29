// استودیوی سینمایی: Three.js خالص، بدون نصب بسته.
// هر فریم از میانگین چند ده رندر ساخته می‌شود و در هر رندر، نقطه‌ی لنز، خورشید، نور آسمان و زمان کمی جابه‌جا می‌شوند.
// نتیجه: عمق میدان واقعی، سایه‌ی نرم واقعی، تیرگی گوشه‌ها، موشن‌بلر و لبه‌ی صاف، همه با هم و بدون پلاگین.
import * as T from 'three';
import {RoundedBoxGeometry} from './three/jsm/RoundedBoxGeometry.js';
import {mergeGeometries} from './three/jsm/BufferGeometryUtils.js';
import {solve,curve} from './camera.js';import * as anim from './anim.js';
export {anim};
export {T, RoundedBoxGeometry, mergeGeometries};
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
const hash=(x,y)=>{const n=Math.sin(x*127.1+y*311.7)*43758.5453;return n-Math.floor(n)};
export const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*(3-2*u),b=v*v*(3-2*v);return (hash(i,j)*(1-a)+hash(i+1,j)*a)*(1-b)+(hash(i,j+1)*(1-a)+hash(i+1,j+1)*a)*b};
export const fbm=(x,y,o=5)=>{let t=0,m=.5;for(let k=0;k<o;k++){t+=m*noise(x,y);x=x*2.03+17;y=y*2.03+9;m*=.5}return t};
const radical=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
// دیدِ آسمان: ضریب سایه‌ی نور آسمان، پس از میانگین‌گیری، روی نور محیط و انعکاس هم اثر می‌گذارد.
// پس زیر و کنار هر جسم، حتی روی فلز براق، خودبه‌خود تیره می‌شود (بدون لکه‌ی دستی و بدون SSAO).
T.ShaderChunk.lights_fragment_end=`
#if defined( USE_SHADOWMAP ) && ( NUM_DIR_LIGHT_SHADOWS > 1 )
  float skyV = receiveShadow ? getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, directionalLightShadows[ 1 ].shadowIntensity, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ) : 1.0;
  #if defined( RE_IndirectDiffuse )
    irradiance *= mix( AO_D, 1.0, skyV );
  #endif
  #if defined( RE_IndirectSpecular )
    iblIrradiance *= mix( AO_D, 1.0, skyV ); radiance *= mix( AO_S, 1.0, skyV );
    #ifdef USE_CLEARCOAT
      clearcoatRadiance *= mix( AO_S, 1.0, skyV );
    #endif
  #endif
#endif
`+T.ShaderChunk.lights_fragment_end;

const GLN=`float ha(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(ha(i),ha(i+vec2(1,0)),f.x),mix(ha(i+vec2(0,1)),ha(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,r=0.;for(int i=0;i<6;i++){r+=a*ns(p);p=p*2.07+11.;a*=.5;}return r;}`;

export class Studio{
  constructor(style,scale=1,quality='full'){this.style=style;this.quality=quality;const am=style.ambient;T.ShaderChunk.common+=`\n#define AO_D ${am.diffuse.toFixed(3)}\n#define AO_S ${am.specular.toFixed(3)}\n`;
    this.W=Math.round(1080*scale);this.H=Math.round(1920*scale);this.seed=7;
    const r=this.r=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
    r.setPixelRatio(1);r.setSize(this.W,this.H,false);r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.toneMapping=T.NoToneMapping;document.body.prepend(r.domElement);
    this.S=new T.Scene();this.cam=new T.PerspectiveCamera(30,9/16,.1,900);
    const o={type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter};
    this.one=new T.WebGLRenderTarget(this.W,this.H,o);
    this.acc=[0,1].map(()=>new T.WebGLRenderTarget(this.W,this.H,{...o,type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false}));
    this.glow=new T.WebGLRenderTarget(this.W>>1,this.H>>1,{...o,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,depthBuffer:false});
    const vs='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
    const pass=(uniforms,fragmentShader)=>new T.ShaderMaterial({uniforms,vertexShader:vs,fragmentShader,depthTest:false,depthWrite:false});
    this.mAdd=pass({a:{value:null},b:{value:null},k:{value:1}},'uniform sampler2D a,b;uniform float k;varying vec2 u;void main(){vec4 n=min(texture2D(b,u),vec4(24.));gl_FragColor=k>=1.?n:mix(texture2D(a,u),n,k);}');
    this.mGlow=pass({a:{value:null}},'uniform sampler2D a;varying vec2 u;void main(){vec3 c=texture2D(a,u).rgb;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.9,2.6,l),1.);}');
    this.look={...style.look};
    this.mOut=pass({a:{value:null},g:{value:null},e:{value:1},sa:{value:1},co:{value:1},bl:{value:0},vi:{value:0},wa:{value:0}},`uniform sampler2D a,g;uniform float e,sa,co,bl,vi,wa;varying vec2 u;
      vec3 aces(vec3 c){c*=e/.6;c=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
      float ha(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){vec3 c=texture2D(a,u).rgb,b=vec3(0.);for(int l=2;l<7;l++){float s=exp2(float(l))/960.;for(int k=0;k<4;k++){vec2 d=vec2(k<2?-.5:.5,(k==0||k==2)?-.5:.5)*s;b+=textureLod(g,u+d*vec2(1.78,1.),float(l)).rgb*.05;}}
        c=aces(c+b*bl);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));
        float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sa);c=(c-.5)*co+.5;c+=vec3(wa,wa*.35,-wa);
        vec2 d=(u-.5)*vec2(.75,1.);c*=1.-vi*smoothstep(.25,.75,length(d));c+=(ha(gl_FragCoord.xy)-.5)/255.;gl_FragColor=vec4(clamp(c,0.,1.),1.);}`);
    this.quad=new T.Mesh(new T.PlaneGeometry(2,2),this.mOut);this.quad.frustumCulled=false;this.flat=new T.Scene();this.flat.add(this.quad);this.oc=new T.Camera();
    this.far=[];this.reflectors=[];this.liquids=[];this.anim=anim;
  }
  rnd(a=0,b=1){return a+(b-a)*((this.seed=(this.seed*16807)%2147483647)/2147483647)}
  add(geo,mat,x=0,y=0,z=0,p=this.S){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=m.receiveShadow=true;p.add(m);return m}
  group(x=0,y=0,z=0,s=1,p=this.S){const g=new T.Group();g.position.set(x,y,z);g.scale.setScalar(s);p.add(g);return g}

  // ---- نور و آسمان: خورشید + گنبد آسمان HDR + نور آسمان سایه‌دار ----
  light(name=this.style.defaultLight,over={}){const p=this.style.lights[name];if(!p)throw new Error(`نور «${name}» نیست`);return this.daylight({...p,...over})}
  daylight({kind='sky',disc=1,el=32,az=-55,sun=5,sky=1.5,env=.45,span=9,at=V(),zenith='#1560c4',horizon='#d8e9f0',cloud=.9,sunColor='#ffd9a0',size=.05,ground='#5d7a35'}={}){
    const dir=new T.Vector3().setFromSphericalCoords(1,(90-el)*Math.PI/180,az*Math.PI/180);
    const dome=this.dome=new T.Mesh(new T.SphereGeometry(600,48,32),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{z:{value:new T.Color(zenith)},h:{value:new T.Color(horizon)},gr:{value:new T.Color(ground)},s:{value:dir},c:{value:cloud},di:{value:disc},st:{value:kind==='studio'?1:0}},
      vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`uniform vec3 z,h,gr,s;uniform float c,di,st;varying vec3 d;${GLN}void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 k=mix(h,z,pow(y,.45));
        if(st>.5){k=v.y>0.?mix(h,z,smoothstep(0.,.8,v.y)):mix(h,gr,smoothstep(0.,.25,-v.y));vec3 q=normalize(cross(vec3(0,1,0),s));float bx=dot(v,q),by=v.y-s.y;k+=vec3(1.,.96,.9)*4.*step(0.,dot(v,s))*smoothstep(.34,.3,abs(bx))*smoothstep(.3,.26,abs(by));k+=vec3(.8,.9,1.)*1.6*step(0.,-dot(v,s))*smoothstep(.16,.13,abs(bx))*smoothstep(.55,.5,abs(v.y-.35));gl_FragColor=vec4(k,1.);return;}
        if(v.y>0.){vec2 p=v.xz/(v.y+.22)*1.5;float f=fb(p+3.),m=smoothstep(.46,.68,f)*smoothstep(0.,.12,v.y)*c;float lit=clamp(.55+(f-fb(p+3.+s.xz*.12))*5.,0.,1.);k=mix(k,mix(vec3(.62,.70,.82),vec3(1.5,1.42,1.3),lit),m);}
        else k=mix(h,gr*.5,smoothstep(0.,.12,-v.y));
        float g=max(dot(v,s),0.);k+=vec3(1.,.85,.6)*(pow(g,8.)*.5+pow(g,1200.)*60.*di);gl_FragColor=vec4(k,1.);}`}));
    dome.castShadow=false;dome.frustumCulled=false;
    // three پشت شیشه را با MSAA ×۴ می‌کشد؛ میانگین‌گیری ما خودش لبه را صاف می‌کند، پس نمونه‌های اضافه حذف می‌شوند
    this.watch=q=>{const t=q.getRenderTarget();if(t&&t!==this.one&&t.samples>0)this.glassRT=t};dome.onBeforeRender=this.watch;
    this.S.add(dome);
    this.S.environmentIntensity=env;
    const L=(c,i,m)=>{const l=new T.DirectionalLight(c,i);l.castShadow=true;l.shadow.mapSize.set(m,m);Object.assign(l.shadow.camera,{left:-span,right:span,top:span,bottom:-span,near:1,far:120});l.shadow.bias=-.0004;l.shadow.normalBias=.012;l.target.position.copy(at);this.S.add(l,l.target);return l};
    const pv=this.quality==='preview';this.sun=L(sunColor,sun,pv?1024:1536);this.skyL=L('#cfe2ff',sky,pv?512:768);this.light={dir,size,at,span};
    return dir}

  // ---- بافت‌ها: هر بافت رنگ + نرمال + زبری دارد ----
  canvas(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d',{willReadFrequently:true}),w,h);return c}
  tex(c,srgb=true,rep=null){const t=new T.CanvasTexture(c);if(srgb)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=16;if(rep)t.repeat.set(...rep);return t}
  normal(c,k=2,rep=null){const w=c.width,h=c.height,s=c.getContext('2d').getImageData(0,0,w,h).data,H=(x,y)=>s[(((y+h)%h)*w+(x+w)%w)*4]/255;
    return this.tex(this.canvas(w,h,g=>{const im=g.createImageData(w,h),p=im.data;for(let y=0;y<h;y++)for(let x=0;x<w;x++){const a=(H(x-1,y)-H(x+1,y))*k,b=(H(x,y+1)-H(x,y-1))*k,l=Math.hypot(a,b,1),i=(y*w+x)*4;p[i]=(a/l*.5+.5)*255;p[i+1]=(b/l*.5+.5)*255;p[i+2]=(1/l*.5+.5)*255;p[i+3]=255}g.putImageData(im,0,0)}),false,rep)}
  // height(x,y)->0..1 ، color(h,x,y)->[r,g,b] ، rough(h)->0..1
  surface(size,height,color,rough,{bump=3,rep=null}={}){const n=this.quality==='preview'?size>>1:size,hs=new Float32Array(n*n);for(let y=0;y<n;y++)for(let x=0;x<n;x++)hs[y*n+x]=height(x/n,y/n);
    const px=f=>this.canvas(n,n,g=>{const im=g.createImageData(n,n),p=im.data;for(let i=0;i<n*n;i++){const c=f(hs[i],(i%n)/n,Math.floor(i/n)/n);p[i*4]=c[0];p[i*4+1]=c[1];p[i*4+2]=c[2];p[i*4+3]=255}g.putImageData(im,0,0)});
    return{map:this.tex(px(color),true,rep),normalMap:this.normal(px(h=>{const v=clamp(h)*255;return[v,v,v]}),bump*n/512,rep),roughnessMap:this.tex(px(h=>{const v=clamp(rough(h))*255;return[v,v,v]}),false,rep)}}
  std(o){return new T.MeshStandardMaterial(o)}
  phys(o){return new T.MeshPhysicalMaterial(o)}
  wood({light=[196,128,72],dark=[92,48,20],seed=1,rough=.55,planks=0,rep=null,gloss=.25,size=1024}={}){
    const s=this.surface(size,(x,y)=>{const pl=planks?Math.floor(y*planks):0,o=seed*13+pl*7.7,ey=planks?Math.min((y*planks)%1,1-(y*planks)%1):1,ky=(planks||3);
        // حلقه‌های رشد + رگه‌ی ریز + منفذ تیره + گره
        const w=fbm(x*3+o,y*ky*2.2+o,4),cx=hash(pl,seed+3),cy=.2+.6*hash(pl+9,seed),fy=(y*ky)%1,kd=Math.hypot((x-cx)*7,(fy-cy)*2.2),kn=Math.exp(-kd*kd*14),bend=Math.exp(-kd*kd*2.4)*(fy>cy?1:-1)*.12;
        const q=(fy+bend+w*.55)*ky*3.4+o,ring=Math.pow(Math.abs(((q%1)+1)%1-.5)*2,1.6),fine=fbm(x*34+o,y*ky*62+o,3),pore=noise(x*60+o,y*ky*120+o);
        return clamp((.30+ring*.34+(fine-.45)*.62-(pore>.8?.2:0)-kn*.45)*smooth(0,.014,ey))},
      (h,x,y)=>{const pl=planks?hash(Math.floor(y*planks),seed)*.35-.17:0,k=clamp(h*1.25+pl);return light.map((l,i)=>dark[i]+(l-dark[i])*k)},h=>rough+(.5-h)*.35,{bump:2.4,rep});
    return this.phys({...s,clearcoat:gloss,clearcoatRoughness:.35})}
  stone({a=[150,142,130],b=[88,82,76],seed=2,rep=null}={}){return this.std(this.surface(512,(x,y)=>clamp(fbm(x*7+seed,y*7,6)*.8+noise(x*90,y*90)*.18),h=>a.map((v,i)=>b[i]+(v-b[i])*h),h=>.75+h*.25,{bump:5,rep}))}
  // فلز قلم‌زده: drawing(g,w,h) نقش را سفید روی سیاه می‌کشد
  metal(color,drawing=null,{rough=.22,depth=3,w=2048,h=1024,rep=null}={}){const o={color,metalness:1,roughness:rough};
    if(drawing){const c=this.canvas(w,h,(g)=>{g.fillStyle='#b8b8b8';g.fillRect(0,0,w,h);g.strokeStyle=g.fillStyle='#303030';drawing(g,w,h);const im=g.getImageData(0,0,w,h),p=im.data;for(let i=0;i<p.length;i+=4){const x=(i/4)%w,y=Math.floor(i/4/w),v=(hash(x,y)-.5)*7+(noise(x*.02,y*.02)-.5)*10;p[i]+=v;p[i+1]+=v;p[i+2]+=v}g.putImageData(im,0,0)});
      o.normalMap=this.normal(c,depth,rep);o.roughnessMap=this.tex(this.canvas(w,h,g=>{g.filter='invert(1) contrast(.75) brightness(1.1)';g.drawImage(c,0,0)}),false,rep);o.roughness=rough*2.6;
      o.map=this.tex(this.canvas(w,h,g=>{g.filter='brightness(1.45) contrast(.8)';g.drawImage(c,0,0)}),true,rep)}
    const m=this.std(o);this.reflectors.push(m);return m}
  ceramic(color,drawing=null,{w=2048,h=1024}={}){const o={color,roughness:.28,clearcoat:1,clearcoatRoughness:.04};if(drawing){o.color='#ffffff';o.map=this.tex(this.canvas(w,h,g=>{g.fillStyle=color;g.fillRect(0,0,w,h);drawing(g,w,h)}))}const m=this.phys(o);this.reflectors.push(m);return m}
  glass({tint='#f7fffb',thickness=.06,ior=1.5}={}){const m=this.phys({color:tint,transmission:1,ior,thickness,roughness:0,specularIntensity:.75});this.reflectors.push(m);return m}
  // مایع: شکست دوباره‌ی نور در استوانه + جذب رنگ متناسب با ضخامت
  liquid({absorb=[.28,1.25,3.6],glow='#7a2500',radius=.4,ior=1.33,floor=0}={}){const m=new T.ShaderMaterial({uniforms:{env:{value:null},ab:{value:V(...absorb)},gl:{value:new T.Color(glow)},R:{value:radius},n1:{value:ior},ct:{value:V()},s:{value:V(0,1,0)},cp:{value:V()},fy:{value:floor}},
      vertexShader:'varying vec3 p,n;void main(){vec4 w=modelMatrix*vec4(position,1.);p=w.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader:`uniform samplerCube env;uniform vec3 ab,gl,ct,s,cp;uniform float R,n1,fy;varying vec3 p,n;void main(){vec3 v=normalize(p-cameraPosition),N=normalize(n);if(dot(N,v)>0.)N=-N;
        vec3 r=refract(v,N,1./n1);vec2 o=p.xz-ct.xz,d=r.xz;float Q=N.y>.8?R:length(o);float a=max(dot(d,d),1e-4),b=dot(o,d),q=max(b*b-a*(dot(o,o)-Q*Q),0.);float L=clamp((-b+sqrt(q))/a,.05,Q*2.6);
        vec3 e=p+r*L;vec3 M=normalize(vec3(e.x-ct.x,0.,e.z-ct.z));vec3 r2=refract(r,-M,n1);if(dot(r2,r2)<.01)r2=reflect(r,-M);
        vec3 w=r2;if(r2.y<-.02){float k=(fy-e.y)/r2.y;if(k>0.)w=e+r2*k-cp;}
        float cone=1.+1.2*smoothstep(0.,-.5,r.y);vec3 c=min(textureLod(env,w,1.).rgb,vec3(5.))*exp(-ab*L/R*.62*cone);float f=.02+.98*pow(1.-max(dot(-v,N),0.),5.);
        c+=gl*(.22+.75*pow(max(dot(v,s),0.),2.)+.35*smoothstep(-.2,1.,dot(M,s)));c=mix(c,min(textureLod(env,reflect(v,N),0.).rgb,vec3(6.)),f*.6);gl_FragColor=vec4(c,1.);}`});
    this.liquids.push(m);return m}
  // پس از چیدن صحنه: محیط واقعی اطراف را برای انعکاس و شکست ضبط می‌کند
  capture(at,hide=[]){this.cullShadows();const pm=new T.PMREMGenerator(this.r),mk=()=>new T.WebGLCubeRenderTarget(512,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
    const vis=this.S.children.map(o=>o.visible);this.S.children.forEach(o=>o.visible=o===this.dome);const a=mk();new T.CubeCamera(.1,900,a).update(this.r,this.S);this.S.environment=pm.fromCubemap(a.texture).texture;this.capAt=at.clone();
    this.S.children.forEach((o,i)=>o.visible=vis[i]);this.skyL.position.copy(this.light.at).add(V(3,40,5));this.sun.position.copy(this.light.at).addScaledVector(this.light.dir,50);
    hide.forEach(o=>o.visible=false);const b=mk(),cc=new T.CubeCamera(.05,900,b);cc.position.copy(at);cc.update(this.r,this.S);hide.forEach(o=>o.visible=true);const env=pm.fromCubemap(b.texture).texture;
    this.reflectors.forEach(m=>{m.envMap=env;m.envMapIntensity=m.transmission?.8:1;m.needsUpdate=true});this.liquids.forEach(m=>{m.uniforms.env.value=b.texture;m.uniforms.s.value.copy(this.light.dir);m.uniforms.cp.value.copy(at)})}

  // ---- شکل‌ها ----
  // flip=true وقتی نقطه‌ها از وسطِ رو به لبه می‌روند (بشقاب، سینی)
  // نقش روی نقطه‌ی ۰ تا top می‌نشیند: بالای بوم = نقطه‌ی ۰، پایین بوم = نقطه‌ی top (دور، افقی است)
  lathe(pts,seg=96,curve=true,top=pts.length-1,flip=false){const n=pts.length-1,sp=new T.SplineCurve(pts.map(a=>new T.Vector2(...a))),K=curve?n*9:n*3,p=[];for(let i=0;i<=K;i++){const u=i/K*n,a=Math.min(Math.floor(u),n-1);p.push(curve?sp.getPoint(i/K):new T.Vector2(...pts[a]).lerp(new T.Vector2(...pts[a+1]),u-a))}
    const g=new T.LatheGeometry(p,seg),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setY(i,1-Math.min(1,uv.getY(i)*n/top));if(flip){const ix=g.index.array,nn=g.attributes.normal.array;for(let i=0;i<ix.length;i+=3){const a=ix[i];ix[i]=ix[i+1];ix[i+1]=a}for(let i=0;i<nn.length;i++)nn[i]*=-1}return g}
  petal(w=.2,l=.3,cup=.08){const g=new T.PlaneGeometry(1,1,14,14),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i)*2,t=p.getY(i)+.5,k=Math.sin(Math.PI*Math.pow(t,.62))**.7*(1-.12*smooth(.86,1,t)*(1-Math.abs(x)));p.setXYZ(i,x*k*w/2,cup*(x*x*.9*k+(t-.45)**2*2.2)+Math.sin(x*5+t*4)*cup*.07,(t-.5)*l)}g.computeVertexNormals();return g}
  tube(pts,r,seg=40){return new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(a=>V(...a))),seg,r,14)}

  // ---- طبیعت ----
  instances(geo,mat,n,f,shadow=false){const m=new T.InstancedMesh(geo,mat,n),o=new T.Object3D(),c=new T.Color();for(let i=0;i<n;i++){o.rotation.set(0,0,0);o.scale.set(1,1,1);f(o,c,i);o.updateMatrix();m.setMatrixAt(i,o.matrix);m.setColorAt(i,c)}m.castShadow=shadow;m.receiveShadow=true;m.frustumCulled=false;this.S.add(m);if(this.quality==='preview')m.count=Math.ceil(n*.4);return m}
  // دوردست: هر چیزی که همیشه پشت سوژه و محو است. یک بار در هر فریم رندر می‌شود، نه یک بار در هر نمونه
  markFar(...o){this.far.push(...o);return o[0]}
  farGroup(f){const n=this.S.children.length;const v=f();this.far.push(...this.S.children.slice(n));return v}
  // جسم‌های بیرون از ناحیه‌ی سایه، در نقشه‌ی سایه رسم نمی‌شوند (نتیجه یکسان، بسیار سریع‌تر)
  cullShadows(){const b=new T.Box3(),c=this.light.at,R=this.light.span*1.6;this.S.updateMatrixWorld(true);let n=0;this.S.traverse(o=>{if(!o.isMesh||!o.castShadow)return;if(o.isInstancedMesh)o.computeBoundingBox();b.copy(o.isInstancedMesh?o.boundingBox:(o.geometry.boundingBox||(o.geometry.computeBoundingBox(),o.geometry.boundingBox))).applyMatrix4(o.matrixWorld);if(b.distanceToPoint(c)>R){o.castShadow=false;n++}});return n}
  grass({y=0,x=[-10,10],z=[-10,10],n=30000,h=[.6,1.3],w=.09,hue=[.22,.31]}={}){const g=new T.PlaneGeometry(w,1,1,4);g.translate(0,.5,0);const p=g.attributes.position,col=[];for(let i=0;i<p.count;i++){const t=p.getY(i);p.setX(i,p.getX(i)*(1-t*.9));p.setZ(i,t*t*.35);const k=.16+.84*t**1.3;col.push(k,k,k)}g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.computeVertexNormals();
    const u=this.wind=this.wind||{value:0},m=this.std({vertexColors:true,roughness:.6,side:2});m.onBeforeCompile=s=>{s.uniforms.uT=u;s.vertexShader='uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed.x+=sin(uT*2.+instanceMatrix[3][0]*.6+instanceMatrix[3][2]*.4)*.14*position.y*position.y;')};
    return this.instances(g,m,n,(o,c)=>{const X=this.rnd(...x),Z=this.rnd(...z),k=noise(X*.35+50,Z*.35+50);o.position.set(X,y,Z);o.rotation.set(this.rnd(-.3,.3),this.rnd(0,6.3),this.rnd(-.3,.3));o.scale.set(this.rnd(.8,1.5),this.rnd(...h)*(.7+k*.6),1);c.setHSL(this.rnd(...hue),.72,this.rnd(.34,.52)+k*.08)})}
  flowers({y=0,x,z,n=200,h=[1,2],r=.35,colors=['#fffdf2','#ffc400','#8f3fe0','#ff3f6c','#ff6a13']}){const ps=[];for(let i=0;i<n;i++)ps.push([this.rnd(...x),this.rnd(...h),this.rnd(...z),this.rnd(.7,1.3),colors[i%colors.length]]);
    const pg=new T.SphereGeometry(1,10,6);pg.scale(r*.5,r*.06,r*.2);pg.translate(r*.5,0,0);
    this.instances(new T.CylinderGeometry(.03,.05,1,5),this.std({roughness:.8}),n,(o,c,i)=>{const p=ps[i];o.position.set(p[0],y+p[1]/2,p[2]);o.scale.set(1,p[1],1);c.set('#4b6b23')});
    this.instances(pg,this.std({roughness:.5}),n*10,(o,c,i)=>{const p=ps[Math.floor(i/10)];o.position.set(p[0],y+p[1],p[2]);o.rotation.set(.3,i%10*.628,.25,'YXZ');o.scale.setScalar(p[3]);c.set(p[4])});
    this.instances(new T.SphereGeometry(r*.24,10,8),this.std({roughness:.9}),n,(o,c,i)=>{const p=ps[i];o.position.set(p[0],y+p[1]+.02,p[2]);o.scale.set(p[3],p[3]*.6,p[3]);c.set('#e8a010')})}
  trees(list,{leaf=.9,n=2600}={}){const core=new T.IcosahedronGeometry(1,3),bl=[];for(const [x,y,z,s,hue] of list){this.add(new T.CylinderGeometry(.09*s,.16*s,s*1.5,10),this.std({color:'#5b3d28',roughness:1}),x,y+s*.7,z);
      for(let k=0;k<6;k++)bl.push([x+(k?this.rnd(-.62,.62)*s:0),y+s*(k?this.rnd(1.15,2.1):1.65),z+(k?this.rnd(-.4,.6)*s:0),s*(k?this.rnd(.36,.55):.72),hue])}
    for(const b of bl){const m=this.add(core,this.std({color:new T.Color().setHSL(b[4],.6,.09),roughness:1}),b[0],b[1],b[2]);m.scale.setScalar(b[3]*.93)}
    const g=new T.CircleGeometry(leaf,6);g.scale(1,.6,1);const Z=V(0,0,1),per=Math.ceil(n*list.length/bl.length);
    this.instances(g,this.std({roughness:.55,side:2}),per*bl.length,(o,c,i)=>{const b=bl[Math.floor(i/per)],v=V(this.rnd(-1,1),this.rnd(-1,1),this.rnd(-1,1)).normalize();o.position.set(b[0],b[1],b[2]).addScaledVector(v,b[3]*this.rnd(.92,1.08));o.quaternion.setFromUnitVectors(Z,v);o.rotateX(this.rnd(-.6,.6));o.rotateY(this.rnd(-.6,.6));o.scale.setScalar(this.rnd(.6,1.3));c.setHSL(b[4]+this.rnd(-.03,.03),.7,.17+(v.y+1)*.1+this.rnd(-.04,.06))},true)}

  // ---- اتمسفر ----
  steam({at=V(),h=2,w=.7,n=3,power=.35}={}){const u={value:0};this.steams=(this.steams||[]).concat(u);for(let i=0;i<n;i++){const m=new T.Mesh(new T.PlaneGeometry(w,h,1,1).translate(0,h/2,0),new T.ShaderMaterial({transparent:true,depthWrite:false,side:2,uniforms:{t:u,o:{value:i*7.3},a:{value:power}},
        vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
        fragmentShader:`uniform float t,o,a;varying vec2 u;${GLN}void main(){float y=u.y;float c=.5+(ns(vec2(y*2.2-t*.55+o,o))-.5)*.75*y+sin(y*5.-t*1.3+o)*.06*y;float d=abs(u.x-c);float wd=.07+.2*y;float k=fb(vec2(u.x*5.+o+ns(vec2(u.x*3.,y*4.-t))*1.4,y*3.-t*.9));float s=exp(-d*d/(wd*wd))*pow(clamp(1.-abs(k*2.-1.)*2.6,0.,1.),1.6);s*=smoothstep(0.,.15,y)*pow(1.-y,1.2)*smoothstep(0.,.12,u.x)*smoothstep(1.,.88,u.x);gl_FragColor=vec4(vec3(1.15,1.08,.98),s*a);}`}));
      m.position.copy(at);m.rotation.y=i*.5-.4;m.renderOrder=5;this.S.add(m)}}
  motes({at=V(),size=6,n=60,r=.012}={}){this.dust=this.instances(new T.SphereGeometry(r,8,6),new T.MeshBasicMaterial(),n,(o,c)=>{o.position.set(at.x+this.rnd(-.5,.5)*size,at.y+this.rnd(-.5,.5)*size,at.z+this.rnd(-.5,.5)*size);o.scale.setScalar(this.rnd(.4,1.2));c.setRGB(3.4,2.7,1.6)});this.dust.receiveShadow=false}
  caustic({at=V(),w=1.2,l=1.8,color=[1.6,.62,.12],angle=0}={}){const m=new T.Mesh(new T.PlaneGeometry(w,l),new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{c:{value:V(...color)}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`uniform vec3 c;varying vec2 u;${GLN}void main(){vec2 p=u*2.-1.;float r=length(p*vec2(1.,.95));float f=exp(-p.x*p.x*9.)*.55+.8*exp(-pow((abs(p.x)-(.62-.42*u.y))*9.,2.));f+=.25*pow(1.-abs(ns(p*4.+ns(p*3.)*2.)*2.-1.),5.);f*=smoothstep(1.,.35,r);gl_FragColor=vec4(c*f,1.);}`}));m.rotation.set(-Math.PI/2,0,angle);m.position.copy(at);m.renderOrder=3;this.S.add(m);return m}

  // ---- کارگردانی ----
  // film.json را به دوربین وصل می‌کند. world: {anchors:{نام:{p,r,at?}}, update(t)}
  start(world,film){this.anchors=world.anchors??{};this.setFilm(film,world);this.cams=this.film.shots.map(s=>({...solve(s,this.anchors,this.style),e:curve(s.ease??this.style.motion.ease),s}));this.frame(0,1,false);this.frame(0,1,false)} // گرم کردن: بافر شیشه ساخته می‌شود تا فریم اول با بقیه یکسان باشد
  setFilm(film,world){const F=this.film={steps:1,title:'',captions:[],tags:[],...film,update:world.update,lensScale:world.lensScale};F.duration??=F.shots.at(-1).t[1];document.querySelector('.dots').innerHTML='<i></i>'.repeat(F.steps);
    const x=this.style.text,h=document.documentElement.style;for(const k of['cream','ink','line','accent','dot'])h.setProperty('--'+k,x[k])}
  shotAt(t){const s=this.film.shots;let i=s.findIndex(a=>t<a.t[1]);return i<0?s.length-1:i}
  pose(t){const M=this.style.motion,C=this.cams,i=this.shotAt(t),c=C[i],s=c.s,nx=C[i+1],pv=C[i-1];
    // کناره‌ها کمی بیرون از شات ادامه دارند تا دوربین در لحظه‌ی کات هم در حرکت باشد
    const get=(c,t)=>{const [a,b]=c.s.t,pad=.35,g=x=>c.e((x-a+pad)/(b-a+2*pad)),lo=g(a),hi=g(b),o=c.at((g(t)-lo)/(hi-lo));return{p:V(...o.p),l:V(...o.l),mm:o.mm}};
    const o=get(c,t);let amp=s.handheld??M.handheld,f=c.f;
    const D0=q=>q.s.enter==='whip'?M.whip:q.s.enter==='through'?M.through:0;
    const go=(A,B,W,cut,whip)=>{const x=clamp((t-cut+W/2)/W),a=get(A,Math.min(t,A.s.t[1])),b=get(B,Math.max(t,B.s.t[0])),e=whip?anim.ease.inOut(x)+Math.sin(clamp((x-.72)/.28)*Math.PI)*.035:anim.ease.quint(x);
      // مسیر دور سوژه: فاصله و جهت جدا میان‌یابی می‌شوند تا دوربین از وسط جسم رد نشود
      const da=a.p.clone().sub(a.l),db=b.p.clone().sub(b.l),R=da.length()+(db.length()-da.length())*e,q=new T.Quaternion().setFromUnitVectors(da.clone().normalize(),db.clone().normalize()),u=new T.Quaternion().slerp(q,e);
      o.l.copy(a.l).lerp(b.l,e);o.p.copy(da.normalize().applyQuaternion(u).multiplyScalar(R)).add(o.l);o.mm=a.mm+(b.mm-a.mm)*Math.min(1,e);f=A.f+(B.f-A.f)*Math.min(1,e);if(whip)amp+=.03*Math.sin(x*Math.PI)};
    let W;if(nx&&(W=D0(nx))&&t>nx.s.t[0]-W/2)go(c,nx,W,nx.s.t[0],nx.s.enter==='whip');else if(pv&&(W=D0(c))&&t<s.t[0]+W/2)go(pv,c,W,s.t[0],s.enter==='whip');
    const D=o.p.distanceTo(o.l),sh=(a,f)=>(noise(t*f+a,a*3.1)-.5)*2*amp*D;o.p.add(V(sh(1,1.1),sh(9,1.3),sh(17,.9)));o.l.add(V(sh(31,1.7),sh(43,1.9),0).multiplyScalar(1+amp*60));
    const pt=a=>{if(typeof a==='string'){const q=this.anchors[a];if(!q)throw new Error(`لنگر فوکوس «${a}» نیست`);return V(...(q.focus??q.p))}return V(...a)};
    const ax=o.l.clone().sub(o.p).normalize(),dep=v=>Math.max(.05,v.sub(o.p).dot(ax)),fo=q=>q.s.focus?.length?q.s.focus:[[q.s.t[0],q.s.on??q.s.from.l]];
    const dist=(q,t)=>{const fs=fo(q);let r=dep(pt(fs[0][1]));for(const [a,b] of fs.slice(1))r+=(dep(pt(b))-r)*smooth(a-M.rack/2,a+M.rack/2,t);return r};
    let F=dist(c,t);if(nx&&(W=D0(nx))&&t>nx.s.t[0]-W/2)F+=(dist(nx,nx.s.t[0])-F)*smooth(nx.s.t[0]-W/2,nx.s.t[0]+W/2,t);else if(pv&&(W=D0(c))&&t<s.t[0]+W/2)F=dist(pv,pv.s.t[1])+(F-dist(pv,pv.s.t[1]))*smooth(s.t[0]-W/2,s.t[0]+W/2,t);
    return{...o,F,f}}
  hud(t){const F=this.film,q=s=>document.querySelector(s),pop=(e,a,b,c)=>{const k=smooth(0,.18,t-b);e.textContent=a;e.style.opacity=c?1:0;return .85+.15*k+Math.sin(clamp((t-b)/.3)*Math.PI)*.03};
    const at=(l)=>l.find(c=>t>=c.t[0]&&t<c.t[1]);const si=this.shotAt(t),st=F.shots[si]?.step??0;[...document.querySelectorAll('.dots i')].forEach((e,i)=>e.className=i===st?'on':'');
    const ti=Array.isArray(F.title)?(at(F.title)||{x:''}):{x:F.title,t:[-1]};q('.title').style.transform=`translateX(-50%) scale(${pop(q('.title'),ti.x,ti.t?.[0]??0,!!ti.x)})`;
    const c=at(F.captions);q('.cap').style.transform=`translateX(-50%) scale(${pop(q('.cap'),c?.x??'',c?.t[0]??0,!!c)})`;const g=at(F.tags);q('.tag').style.transform=`scale(${pop(q('.tag'),g?.x??'',g?.t[0]??0,!!g)})`}
  // کلید کش: فقط چیزهایی که روی تصویر سه‌بعدی این فریم اثر دارند (نه نوشته‌ها)
  key(t){const i=this.shotAt(t),F=this.film,M=this.style.motion,q=j=>{const {purpose,id,step,...r}=F.shots[j]??{};return r},W=s=>s?.enter==='whip'?M.whip:s?.enter==='through'?M.through:0,m=.03,k=[q(i)];if(F.shots[i+1]&&W(F.shots[i+1])&&t>F.shots[i+1].t[0]-W(F.shots[i+1])/2-m)k.push(q(i+1));if(i&&W(F.shots[i])&&t<F.shots[i].t[0]+W(F.shots[i])/2+m)k.unshift(q(i-1));return JSON.stringify([+t.toFixed(4),k,F.look??0])}
  // نمونه‌برداری تطبیقی: هرچه لنز در این لحظه محوتر باشد، نمونه‌ی بیشتر (۰٫۶ تا ۲ برابر)
  samples(t,n){if(n<8)return n;const P=this.pose(t),b=2*(P.mm/P.f)*.0026*(this.film.lensScale??1)/(P.F*36/P.mm*9/16);return Math.max(8,Math.round(n*clamp(b/.045,.6,2)))}
  // صفحه‌ی دوردست: رنگ HDR و عمق دوردست با زاویه‌ی کمی بازتر ثبت می‌شود و روی یک شبکه‌ی عمق‌دار می‌نشیند.
  // چون شبکه در جای واقعی خودش است، پارالاکس و مقدار محوی هر نقطه درست می‌ماند.
  plate(t){const r=this.r,F=1.22,W=Math.round(this.W*F),H=Math.round(this.H*F);if(!this.pl){const o={type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter};
      this.pl=[0,1,2].map(()=>new T.WebGLRenderTarget(W,H,o));this.pl[0].depthTexture=new T.DepthTexture(W,H,T.UnsignedIntType);this.pc=new T.PerspectiveCamera(30,9/16,1,900);
      const g=new T.PlaneGeometry(2,2,108,192);this.pm=new T.ShaderMaterial({uniforms:{c:{value:null},d:{value:this.pl[0].depthTexture},iv:{value:new T.Matrix4()},cw:{value:new T.Matrix4()},px:{value:new T.Vector2(1/108,1/192)}},
        vertexShader:`uniform sampler2D d;uniform mat4 iv,cw;uniform vec2 px;varying vec2 u;void main(){u=uv;float z=1.;for(int i=-1;i<2;i++)for(int j=-1;j<2;j++)z=min(z,textureLod(d,clamp(uv+vec2(i,j)*px*.6,.002,.998),0.).r);vec4 v=iv*vec4(position.xy,min(z,.9985)*2.-1.,1.);v/=v.w;gl_Position=projectionMatrix*viewMatrix*cw*v;}`,
        fragmentShader:'uniform sampler2D c;varying vec2 u;void main(){gl_FragColor=vec4(texture2D(c,u).rgb,1.);}'});
      this.pq=new T.Mesh(g,this.pm);this.pq.frustumCulled=false;this.pq.onBeforeRender=this.watch;this.pq.renderOrder=-10;this.S.add(this.pq)}
    if(this.wind)this.wind.value=t;const P=this.pose(t),c=this.pc,h=Math.max(1,P.F*.6)*18/P.mm*F,w=h*9/16,N=Math.max(1,P.F*.6),vis=this.S.children.map(o=>o.visible),K=this.quality==='preview'?1:4;c.position.copy(P.p);c.lookAt(P.l);c.updateMatrixWorld();
    this.S.children.forEach(o=>{o.visible=o.isLight||o===this.dome||this.far.includes(o)||o===this.sun.target||o===this.skyL.target});const au=r.shadowMap.autoUpdate,Lt=this.light;r.shadowMap.autoUpdate=false;let k=1;
    // نور ثابت و بدون سایه برای دوردست؛ وگرنه جای خورشیدِ فریم قبلی نشت می‌کند و سوسو می‌سازد
    this.sun.position.copy(Lt.at).addScaledVector(Lt.dir,50);this.skyL.position.copy(Lt.at).add(V(3,40,5));this.sun.shadow.intensity=this.skyL.shadow.intensity=0;
    for(let i=0;i<K;i++){const x=(radical(i+1,2)-.5)*2*w/W,y=(radical(i+1,3)-.5)*2*h/H;c.projectionMatrix.makePerspective(-w+x,w+x,h+y,-h+y,N,900);c.projectionMatrixInverse.copy(c.projectionMatrix).invert();r.setRenderTarget(this.pl[0]);r.render(this.S,c);
      this.quad.material=this.mAdd;this.mAdd.uniforms.a.value=this.pl[k].texture;this.mAdd.uniforms.b.value=this.pl[0].texture;this.mAdd.uniforms.k.value=1/(i+1);k=3-k;r.setRenderTarget(this.pl[k]);r.render(this.flat,this.oc)}
    r.shadowMap.autoUpdate=au;this.sun.shadow.intensity=this.skyL.shadow.intensity=1;this.pm.uniforms.c.value=this.pl[k].texture;this.pm.uniforms.iv.value.copy(c.projectionMatrixInverse);this.pm.uniforms.cw.value.copy(c.matrixWorld);this.S.children.forEach((o,i)=>o.visible=vis[i]);
    const hid=[this.dome,...this.far].filter(o=>o.visible);hid.forEach(o=>o.visible=false);this.pq.visible=true;return()=>{hid.forEach(o=>o.visible=true);this.pq.visible=false}}
  frame(t,n=48,hud=true){n=this.samples(t,n);const done=this.usePlate!==false&&this.far.length?this.plate(t):null;const r=this.r,c=this.cam,F=this.film;let w=0;const Lt=this.light,tx=V(-Lt.dir.z,0,Lt.dir.x).normalize(),ty=V().crossVectors(Lt.dir,tx);
    for(let i=0;i<n;i++){const ts=t+((i+.5)/n-.5)*this.style.video.shutter/this.style.video.fps,P=this.pose(ts);if(this.wind)this.wind.value=ts;if(this.wave)this.wave.value=ts;this.steams?.forEach(u=>u.value=ts);F.update?.(ts);
      // لنز: نقطه‌ی مارپیچ طلایی روی دیافراگم
      const j=(i*(n%7?7:11))%n,a=j*2.399963,R=Math.sqrt((j+.5)/n)*(P.mm/P.f)*.0026*(F.lensScale??1),dx=Math.cos(a)*R,dy=Math.sin(a)*R;
      c.position.copy(P.p);c.up.set(0,1,0);c.lookAt(P.l);c.updateMatrixWorld();const ex=V().setFromMatrixColumn(c.matrixWorld,0),ey=V().setFromMatrixColumn(c.matrixWorld,1),ez=V().setFromMatrixColumn(c.matrixWorld,2);
      const fz=P.F;c.position.addScaledVector(ex,dx).addScaledVector(ey,dy);c.updateMatrixWorld();
      const N=.1,h=N*18/P.mm,wd=h*9/16,jx=(radical(i+1,2)-.5)*2*wd/this.W,jy=(radical(i+1,3)-.5)*2*h/this.H,ox=-dx*N/fz+jx,oy=-dy*N/fz+jy;
      c.projectionMatrix.makePerspective(-wd+ox,wd+ox,h+oy,-h+oy,N,c.far);c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      // خورشید با اندازه‌ی واقعی، آسمان از جهت تصادفی
      const sa=radical(i+1,5)*6.2832,sr=Math.sqrt(radical(i+1,7))*Lt.size;this.sun.position.copy(Lt.at).addScaledVector(Lt.dir,50).addScaledVector(tx,Math.cos(sa)*sr*50).addScaledVector(ty,Math.sin(sa)*sr*50);
      const u=radical(i+1,2),ph=radical(i+1,3)*6.2832,rr=Math.sqrt(u);this.skyL.position.copy(Lt.at).add(V(Math.cos(ph)*rr,Math.sqrt(1-u)+.08,Math.sin(ph)*rr).multiplyScalar(45));
      r.setRenderTarget(this.one);r.render(this.S,c);if(this.glassRT){this.glassRT.samples=0;this.glassRT.dispose();this.glassRT=null}
      this.quad.material=this.mAdd;this.mAdd.uniforms.a.value=this.acc[w].texture;this.mAdd.uniforms.b.value=this.one.texture;this.mAdd.uniforms.k.value=1/(i+1);w=1-w;r.setRenderTarget(this.acc[w]);r.render(this.flat,this.oc)}
    done?.();const A=this.acc[w].texture;this.quad.material=this.mGlow;this.mGlow.uniforms.a.value=A;r.setRenderTarget(this.glow);r.render(this.flat,this.oc);
    const L={...this.look,...(F.look??{})},U=this.mOut.uniforms;this.quad.material=this.mOut;U.a.value=A;U.g.value=this.glow.texture;U.e.value=L.exposure;U.sa.value=L.saturation;U.co.value=L.contrast;U.bl.value=L.bloom;U.vi.value=L.vignette;U.wa.value=L.warmth;r.setRenderTarget(null);r.render(this.flat,this.oc);if(hud)this.hud(t);return true}
}
