export function highwayBackground(ctx,progress,image){
 const art=image('/assets/foothills-v1.png');if(!art)return;
 ctx.fillStyle='#252b3e';ctx.fillRect(0,0,1920,1080);
 const x=-Math.max(0,progress-.30)*650;
 ctx.drawImage(art,x,-120,2400,800);
 const shade=ctx.createLinearGradient(0,0,0,500);shade.addColorStop(0,'#100d2bd9');shade.addColorStop(1,'#100d2b00');ctx.fillStyle=shade;ctx.fillRect(0,0,1920,500);
}
const stops=[
 {at:1/3,src:'/assets/cafe-v1.png',box:[8,126,1756,655],width:580,title:'ПРИДОРОЖНОЕ КАФЕ'},
 {at:2/3,src:'/assets/fuel-station-v1.png',box:[28,246,1719,496],width:680,title:'ЗАПРАВКА'}
];
export function roadsideStops(ctx,progress,image){
 for(const stop of stops){
  const x=1100-(progress-stop.at)*16000;if(x>2000||x+stop.width<0)continue;
  const art=image(stop.src);if(!art)continue;
  const box=stop.box||[0,0,art.naturalWidth,art.naturalHeight],height=box[3]*stop.width/box[2];
  ctx.drawImage(art,...box,x,680-height,stop.width,height);
  ctx.font='23px Oswald';const w=ctx.measureText(stop.title).width+32;
  const signY=680-height*.64;
  ctx.fillStyle='#171d30ef';ctx.beginPath();ctx.roundRect(x+(stop.width-w)/2,signY,w,34,6);ctx.fill();ctx.fillStyle='#fff';ctx.fillText(stop.title,x+(stop.width-w)/2+16,signY+25);
 }
}
