export function dombayBackground(ctx,progress,image){
 const art=image('/assets/dombay-mountains-v1.png');if(!art)return;
 ctx.fillStyle='#202e3d';ctx.fillRect(0,0,1920,1080);
 ctx.drawImage(art,-Math.max(0,progress-2/3)*650,-120,2400,800);
 const shade=ctx.createLinearGradient(0,0,0,500);shade.addColorStop(0,'#100d2bd9');shade.addColorStop(1,'#100d2b00');ctx.fillStyle=shade;ctx.fillRect(0,0,1920,500);
}
export function dombayHotel(ctx,progress,image){
 const x=1200+(1-progress)*8000;if(x>1920)return;
 const art=image('/assets/dombay-hotel-v1.png');if(!art)return;
 const width=620,height=art.naturalHeight*width/art.naturalWidth;
 ctx.drawImage(art,x,680-height,width,height);
 const signY=680-height*.38;
 ctx.fillStyle='#211635ef';ctx.beginPath();ctx.roundRect(x+160,signY,300,38,6);ctx.fill();ctx.fillStyle='#fff';ctx.font='25px Oswald';ctx.fillText('ДОМБАЙ • ФИНИШ',x+211,signY+28);
}
