import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {Warmup} from '../public/assets/warmup.js';
import {turboView} from '../public/assets/turbo-view.js';
test('разминка требует двух секунд движения, неподвижность и старые данные не засчитываются',()=>{
 const w=new Warmup();for(let i=0;i<30;i++)w.tick(0,true,.1);assert.equal(w.seconds,0);
 for(let i=0;i<10;i++)w.tick(1,true,.1);assert.equal(w.done,false);
 w.tick(1,false,.1);assert.equal(w.seconds,0);
 for(let i=0;i<20;i++)w.tick(.5,true,.1);assert.equal(w.done,true);
 w.tick(0,false,.1);assert.equal(w.done,true);w.reset();w.tick(1,true,100);assert.equal(w.done,false);assert.equal(w.seconds,.2);
});
test('готовность требует свежих данных и разминки, истекает в lobby и исчезает при отключении',()=>{
 let now=1000;const g=new Game({},[],()=>now),p=g.join('А',0),q=g.join('Б',1);
 assert.deepEqual(g.snapshot().readyCounts,[0,0]);
 g.input(p.token,0,{fresh:true,warmed:false});assert.equal(g.snapshot(true).players[0].sensorReady,true);assert.deepEqual(g.snapshot().readyCounts,[0,0]);
 g.input(p.token,0,{fresh:true,warmed:true});assert.deepEqual(g.snapshot().readyCounts,[1,0]);assert.deepEqual(g.snapshot().sensorTotals,[1,1]);
 now+=1501;assert.equal(g.elapsed,0);assert.deepEqual(g.snapshot().readyCounts,[0,0]);
 g.input(p.token,0,{fresh:true,warmed:true});p.connected=false;assert.deepEqual(g.snapshot().readyCounts,[0,0]);
 g.join('А',0,p.token);assert.deepEqual(g.snapshot().readyCounts,[0,0]);
 g.input(p.token,0,{fresh:true,warmed:true});g.input(q.token,0,{fresh:true,warmed:true});q.virtual=true;
 assert.deepEqual(g.snapshot().sensorTotals,[1,0]);assert.deepEqual(g.snapshot().readyCounts,[1,0]);
 g.input(p.token,0,{fresh:'true',warmed:'true'});assert.deepEqual(g.snapshot().readyCounts,[0,0]);
});
test('разминка не начисляет очки/дистанцию, а готовность не меняет правила старта',()=>{
 const g=new Game(),p=g.join('А',0);g.join('Б',1);
 for(let i=0;i<100;i++){g.input(p.token,0,{fresh:true,warmed:true});g.tick(.1);}
 assert.equal(p.score,0);assert.deepEqual(g.positions,[0,0]);g.start();assert.equal(g.phase,'countdown');
 g.reset();assert.deepEqual(g.snapshot().readyCounts,[0,0]);
});
test('индикатор TURBO отражает серверный заряд/ускорение/перезарядку без изменения физики',()=>{
 const g=new Game();g.join('А',0);g.join('Б',1);g.start();for(let i=0;i<110;i++)g.tick(.05);
 const advance=n=>{for(let i=0;i<n;i++){for(const p of g.players.values())g.input(p.token,1);g.tick(.05);}};
 advance(30);let s=g.snapshot();assert.ok(Math.abs(s.turboCharge[0]-.5)<1e-8);assert.ok(Math.abs(turboView(s,0).progress-.5)<1e-8);
 advance(31);s=g.snapshot();assert.ok(s.turbo[0]>0);assert.equal(turboView(s,0).text,'TURBO!');assert.equal(turboView(s,0).progress,1);assert.equal(turboView({...s,stop:20},0).active,false);assert.match(turboView({...s,stop:20},0).text,/передышка/);
 advance(82);s=g.snapshot();assert.equal(s.turbo[0],0);assert.match(turboView(s,0).text,/Перезарядка/);assert.equal(turboView(s,0).progress,0);
 g.reset();assert.equal(turboView(g.snapshot(),0).progress,0);
});
