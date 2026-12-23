/** Non-generative, bounded RGB correction. No geometry or alpha changes. */
export type RestorationSettings = Readonly<{ exposure: number; contrast: number; red: number; blue: number }>;
export const neutralRestoration: RestorationSettings = {exposure:0,contrast:1,red:1,blue:1};
export function restorePixels(original: Uint8ClampedArray, settings: RestorationSettings): Uint8ClampedArray {
 if(original.length%4!==0 || original.length>80_000_000) throw new Error("Invalid or oversized RGBA buffer");
 const {exposure,contrast,red,blue}=settings;
 if(![exposure,contrast,red,blue].every(Number.isFinite)||Math.abs(exposure)>0.25||contrast<0.9||contrast>1.1||red<0.95||red>1.05||blue<0.95||blue>1.05) throw new Error("Correction exceeds editorial limits");
 const out=new Uint8ClampedArray(original);
 const gain=2**exposure;
 for(let i=0;i<out.length;i+=4){
  for(let c=0;c<3;c++){
   const balance=c===0?red:c===2?blue:1;
   out[i+c]=Math.max(0,Math.min(255,((original[i+c]??0)*gain*balance-127.5)*contrast+127.5));
  }
 }
 return out;
}
