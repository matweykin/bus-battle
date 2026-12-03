import test from 'node:test';
import assert from 'node:assert/strict';
import {Game} from '../src/game.js';
import {motionEnergy} from '../public/assets/motion-energy.js';
function fixture(){const g=new Game({duration:90}),a=g.join('Активнее',0),b=g.join('Спокойнее',1);g.start();for(let i=0;i<110;i++)g.tick(.05);return {g,a,b};}
function run(g,seconds,values,dt=.05){for(let i=0;i<seconds/dt;i++){[...g.players.values()].forEach((p,t)=>g.input(p.token,values[t]));g.tick(dt);}}
test('сильные движения различимы выше прежнего потолка, покой не даёт энергии',()=>{
 assert.equal(motionEnergy(.8),0);assert.equal(motionEnergy(0),0);assert.equal(motionEnergy(NaN),0);
 const levels=[2,5,10,15,20,30,40].map(motionEnergy);levels.forEach((v,i)=>{assert.ok(v>0&&v<1);if(i)assert.ok(v>levels[i-1]);});
});
test('100 очков за секунду максимальной активности, частота сообщений не множит очки',()=>{
 const {g,a,b}=fixture();run(g,5,[.8,.4]);assert.ok(Math.abs(a.score-400)<1e-7);assert.ok(Math.abs(b.score-200)<1e-7);
 const other=fixture();run(other.g,5,[.8,.4],.1);assert.ok(Math.abs(other.a.score-a.score)<1e-7);
});
test('более энергичный участник получает больше очков и его автобус выигрывает полный заезд',()=>{
 const {g,a,b}=fixture();let stops=0;for(let i=0;i<6000&&g.phase!=='finished';i++){if(g.stop>0)stops|=1<<g.stopIndex;run(g,.05,[motionEnergy(20),motionEnergy(12)]);}
 assert.equal(g.phase,'finished');assert.equal(g.winner,0);assert.equal(stops,6);assert.ok(a.score>b.score);assert.ok(a.score>1000);assert.equal(g.history[0].scoreVersion,2);assert.equal(g.history[0].players[0].score,Math.round(a.score));
});
test('передышка/финиш/отключение не начисляют очки; равная активность честно даёт равные очки',()=>{
 const {g,a,b}=fixture();run(g,1,[.5,.5]);assert.equal(a.score,b.score);g.stop=2;const score=a.score;run(g,1,[1,1]);assert.equal(a.score,score);g.stop=0;a.connected=false;run(g,1,[1,.5]);assert.equal(a.score,score);g.phase='finished';run(g,1,[1,1]);assert.equal(a.score,score);
});
test('очки за граничный кадр ограничены моментом остановки или финиша',()=>{
 for(const boundary of [1/3,1]){const {g,a}=fixture();g.stopIndex=boundary===1?2:0;g.positions=[boundary-.0001,boundary-.02];g.input(a.token,1);const fraction=.0001/((.35+1.3)/50*.05);g.tick(.05);assert.ok(Math.abs(a.score-100*.05*fraction)<1e-7);}
});
