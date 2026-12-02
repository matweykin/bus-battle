import {spawn} from 'node:child_process';
import http from 'node:http';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,dirname,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {WebSocket} from 'ws';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..'),data=mkdtempSync(join(tmpdir(),'bus-load-'));
const base='http://127.0.0.1:33210',guest='http://127.0.0.1:33211';
const server=spawn(process.execPath,['src/server.js'],{cwd:root,env:{...process.env,ADMIN_PORT:'33210',GUEST_PORT:'33211',DATA_DIR:data}});
let output='';server.stdout.on('data',x=>output+=x);server.stderr.on('data',x=>output+=x);
const seconds=Number(process.env.LOAD_SECONDS||15);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const sockets=[];let ticker;
async function post(path,b={}){return fetch(base+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});}
async function player(i,token){const ws=new WebSocket(guest.replace('http','ws')+'/ws',{origin:guest});sockets.push(ws);let states=0;ws.on('message',x=>{const m=JSON.parse(x);if(m.type==='state')states++;});const joined=await new Promise((ok,no)=>{const timeout=setTimeout(()=>no(Error('join timeout')),5000);ws.once('error',no);ws.on('open',()=>ws.send(JSON.stringify({type:'join',name:'Нагрузка '+i,team:i%2,token})));ws.on('message',x=>{const m=JSON.parse(x);if(m.type==='joined'){clearTimeout(timeout);ok(m);}if(m.type==='error'){clearTimeout(timeout);no(Error(m.message));}});});return {ws,joined,get states(){return states;}};}
try{
 for(let i=0;i<60;i++){try{if((await fetch(base+'/api/health')).ok)break;}catch{}await sleep(100);}
 assert.equal((await fetch(guest+'/api/start',{method:'POST'})).status,404);
 assert.equal((await fetch(guest+'/admin.js')).status,404);
 assert.equal((await fetch(guest+'/screen')).status,404);
 assert.equal((await fetch(base+'/api/start',{method:'POST',headers:{Origin:'https://attacker.example'}})).status,403);
 assert.equal(await new Promise((ok,no)=>{const req=http.get(base+'/api/state',{headers:{Host:'evil.example'}},res=>{res.resume();ok(res.statusCode);});req.on('error',no);}),403);
 const clients=await Promise.all(Array.from({length:100},(_,i)=>player(i)));
 if(seconds>=100)assert.equal((await post('settings',{duration:90})).status,200);
 assert.equal((await post('start')).status,200);
 const samples=[];let sent=0,received=0;for(const p of clients)p.ws.on('message',x=>{const m=JSON.parse(x);if(m.type==='pong'){samples.push(Date.now()-m.time);received++;}});
 ticker=setInterval(()=>{for(const p of clients){if(p.ws.readyState===1){p.ws.send(JSON.stringify({type:'input',value:.5}));sent++;}}},100);
 for(let i=0;i<seconds;i++){for(const p of clients)p.ws.send(JSON.stringify({type:'ping',time:Date.now()}));await sleep(1000);}
 clearInterval(ticker);
 const state=await (await fetch(base+'/api/state')).json();assert.deepEqual(state.counts,[50,50]);assert.equal(state.phase,seconds>=100?'finished':'race');if(seconds>=100){assert.equal(state.stopIndex,2);assert.equal(state.history.length,1);assert.equal(state.history[0].players.length,100);}assert.ok(clients.every(c=>c.states>100));assert.ok(state.positions[0]>0);assert.ok(Math.abs(state.positions[0]-state.positions[1])<.01);
 await assert.rejects(player(101),/Регистрация закрыта/);
 const old=clients[0];old.ws.close();await sleep(150);const rejoined=await player(0,old.joined.token);assert.equal(rejoined.joined.id,old.joined.id);
 const state2=await (await fetch(base+'/api/state')).json();assert.deepEqual(state2.counts,[50,50]);assert.ok(!JSON.stringify(state2).includes(old.joined.token));
 samples.sort((a,b)=>a-b);console.log(JSON.stringify({clients:100,seconds,inputMessages:sent,pongReplies:received,p95LoopbackMs:samples[Math.floor(samples.length*.95)],minStateFrames:Math.min(...clients.map(c=>c.states)),positions:state.positions,phase:state.phase,stops:state.stopIndex,historyEntries:state.history.length,reconnect:'pass',registrationLock:'pass',guestAdminIsolation:'pass'},null,2));
}finally{clearInterval(ticker);for(const ws of sockets)ws.terminate();server.kill('SIGTERM');await new Promise(r=>server.once('exit',r));rmSync(data,{recursive:true,force:true});}
