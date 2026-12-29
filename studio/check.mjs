#!/usr/bin/env node
// کنترل کیفیت خودکار:  node check.mjs <scene> [--fast] [--video=videos/x.mp4] [--voice=voice.mp3]
// بررسی‌های قابل اندازه‌گیری را انجام می‌دهد. زیبایی را فقط با دیدن فریم می‌شود سنجید.
import {spawnSync} from 'node:child_process';import {existsSync,readFileSync} from 'node:fs';import path from 'node:path';import {HERE,launch} from './browser.mjs';
const LOCAL=process.platform!=='linux',scene=process.argv[2],opt=k=>process.argv.find(a=>a===`--${k}`||a.startsWith(`--${k}=`))?.replace(/^--[^=]+=?/,'');if(!/^[a-z0-9-]+$/.test(scene||'')){console.error('usage: node check.mjs <scene> [--fast] [--video=] [--voice=]');process.exit(1)}
const S=JSON.parse(readFileSync(path.join(HERE,'style.json'),'utf8')),F=JSON.parse(readFileSync(path.join(HERE,'scenes',scene,'film.json'),'utf8')),R=[];
const ok=(g,c,m)=>R.push([g===true?'OK':g==='warn'?'WARN':g?'OK':'FAIL',c,m]),dur=F.duration??F.shots.at(-1).t[1];
// ---- کارگردانی ----
let gap=F.shots[0].t[0]!==0;F.shots.forEach((s,i)=>{if(i&&Math.abs(s.t[0]-F.shots[i-1].t[1])>1e-6)gap=true});ok(!gap&&Math.abs(F.shots.at(-1).t[1]-dur)<.05,'timeline','شات‌ها بدون فاصله تا پایان');
const no=F.shots.filter(s=>!s.purpose);ok(no.length?'warn':true,'purpose',no.length?`شات بدون هدف: ${no.map(s=>s.id)}`:'همه‌ی شات‌ها هدف دارند');
const len=F.shots.filter(s=>s.t[1]-s.t[0]<1.2||s.t[1]-s.t[0]>6.5);ok(len.length?'warn':true,'length',len.length?`خیلی کوتاه یا بلند: ${len.map(s=>s.id)}`:'طول شات‌ها ۱٫۲ تا ۶٫۵ ثانیه');
const rep=F.shots.filter((s,i)=>{const p=F.shots[i-1];return p&&s.on&&s.on===p.on&&s.size===p.size&&Math.abs((s.az??0)-(p.az??0))<20&&s.enter!=='through'});ok(rep.length?'warn':true,'jump-cut',rep.length?`نمای تکراری پشت سر هم: ${rep.map(s=>s.id)}`:'نمای تکراری پشت سر هم نیست');
// ---- متن فارسی ----
const texts=[...(Array.isArray(F.title)?F.title.map(t=>t.x):[F.title]),...F.captions.map(c=>c.x),...F.tags.map(c=>c.x)].filter(Boolean),bad=texts.filter(x=>/[يكةى0-9٠-٩]|\s{2}|\s[،؛:!؟.]/.test(x));ok(!bad.length,'persian',bad.length?`ی/ک عربی، رقم غیرفارسی یا فاصله‌ی اشتباه: ${bad.join(' | ')}`:'حروف، رقم‌ها و فاصله‌ها درست‌اند');
for(const [n,l] of [['captions',F.captions],['tags',F.tags]]){const o=l.some((c,i)=>i&&c.t[0]<l[i-1].t[1]-1e-6);ok(!o,n,o?'روی هم افتاده‌اند':'هم‌پوشانی ندارند')}
const fast=F.captions.filter(c=>c.x.replace(/\s/g,'').length/(c.t[1]-c.t[0])>21);ok(fast.length?'warn':true,'reading',fast.length?`خیلی سریع برای خواندن: ${fast.map(c=>c.x).join(' | ')}`:'سرعت خواندن مناسب است');
// ---- روی صحنه‌ی واقعی ----
const b=await launch();try{
  await b.open({scene,scale:.2});const Q=await b.js(`(async()=>{const k=studio,m=await import('./qc.js');return m.default(k,${opt('fast')!=null||(LOCAL&&opt('allow-local')==null)})})()`);
  for(const q of Q)ok(...q);ok(!b.errors.length,'shaders',b.errors.length?b.errors[0].slice(0,200):'بدون خطای شیدر');
}catch(e){ok(false,'scene',e.message)}finally{await b.close()}
// ---- فایل نهایی ----
const v=opt('video');if(v){const p=spawnSync('ffprobe',['-v','error','-count_packets','-show_entries','stream=codec_type,codec_name,width,height,r_frame_rate,nb_read_packets,duration,pix_fmt','-of','json',v]);if(p.status!==0||!existsSync(v))ok(false,'file','فایل ویدیو باز نشد');else{const s=JSON.parse(p.stdout).streams,x=s.find(a=>a.codec_type==='video'),a=s.find(a=>a.codec_type==='audio'),N=Math.round(dur*S.video.fps);
  ok(x.width===S.video.width&&x.height===S.video.height,'size',`${x.width}×${x.height}`);ok(x.r_frame_rate===S.video.fps+'/1','fps',x.r_frame_rate);ok(+x.nb_read_packets===N,'frames',`${x.nb_read_packets} از ${N}`);ok(x.codec_name==='h264'&&x.pix_fmt==='yuv420p','codec',`${x.codec_name} ${x.pix_fmt}`);if(a)ok(Math.abs(a.duration-x.duration)<.15,'audio',`اختلاف صدا و تصویر ${(a.duration-x.duration).toFixed(2)} ثانیه`)}}
const vo=opt('voice');if(vo){const d=+spawnSync('ffprobe',['-v','error','-show_entries','format=duration','-of','csv=p=0',vo]).stdout;ok(dur>=d-.05,'voice',`صدا ${d.toFixed(2)}، فیلم ${dur} ثانیه`)}
for(const [g,c,m] of R)console.log(g.padEnd(5),c.padEnd(12),m);const f=R.filter(r=>r[0]==='FAIL').length,w=R.filter(r=>r[0]==='WARN').length;console.log(`${R.length} بررسی: ${f} خطا، ${w} هشدار`);process.exit(f?1:0);
