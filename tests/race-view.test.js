import test from 'node:test';
import assert from 'node:assert/strict';
import {raceView} from '../public/assets/race-view.js';
import {busSprites} from '../public/assets/bus-sprites.js';
test('при равной дистанции передние края совпадают',()=>{for(const p of [0,.3,.8,1]){const v=raceView([p,p]);assert.equal(v.fronts[0],v.fronts[1]);assert.equal(v.leader,null);}});
test('реальный отрыв в 1% маршрута заметен на экране',()=>{const v=raceView([.21,.2]);assert.equal(v.leader,0);assert.ok(v.fronts[0]-v.fronts[1]>200);});
test('порядок сохраняется при обгонах и большом отрыве; автобусы остаются в кадре',()=>{for(let a=0;a<=1;a+=.1)for(let b=0;b<=1;b+=.1){const v=raceView([a,b]);assert.ok(v.fronts.every(x=>x<=1661));assert.ok(v.fronts.every((x,t)=>x-busSprites[t].width>=64));if(Math.abs(a-b)>.0001)assert.equal(Math.sign(v.fronts[0]-v.fronts[1]),Math.sign(a-b));}});
test('набор команд и отсчёт сохраняют одну стартовую линию',()=>{for(const phase of ['lobby','countdown'])assert.deepEqual(raceView([.4,.1],phase).fronts,[660,660]);});
