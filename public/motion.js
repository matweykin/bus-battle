import {motionEnergy} from './assets/motion-energy.js';
export function motionProbe(onStatus,onActivity=()=>{},env={window:globalThis.window,document:globalThis.document,navigator:globalThis.navigator,Motion:globalThis.DeviceMotionEvent,now:Date.now,setInterval:(...args)=>globalThis.setInterval(...args),clearInterval:(...args)=>globalThis.clearInterval(...args)}) {
 const {window,document,navigator,Motion,now}=env;
 let count=0,last=null,value=0,enabled=false,previous=null,started=now(),error='',wake=null,pending=false,samples=[];
 let wakeMessage='После включения датчика попробуем удерживать экран включённым.';
 const visible=()=>document.visibilityState==='visible';
 const status=()=>onStatus({secure:window.isSecureContext,api:typeof Motion!=='undefined',count,hz:Math.round(count/Math.max(1,(now()-started)/1000)),last,value,enabled,error,wakeLocked:!!wake&&!wake.released,wakeMessage});
 const zero=()=>{value=0;last=null;previous=null;samples=[];onActivity(0,{sample:false});};
 async function release(){const old=wake;wake=null;if(old&&!old.released)await old.release().catch(()=>{});}
 async function keepAwake(){
  if(!enabled||!visible()||pending||wake&&!wake.released)return;
  if(!navigator?.wakeLock){wakeMessage='Удержание экрана недоступно. Не блокируйте телефон во время игры.';status();return;}
  pending=true;
  try{
   const lock=await navigator.wakeLock.request('screen');
   if(!enabled||!visible()){await lock.release();return;}
   wake=lock;wakeMessage='Экран удерживается включённым, пока открыта эта страница.';
   lock.addEventListener('release',()=>{if(wake!==lock)return;wake=null;wakeMessage='Удержание экрана отключено системой. Не блокируйте телефон.';status();});
  }catch{wakeMessage='Система не разрешила удержание экрана. Не блокируйте телефон.';}
  finally{pending=false;status();}
 }
 function motion(e){
  if(!enabled||!visible())return;
  const a=e.acceleration,g=e.accelerationIncludingGravity;let strength=null;
  if(a&&[a.x,a.y,a.z].every(Number.isFinite))strength=Math.hypot(a.x,a.y,a.z);
  else if(g&&[g.x,g.y,g.z].every(Number.isFinite)){
   const current=[g.x,g.y,g.z];if(previous)strength=Math.hypot(...current.map((x,i)=>x-previous[i]))*3;previous=current;
  }
  if(strength===null)return;
  count++;last=now();error='';samples.push({time:last,value:motionEnergy(strength)});samples=samples.filter(sample=>last-sample.time<=350);value=samples.reduce((sum,sample)=>sum+sample.value,0)/samples.length;onActivity(value,{sample:true,time:last});
 }
 function visibility(){
  zero();started=now();count=0;
  if(!visible()){error=enabled?'Страница скрыта. Вернитесь на страницу игры для управления.':'';void release();}
  else {error='';if(enabled)void keepAwake();}
  status();
 }
 window.addEventListener('devicemotion',motion);
 document.addEventListener('visibilitychange',visibility);
 window.addEventListener('pagehide',visibility);
 const timer=env.setInterval(()=>{
  if(!enabled)return;
  if(visible()&&now()-(last??started)>1500){value=0;onActivity(0,{sample:false});error='Нет свежих данных датчика. Проверьте разрешение и откройте эту страницу.';}
  status();
 },500);
 async function start(){
  error='';
  if(!window.isSecureContext){error='Для датчика нужен доверенный HTTPS.';status();return false;}
  if(typeof Motion==='undefined'){error='Датчик недоступен. Этот телефон не сможет управлять автобусом.';status();return false;}
  try{
   if(typeof Motion.requestPermission==='function'&&await Motion.requestPermission()!=='granted')throw Error('Разрешите доступ к движению, чтобы управлять автобусом.');
   enabled=true;started=now();count=0;zero();void keepAwake();status();return true;
  }catch(e){error=e.name==='NotAllowedError'?'Разрешите доступ к движению в настройках браузера для этого сайта.':e.message||'Не удалось включить датчик. Проверьте разрешения браузера.';status();return false;}
 }
 start.stop=()=>{enabled=false;zero();error='';wakeMessage='Датчик выключен.';void release();status();};
 start.dispose=()=>{start.stop();env.clearInterval(timer);window.removeEventListener('devicemotion',motion);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pagehide',visibility);};
 status();return start;
}
