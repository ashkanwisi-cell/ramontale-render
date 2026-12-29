// حرکت: همه تابع خالص زمان‌اند (بدون حالت و بدون تصادف)، پس هر فریم همیشه یکسان است.
const c01=x=>Math.min(1,Math.max(0,x));
export const ease={linear:c01,in:x=>c01(x)**3,out:x=>1-(1-c01(x))**3,inOut:x=>(x=c01(x),x<.5?4*x*x*x:1-(-2*x+2)**3/2),smooth:x=>(x=c01(x),x*x*(3-2*x)),quint:x=>(x=c01(x),x*x*x*(x*(x*6-15)+10)),
  back:x=>(x=c01(x),1+2.2*(x-1)**3+1.2*(x-1)**2),anticipate:x=>(x=c01(x),x*x*(2.2*x-1.2)),spring:x=>(x=c01(x),x===1?1:1-Math.exp(-7*x)*Math.cos(11*x))};
export const bezier=(x1,y1,x2,y2)=>x=>{x=c01(x);let a=0,b=1,t=x;const f=(p,q,t)=>3*p*t*(1-t)**2+3*q*t*t*(1-t)+t**3;for(let i=0;i<24;i++){t=(a+b)/2;f(x1,x2,t)<x?a=t:b=t}return f(y1,y2,t)};
const mix=(a,b,k)=>Array.isArray(a)?a.map((v,i)=>v+(b[i]-v)*k):a+(b-a)*k;
// keys: [[زمان, مقدار, منحنی?], ...] ؛ مقدار عدد یا آرایه
export const keys=(t,k)=>{if(t<=k[0][0])return k[0][1];for(let i=1;i<k.length;i++)if(t<k[i][0]){const e=k[i][2]||'smooth',f=typeof e==='function'?e:ease[e];return mix(k[i-1][1],k[i][1],f((t-k[i-1][0])/(k[i][0]-k[i-1][0])))}return k.at(-1)[1]};
// سقوط با برخورد: ارتفاع بالای زمین
export const drop=(t,h,{g=30,bounce=.35,n=3}={})=>{if(t<=0)return h;let T=Math.sqrt(2*h/g);if(t<T)return h-g*t*t/2;t-=T;let v=Math.sqrt(2*g*h)*bounce;for(let i=0;i<n;i++){T=2*v/g;if(t<T)return v*t-g*t*t/2;t-=T;v*=bounce}return 0};
export const pendulum=(t,{amp=.5,len=1,g=10,damp=.15,phase=0}={})=>amp*Math.exp(-damp*t)*Math.cos(Math.sqrt(g/len)*t+phase);
export const spin=(t,{speed=1,up=1,from=0}={})=>{t-=from;return t<=0?0:t<up?speed*t*t/(2*up):speed*(t-up/2)}; // چرخ با لختی راه می‌افتد
// ذره‌ی پیوسته: هر ذره مسیر خودش را دارد. b=[x0,y0,z0,vx,vy,vz,تولد,عمر]
export const ballistic=(t,b,{g=9,drag=.4,loop=true}={})=>{let a=t-b[6];if(a<0)return null;if(a>b[7]){if(!loop)return null;a%=b[7]}const d=(1-Math.exp(-drag*a))/drag;return{p:[b[0]+b[3]*d,b[1]+b[4]*d-g*a*a/2,b[2]+b[5]*d],life:a/b[7]}};
// مفصل دوبندی: زاویه‌ی شانه و آرنج برای رسیدن به (x,y)
export const ik2=(x,y,a,b,flip=1)=>{const d=Math.min(a+b-1e-4,Math.max(Math.abs(a-b)+1e-4,Math.hypot(x,y))),e=Math.acos((a*a+b*b-d*d)/(2*a*b)),s=Math.acos((a*a+d*d-b*b)/(2*a*d));return{shoulder:Math.atan2(y,x)+flip*s,elbow:-flip*(Math.PI-e)}};
