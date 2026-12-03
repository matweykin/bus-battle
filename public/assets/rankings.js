// Completed races only; seconds from legacy scoring must not mix with points.
export function allTimeTop(history){
 const totals=new Map();
 for(const h of history){
  if(h.scoreVersion!==2)continue;
  for(const p of h.players){
   const prior=totals.get(p.id);
   totals.set(p.id,{...p,score:(prior?.score||0)+p.score});
  }
 }
 return [...totals.values()].sort((a,b)=>b.score-a.score).slice(0,10);
}
