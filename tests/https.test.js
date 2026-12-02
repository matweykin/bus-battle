import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import https from 'node:https';
import {WebSocket} from 'ws';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
test('HTTPS и WSS с явно доверенным тестовым сертификатом; настройки сохраняются после перезапуска',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'bus-tls-')),key=join(dir,'key.pem'),cert=join(dir,'cert.pem'),data=join(dir,'data');let child;const sockets=[];
 const result=spawnSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1']);assert.equal(result.status,0,result.stderr.toString());
 const ca=readFileSync(cert),base='http://127.0.0.1:33310';
 const start=async()=>{child=spawn(process.execPath,['src/server.js'],{cwd:resolve('.'),env:{...process.env,ADMIN_PORT:'33310',GUEST_PORT:'33311',TLS_CERT:cert,TLS_KEY:key,DATA_DIR:data}});let stderr='';child.stderr.on('data',x=>stderr+=x);for(let i=0;i<60;i++){try{if((await fetch(base+'/api/health')).ok)return;}catch{}await wait(100);}throw Error('Сервер не запущен '+stderr);};
 const stop=async()=>{child.kill('SIGTERM');await new Promise(r=>child.once('exit',r));};
 try{
 await start();
 const html=await new Promise((ok,no)=>{https.get('https://localhost:33311/diagnostics',{ca},res=>{let b='';res.on('data',x=>b+=x);res.on('end',()=>ok({status:res.statusCode,body:b}));}).on('error',no);});assert.equal(html.status,200);assert.match(html.body,/Разрешить датчик/);
 const ws=new WebSocket('wss://localhost:33311/ws',{ca,origin:'https://localhost:33311'});sockets.push(ws);const p=await new Promise((ok,no)=>{const timeout=setTimeout(()=>no(Error('WSS timeout')),3000);ws.once('error',no);ws.on('open',()=>ws.send(JSON.stringify({type:'join',name:'HTTPS test',team:0})));ws.on('message',x=>{const m=JSON.parse(x);if(m.type==='joined'){clearTimeout(timeout);ok(m);}});});assert.ok(p.token);ws.close();
 const patch=await fetch(base+'/api/project',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({title:'Проверка сохранения',colors:['#332255','#ff66aa'],duration:180})});assert.equal(patch.status,200);
 await stop();await start();const state=await (await fetch(base+'/api/state')).json();assert.equal(state.project.title,'Проверка сохранения');assert.equal(state.project.duration,180);assert.deepEqual(state.project.colors,['#332255','#ff66aa']);assert.equal(state.phase,'lobby');
 }finally{for(const ws of sockets)ws.terminate();if(child?.exitCode===null)await stop();rmSync(dir,{recursive:true,force:true});}
});
