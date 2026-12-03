// Presentation only: authoritative positions, speed and points are never modified.
export const ROAD_TRAVEL=72000;
export const ROAD_DASH_PERIOD=200;
export function trailPower(energy,turbo,reduced=false){
 if(reduced)return 0;
 return turbo?1:Math.max(0,Math.min(1,(energy-.12)/.88))*.65;
}
export function drawSpeedTrail(ctx,{front,ground,width,energy,turbo,progress,reduced}){
 const power=trailPower(energy,turbo,reduced);if(power<=0)return;
 const left=front-width,count=Math.ceil(3+power*6);
 ctx.save();ctx.strokeStyle=turbo?'#b8edff':'#e0d1ff';ctx.globalAlpha=.12+power*.3;ctx.lineWidth=turbo?3:2;ctx.lineCap='round';ctx.beginPath();
 for(let i=0;i<count;i++){
  const offset=(progress*90000+i*53)%250,x=left-12-offset,y=ground-22-(i%5)*20;
  const length=20+power*(45+(i%3)*20);ctx.moveTo(x,y);ctx.lineTo(x-length,y+2);
 }
 ctx.stroke();ctx.restore();
}
export class RacePulse{
 constructor(){this.reset();}
 reset(){this.leader=null;this.candidate=null;this.since=0;this.until=0;this.team=null;this.lastEvent=-Infinity;}
 update(state,time){
  if(state.phase!=='race'){this.reset();return {overtake:null,lastLap:false};}
  if(state.stop>0){this.candidate=null;this.until=0;return {overtake:null,lastLap:false};}
  const delta=state.positions[0]-state.positions[1],next=Math.abs(delta)>=.0015?(delta>0?0:1):null;
  if(next!==null){
   if(this.leader===null)this.leader=next;
   else if(next!==this.leader){
    if(this.candidate!==next){this.candidate=next;this.since=time;}
    else if(time-this.since>=200){
     this.leader=next;this.candidate=null;
     if(time-this.lastEvent>=2500){this.team=next;this.until=time+1400;this.lastEvent=time;}
    }
   }else this.candidate=null;
  }else this.candidate=null;
  return {overtake:time<this.until?this.team:null,lastLap:Math.max(...state.positions)>=.9};
 }
}
