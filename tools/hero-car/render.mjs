// render.mjs views.json outdir : raymarch each view (colour, normals, depth+part)
import fs from 'fs';import os from 'os';import {spawn} from 'child_process';
const [,,vf,out]=process.argv;const dir=new URL('.',import.meta.url).pathname;fs.mkdirSync(out,{recursive:true});
const prof=fs.mkdtempSync(os.tmpdir()+'/hero-car-');
const ch=spawn(process.env.CHROME??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new',`--user-data-dir=${prof}`,'--remote-debugging-port=9556','file://'+dir+'car.html'],{stdio:'ignore'});
const sl=ms=>new Promise(r=>setTimeout(r,ms));try{let t;for(let i=0;i<60&&!t;i++){await sl(150);try{t=(await(await fetch('http://127.0.0.1:9556/json')).json()).find(x=>x.type==='page'&&x.url.includes('car.html'))}catch{}}
const ws=new WebSocket(t.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);let id=0;const p=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);p.get(m.id)?.(m.result)};const ev=x=>new Promise(r=>{p.set(++id,m=>r(m?.result?.value??JSON.stringify(m?.exceptionDetails)));ws.send(JSON.stringify({id,method:'Runtime.evaluate',params:{expression:x,awaitPromise:true}}))});
for(let i=0;i<40&&(await ev('typeof init'))!=='function';i++)await sl(100);
const r=await ev(`init(${JSON.stringify(fs.readFileSync(dir+'car.glsl','utf8'))})`);if(r!=='ok'){console.log(r);throw 1}
for(const v of JSON.parse(fs.readFileSync(vf))){const{name,w,h,...u}=v;const a=JSON.parse(await ev(`shot(${JSON.stringify(u)},${w},${h})`));a.forEach((d,i)=>fs.writeFileSync(`${out}/${name}_${'cnd'[i]}.png`,Buffer.from(d.split(',')[1],'base64')))}}catch(e){console.log('failed',e);process.exitCode=1}finally{ch.kill();await sl(400);fs.rmSync(prof,{recursive:true,force:true})}process.exit(process.exitCode)
