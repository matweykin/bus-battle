import test from 'node:test';
import assert from 'node:assert/strict';
import {audioState,audioEvents} from '../public/assets/audio-state.js';
const race=(extra={})=>({phase:'race',positions:[.4,.35],activity:[.5,.5],turbo:[0,0],stop:0,...extra});
test('двигатели следуют текущей энергии и TURBO, Cityliner имеет более низкий тембр',()=>{
 const slow=audioState(race({activity:[0,0]})),fast=audioState(race({activity:[1,1]})),boost=audioState(race({activity:[1,1],turbo:[4,0]}));
 for(let t=0;t<2;t++){assert.ok(fast.engines[t].pitch>slow.engines[t].pitch);assert.ok(fast.engines[t].gain>slow.engines[t].gain);}
 assert.ok(fast.engines[0].pitch>fast.engines[1].pitch);assert.ok(boost.engines[0].pitch>fast.engines[0].pitch);assert.equal(boost.engines[1].pitch,fast.engines[1].pitch);
});
test('на остановке тихий холостой ход, вне гонки моторы и дорога выключены',()=>{
 const rest=audioState(race({stop:20,turbo:[4,4]}));assert.equal(rest.road,0);assert.deepEqual(rest.boost,[false,false]);assert.ok(rest.engines.every(e=>e.gain>0&&e.gain<.03));
 for(const phase of ['lobby','countdown','finished','offline']){const m=audioState(race({phase}));assert.equal(m.road,0);assert.ok(m.engines.every(e=>e.gain===0));assert.deepEqual(m.boost,[false,false]);}
});
test('музыка усиливается к финишу и при TURBO, передышка спокойнее',()=>{
 const early=audioState(race({positions:[.1,.1]})),late=audioState(race({positions:[.95,.9]})),turbo=audioState(race({turbo:[4,0]})),rest=audioState(race({stop:20}));
 assert.ok(late.tempo>early.tempo);assert.ok(turbo.tempo>audioState(race()).tempo);assert.ok(rest.music<early.music);assert.ok(rest.tempo<early.tempo);assert.ok(rest.cutoff<early.cutoff);
});
test('TURBO — один акцент на включение, обновления таймера не повторяют эффект',()=>{
 const a=race(),b=race({turbo:[4,0]}),c=race({turbo:[3.9,0]});assert.deepEqual(audioEvents(a,b),['turbo:0']);assert.deepEqual(audioEvents(b,c),[]);assert.deepEqual(audioEvents(c,race()),[]);
 assert.deepEqual(audioEvents(race(),race({turbo:[4,4]})),['turbo:0','turbo:1']);
});
test('сигналы фаз/паузы/возобновления/финиша не повторяются на каждом опросе',()=>{
 const countdown={...race(),phase:'countdown',countdown:5};assert.deepEqual(audioEvents({...countdown,phase:'lobby'},countdown),['count:5']);assert.deepEqual(audioEvents(countdown,countdown),[]);
 assert.deepEqual(audioEvents(countdown,race()),['start']);const rest=race({stop:20});assert.deepEqual(audioEvents(race(),rest),['brake']);assert.deepEqual(audioEvents(rest,{...rest,stop:19.9}),[]);
 assert.deepEqual(audioEvents({...rest,stop:3.1},{...rest,stop:3}),['rest:3']);assert.deepEqual(audioEvents(rest,race()),['resume']);
 const finish={...race(),phase:'finished'};assert.deepEqual(audioEvents(race(),finish),['finish']);assert.deepEqual(audioEvents(finish,finish),[]);assert.deepEqual(audioEvents(null,finish),[]);
});
