import {busSpeed} from './speedometer.js';
export function audioState(s={}){
 const race=s.phase==='race',rest=race&&s.stop>0,moving=race&&!rest;
 const energy=[0,1].map(t=>Math.max(0,Math.min(1,Number(s.activity?.[t])||0)));
 const progress=Math.max(0,Math.min(1,Math.max(...(s.positions||[0,0]))));
 const boost=[0,1].map(t=>moving&&s.turbo?.[t]>0),mean=(energy[0]+energy[1])/2;
 return {moving,rest,progress,boost,energy,
  tempo:moving?118+progress*14+mean*10+(boost.some(Boolean)?8:0):rest?82:94,
  music:moving?.32:rest?.13:s.phase==='countdown'?.12:.18,
  cutoff:moving?1800+mean*3000:rest?850:1400,
  road:moving?.012+mean*.026:0,
  engines:[0,1].map(t=>({pitch:(t?29:41)+(moving?busSpeed(s,t)*(t?.46:.6):0),gain:moving?.045+energy[t]*.035:rest?.018:0,cutoff:rest?220:350+energy[t]*900+(boost[t]?700:0)}))};
}
export function audioEvents(previous,next){
 if(!previous)return [];
 const events=[],moving=next.phase==='race'&&!next.stop,wasMoving=previous.phase==='race'&&!previous.stop;
 if(next.phase==='countdown'&&(previous.phase!=='countdown'||next.countdown!==previous.countdown))events.push('count:'+next.countdown);
 if(next.phase==='race'&&previous.phase!=='race')events.push('start');
 if(next.phase==='finished'&&previous.phase!=='finished')events.push('finish');
 if(next.phase==='race'&&next.stop>0&&!(previous.phase==='race'&&previous.stop>0))events.push('brake');
 if(moving&&previous.phase==='race'&&previous.stop>0)events.push('resume');
 if(next.stop>0&&next.stop<=3&&Math.ceil(next.stop)!==Math.ceil(previous.stop))events.push('rest:'+Math.ceil(next.stop));
 for(let t=0;t<2;t++)if(moving&&next.turbo?.[t]>0&&!(wasMoving&&previous.turbo?.[t]>0))events.push('turbo:'+t);
 return events;
}
