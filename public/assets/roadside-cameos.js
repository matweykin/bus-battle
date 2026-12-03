const kinds=['tourist','selfie','goat'];
// One random choice per round; no random calls or gameplay changes in the frame loop.
export function cameoPlan(seed){
 let x=seed>>>0;const random=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296;};
 const skip=Math.floor(random()*4);
 return kinds.filter((_,i)=>i!==skip).map(kind=>({kind,at:kind==='selfie'?1/3:kind==='tourist'?.12+(random()-.5)*.045:.82+(random()-.5)*.06,side:random()<.5?-1:1}));
}
const sprites={
 tourist:{src:'/assets/tourist-cameo-v1.png',height:126,bottom:976},
 selfie:{src:'/assets/selfie-cameo-v1.png',height:112,bottom:852},
 goat:{src:'/assets/goat-cameo-v1.png',height:126,bottom:825}
};
export const cameoSources=Object.values(sprites).map(s=>s.src);
export function cameoPlacement(actor,progress){
 const scale=actor.kind==='selfie'?16000:18000;
 const x=(actor.kind==='selfie'?1750:actor.kind==='tourist'?1450:1250)+(actor.at-progress)*scale;
 return {x,y:676-x/32};
}
export function drawCameos(ctx,plan,{progress,time,fronts,phase,reduced=false},image){
 if(phase!=='race')return;
 for(const actor of plan){
  const {x,y}=cameoPlacement(actor,progress);if(x<-350||x>2070)continue;
  const sprite=sprites[actor.kind],art=image(sprite.src);if(!art)continue;
  const cellWidth=art.naturalWidth/2,cellHeight=sprite.bottom;
  const near=fronts.some(front=>Math.abs(front-x)<350);
  const pose=!reduced&&near&&Math.sin(time*(actor.kind==='goat'?2:5)+actor.side)>0?1:0;
  const height=sprite.height,width=height*cellWidth/cellHeight;
  const bob=!reduced&&near&&actor.kind!=='goat'?Math.sin(time*5)*1.5:0;
  ctx.drawImage(art,pose*cellWidth,0,cellWidth,cellHeight,x-width/2,y-height+bob,width,height);
 }
}
