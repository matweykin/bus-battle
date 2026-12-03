import test from 'node:test';
import assert from 'node:assert/strict';
import {cameoPlan,cameoPlacement,drawCameos} from '../public/assets/roadside-cameos.js';
const image=()=>({naturalWidth:1774,naturalHeight:887});
test('состав сценок стабилен внутри заезда, меняется между seed и остаётся в нужных локациях',()=>{
 assert.deepEqual(cameoPlan(1500),cameoPlan(1500));assert.notDeepEqual(cameoPlan(1500),cameoPlan(5000));
 for(let i=0;i<100;i++){const plan=cameoPlan(Math.imul(i,0x9e3779b9));assert.ok(plan.length>=2&&plan.length<=3);assert.equal(new Set(plan.map(a=>a.kind)).size,plan.length);for(const a of plan){if(a.kind==='tourist')assert.ok(a.at>.09&&a.at<.15);if(a.kind==='selfie')assert.equal(a.at,1/3);if(a.kind==='goat')assert.ok(a.at>.78&&a.at<.86);}}
});
test('на всём маршруте не более одного спрайта одновременно, персонажи вне дороги и скрыты вне гонки',()=>{
 const plan=cameoPlan(1500).map(Object.freeze);Object.freeze(plan);
 for(let i=0;i<=500;i++){const calls=[];drawCameos({drawImage:(...a)=>calls.push(a)},plan,{progress:i/500,time:i/60,fronts:[1100,1000],phase:'race'},image);assert.ok(calls.length<=1);for(const a of calls){assert.ok(a[6]>=470);assert.ok(a[6]+a[8]<=690);}}
 for(const phase of ['lobby','countdown','finished']){let calls=0;drawCameos({drawImage:()=>calls++},plan,{progress:.333,time:1,fronts:[1100,1000],phase},image);assert.equal(calls,0);}
});
test('рядом с автобусом меняется поза; reduced motion сохраняет спокойную позу и положение по дистанции',()=>{
 const actor=cameoPlan(1500)[0],poses=[];const ctx={drawImage:(...a)=>poses.push(a[1])};const state={progress:actor.at,fronts:[1250,1250],phase:'race'};
 drawCameos(ctx,[actor],{...state,time:0},image);drawCameos(ctx,[actor],{...state,time:1},image);assert.notEqual(poses[0],poses[1]);
 poses.length=0;drawCameos(ctx,[actor],{...state,time:0,reduced:true},image);drawCameos(ctx,[actor],{...state,time:1,reduced:true},image);assert.deepEqual(poses,[0,0]);assert.deepEqual(cameoPlacement(actor,.2),cameoPlacement(actor,.2));
});
