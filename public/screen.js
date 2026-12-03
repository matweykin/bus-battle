import {RacePulse,drawSpeedTrail,ROAD_TRAVEL,ROAD_DASH_PERIOD} from './assets/race-dynamics.js';
import {drawVictory} from './assets/victory.js';
import {Sound} from './audio.js';
import {cameoPlan,drawCameos,cameoSources} from './assets/roadside-cameos.js';
const newSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0],cameoReduced=matchMedia('(prefers-reduced-motion: reduce)');
let cameos=cameoPlan(newSeed()),finishedAt=null;
const points=new Intl.NumberFormat('ru-RU');
import {turboView} from './assets/turbo-view.js';
import {raceView} from './assets/race-view.js';
import {busSpeed} from './assets/speedometer.js';
import {busSprites} from './assets/bus-sprites.js';
import {rostovBackground,rostovForeground} from './assets/rostov-scene.js';
import {highwayBackground,roadsideStops} from './assets/highway-scene.js';
import {dombayBackground,dombayHotel} from './assets/dombay-scene.js';
import {RouteMotion} from './assets/route-motion.js';
const routeMotion=new RouteMotion(),racePulse=new RacePulse();let lastStateAt=0,sceneMoving=false;let topKey='',starting=false,screenCommandBusy=false,startError='',startErrorUntil=0;
const $=s=>document.querySelector(s),c=$('#scene'),ctx=c.getContext('2d'),sound=new Sound(),images=new Map();let s,revision=-1,busy=false,frame=0,lastFrame=null,displayFronts=[660,660],wheelAngles=[0,0];
function fit(){const scale=Math.min(innerWidth/1920,innerHeight/1080);$('#stage').style.transform=`translate(${(innerWidth-1920*scale)/2}px,${(innerHeight-1080*scale)/2}px) scale(${scale})`;}onresize=fit;fit();
function image(src){if(!src)return null;if(!images.has(src)){const im=new Image();im.src=src;images.set(src,im);}const im=images.get(src);return im.complete&&im.naturalWidth?im:null;}
function rr(x,y,w,h,r,fill){ctx.fillStyle=fill;ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();}
function poly(points,fill){ctx.fillStyle=fill;ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();ctx.fill();}
function label(str,x,y,size=24,color='#fff'){ctx.fillStyle=color;ctx.font=`${size}px Oswald`;ctx.fillText(str,x,y);}
function mountain(x,y,w,h,color){poly([[x-w/2,y],[x,y-h],[x+w/2,y]],color);poly([[x-w*.17,y-h*.66],[x,y-h],[x+w*.15,y-h*.7],[x+w*.04,y-h*.74],[x-w*.04,y-h*.62]],'#d6cfee');}
function scene(time){
 const dt=lastFrame===null?1/60:Math.min(.1,(time-lastFrame)/1000);lastFrame=time;frame=time/1000;ctx.clearRect(0,0,1920,1080);
 const grad=ctx.createLinearGradient(0,0,0,800);grad.addColorStop(0,'#1e163b');grad.addColorStop(.6,'#7151a1');grad.addColorStop(1,'#e3a8b7');ctx.fillStyle=grad;ctx.fillRect(0,0,1920,1080);
 const positions=routeMotion.sample(time),p=Math.max(...positions),zone=p<1/3?0:p<2/3?1:2;
 ctx.fillStyle='#efe0ff';ctx.beginPath();ctx.arc(1490,350,68,0,Math.PI*2);ctx.fill();
 for(let i=0;i<8;i++)mountain(i*350-100,660,700,zone===2?350+i%3*70:180+i%3*50,i%2?'#554475':'#685586');
 poly([[0,600],[350,540],[700,610],[1100,540],[1500,590],[1920,520],[1920,800],[0,800]],'#393052');
 if(zone===0)rostovBackground(ctx,p,image);
 else for(let i=0;i<22;i++){let x=i*100;const h=45+(i*13)%70;poly([[x-25,650],[x,650-h],[x+25,650]],'#292b40');if(zone===1&&i%4===0){rr(x,600,80,55,2,'#b49aaa');poly([[x-10,602],[x+40,572],[x+90,602]],'#5a3d65');}}
 // Keep the foothills during the fuel stop, before entering the mountain leg.
 const highway=zone===1||(s?.stop>0&&s.stopIndex===2),cityFade=zone===0?Math.max(0,Math.min(1,(p-.30)/(1/3-.30))):0;
 if(highway||cityFade>0){ctx.save();ctx.globalAlpha=highway?1:cityFade;highwayBackground(ctx,p,image);ctx.restore();}
 if(zone===2&&!highway){highwayBackground(ctx,p,image);ctx.save();ctx.globalAlpha=Math.min(1,Math.max(0,(p-2/3)/.035));dombayBackground(ctx,p,image);ctx.restore();dombayHotel(ctx,p,image);}
 roadsideStops(ctx,p,image);
 drawCameos(ctx,cameos,{progress:p,time:frame,fronts:displayFronts,phase:s?.phase,reduced:cameoReduced.matches},image);
 // A shared road with perspective shoulders and two lanes.
 poly([[0,680],[1920,620],[1920,955],[0,1060]],'#71627b');poly([[0,700],[1920,640],[1920,920],[0,1020]],'#252438');
 ctx.strokeStyle='#e2d7ed';ctx.lineWidth=7;ctx.setLineDash([110,90]);ctx.lineDashOffset=(p*(cameoReduced.matches?20000:ROAD_TRAVEL))%ROAD_DASH_PERIOD;ctx.beginPath();ctx.moveTo(-100,855);ctx.lineTo(2000,777);ctx.stroke();ctx.setLineDash([]);ctx.lineDashOffset=0;
 ctx.strokeStyle='#b9a3c7';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(0,704);ctx.lineTo(1920,644);ctx.moveTo(0,1015);ctx.lineTo(1920,916);ctx.stroke();

 const view=raceView(positions,s?.phase||'lobby'),ease=1-Math.exp(-7*dt),moving=s?.phase==='race'&&!s.stop&&time-lastStateAt<500;sceneMoving=moving;
 for(let t=0;t<2;t++){displayFronts[t]=moving?displayFronts[t]+(view.fronts[t]-displayFronts[t])*ease:view.fronts[t];if(moving)wheelAngles[t]+=dt*busSpeed(s,t)/7;}
 bus(0,displayFronts[0]-325*1.02,610,1.02,positions[0]);bus(1,displayFronts[1]-375*1.12,810,1.12,positions[1]);
 rostovForeground(ctx,p,image);
 if(s?.phase==='race')label(highway?'Трасса и деревни • Предгорья':zone===0?'Ростов-на-Дону':'Горная дорога • Домбай',70,480,28,'#f0e2ff');
 if(s?.phase==='finished'&&finishedAt!==null)drawVictory(ctx,(time-finishedAt)/1000,cameoReduced.matches);
 requestAnimationFrame(scene);
}
function bus(t,x,y,scale,progress){
 const active=sceneMoving, turbo=active&&s?.turbo[t]>0;
 if(active)drawSpeedTrail(ctx,{front:x+(t?375:325)*scale,ground:y+112*scale,width:busSprites[t].width,energy:s.activity[t],turbo,progress,reduced:cameoReduced.matches});
 const sprite=busSprites[t],art=image(sprite.src);
 if(art){const front=x+(t?375:325)*scale,ground=y+112*scale;spriteBus(t,front,ground,art,sprite,active,turbo);
  if(s?.phase==='finished'&&(s.winner===t||s.winner===null)){const left=front-sprite.width,top=ground-sprite.box[3]*sprite.width/sprite.box[2];rr(left+20,top-44,240,34,8,'#211635f2');label(s.winner===null?'ФОТОФИНИШ':'ПОБЕДИТЕЛЬ',left+36,top-18,24,'#f3d9ff');}
  return;}
 ctx.save();ctx.translate(x,y+(cameoReduced.matches?0:active?Math.sin(frame*10+t)*2:Math.sin(frame*2+t)*1.5));ctx.scale(scale,scale);
 ctx.fillStyle='#0005';ctx.beginPath();ctx.ellipse(175,99,205,20,0,0,Math.PI*2);ctx.fill();
 if(turbo){const pulse=cameoReduced.matches?0:40+Math.sin(frame*12)*15;poly([[-5,35],[-70-pulse,50],[-15,60],[-90-pulse,80],[-3,85]],'#fbc1ef');poly([[-5,40],[-50-pulse,53],[-5,74]],'#a87dff');label('TURBO',50,-30,29,'#ffe5f7');}
 const color=s?.project.colors[t]||['#9276f1','#f77aab'][t];
 if(t===0){poly([[0,15],[15,-35],[220,-35],[275,-20],[320,25],[325,85],[0,85]],'#dcd5ec');rr(0,48,325,38,7,color);rr(12,-23,196,63,8,'#252739');poly([[226,-19],[265,-8],[297,26],[226,26]],'#252739');ctx.strokeStyle='#8c80ac';ctx.lineWidth=3;for(let j=1;j<5;j++){ctx.beginPath();ctx.moveTo(j*40+10,-20);ctx.lineTo(j*40+10,37);ctx.stroke();}rr(298,35,22,12,3,'#fff5b9');rr(2,42,10,17,2,'#f5a1b3');label('SPRINTER',18,67,15,'#20162e');}
 else{rr(-30,-75,405,162,20,'#ddd7e8');rr(-25,-65,390,88,12,'#252739');rr(-30,34,405,53,10,color);poly([[322,-65],[360,-45],[365,14],[322,14]],'#8f8aa7');ctx.strokeStyle='#8c80ac';ctx.lineWidth=3;for(let j=0;j<8;j++){ctx.beginPath();ctx.moveTo(j*43-12,-62);ctx.lineTo(j*43-12,20);ctx.stroke();}rr(350,48,22,12,4,'#fff5b9');rr(-29,46,9,17,2,'#f5a1b3');label('NEOPLAN CITYLINER',-6,64,16,'#20162e');}
 // Faces stay within windows; the original logo is on the bodywork.
 for(let i=0;i<(t?7:4);i++){const px=t?i*43+7:i*40+30,py=t?-23:14;ctx.fillStyle=i%2?'#c98e75':'#e9b79c';ctx.beginPath();ctx.arc(px,py,9,0,Math.PI*2);ctx.fill();ctx.fillStyle='#161527';ctx.fillRect(px-4,py-2,2,2);ctx.fillRect(px+3,py-2,2,2);}
 const logo=image('/assets/logo-white.png');if(logo)ctx.drawImage(logo,t?240:229,t?32:43,46,46);
 for(const wx of t?[50,285,320]:[65,265]){ctx.save();ctx.translate(wx,85);if(active)ctx.rotate(wheelAngles[t]);ctx.fillStyle='#12121d';ctx.beginPath();ctx.arc(0,0,27,0,Math.PI*2);ctx.fill();ctx.fillStyle='#a89eb7';ctx.beginPath();ctx.arc(0,0,15,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#393245';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(-12,0);ctx.lineTo(12,0);ctx.moveTo(0,-12);ctx.lineTo(0,12);ctx.stroke();ctx.restore();}
 ctx.restore();
}
function spriteBus(team,front,ground,art,sprite,active,turbo){
 const [sx,sy,sw,sh]=sprite.box,w=sprite.width,k=w/sw,h=sh*k,left=front-w,top=ground-h;
 const bob=cameoReduced.matches?0:active?Math.sin(frame*10+team)*1.5:Math.sin(frame*2+team)*.7;
 ctx.save();ctx.translate(0,bob);
 ctx.fillStyle='#0005';ctx.beginPath();ctx.ellipse(left+w*.49,ground-2,w*.48,10,0,0,Math.PI*2);ctx.fill();
 if(turbo){const pulse=cameoReduced.matches?0:Math.sin(frame*12)*18,tail=cameoReduced.matches?65:180+pulse;poly([[left+7,ground-55],[left-tail,ground-37],[left+5,ground-20]],'#b59bff');poly([[left+3,ground-48],[left-tail*.67,ground-35],[left+4,ground-27]],'#b9efff');rr(left+24,ground-5,w-48,4,2,'#b9efff');label('TURBO',left+30,top-12,28,'#e2f7ff');}
 ctx.drawImage(art,sx,sy,sw,sh,left,top,w,h);
 for(const [cx,cy,r] of sprite.wheels){const x=left+(cx-sx)*k,y=top+(cy-sy)*k,radius=r*k;ctx.save();ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.clip();ctx.translate(x,y);ctx.rotate(wheelAngles[team]);ctx.drawImage(art,cx-r,cy-r,r*2,r*2,-radius,-radius,radius*2,radius*2);ctx.restore();}
 ctx.restore();
}
async function poll(){if(busy)return;busy=true;try{const r=await fetch('/api/state'+(revision<0?'':'?light=1'));if(!r.ok)throw Error();let n=await r.json();if(n.revision!==revision&&revision>=0){n=await (await fetch('/api/state')).json();}revision=n.revision;const previousPhase=s?.phase;s={...s,...n};if(s.phase==='countdown'&&previousPhase!=='countdown')cameos=cameoPlan(newSeed());lastStateAt=performance.now();routeMotion.push(s,lastStateAt);const p=s.project,view=raceView(s.positions,s.phase);
 if(s.phase!=='lobby')starting=false;
 if(s.phase==='finished'&&previousPhase!=='finished')finishedAt=performance.now();
 if(s.phase!=='finished')finishedAt=null;
 $('#stage').classList.toggle('finished',s.phase==='finished');
 $('#stage').classList.toggle('lobby',s.phase==='lobby');
 $('#stage').classList.toggle('ranking-visible',s.phase==='finished'&&s.rankingVisible);
 const counting=s.phase==='countdown',resting=s.phase==='race'&&s.stop>0;
 $('#countdown').classList.toggle('hidden',!counting&&!resting);$('#countdown').classList.toggle('stop-countdown',resting);
 $('#countdownLabel').textContent=resting?'ПЕРЕДЫШКА':'ПРИГОТОВЬТЕСЬ';$('#countdownNote').classList.toggle('hidden',!resting);
 const number=resting?Math.ceil(s.stop):s.countdown;
 if((counting||resting)&&$('#countdownNumber').textContent!==String(number)){$('#countdownNumber').textContent=number;if(counting&&!matchMedia('(prefers-reduced-motion: reduce)').matches)$('#countdownNumber').animate([{transform:'scale(1.12)',opacity:.5},{transform:'scale(1)',opacity:1}],{duration:220,easing:'ease-out'});}
 $('#activeResults').classList.toggle('hidden',s.phase!=='finished'||!s.rankingVisible);
 const pulse=racePulse.update(s,lastStateAt);$('#raceStatus').classList.toggle('hidden',s.phase!=='race'||resting);$('#raceStatus').classList.toggle('overtake',pulse.overtake!==null);$('#raceStatus').classList.toggle('last-lap',pulse.lastLap);$('#leader').textContent=pulse.overtake!==null?'ОБГОН! '+p.names[pulse.overtake]:view.leader===null?'АВТОБУСЫ ИДУТ РЯДОМ':('ВПЕРЕДИ: '+p.names[view.leader]);$('#chase').textContent=pulse.lastLap?'ФИНИШНАЯ ПРЯМАЯ — ВСЯ ЭНЕРГИЯ В ГОНКУ!':s.stop>0?'Общая передышка — скоро продолжим гонку':view.leader===null?'Добавьте энергии, чтобы вырваться вперёд':(p.names[1-view.leader]+', добавьте энергии и догоняйте!');
 $('#event').textContent=p.title;$('#logo').src=p.logo;for(let t=0;t<2;t++){$('#name'+t).textContent=p.names[t];const boost=turboView(s,t);$('#turboCharge'+t).style.transform='scaleX('+boost.progress+')';$('#turboTrack'+t).classList.toggle('active',boost.active);$('#turboStatus'+t).textContent=boost.text;const speed=busSpeed(s,t),angle=-90+180*Math.min(140,speed)/140;$('#speed'+t).textContent=Math.round(speed);$('#needle'+t).style.transform='rotate('+angle+'deg)';$('#speedArc'+t).style.strokeDasharray=speed+' 140';$('#dial'+t).style.setProperty('--team-color',p.colors[t]);$('#dial'+t).setAttribute('aria-label',p.names[t]+', игровая скорость '+Math.round(speed)+' км/ч');$('#power'+t).textContent=`ЭНЕРГИЯ ${Math.round(s.activity[t]*100)}%${s.phase==='race'&&!s.stop&&s.turbo[t]>0?' • TURBO':''}`;$('#energy'+t).style.width=`${s.activity[t]*100}%`;$('#energy'+t).style.background=p.colors[t];$('#rank'+t).textContent=s.phase==='race'?(view.leader===null?'ИДУТ РЯДОМ':view.leader===t?'1 МЕСТО':'2 МЕСТО'):`Игроков: ${s.counts[t]}`;$('#progress'+t).value=s.positions[t];$('#progress'+t).style.accentColor=p.colors[t];}$('#count').textContent=`В командах: ${s.counts[0]} / ${s.counts[1]}`;$('#task').textContent=performance.now()<startErrorUntil?startError:s.phase==='countdown'?'Приготовьтесь к старту!':s.task||(s.phase==='lobby'?'Собираем команды. Впереди — горы!':s.phase==='finished'?'Спасибо за вашу энергию!':'Ваша энергия приближает Домбай!');$('#join').classList.toggle('hidden',s.phase!=='lobby');$('#results').classList.toggle('hidden',s.phase!=='finished');if(s.phase==='finished'){const title=s.winner===null?'ФОТОФИНИШ!':'ПОБЕДА!',winner=s.winner===null?'Обе команды на финише одновременно':p.names[s.winner];if($('#finishTitle').textContent!==title)$('#finishTitle').textContent=title;if($('#winner').textContent!==winner)$('#winner').textContent=winner;const key=JSON.stringify(s.top);if(key!==topKey){topKey=key;$('#top').replaceChildren(...s.top.map(x=>{const li=document.createElement('li');li.textContent=`${x.name} — ${points.format(x.score)} очков`;return li;}));}}sound.update(s);}catch{$('#task').textContent='Нет связи с игровым сервером';}finally{busy=false;}}
$('#sound').onclick=async()=>{await sound.toggle();$('#sound').textContent=sound.on?'Выключить звук':'Включить звук';document.documentElement.requestFullscreen?.().catch(()=>{});};
for(const src of [...cameoSources,'/assets/foothills-v1.png','/assets/cafe-v1.png','/assets/fuel-station-v1.png','/assets/dombay-mountains-v1.png','/assets/dombay-hotel-v1.png'])image(src);
poll();setInterval(poll,100);requestAnimationFrame(scene);

window.addEventListener('keydown',async event=>{
 if(event.defaultPrevented||event.repeat||event.isComposing||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
 const reset=event.code==='Enter'||event.code==='NumpadEnter'||event.key==='Enter';
 if(!reset&&event.code!=='Space'&&event.key!==' ')return;
 const target=event.target;
 if(target?.isContentEditable||target?.id!=='sound'&&target?.closest?.('input,textarea,select,button,a,summary,[role="textbox"],[role="button"],[role="combobox"]'))return;
 if(!s||screenCommandBusy||!reset&&(starting||s.phase!=='lobby'))return;
 event.preventDefault();screenCommandBusy=true;if(!reset)starting=true;
 try{
  const response=await fetch(reset?'/api/reset':'/api/start',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
  const result=await response.json();if(!response.ok)throw Error(result.error||(reset?'Не удалось вернуть автобусы на старт':'Не удалось начать гонку'));
  if(reset)starting=false;startErrorUntil=0;await poll();
 }catch(error){starting=false;startError=error.message;startErrorUntil=performance.now()+4000;}
 finally{screenCommandBusy=false;}
});
