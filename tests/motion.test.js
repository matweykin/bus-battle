import test from 'node:test';
import assert from 'node:assert/strict';
import {motionProbe} from '../public/motion.js';
import {motionEnergy} from '../public/assets/motion-energy.js';
function fixture({permission='granted',secure=true,api=true,wake=true}={}){
 const window=new EventTarget(),document=new EventTarget();window.isSecureContext=secure;document.visibilityState='visible';
 let time=1000,timer,status,activity=null,metadata=null,requests=0;const locks=[];
 const navigator=wake?{wakeLock:{request:async()=>{requests++;const lock=new EventTarget();lock.released=false;lock.release=async()=>{lock.released=true;lock.dispatchEvent(new Event('release'));};locks.push(lock);return lock;}}}:{};
 const env={window,document,navigator,Motion:api?(permission===null?{}:{requestPermission:async()=>{if(permission instanceof Error)throw permission;return permission;}}):undefined,now:()=>time,setInterval:f=>(timer=f,1),clearInterval:()=>{}};
 const start=motionProbe(s=>status=s,(v,meta)=>{activity=v;metadata=meta;},env);
 return {start,get status(){return status;},get activity(){return activity;},get metadata(){return metadata;},get requests(){return requests;},locks,
  async settle(){await Promise.resolve();await Promise.resolve();},
  emit(a={x:10,y:0,z:0},g=null){const e=new Event('devicemotion');Object.assign(e,{acceleration:a,accelerationIncludingGravity:g});window.dispatchEvent(e);timer();},
  tick(ms){time+=ms;timer();},visibility(v){document.visibilityState=v;document.dispatchEvent(new Event('visibilitychange'));}};
}
test('датчик не передаёт активность до разрешения и после отказа',async()=>{const f=fixture({permission:'denied'});f.emit();assert.equal(f.activity,null);assert.equal(await f.start(),false);f.emit();assert.equal(f.activity,null);assert.equal(f.status.enabled,false);assert.doesNotMatch(f.status.error,/нажат/);f.start.dispose();});
test('браузер без requestPermission: датчик включается и принимает движение',async()=>{const f=fixture({permission:null});assert.equal(await f.start(),true);f.emit();assert.ok(f.activity>0&&f.activity<1);assert.equal(f.status.enabled,true);f.start.dispose();});
test('системный NotAllowedError объясняется без привязки к Safari',async()=>{const denied=new Error('Permission requires user gesture');denied.name='NotAllowedError';const f=fixture({permission:denied});assert.equal(await f.start(),false);assert.match(f.status.error,/настройках браузера/);assert.doesNotMatch(f.status.error,/Safari|gesture/);f.start.dispose();});
test('нет API/HTTPS — только честная ошибка без кнопочного fallback',async()=>{for(const opts of [{api:false},{secure:false}]){const f=fixture(opts);assert.equal(await f.start(),false);assert.equal(f.status.enabled,false);assert.doesNotMatch(f.status.error,/нажат/);f.start.dispose();}});
test('после разрешения движению соответствует сигнал; устаревшие данные обнуляются',async()=>{const f=fixture();await f.start();f.emit();assert.ok(f.activity>0&&f.activity<1);assert.equal(f.status.count,1);f.tick(1600);assert.equal(f.activity,0);assert.match(f.status.error,/свежих данных/);f.emit({x:0,y:0,z:0});assert.equal(f.status.error,'');f.start.dispose();});
test('скрытие страницы обнуляет сигнал; после возврата нужны свежие события',async()=>{const f=fixture();await f.start();f.emit();f.visibility('hidden');assert.equal(f.activity,0);f.emit();assert.equal(f.status.count,0);f.visibility('visible');assert.equal(f.activity,0);f.emit();assert.ok(f.activity>0&&f.activity<1);f.start.dispose();});
test('удержание экрана запрашивается, освобождается и возобновляется',async()=>{const f=fixture();await f.start();await f.settle();assert.equal(f.requests,1);assert.equal(f.status.wakeLocked,true);f.visibility('hidden');await f.settle();assert.equal(f.locks[0].released,true);f.visibility('visible');await f.settle();assert.equal(f.requests,2);assert.equal(f.status.wakeLocked,true);f.start.stop();await f.settle();assert.equal(f.locks[1].released,true);assert.equal(f.status.enabled,false);f.start.dispose();});
test('если система сняла удержание, UI не обещает активную защиту',async()=>{const f=fixture();await f.start();await f.settle();await f.locks[0].release();assert.equal(f.status.wakeLocked,false);assert.match(f.status.wakeMessage,/отключено системой/);f.start.dispose();});
test('отсутствие Wake Lock не мешает датчику и явно сообщается',async()=>{const f=fixture({wake:false});await f.start();f.emit();assert.ok(f.activity>0&&f.activity<1);assert.equal(f.status.wakeLocked,false);assert.match(f.status.wakeMessage,/недоступно/);f.start.dispose();});
test('нулевые поля датчика не выдаются за измерение; гравитация требует двух отсчётов',async()=>{const f=fixture();await f.start();f.emit({x:null,y:null,z:null});assert.equal(f.status.count,0);f.emit(null,{x:0,y:0,z:9.8});assert.equal(f.status.count,0);f.emit(null,{x:10,y:0,z:9.8});assert.ok(f.activity>0&&f.activity<1);assert.equal(f.status.count,1);f.start.dispose();});
test('энергия отражает короткий текущий момент и отпускает старый пик движения',async()=>{const f=fixture();await f.start();f.emit();assert.ok(f.activity>0&&f.activity<1);f.tick(100);f.emit({x:0,y:0,z:0});assert.ok(Math.abs(f.activity-motionEnergy(10)/2)<1e-10);f.tick(400);f.emit({x:0,y:0,z:0});assert.equal(f.activity,0);f.start.dispose();});

test('только настоящий валидный отсчёт помечен sample=true; программный ноль не означает рабочий датчик',async()=>{
 const f=fixture();await f.start();assert.equal(f.metadata.sample,false);
 f.emit({x:null,y:null,z:null});assert.equal(f.metadata.sample,false);
 f.emit({x:0,y:0,z:0});assert.equal(f.metadata.sample,true);assert.equal(f.activity,0);
 f.tick(1600);assert.equal(f.metadata.sample,false);f.start.dispose();
});
