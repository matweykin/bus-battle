import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,mkdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import https from 'node:https';
import {WebSocket} from 'ws';
import {defaults} from '../src/game.js';
const wait=ms=>new Promise(r=>setTimeout(r,ms));
test('HTTPS и WSS с явно доверенным тестовым сертификатом; настройки сохраняются после перезапуска',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'bus-tls-')),key=join(dir,'key.pem'),cert=join(dir,'cert.pem'),data=join(dir,'data');let child;const sockets=[];
 const result=spawnSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',key,'-out',cert,'-days','1','-subj','/CN=localhost','-addext','subjectAltName=DNS:localhost,IP:127.0.0.1']);assert.equal(result.status,0,result.stderr.toString());
 const ca=readFileSync(cert),base='http://127.0.0.1:33310';
 const start=async()=>{child=spawn(process.execPath,['src/server.js'],{cwd:resolve('.'),env:{...process.env,ADMIN_PORT:'33310',GUEST_PORT:'33311',TLS_CERT:cert,TLS_KEY:key,DATA_DIR:data}});let stderr='';child.stderr.on('data',x=>stderr+=x);for(let i=0;i<60;i++){try{if((await fetch(base+'/api/health')).ok)return;}catch{}await wait(100);}throw Error('Сервер не запущен '+stderr);};
 const stop=async()=>{child.kill('SIGTERM');await new Promise(r=>child.once('exit',r));};
 try{
 mkdirSync(data,{recursive:true});writeFileSync(join(data,'state.json'),JSON.stringify({project:{title:'Старое оформление',colors:['#332255','#ff66aa'],logo:'data:image/png;base64,abc',busImages:['legacy'],duration:240},history:[]}));
 await start();
 const initial=await (await fetch(base+'/api/state')).json();assert.equal(initial.project.title,defaults.title);assert.deepEqual(initial.project.colors,defaults.colors);assert.equal(initial.project.busImages,undefined);
 const adminHtml=await (await fetch(base)).text();assert.doesNotMatch(adminHtml,/type="file"|id="editor"|Оформление текущего мероприятия/);
 const html=await new Promise((ok,no)=>{https.get('https://localhost:33311/diagnostics',{ca},res=>{let b='';res.on('data',x=>b+=x);res.on('end',()=>ok({status:res.statusCode,body:b}));}).on('error',no);});assert.equal(html.status,200);assert.match(html.body,/Разрешить датчик/);
 const ws=new WebSocket('wss://localhost:33311/ws',{ca,origin:'https://localhost:33311'});sockets.push(ws);const p=await new Promise((ok,no)=>{const timeout=setTimeout(()=>no(Error('WSS timeout')),3000);ws.once('error',no);ws.on('open',()=>ws.send(JSON.stringify({type:'join',name:'HTTPS test',team:0})));ws.on('message',x=>{const m=JSON.parse(x);if(m.type==='joined'){clearTimeout(timeout);ok(m);}});});assert.ok(p.token);
 ws.send(JSON.stringify({type:'input',value:0,sensorFresh:true,warmed:true}));
 let readyState;for(let i=0;i<20;i++){readyState=await (await fetch(base+'/api/state')).json();if(readyState.readyCounts[0]===1)break;await wait(20);}
 assert.equal(readyState.readyCounts[0],1);assert.equal(readyState.players[0].ready,true);ws.close();

 const post=(path,b)=>fetch(base+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
 assert.equal((await post('project',{title:'Другое мероприятие'})).status,404);
 assert.equal((await post('settings',{duration:300,title:'Другое мероприятие'})).status,400);
 assert.equal((await post('settings',{busImages:['data:image/png;base64,abc']})).status,400);
 assert.equal((await post('settings',{mode:'sensors'})).status,400);
 assert.equal((await post('sensor',{team:0,value:1})).status,404);
 assert.doesNotMatch(adminHtml,/id="mode"|id="gamepad"|Внешние датчики/);
 assert.equal((await post('settings',{duration:180})).status,200);
 await stop();await start();const state=await (await fetch(base+'/api/state')).json();assert.equal(state.project.title,defaults.title);assert.equal(state.project.duration,180);assert.equal(state.project.mode,'phones');assert.deepEqual(state.project.colors,defaults.colors);assert.equal(state.phase,'lobby');

 }finally{for(const ws of sockets)ws.terminate();if(child?.exitCode===null)await stop();rmSync(dir,{recursive:true,force:true});}
});
