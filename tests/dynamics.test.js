import test from 'node:test';
import assert from 'node:assert/strict';
import {RacePulse,trailPower,drawSpeedTrail,ROAD_TRAVEL,ROAD_DASH_PERIOD} from '../public/assets/race-dynamics.js';
const race=(a,b,extra={})=>({phase:'race',positions:[a,b],stop:0,...extra});
test('обгон только после устойчивой смены лидера; шум, первая загрузка и повторы не дают ложных событий',()=>{
 const pulse=new RacePulse();assert.equal(pulse.update(race(.2,.19),0).overtake,null);
 assert.equal(pulse.update(race(.2,.2001),100).overtake,null);assert.equal(pulse.update(race(.2,.203),200).overtake,null);
 assert.equal(pulse.update(race(.2,.199),300).overtake,null);
 assert.equal(pulse.update(race(.2,.203),400).overtake,null);assert.equal(pulse.update(race(.2,.203),601).overtake,1);
 assert.equal(pulse.update(race(.2,.203),2002).overtake,null);
 pulse.update(race(.21,.203),2100);assert.equal(pulse.update(race(.21,.203),2400).overtake,null);
});
test('пауза/сброс/финиш убирают акценты; финишная прямая только после 90%',()=>{
 const pulse=new RacePulse();pulse.update(race(.8,.79),0);pulse.update(race(.8,.81),100);assert.equal(pulse.update(race(.8,.81),301).overtake,1);
 assert.deepEqual(pulse.update(race(.8,.81,{stop:20}),400),{overtake:null,lastLap:false});
 assert.equal(pulse.update(race(.9,.89),500).lastLap,true);
 for(const phase of ['lobby','countdown','finished'])assert.deepEqual(pulse.update(race(.95,.94,{phase}),600),{overtake:null,lastLap:false});
 assert.equal(pulse.update(race(.95,.94),700).overtake,null);
});
test('шлейф растёт от энергии/TURBO; reduced motion без шлейфа, бюджет до 9 линий на автобус',()=>{
 assert.equal(trailPower(.1,false),0);assert.ok(trailPower(.8,false)>trailPower(.3,false));assert.equal(trailPower(1,true),1);assert.equal(trailPower(1,true,true),0);
 for(const turbo of [false,true]){let lines=0;const ctx={save(){},restore(){},beginPath(){},moveTo(){},lineTo(){lines++;},stroke(){}};drawSpeedTrail(ctx,{front:1000,ground:724,width:350,energy:1,turbo,progress:.4});assert.ok(lines<=9);lines=0;drawSpeedTrail(ctx,{front:1000,ground:724,width:350,energy:1,turbo,progress:.4,reduced:true});assert.equal(lines,0);}
 assert.equal(ROAD_TRAVEL,72000);assert.equal(ROAD_DASH_PERIOD,200);
});
