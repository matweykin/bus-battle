// A shared camera magnifies the real distance gap while preserving race order.
export function raceView(positions=[0,0],phase='race'){
 const [a,b]=positions.map(p=>Math.max(0,Math.min(1,Number(p)||0)));
 const delta=a-b,leader=Math.abs(delta)<.0001?null:delta>0?0:1;
 if(phase==='lobby'||phase==='countdown')return {fronts:[660,660],leader:null,gap:0};
 const center=900+(a+b)*190;
 const gap=760*Math.tanh(delta/.035);
 return {fronts:[center+gap/2,center-gap/2],leader,gap:Math.abs(delta)};
}
