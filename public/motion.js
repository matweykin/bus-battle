export function motionProbe(onStatus,onActivity=()=>{}) {
 let count=0,last=null,value=0,enabled=false,previous=null;
 let started=Date.now();
 const status=()=>onStatus({secure:window.isSecureContext,api:typeof DeviceMotionEvent!=='undefined',count,hz:Math.round(count/Math.max(1,(Date.now()-started)/1000)),last,value});
 window.addEventListener('devicemotion',e=>{
  const a=e.acceleration, g=e.accelerationIncludingGravity;
  if(!enabled)return;
  let strength=null;
  if(a && [a.x,a.y,a.z].every(Number.isFinite))strength=Math.hypot(a.x,a.y,a.z);
  else if(g && [g.x,g.y,g.z].every(Number.isFinite)){
   const current=[g.x,g.y,g.z]; if(previous)strength=Math.hypot(...current.map((x,i)=>x-previous[i]))*3;previous=current;
  }
  if(strength===null)return;
  count++;last=Date.now();value=Math.min(1,Math.max(0,(strength-0.8)/9));onActivity(value);status();
 });
 status();
 return async()=>{
  if(!window.isSecureContext){onStatus({error:'Для датчика нужен доверенный HTTPS. Нажатия доступны.'});return false;}
  if(typeof DeviceMotionEvent==='undefined'){onStatus({error:'Датчик недоступен. Используйте нажатия.'});return false;}
  try {
   if(typeof DeviceMotionEvent.requestPermission==='function' && await DeviceMotionEvent.requestPermission()!=='granted')throw Error('Разрешение не предоставлено. Используйте нажатия.');
   enabled=true;started=Date.now();count=0;previous=null;status();setTimeout(()=>{if(!count)onStatus({error:'Нет данных датчика. Используйте нажатия.'});},3000);return true;
  }catch(e){onStatus({error:e.message});return false;}
 };
}
