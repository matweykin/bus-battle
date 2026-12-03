import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {allTimeTop} from '../public/assets/rankings.js';
const race=g=>{g.start();for(let i=0;i<110;i++)g.tick(.05);};
const step=(g,n,values)=>{for(let i=0;i<n;i++){[...g.players.values()].forEach((p,j)=>g.input(p.token,values[j]));g.tick(.05);}};
test('состав после перезапуска сохраняет id/токен, но не готовность/очки незавершённого заезда',()=>{
 const g=new Game(),a=g.join('Одинаковое имя',0),b=g.join('Одинаковое имя',1);a.score=1200;a.warmed=true;a.sensorAt=Date.now();b.virtual=true;
 const restored=new Game({},[],Date.now,g.roster());assert.equal(restored.players.size,1);const p=restored.players.get(a.token);assert.equal(p.id,a.id);assert.equal(p.score,0);assert.equal(p.connected,false);assert.equal(p.warmed,false);assert.deepEqual(restored.snapshot().readyCounts,[0,0]);assert.ok(!JSON.stringify(restored.snapshot(true)).includes(a.token));assert.equal(restored.join('Подмена',1,a.token).id,a.id);assert.equal(p.team,0);
 restored.editPlayer(a.id,1);assert.equal(restored.roster()[0].team,1);restored.editPlayer(a.id,0,true);assert.equal(restored.roster().length,0);
});
test('общий рейтинг объединяет id после восстановления, не объединяет одинаковые имена и старые единицы',()=>{
 const history=[{scoreVersion:2,players:[{id:'a',name:'Турист',score:100},{id:'b',name:'Турист',score:150}]},{players:[{id:'a',name:'Старый',score:99999}]},{scoreVersion:2,players:[{id:'a',name:'Новое имя',score:200}]}];
 const before=JSON.stringify(history),top=allTimeTop(history);assert.deepEqual(top.map(p=>[p.id,p.score]),[['a',300],['b',150]]);assert.equal(top[0].name,'Новое имя');assert.equal(JSON.stringify(history),before);
});
test('личный лидер может быть в проигравшей команде; победа не даёт бонусных очков',()=>{
 const g=new Game({duration:90}),a=g.join('Личный лидер',0);g.join('Участник',0);const b=g.join('Победитель',1);race(g);
 for(let i=0;i<5000&&g.phase!=='finished';i++)step(g,1,[.9,.1,.6]);
 assert.equal(g.phase,'finished');assert.equal(g.winner,1);assert.ok(a.score>b.score);assert.ok(Math.abs(a.score/b.score-1.5)<1e-8);
});
test('передышка замораживает дистанцию, очки, заряд, TURBO и перезарядку',()=>{
 const g=new Game();g.join('А',0);g.join('Б',1);race(g);step(g,65,[1,1]);g.stop=20;
 const before=JSON.stringify([g.positions,[...g.players.values()].map(p=>p.score),g.charge,g.turbo,g.cooldown]);step(g,399,[1,1]);assert.equal(JSON.stringify([g.positions,[...g.players.values()].map(p=>p.score),g.charge,g.turbo,g.cooldown]),before);assert.ok(g.stop>0);
});
test('TURBO: три секунды заряда, четыре ускорения и восемь перезарядки после него',()=>{
 const g=new Game({duration:900});g.join('А',0);g.join('Б',1);race(g);step(g,59,[1,1]);assert.equal(g.turbo[0],0);step(g,2,[1,1]);assert.equal(g.turbo[0],4);assert.equal(g.cooldown[0],12);
 const start=g.positions[0];step(g,79,[1,1]);assert.ok(g.turbo[0]>0);assert.ok(Math.abs((g.positions[0]-start)/(79*.05)-1.65/860*1.35)<1e-8);
 step(g,2,[1,1]);assert.equal(g.turbo[0],0);assert.ok(g.cooldown[0]>7.8&&g.cooldown[0]<8.1);step(g,157,[1,1]);assert.equal(g.charge[0],0);step(g,5,[1,1]);assert.ok(g.charge[0]>0);
});
test('пачка повторных входных сообщений не увеличивает очки',()=>{
 const a=new Game(),b=new Game();for(const g of [a,b]){g.join('А',0);g.join('Б',1);race(g);}
 for(let i=0;i<20;i++){for(let j=0;j<100;j++)for(const p of a.players.values())a.input(p.token,.5);for(const p of b.players.values())b.input(p.token,.5);a.tick(.05);b.tick(.05);}
 assert.equal([...a.players.values()][0].score,[...b.players.values()][0].score);
});
