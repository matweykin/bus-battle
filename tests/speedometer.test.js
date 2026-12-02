import test from 'node:test';
import assert from 'node:assert/strict';
import {busSpeed} from '../public/assets/speedometer.js';
import {Game} from '../src/game.js';
function racing(){const g=new Game();g.join('A',0);g.join('B',1);g.start();for(let i=0;i<110;i++)g.tick(.05);return g;}
test('спидометр соответствует текущему фактическому продвижению автобуса',()=>{const g=racing();for(const p of g.players.values())g.input(p.token,p.team===0?.8:.2);const old=[...g.positions];g.tick(.1);for(let t=0;t<2;t++)assert.ok(Math.abs((g.positions[t]-old[t])/.1-busSpeed(g.snapshot(),t)/60/(g.project.duration-40))<1e-10);assert.ok(busSpeed(g.snapshot(),0)>busSpeed(g.snapshot(),1));});
test('скорость сразу падает при снижении текущей активности независимо от накопленных очков',()=>{const g=racing(),p=[...g.players.values()][0];g.input(p.token,1);g.tick(.1);const high=busSpeed(g.snapshot(),0),score=p.score;g.input(p.token,0);g.tick(.1);assert.ok(busSpeed(g.snapshot(),0)<high);assert.equal(p.score,score);});
test('отсчёт, лобби, передышка и финиш дают 0 на спидометре',()=>{const s={activity:[1,1],turbo:[4,0]};for(const phase of ['lobby','countdown','finished'])assert.equal(busSpeed({...s,phase},0),0);assert.equal(busSpeed({...s,phase:'race',stop:20},0),0);});
test('TURBO учитывается стрелкой и цифровым показателем',()=>{const state={phase:'race',activity:[1,1],turbo:[4,0]};assert.ok(Math.abs(busSpeed(state,0)/busSpeed(state,1)-1.35)<1e-10);assert.ok(busSpeed(state,0)<140);});
