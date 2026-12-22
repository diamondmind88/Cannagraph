import {describe,it,expect} from "vitest";
import {restorePixels,neutralRestoration} from "./photo-restoration";
describe("editorial restoration",()=>{
 it("preserves neutral pixels and original buffer",()=>{const a=new Uint8ClampedArray([20,100,230,127]);const b=restorePixels(a,neutralRestoration);expect(b).toEqual(a);expect(b).not.toBe(a);});
 it("preserves alpha and pixel count under correction",()=>{const a=new Uint8ClampedArray([20,100,230,127]);const b=restorePixels(a,{...neutralRestoration,exposure:0.2});expect(b.length).toBe(a.length);expect(b[3]).toBe(127);expect(a[0]).toBe(20);expect(b[0]).toBeGreaterThan(20);});
 it("rejects excessive or nonfinite settings",()=>{expect(()=>restorePixels(new Uint8ClampedArray(4),{...neutralRestoration,red:2})).toThrow();expect(()=>restorePixels(new Uint8ClampedArray(4),{...neutralRestoration,exposure:NaN})).toThrow();});
});
