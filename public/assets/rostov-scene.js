// Layer movement follows route distance, so a shared stop freezes the landscape.
function strip(ctx,art,box,height,bottom,progress,travel){
 if(!art)return;
 const [sx,sy,sw,sh]=box,width=sw*height/sh,offset=(progress*travel)%(width*2);
 for(let i=0;i<Math.ceil((1920+offset)/width);i++){
  ctx.save();ctx.translate(i*width-offset,bottom-height);
  if(i%2){ctx.translate(width,0);ctx.scale(-1,1);}
  ctx.drawImage(art,sx,sy,sw,sh,0,0,width+.5,height);ctx.restore();
 }
}
export function rostovBackground(ctx,progress,image){
 const art=image('/assets/rostov-skyline-v1.png');
 if(art){ctx.fillStyle='#25263e';ctx.fillRect(0,0,1920,1080);ctx.drawImage(art,-progress*600,-120,2400,800);}
 strip(ctx,image('/assets/rostov-street-v1.png'),[0,85,2172,611],230,680,progress,7000);
 const shade=ctx.createLinearGradient(0,0,0,500);shade.addColorStop(0,'#100d2bd9');shade.addColorStop(1,'#100d2b00');ctx.fillStyle=shade;ctx.fillRect(0,0,1920,500);
 const x=1800-progress*6800;
 ctx.fillStyle='#9babc0';ctx.fillRect(x+22,574,8,105);ctx.fillRect(x+198,574,8,105);
 ctx.fillStyle='#172e3d';ctx.strokeStyle='#e6e9fa';ctx.lineWidth=3;ctx.beginPath();ctx.roundRect(x,488,230,92,7);ctx.fill();ctx.stroke();
 ctx.fillStyle='#fff';ctx.font='23px Oswald';ctx.fillText('РОСТОВ-НА-ДОНУ',x+14,522);ctx.font='25px Oswald';ctx.fillText('ДОМБАЙ',x+14,560);
 ctx.beginPath();ctx.moveTo(x+160,550);ctx.lineTo(x+210,550);ctx.lineTo(x+199,540);ctx.moveTo(x+210,550);ctx.lineTo(x+199,560);ctx.stroke();
}
export function rostovForeground(ctx,progress,image){
 // The near verge is confined below the shoulder, clear of both buses.
 ctx.save();ctx.beginPath();ctx.moveTo(0,1060);ctx.lineTo(1920,955);ctx.lineTo(1920,1080);ctx.lineTo(0,1080);ctx.closePath();ctx.clip();
 strip(ctx,image('/assets/rostov-verge-v1.png'),[0,25,2172,681],170,1080,progress,24000);
 ctx.restore();
}
