// A soft response preserves differences above the old 9.8 m/s² ceiling.
export function motionEnergy(strength){
 if(!Number.isFinite(strength))return 0;
 return -Math.expm1(-Math.max(0,strength-.8)/12);
}
