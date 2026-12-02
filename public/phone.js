import {motionProbe} from './motion.js';
const $=s=>document.querySelector(s);let ws,joined=false,disabled=false,value=0,lastMotion=0,state,saved,motionEnabled=false;try{saved=JSON.parse(localStorage.getItem('bus-player')||'null');}catch{}
function error(t){$('#error').textContent=t;}
function connect(){
 if(disabled)return;ws=new WebSocket(`${location.protocol==='https:'?'wss:':'ws:'}//${location.host}/ws`);
 ws.onopen=()=>{$('#network').textContent='На связи';if(saved)send({type:'join',...saved});};
 ws.onclose=e=>{joined=false;$('#network').textContent='Связь потеряна';if(e.code===4001){disabled=true;error('Игра открыта в другой вкладке. Продолжайте там.');}else if(e.code===4003){disabled=true;localStorage.removeItem('bus-player');error('Организатор удалил участника. Обновите страницу для нового входа.');}else setTimeout(connect,1500);};
 ws.onerror=()=>error('Не удалось подключиться. Проверьте сеть.');
 ws.onmessage=e=>{const m=JSON.parse(e.data);
  if(m.type==='joined'){joined=true;saved={token:m.token,name:m.name,team:m.team,id:m.id};try{localStorage.setItem('bus-player',JSON.stringify(saved));}catch{error('Хранилище недоступно: не закрывайте эту вкладку.');}document.activeElement?.blur();$('#join').classList.add('hidden');$('#play').classList.remove('hidden');$('#identity').textContent=m.name;error('');}
  if(m.type==='error'){error(m.message);if(!joined&&saved&&state?.phase==='lobby'){saved=null;localStorage.removeItem('bus-player');$('#join').classList.remove('hidden');$('#play').classList.add('hidden');}}
  if(m.type==='pong')$('#network').textContent=`На связи • ${Date.now()-m.time} мс`;
  if(m.type==='state'){
   state=m;for(let t=0;t<2;t++)$('#team').options[t].textContent=`${m.project.names[t]} • ${m.counts[t]}/50`;
   if(saved&&joined){if(m.me)saved.team=m.me.team;$('#phase').textContent=m.phase==='lobby'?'Ждём старта':m.phase==='finished'?(m.winner===null?'Фотофиниш — ничья':`Победа: ${m.project.names[m.winner]}`):m.stop>0?`Передышка ${Math.ceil(m.stop)} с`:m.task||'Добавляйте энергии команде!';$('#status').textContent=m.project.mode==='sensors'?'Сейчас автобусы управляются внешними датчиками.':`Ваша команда: ${m.project.names[saved.team]}`;}
   if(m.phase==='finished'&&motionEnabled)probe.stop();
   $('#join button').disabled=m.phase!=='lobby';if(!joined&&m.phase!=='lobby')$('#status').textContent='Регистрация закрыта. Восстановление возможно с прежнего телефона и браузера.';
  }
 };
}
function send(m){if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(m));}
$('#join').onsubmit=e=>{e.preventDefault();send({type:'join',name:$('#name').value,team:Number($('#team').value)});};
const probe=motionProbe(s=>{motionEnabled=s.enabled;$('#allow').textContent=s.enabled?'Выключить датчик':'Включить управление движением';$('#motion').textContent=s.error||('Датчик: '+s.count+' событий • '+s.hz+' Гц');$('#awake').textContent=s.wakeMessage;},v=>{value=v;lastMotion=Date.now();if(document.visibilityState!=='visible')send({type:'input',value:0});});
$('#allow').onclick=()=>{document.activeElement?.blur();if(motionEnabled)probe.stop();else void probe();};
setInterval(()=>{const v=motionEnabled&&document.visibilityState==='visible'&&Date.now()-lastMotion<300?value:0;$('#power').style.width=(v*100)+'%';if(joined)send({type:'input',value:state?.phase==='race'&&!state.stop&&state.project.mode==='phones'?v:0});},100);
setInterval(()=>send({type:'ping',time:Date.now()}),3000);connect();
