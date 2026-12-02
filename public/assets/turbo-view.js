export function turboView(s,t){
 if(s.phase!=='race')return {progress:0,text:s.phase==='finished'?'Заезд завершён':'TURBO — после старта',active:false};
 if(s.stop>0)return {progress:Math.max(0,Math.min(1,s.turboCharge?.[t]||0)),text:'TURBO — передышка',active:false};
 if(s.turbo?.[t]>0)return {progress:1,text:'TURBO!',active:true};
 if(s.turboCooldown?.[t]>0)return {progress:0,text:'Перезарядка '+Math.ceil(s.turboCooldown[t])+' с',active:false};
 const progress=Math.max(0,Math.min(1,s.turboCharge?.[t]||0));
 return {progress,text:progress>0?'TURBO заряжается • '+Math.round(progress*100)+'%':'TURBO: держите 70% энергии',active:false};
}
