// مرورگر بی‌پنجره با پروتکل CDP. هیچ بسته‌ای لازم نیست: Node 22 به بالا + Chrome یا Edge.
import {spawn} from 'node:child_process';import {createServer} from 'node:http';import {existsSync,mkdtempSync,readFileSync,rmSync,statSync} from 'node:fs';import {tmpdir} from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';
export const HERE=path.dirname(fileURLToPath(import.meta.url)),ROOT=path.join(HERE,'..');
const E=process.env;export const exe=[E.CHROME,...[E.PROGRAMFILES,E['PROGRAMFILES(X86)'],E.LOCALAPPDATA].filter(Boolean).flatMap(p=>[p+'\\Google\\Chrome\\Application\\chrome.exe',p+'\\Microsoft\\Edge\\Application\\msedge.exe']),'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome','/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&existsSync(p));
const MIME={'.html':'text/html','.js':'text/javascript','.json':'application/json','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg'};
export async function launch(){
  if(!exe)throw new Error('Chrome or Edge was not found.');if(typeof WebSocket==='undefined')throw new Error('Node.js 22 or newer is needed.');
  const srv=createServer((q,a)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname),base=u.startsWith('/cache/')?ROOT:HERE,f=path.normalize(path.join(base,u));if(!f.startsWith(base+path.sep)||!existsSync(f)||!statSync(f).isFile()){a.writeHead(404).end();return}a.writeHead(200,{'content-type':MIME[path.extname(f)]||'application/octet-stream','cache-control':'no-store'});a.end(readFileSync(f))});
  await new Promise(r=>srv.listen(0,'127.0.0.1',r));
  const prof=mkdtempSync(path.join(tmpdir(),'studio-')),soft=E.STUDIO_GL?[`--use-angle=${E.STUDIO_GL}`,'--no-sandbox']:process.platform==='linux'?['--use-angle=swiftshader','--enable-unsafe-swiftshader','--no-sandbox']:[];
  const br=spawn(exe,['--headless=new','--remote-debugging-port=0',`--user-data-dir=${prof}`,'--no-first-run','--ignore-gpu-blocklist','--hide-scrollbars','--disable-component-update','--disable-background-networking','--window-size=1080,1920',...soft,'about:blank'],{stdio:['ignore','ignore','pipe']});
  const url=await new Promise((r,j)=>{let s='';const t=setTimeout(()=>j(new Error('browser did not start')),40000);br.stderr.on('data',d=>{s+=d;const m=s.match(/ws:\/\/[^\s]+/);if(m){clearTimeout(t);r(m[0])}})});
  const port=new URL(url).port;let pg;for(let i=0;i<50&&!pg;i++){pg=(await(await fetch(`http://127.0.0.1:${port}/json`)).json()).find(x=>x.type==='page');if(!pg)await new Promise(r=>setTimeout(r,100))}
  const ws=new WebSocket(pg.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const wait=new Map(),errors=[];
  ws.onmessage=m=>{const d=JSON.parse(m.data);if(wait.has(d.id)){wait.get(d.id)(d);wait.delete(d.id)}else if(d.method==='Runtime.consoleAPICalled'&&d.params.type==='error'){const e=d.params.args.map(a=>a.value??a.description).join(' ').slice(0,900);errors.push(e);console.error(e)}};
  const send=(method,params={})=>new Promise((r,j)=>{const n=++id;wait.set(n,d=>d.error?j(new Error(d.error.message)):r(d.result));ws.send(JSON.stringify({id:n,method,params}))});
  const js=async e=>{const r=await send('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||'page error');return r.result.value};
  await send('Runtime.enable');await send('Emulation.setDeviceMetricsOverride',{width:1080,height:1920,deviceScaleFactor:1,mobile:false});
  return{js,send,errors,
    async open(q){await send('Page.navigate',{url:`http://127.0.0.1:${srv.address().port}/index.html?${new URLSearchParams(q)}`});await new Promise(r=>setTimeout(r,150));for(let i=0;;i++){const s=await js('window.fail?"!"+window.fail:!!window.ready').catch(()=>false);if(s===true)return;if(typeof s==='string'||i>3000)throw new Error(s||'scene did not load');await new Promise(r=>setTimeout(r,200))}},
    async shot(o={}){const r=await send('Page.captureScreenshot',{format:'png',...o});return Buffer.from(r.data,'base64')},
    close(){ws.close();srv.closeAllConnections?.();srv.close();return new Promise(r=>{const end=()=>{try{rmSync(prof,{recursive:true,force:true,maxRetries:4})}catch{}r()};br.once('exit',end);br.kill();setTimeout(end,4000)})}};
}
