import {randomUUID} from 'node:crypto';
export const defaults=Object.freeze({
 title:'ПОРА В ГОРЫ • ДЕНЬ РОЖДЕНИЯ • 10 ЛЕТ',
 names:Object.freeze(['Спринтер','Ситилайнер']),
 colors:Object.freeze(['#9276f1','#f77aab']),
 logo:'/assets/logo-white.png',duration:240,mode:'phones',autoTasks:true,
 tasks:Object.freeze(['Вся команда — в одном ритме!','Добавьте энергии автобусу!','Финиш ближе — держим темп!'])
});
function restoreSettings(saved={}) {
 return {duration:Number.isFinite(saved.duration)&&saved.duration>=90&&saved.duration<=900?saved.duration:defaults.duration};
}
export class Game {
 constructor(project={},history=[],now=Date.now,roster=[]){this.now=now;this.project={...defaults,...restoreSettings(project)};this.history=history;this.players=new Map();this.restoreRoster(roster);this.reset();}
 restoreRoster(roster){
  if(!Array.isArray(roster))return;
  const ids=new Set(),counts=[0,0];
  for(const p of roster){
   if(!p||![0,1].includes(p.team)||typeof p.id!=='string'||p.id.length!==36||typeof p.token!=='string'||p.token.length!==36||typeof p.name!=='string'||!p.name.trim()||counts[p.team]>=50||ids.has(p.id)||this.players.has(p.token))continue;
   this.players.set(p.token,{id:p.id,token:p.token,name:p.name.trim().slice(0,30),team:p.team,connected:false,virtual:false});ids.add(p.id);counts[p.team]++;
  }
 }
 // Private persistence only. Never include these tokens in HTTP/WS snapshots.
 roster(){return [...this.players.values()].filter(p=>!p.virtual).map(({id,token,name,team})=>({id,token,name,team}));}
 reset(){this.phase='lobby';this.rankingVisible=false;this.countdown=null;this.countdownElapsed=0;this.positions=[0,0];this.elapsed=0;this.stop=0;this.stopIndex=0;this.winner=null;this.activity=[0,0];this.turbo=[0,0];this.charge=[0,0];this.cooldown=[0,0];this.task='';this.nextTask=25;for(const p of this.players.values()){p.score=0;p.value=0;p.time=-Infinity;p.sensorAt=-Infinity;p.warmed=false;} }
 showRanking(visible){if(this.phase!=='finished')throw Error('Активных игроков можно показать после финиша');if(typeof visible!=='boolean')throw Error('Укажите, показать или скрыть игроков');this.rankingVisible=visible;}
 join(name,team,token){
  if(token){const p=this.players.get(token);if(p){p.connected=true;p.sensorAt=-Infinity;p.warmed=false;return p;}}
  if(this.phase!=='lobby')throw Error('Регистрация закрыта. Вернитесь с того же телефона и браузера.');
  if(![0,1].includes(team))throw Error('Выберите команду');
  name=String(name||'').trim().slice(0,30);if(!name)throw Error('Введите имя или псевдоним');
  if([...this.players.values()].filter(p=>p.team===team).length>=50)throw Error('В команде уже 50 участников');
  const p={id:randomUUID(),token:randomUUID(),name,team,score:0,value:0,time:-Infinity,connected:true,virtual:false,sensorAt:-Infinity,warmed:false};this.players.set(p.token,p);return p;
 }
 editPlayer(id,team,remove){if(this.phase!=='lobby')throw Error('Состав меняется только до старта');const p=[...this.players.values()].find(p=>p.id===id);if(!p)throw Error('Игрок не найден');if(remove){this.players.delete(p.token);return;}if(![0,1].includes(team))throw Error('Неверная команда');if(p.team!==team&&[...this.players.values()].filter(p=>p.team===team).length>=50)throw Error('Команда заполнена');p.team=team;}
 input(token,value,sensor){const p=this.players.get(token);if(!p||!Number.isFinite(value)||value<0||value>1)return; p.value=value;p.time=this.elapsed;if(sensor){p.sensorAt=sensor.fresh===true?this.now():-Infinity;p.warmed=sensor.warmed===true;}}
 start(){if(this.phase!=='lobby')throw Error('Сначала вернитесь к набору команд');if([0,1].some(t=>![...this.players.values()].some(p=>p.team===t)))throw Error('Нужен хотя бы один участник в каждой команде');this.phase='countdown';this.countdown=5;this.countdownElapsed=0;}
 tick(dt){
  dt=Math.min(.25,Math.max(0,dt));
  if(this.phase==='countdown'){
   this.countdownElapsed+=dt;this.countdown=Math.max(0,5-Math.floor(this.countdownElapsed+1e-8));
   if(this.countdownElapsed>=5.5-1e-8){this.phase='race';this.countdown=null;this.startedAt=new Date().toISOString();for(const p of this.players.values()){p.value=0;p.time=-Infinity;}}
   return;
  }
  if(this.phase!=='race')return;this.elapsed+=dt;
  if(this.stop>0){this.stop=Math.max(0,this.stop-dt);if(!this.stop)this.task='';return;}
  const old=[...this.positions],contributions=[];
  const award=fraction=>{for(const [p,v] of contributions)p.score+=100*v*dt*fraction;};
  for(let t=0;t<2;t++){
   const ps=[...this.players.values()].filter(p=>p.team===t);let sum=0;
   for(const p of ps){const v=p.virtual?.58+.3*Math.sin(this.elapsed*1.7+t):p.connected&&this.elapsed-p.time<1.5?p.value:0;sum+=v;contributions.push([p,v]);}
   this.activity[t]=sum/Math.max(1,ps.length);
   this.cooldown[t]=Math.max(0,this.cooldown[t]-dt);this.turbo[t]=Math.max(0,this.turbo[t]-dt);
   this.charge[t]=this.activity[t]>=.7&&!this.cooldown[t]?this.charge[t]+dt:0;
   if(this.charge[t]>=3){this.turbo[t]=4;this.cooldown[t]=12;this.charge[t]=0;}
   const speed=(.35+1.3*this.activity[t])/(this.project.duration-40);
   this.positions[t]+=speed*dt*(this.turbo[t]>0?1.35:1);
  }
  const threshold=[1/3,2/3][this.stopIndex];
  if(threshold&&Math.max(...this.positions)>=threshold){
   const fraction=Math.min(...this.positions.map((p,t)=>p>=threshold?(threshold-old[t])/(p-old[t]):Infinity));
   this.positions=this.positions.map((p,t)=>old[t]+(p-old[t])*fraction);award(fraction);this.stop=20;this.stopIndex++;this.task=this.stopIndex===1?'Придорожное кафе • передышка 20 секунд':'Заправка • передышка 20 секунд';return;
  }
  if(this.project.autoTasks&&this.elapsed>=this.nextTask){const tasks=this.project.tasks.filter(Boolean);this.task=tasks.length?tasks[Math.floor(this.elapsed/25-1)%tasks.length]:'';this.nextTask=this.elapsed+25;}
  if(Math.max(...this.positions)>=1){
   const f=this.positions.map((p,t)=>p>=1?(1-old[t])/(p-old[t]):Infinity);this.winner=Math.abs(f[0]-f[1])<1e-9?null:f[0]<f[1]?0:1;const fraction=Math.min(...f);this.positions=this.positions.map((p,t)=>Math.min(1,old[t]+(p-old[t])*fraction));this.phase='finished';award(fraction);
   this.history.push({id:randomUUID(),date:new Date().toISOString(),title:this.project.title,names:[...this.project.names],winner:this.winner,duration:this.elapsed,mode:this.project.mode,scoreVersion:2,players:[...this.players.values()].filter(p=>!p.virtual).map(({id,name,team,score})=>({id,name,team,score:Math.round(score)}))});
   return;
  }
  award(1);
 }
 snapshot(admin=false){
  const now=this.now();
  const players=[...this.players.values()].map(({id,name,team,score,connected,virtual,sensorAt,warmed})=>{
   const sensorReady=connected&&now-sensorAt<1500;
   return {id,name,team,score:Math.round(score),connected,virtual,sensorReady,warmed:!!warmed,ready:sensorReady&&!!warmed};
  });
  return {phase:this.phase,rankingVisible:this.rankingVisible,countdown:this.countdown,positions:this.positions,elapsed:this.elapsed,stop:this.stop,stopIndex:this.stopIndex,winner:this.winner,activity:this.activity,turbo:this.turbo,
   turboCharge:this.charge.map(x=>Math.min(1,x/3)),turboCooldown:this.cooldown,
   readyCounts:[0,1].map(t=>players.filter(p=>p.team===t&&!p.virtual&&p.ready).length),sensorTotals:[0,1].map(t=>players.filter(p=>p.team===t&&!p.virtual).length),
   task:this.task,project:this.project,players:admin?players:players.map(({name,sensorReady,warmed,ready,...p})=>p),counts:[0,1].map(t=>players.filter(p=>p.team===t).length),top:players.sort((a,b)=>b.score-a.score).slice(0,10).map(p=>({name:p.name,score:p.score,team:p.team})),history:admin?this.history:undefined};
 }
}
