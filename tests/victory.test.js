import test from 'node:test';
import assert from 'node:assert/strict';
import {victorySparks} from '../public/assets/victory.js';
test('салют конечный, ограничен верхней сценой и бюджетом, reduced motion без частиц',()=>{
 for(let time=0;time<8;time+=.1){const sparks=victorySparks(time);assert.ok(sparks.length<=120);for(const p of sparks){assert.ok(p.x>0&&p.x<1920);assert.ok(p.y>0&&p.y<620);assert.ok(p.alpha>=0&&p.alpha<=1);}assert.deepEqual(victorySparks(time,true),[]);}
 assert.deepEqual(victorySparks(-1),[]);assert.deepEqual(victorySparks(8),[]);
});
