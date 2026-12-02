// Render a short, buffered history of authoritative positions. Never extrapolate.
export class RouteMotion {
 constructor(delay=150){this.delay=delay;this.samples=[];this.moving=false;}
 push(state,time){
  const positions=state.positions.map(p=>Math.max(0,Math.min(1,p)));
  const moving=state.phase==='race'&&!state.stop,last=this.samples.at(-1);
  if(!moving||!this.moving||!last||time-last.time>500||time<=last.time)this.samples=[];
  this.moving=moving;this.samples.push({time,positions});
  if(this.samples.length>12)this.samples.shift();
 }
 sample(time){
  const last=this.samples.at(-1);if(!last)return [0,0];
  if(!this.moving)return [...last.positions];
  const target=time-this.delay,first=this.samples[0];
  if(target<=first.time)return [...first.positions];
  for(let i=1;i<this.samples.length;i++){
   const b=this.samples[i],a=this.samples[i-1];if(target>b.time)continue;
   const fraction=(target-a.time)/(b.time-a.time);
   return a.positions.map((p,t)=>p+(b.positions[t]-p)*fraction);
  }
  return [...last.positions];
 }
}
