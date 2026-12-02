import test from 'node:test';
import assert from 'node:assert/strict';
import {RouteMotion} from '../public/assets/route-motion.js';
const state=(a,b=a,extra={})=>({positions:[a,b],phase:'race',stop:0,...extra});
test('10 сетевых обновлений дают непрерывные позиции на 60 и 120 Гц без экстраполяции',()=>{
 for(const hz of [60,120]){
  const motion=new RouteMotion();let next=0,last=null,frames=0;
  for(let n=0;n<hz*3;n++){
   const time=n*1000/hz;
   while(next<=time){motion.push(state(next/10000,next/20000),next);next+=100;}
   const p=motion.sample(time);
   assert.ok(p[0]<=(next-100)/10000+1e-10);
   if(time>=300){assert.ok(p[0]>last);assert.ok(Math.abs(p[0]-(time-150)/10000)<1e-10);frames++;}
   last=p[0];
  }
  assert.ok(frames>hz*2);
 }
});
test('передышка/финиш немедленно фиксируют точные позиции, новый набор сбрасывает историю',()=>{
 const m=new RouteMotion();m.push(state(.3,.2),0);m.push(state(.32,.21),100);
 m.push(state(1/3,.22,{stop:20}),150);
 assert.deepEqual(m.sample(160),[1/3,.22]);assert.deepEqual(m.sample(1200),[1/3,.22]);
 m.push(state(1/3,.22),1300);m.push(state(.34,.23),1400);
 assert.ok(m.sample(1500)[0]>1/3);
 m.push(state(1,.9,{phase:'finished'}),1510);assert.deepEqual(m.sample(1511),[1,.9]);
 m.push(state(0,0,{phase:'lobby'}),1600);assert.deepEqual(m.sample(2000),[0,0]);
});
test('обрыв связи не продолжает поездку и не прокручивает старую историю при возвращении',()=>{
 const m=new RouteMotion();m.push(state(.1),0);m.push(state(.2),100);
 assert.deepEqual(m.sample(2000),[.2,.2]);
 m.push(state(.4),2100);assert.deepEqual(m.sample(2100),[.4,.4]);
});
test('неровные интервалы сети сохраняют границы, порядок и ограниченный буфер',()=>{
 const m=new RouteMotion();let time=0;
 for(let i=0;i<100;i++){
  time+=i%2?70:130;m.push(state(i/100,i/200),time);
  for(let f=0;f<6;f++){const p=m.sample(time+f*10);assert.ok(p[0]>=p[1]);assert.ok(p[0]<=i/100);assert.ok(p[0]>=0);}
 }
 assert.ok(m.samples.length<=12);
});
