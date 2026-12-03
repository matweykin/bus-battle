import {Sound} from './audio.js';
const $=s=>document.querySelector(s),sound=new Sound();let state,initialized=false,lastPlayers='',lastHistory='',busy=false,starting=false;
const notice=t=>$('#notice').textContent=t;
async function post(path,b={}){const r=await fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});const d=await r.json();if(!r.ok)throw Error(d.error);return d;}
function action(id,fn){$(id).onclick=async()=>{try{await fn();notice('Готово');await refresh(true);}catch(e){notice(e.message);}};}
async function startRace(){if(starting||state?.phase!=='lobby')return;starting=true;$('#start').disabled=true;try{await post('start');}catch(e){starting=false;$('#start').disabled=state?.phase!=='lobby';throw e;}}
action('#ranking',()=>post('ranking',{visible:!state.rankingVisible}));action('#start',startRace);action('#reset',()=>post('reset'));action('#settings',()=>post('settings',{duration:Number($('#duration').value)}));action('#showTask',()=>post('task',{text:$('#task').value}));action('#clearTask',()=>post('task',{text:''}));action('#virtual',()=>post('virtual',{count:Number($('#bots').value)}));
window.addEventListener('keydown',event=>{
 if(event.defaultPrevented||event.repeat||event.isComposing||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
 if(event.code!=='Space'&&event.key!==' ')return;
 const target=event.target;
 if(target?.isContentEditable||target?.closest?.('input,textarea,select,button,a,summary,[role="textbox"],[role="button"],[role="combobox"]'))return;
 if(!initialized||starting||state?.phase!=='lobby'||$('#start').disabled)return;
 event.preventDefault();$('#start').click();
});
action('#updates',async()=>{const r=await fetch('/api/updates'),d=await r.json();if(!r.ok)throw Error(d.error);$('#updateStatus').textContent=d.message||(d.version===d.current?'Установлена актуальная версия':`Доступна версия ${d.version}`);if(d.url){const a=document.createElement('a');a.href=d.url;a.textContent=' Открыть страницу версии';a.target='_blank';a.rel='noopener';$('#updateStatus').append(a);}});
$('#music').onclick=async()=>{const on=await sound.toggle();$('#music').textContent=`Музыка панели: ${on?'вкл.':'выкл.'}`;};
function fill(p){$('#duration').value=p.duration;}
function text(tag,s){const e=document.createElement(tag);e.textContent=s;return e;}
async function refresh(full=false){if(busy)return;busy=true;try{
 const r=await fetch('/api/state'+(!initialized||full?'':'?light=1'));if(!r.ok)throw Error('Сервер недоступен');const next=await r.json();if(initialized&&next.revision!==state.revision&&!full){busy=false;return refresh(true);}state={...state,...next};if(!initialized){fill(state.project);initialized=true;notice('Панель доступна только на этом MacBook');}
 $('#phase').textContent={lobby:'Набор команд',countdown:'Обратный отсчёт',race:'Гонка',finished:'Финиш'}[state.phase];$('#time').textContent=state.phase==='countdown'?`Старт через ${state.countdown}`:`${Math.floor(state.elapsed)} с`;$('#activity').textContent=state.activity.map((a,t)=>`${state.project.names[t]}: ${Math.round(a*100)}%${state.turbo[t]>0?' • TURBO':''}`).join(' / ');$('#counts').textContent=`Команды: ${state.counts[0]} / ${state.counts[1]}`;$('#joinURL').textContent=state.joinURL;$('#https').textContent=state.joinURL.startsWith('https:')?'HTTPS настроен. Доверие и датчик проверяются на телефоне.':'HTTPS не настроен. Для управления датчиком нужен HTTPS.';
 const ready=state.readyCounts||[0,0],totals=state.sensorTotals||[0,0];$('#readiness').textContent=(state.phase==='lobby'?'Готовы к старту: ':'Датчики готовы: ')+ready.reduce((a,b)=>a+b,0)+' из '+totals.reduce((a,b)=>a+b,0)+' • '+state.project.names.map((name,t)=>name+': '+ready[t]+'/'+totals[t]).join(' / ');
 $('#ranking').disabled=state.phase!=='finished';$('#ranking').textContent=state.rankingVisible?'Скрыть активных игроков':'Показать активных игроков';
 if(state.phase!=='lobby')starting=false;
 $('#start').disabled=starting||state.phase!=='lobby';$('#settings').disabled=state.phase!=='lobby';
 const key=JSON.stringify([state.project.names,state.players.map(p=>[p.id,p.team,p.connected,p.virtual,p.sensorReady,p.warmed])]);if(key!==lastPlayers){lastPlayers=key;$('#players').replaceChildren();for(const p of state.players){const tr=document.createElement('tr');tr.append(text('td',p.name+(p.virtual?' [тест]':'')),text('td',state.project.names[p.team]),text('td',p.connected?'есть':'нет'),text('td',p.virtual?'Тест':!p.connected?'Нет связи':p.ready?'Готов':p.sensorReady?'Разминка':'Нет данных')); const td=document.createElement('td');for(const [label,b] of [['Сменить',{team:1-p.team}],['Удалить',{remove:true}]]){const btn=text('button',label);btn.disabled=state.phase!=='lobby';btn.onclick=async()=>{try{await post('player',{id:p.id,...b});await refresh(true);}catch(e){notice(e.message);}};td.append(btn);}tr.append(td);$('#players').append(tr);}}
 $('#players').querySelectorAll('button').forEach(b=>b.disabled=state.phase!=='lobby');
 const hk=JSON.stringify(state.history);if(hk!==lastHistory){lastHistory=hk;$('#history').replaceChildren();if(!state.history.length)$('#history').append(text('p','Завершённых игр пока нет.'));const totals=new Map();for(const h of [...state.history].reverse()){const d=text('details','');d.append(text('summary',`${new Date(h.date).toLocaleString('ru-RU')} • ${h.winner===null?'Ничья':h.names[h.winner]}`),text('p',`${h.title} • ${Math.round(h.duration)} с • ${h.players.length} участников`));const list=document.createElement('ol');for(const p of [...h.players].sort((a,b)=>b.score-a.score))list.append(text('li',`${p.name} • ${h.names[p.team]} • ${p.score.toLocaleString('ru-RU')} ${h.scoreVersion===2?'очков':'с активности (прежний подсчёт)'}`));d.append(list);$('#history').append(d);for(const p of h.players){if(h.scoreVersion!==2)continue;const old=totals.get(p.id)||{...p,score:0};old.score+=p.score;totals.set(p.id,old);}}$('#alltop').replaceChildren(...[...totals.values()].sort((a,b)=>b.score-a.score).slice(0,10).map(p=>text('li',`${p.name} — ${p.score}`)));}
 sound.update(state);
 }catch(e){notice(e.message);}finally{busy=false;}}
refresh();setInterval(()=>refresh(),700);
