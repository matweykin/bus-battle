import test from 'node:test';
import assert from 'node:assert/strict';
import {Game,defaults} from '../src/game.js';
function ready(count=1,project={}){const g=new Game(project);for(let t=0;t<2;t++)for(let i=0;i<count;i++)g.join('Игрок '+i,t);return g;}
function startRace(g){g.start();for(let i=0;i<110;i++)g.tick(.05);assert.equal(g.phase,'race');}
function advance(g,sec,value=.5){for(let i=0;i<sec*20;i++){for(const p of g.players.values())g.input(p.token,value);g.tick(.05);}}
test('лимит 50, две команды, валидные имена',()=>{const g=ready(50);assert.equal(g.players.size,100);assert.throws(()=>g.join('51',0));assert.throws(()=>g.join('',1));assert.throws(()=>g.join('bad',2));});
test('средняя активность одинаковая при 1 и 50',()=>{const a=ready(1),b=ready(50);startRace(a);startRace(b);advance(a,10);advance(b,10);assert.ok(Math.abs(a.positions[0]-b.positions[0])<1e-10);});
test('средняя, а не сумма: один из 50 не равен одному из одного',()=>{const g=ready(50);startRace(g);const p=[...g.players.values()][0];g.input(p.token,1);g.tick(.05);assert.equal(g.activity[0],.02);});
test('нет старта без двух команд',()=>{const g=new Game();g.join('A',0);assert.throws(()=>g.start());});
test('нет новых регистраций после старта, известный участник восстанавливается',()=>{const g=ready();const p=[...g.players.values()][0];startRace(g);assert.throws(()=>g.join('Новый',0));assert.throws(()=>g.join('Подделка',0,'unknown'));assert.equal(g.join('Другое имя',1,p.token).id,p.id);assert.equal(p.team,0);});
test('перенос и удаление до старта, блокировка в гонке',()=>{const g=ready(2),p=[...g.players.values()][0];g.editPlayer(p.id,1);assert.equal(p.team,1);g.editPlayer(p.id,0,true);assert.equal(g.players.size,3);startRace(g);assert.throws(()=>g.editPlayer([...g.players.values()][0].id,1));});
test('обе остановки общие по 20 секунд, позиции сохраняются',()=>{const g=ready();startRace(g);g.positions=[1/3-.0001,.15];advance(g,.1);assert.equal(g.stopIndex,1);assert.equal(g.stop,19.95);const pos=[...g.positions];advance(g,19);assert.deepEqual(g.positions,pos);advance(g,1);assert.equal(g.stop,0);g.positions=[2/3-.0001,.4];advance(g,.05);assert.equal(g.stopIndex,2);assert.equal(g.stop,20);});
test('TURBO автоматически за устойчивую активность, обеим командам одинаково',()=>{const g=ready();startRace(g);advance(g,2,1);assert.equal(g.turbo[0],0);advance(g,1.2,1);assert.ok(g.turbo[0]>0);assert.equal(g.positions[0],g.positions[1]);});
test('первый финиш завершает гонку, история один раз, позиции больше не движутся',()=>{const g=ready();startRace(g);g.stopIndex=2;g.positions=[.99999,.9];advance(g,.05);assert.equal(g.phase,'finished');assert.equal(g.winner,0);assert.equal(g.history.length,1);const pos=[...g.positions];advance(g,10);assert.deepEqual(g.positions,pos);assert.equal(g.history.length,1);assert.equal(g.positions[0],1);});
test('победитель определяется временем пересечения, а не большим итоговым перебегом',()=>{const g=ready();startRace(g);g.stopIndex=2;g.positions=[.99996,.99995];const ps=[...g.players.values()];g.input(ps[0].token,.01);g.input(ps[1].token,1);g.tick(.05);assert.equal(g.winner,1);});
test('отключённые входят в знаменатель и дают ноль',()=>{const g=ready(2);startRace(g);const ps=[...g.players.values()];g.input(ps[0].token,1);ps[1].connected=false;g.tick(.05);assert.equal(g.activity[0],.5);});
test('невалидный сигнал не меняет активность, старый затухает',()=>{const g=ready();startRace(g);const p=[...g.players.values()][0];g.input(p.token,Infinity);g.input(p.token,10);assert.equal(p.value,0);g.input(p.token,1);for(let i=0;i<40;i++)g.tick(.05);assert.equal(g.activity[0],0);});
test('снимки не раскрывают секрет восстановления, гостям не даётся история',()=>{const g=ready(),p=[...g.players.values()][0];assert.ok(!JSON.stringify(g.snapshot(true)).includes(p.token));assert.equal(g.snapshot().history,undefined);});
test('сброс сохраняет состав, очищает заезд и открывает набор',()=>{const g=ready();startRace(g);advance(g,10);g.reset();assert.equal(g.phase,'lobby');assert.deepEqual(g.positions,[0,0]);assert.equal(g.players.size,2);assert.equal([...g.players.values()][0].score,0);});

test('точно одновременный финиш не отдаёт победу по порядку вычисления',()=>{const g=ready();startRace(g);g.stopIndex=2;g.positions=[.99999,.99999];advance(g,.05);assert.equal(g.phase,'finished');assert.equal(g.winner,null);assert.equal(g.history[0].winner,null);});

test('старое оформление не меняет день рождения; восстанавливаются только параметры гонки',()=>{
 const g=new Game({title:'Другое событие',names:['A','B'],colors:['#000000','#ffffff'],logo:'legacy',busImages:['legacy'],locations:['legacy'],partners:['legacy'],music:'legacy',tasks:['Другое'],autoTasks:false,duration:180,mode:'sensors'});
 assert.equal(g.project.title,defaults.title);assert.deepEqual(g.project.names,defaults.names);assert.deepEqual(g.project.colors,defaults.colors);assert.equal(g.project.logo,defaults.logo);assert.deepEqual(g.project.tasks,defaults.tasks);assert.equal(g.project.autoTasks,true);
 for(const field of ['busImages','locations','partners','music','musicPreset'])assert.equal(g.project[field],undefined);
 assert.equal(g.project.duration,180);assert.equal(g.project.mode,'phones');
});

test('отсчёт 5 → 0 не двигает автобусы, не даёт очков и закрывает регистрацию',()=>{
 const g=ready(),seen=new Set();g.start();assert.equal(g.phase,'countdown');assert.equal(g.countdown,5);const token=[...g.players.keys()][0];
 assert.throws(()=>g.join('Поздний',0));assert.equal(g.join('Вернулся',0,token).token,token);
 for(let i=0;i<110;i++){if(g.phase==='countdown')seen.add(g.countdown);for(const p of g.players.values())g.input(p.token,1);g.tick(.05);assert.deepEqual(g.positions,[0,0]);assert.equal(g.elapsed,0);assert.ok([...g.players.values()].every(p=>p.score===0));}
 assert.deepEqual([...seen],[5,4,3,2,1,0]);assert.equal(g.phase,'race');assert.equal(g.countdown,null);assert.ok([...g.players.values()].every(p=>p.value===0));
 advance(g,.1,1);assert.ok(g.positions[0]>0);g.reset();assert.equal(g.phase,'lobby');assert.equal(g.countdown,null);
});
test('автобус с большей средней энергией набирает реальный отрыв, соперник может догнать',()=>{
 const g=ready();startRace(g);const players=[...g.players.values()];
 const run=(seconds,values)=>{for(let i=0;i<seconds*20;i++){players.forEach((p,t)=>g.input(p.token,values[t]));g.tick(.05);}};
 run(3,[.7,.1]);assert.ok(g.positions[0]>g.positions[1]);const gap=g.positions[0]-g.positions[1];
 run(2,[.1,.7]);assert.ok(g.positions[0]-g.positions[1]<gap);
 run(5,[.1,.7]);assert.ok(g.positions[1]>g.positions[0]);
});
