export class Warmup {
 constructor(){this.reset();}
 reset(){this.seconds=0;this.done=false;}
 tick(value,fresh,dt){
  if(this.done)return;
  if(!fresh){this.seconds=0;return;}
  if(value>=.12)this.seconds=Math.min(2,this.seconds+Math.max(0,Math.min(.2,dt)));
  this.done=this.seconds>=2-1e-8;
 }
}
