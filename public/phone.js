import {motionProbe} from './motion.js';
const $=s=>document.querySelector(s);
let ws,joined=false,disabled=false,value=0,lastMotion=0,state,saved,motionEnabled=false,joining=false,motionError='',wakeLocked=false;
try{saved=JSON.parse(localStorage.getItem('bus-player')||'null');}catch{}
function error(text,source='general'){$('#error').textContent=text;$('#error').dataset.source=source;$('#error').classList.toggle('hidden',!text);}
function network(text=''){$('#network').textContent=text;$('#network').classList.toggle('hidden',!text);}
function sensorButton(){const hide=motionEnabled||state?.phase==='finished';$('#allow').classList.toggle('hidden',hide);$('#allow').disabled=hide;}
function phoneState(){
 const playing=saved&&!$('#play').classList.contains('hidden');
 $('.controller').classList.toggle('joined',!!playing);$('.controller').classList.toggle('has-issue',!!motionError);
 if(!playing)return;
 const phase=state?.phase;
 $('#personalGauge').classList.toggle('hidden',phase==='countdown'||phase==='finished');
 $('#status').textContent=state?.project.names[saved.team]||'Ваш автобус';
 $('#phase').textContent=phase==='countdown'?String(state.countdown):phase==='finished'?(state.winner===null?'Ничья':state.winner===saved.team?'Победа!':'Финиш!'):phase==='race'?(state.stop>0?String(Math.ceil(state.stop)):'Вперёд!'):'Вы в команде';
 $('#phase').classList.toggle('countdown-number',phase==='countdown'||phase==='race'&&state.stop>0);
 $('#waiting').textContent=phase==='countdown'?'Приготовьтесь':phase==='race'?(state.stop>0?'Передышка для всех':'Двигайте телефоном. Смотрите на большой экран.'):phase==='finished'?'Результаты — на большом экране':'Ждём старта организатора';
 $('#awake').classList.toggle('hidden',phase==='finished'||!motionEnabled||wakeLocked);$('#awake').textContent='Не блокируйте экран';
 if(motionError&&phase!=='finished')error(motionError,'sensor');else if($('#error').dataset.source==='sensor')error('');
}
function send(m){if(ws?.readyState!==WebSocket.OPEN)return false;ws.send(JSON.stringify(m));return true;}
function connect(){
 if(disabled)return;ws=new WebSocket(`${location.protocol==='https:'?'wss:':'ws:'}//${location.host}/ws`);
 ws.onopen=()=>{network();if(saved)send({type:'join',...saved});};
 ws.onclose=e=>{joined=false;joining=false;network('Связь потеряна. Переподключаемся…');
  if(e.code===4001){disabled=true;network('');error('Игра открыта в другой вкладке. Продолжайте там.');}
  else if(e.code===4003){disabled=true;network('');localStorage.removeItem('bus-player');error('Организатор удалил участника. Обновите страницу для нового входа.');}
  else setTimeout(connect,1500);
 };
 ws.onerror=()=>network('Проверьте подключение к сети');
 ws.onmessage=e=>{const m=JSON.parse(e.data);
  if(m.type==='joined'){
   joining=false;joined=true;saved={token:m.token,name:m.name,team:m.team,id:m.id};error('');
   try{localStorage.setItem('bus-player',JSON.stringify(saved));}catch{error('Хранилище недоступно: не закрывайте эту вкладку.');}
   document.activeElement?.blur();$('#join').classList.add('hidden');$('#play').classList.remove('hidden');network();phoneState();
  }
  if(m.type==='error'){
   joining=false;if(!joined)probe.stop();error(m.message);
   if(!joined&&saved&&state?.phase==='lobby'){saved=null;localStorage.removeItem('bus-player');$('#join').classList.remove('hidden');$('#play').classList.add('hidden');phoneState();}
  }
  if(m.type==='pong'&&joined)network();
  if(m.type==='state'){
   state=m;for(let t=0;t<2;t++)$('#team').options[t].textContent=`${m.project.names[t]} • ${m.counts[t]}/50`;
   if(saved&&joined&&m.me)saved.team=m.me.team;
   if(m.phase==='finished'&&motionEnabled)probe.stop();
   sensorButton();phoneState();
   $('#join button').disabled=joining||m.phase!=='lobby'||ws.readyState!==WebSocket.OPEN;
   if(!joined&&$('#play').classList.contains('hidden')&&m.phase!=='lobby')$('#status').textContent='Регистрация закрыта. Вернитесь с прежнего телефона и браузера.';
  }
 };
}
$('#join').onsubmit=async e=>{
 e.preventDefault();if(joining)return;
 if(ws?.readyState!==WebSocket.OPEN){error('Нет соединения. Дождитесь восстановления связи.');return;}
 joining=true;$('#join button').disabled=true;error('');document.activeElement?.blur();
 try{
  // Request sensor permission within the original user gesture on every browser.
  if(!motionEnabled&&!await probe())throw Error(motionError||'Разрешите датчик движения для участия.');
  if(!send({type:'join',name:$('#name').value,team:Number($('#team').value)}))throw Error('Соединение потеряно. Повторите вход после восстановления связи.');
 }catch(e){joining=false;probe.stop();error(e.message);$('#join button').disabled=state?.phase!=='lobby';}
};
const probe=motionProbe(s=>{motionEnabled=s.enabled;motionError=s.error;wakeLocked=s.wakeLocked;sensorButton();phoneState();},v=>{value=v;lastMotion=Date.now();if(document.visibilityState!=='visible')send({type:'input',value:0});});
$('#allow').onclick=async()=>{if(motionEnabled||state?.phase==='finished')return;document.activeElement?.blur();$('#allow').disabled=true;try{await probe();}finally{sensorButton();}};
setInterval(()=>{
 const v=motionEnabled&&document.visibilityState==='visible'&&Date.now()-lastMotion<300?value:0;
 const energy=state?.phase==='lobby'||state?.phase==='race'&&!state.stop?v:0,percent=Math.round(energy*100);
 $('#personalValue').textContent=percent+'%';$('#personalGauge').setAttribute('aria-valuenow',percent);
 $('#personalArc').style.strokeDasharray=percent+' 100';$('#personalNeedle').style.transform='rotate('+(-90+180*energy)+'deg)';
 if(joined)send({type:'input',value:state?.phase==='race'&&!state.stop?v:0});
},100);
setInterval(()=>send({type:'ping',time:Date.now()}),3000);connect();
