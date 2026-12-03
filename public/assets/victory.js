// A single finite celebration: no timers, DOM particles or work during a race.
export function victorySparks(seconds,reduced=false){
 if(reduced||seconds<0||seconds>7)return [];
 const sparks=[];
 for(let burst=0;burst<6;burst++){
  const age=seconds-burst*.65;if(age<0||age>2.8)continue;
  const x=[280,1600,480,1430,200,1720][burst],y=[200,240,350,170,380,360][burst];
  for(let i=0;i<24;i++){
   const angle=i*Math.PI*2/24,speed=65+(i%4)*19,drag=1-Math.exp(-age*1.5);
   sparks.push({x:x+Math.cos(angle)*speed*drag,y:y+Math.sin(angle)*speed*drag+age*age*15,alpha:Math.max(0,1-age/2.8),color:['#f7d49a','#d7c3ff','#a2e3ff'][burst%3]});
  }
 }
 return sparks;
}
export function drawVictory(ctx,seconds,reduced){
 const shade=ctx.createLinearGradient(0,0,0,570);shade.addColorStop(0,'#17112cf5');shade.addColorStop(.65,'#17112ce0');shade.addColorStop(1,'#17112c00');ctx.fillStyle=shade;ctx.fillRect(0,0,1920,570);
 const sparks=victorySparks(seconds,reduced);if(!sparks.length)return;
 ctx.save();for(const p of sparks){ctx.globalAlpha=p.alpha;ctx.fillStyle=p.color;ctx.beginPath();ctx.arc(p.x,p.y,2.5,0,Math.PI*2);ctx.fill();}ctx.restore();
}
