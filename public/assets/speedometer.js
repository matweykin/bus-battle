// Game-scale km/h: the same energy/TURBO factor used by the race engine.
export function busSpeed(state,team){
 if(state.phase!=='race'||state.stop>0)return 0;
 const energy=Math.max(0,Math.min(1,Number(state.activity?.[team])||0));
 return 60*(.35+1.3*energy)*(state.turbo?.[team]>0?1.35:1);
}
