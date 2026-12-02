import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {Game} from '../src/game.js';
test('личные результаты скрыты до команды, открываются только на финише и сбрасываются перед новым заездом',()=>{
 const g=new Game();g.join('А',0);g.join('Б',1);
 assert.equal(g.snapshot().rankingVisible,false);assert.throws(()=>g.showRanking(true));
 g.start();for(let i=0;i<110;i++)g.tick(.05);
 assert.throws(()=>g.showRanking(true));g.stopIndex=2;g.positions=[.99999,.9];g.tick(.05);
 assert.equal(g.phase,'finished');assert.equal(g.snapshot().rankingVisible,false);
 const result=[g.winner,...g.positions],history=JSON.stringify(g.history);
 assert.throws(()=>g.showRanking('true'));
 g.showRanking(true);assert.equal(g.snapshot().rankingVisible,true);
 g.showRanking(false);assert.equal(g.snapshot().rankingVisible,false);
 assert.deepEqual([g.winner,...g.positions],result);assert.equal(JSON.stringify(g.history),history);
 g.showRanking(true);g.reset();assert.equal(g.snapshot().rankingVisible,false);
});
test('показ результатов управляется локальным API и недоступен гостевому порту',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'bus-ranking-'));
 const child=spawn(process.execPath,['--input-type=module','-e',"import {game} from './src/server.js';game.phase='finished';game.tick=()=>{};"],{cwd:resolve('.'),env:{...process.env,ADMIN_PORT:'34710',GUEST_PORT:'34711',DATA_DIR:dir}});
 const base='http://127.0.0.1:34710';let stderr='';child.stderr.on('data',x=>stderr+=x);
 try{
  let ready=false;for(let i=0;i<50;i++){try{ready=(await fetch(base+'/api/health')).ok;if(ready)break;}catch{}await new Promise(r=>setTimeout(r,50));}assert.ok(ready,stderr);
  const state=async()=>await (await fetch(base+'/api/state')).json();
  const post=async(path,b={})=>fetch(base+'/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
  assert.equal((await state()).rankingVisible,false);
  assert.equal((await post('ranking',{visible:true})).status,200);assert.equal((await state()).rankingVisible,true);
  assert.equal((await fetch('http://127.0.0.1:34711/api/ranking',{method:'POST',body:'{"visible":false}'})).status,404);
  assert.equal((await state()).rankingVisible,true);
  assert.equal((await fetch(base+'/api/ranking',{method:'POST',headers:{Origin:'https://other.invalid'},body:'{"visible":false}'})).status,403);
  assert.equal((await post('ranking',{visible:'yes'})).status,400);
  assert.equal((await post('ranking',{visible:false})).status,200);assert.equal((await state()).rankingVisible,false);
  assert.equal((await post('reset')).status,200);assert.equal((await post('ranking',{visible:true})).status,400);
 }finally{if(child.exitCode===null){child.kill('SIGTERM');await new Promise(r=>child.once('exit',r));}rmSync(dir,{recursive:true,force:true});}
});
