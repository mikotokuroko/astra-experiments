import { readFileSync } from 'node:fs'
import { readField,cascades } from '../src/world/terrain/geography.js'
import { savePNG } from './terrain/png.mjs'
const source=readFileSync('public/assets/textures/terrain/relief.bin')
const {height,fields}=readField(source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength))
const m=(v)=>v.toFixed(1).padStart(6)
for(const [name,xs,zs] of [
  ['Rookglass',[-100,-78,-55,-22,0,22,83,114],[560,587,595,598,611,620,645,668,720,746]],
  ['Bridge',[-270,-208,-145,-76,-65,0,65,76,145,208,270],[0,14,37]],
  ['Priory',[-41,-29,-25,-20,-14,0,19,24,28,38],[-786,-778,-765,-750,-725,-715,-705]],
  ['River',[-65,-32,-12,0,12,32,65],Array.from({length:27},(_,i)=>i*50-700)]
]) {
 console.log(name+'\n x/z '+xs.map(m).join(' '))
 for(const z of zs) console.log(m(z)+xs.map(x=>m(height(x,z))).join(' '))
}
for(const f of cascades)console.log(f,Array.from({length:15},(_,i)=>height(f.x+(i-6)*3*f.sign,f.z).toFixed(1)))
const {values,n,step,extent}=fields[0]
const pixels=new Uint8Array(n*n*3)
let low=10000,high=-10000
for(let j=1;j<n-1;j++)for(let i=1;i<n-1;i++){
 const k=i+j*n,h=values[k],dx=(values[k-1]-values[k+1])/(2*step),dz=(values[k-n]-values[k+n])/(2*step)
 low=Math.min(low,h)
 high=Math.max(high,h)
 const shade=.35+Math.max(0,(-.55*dx-.68*dz+.48)/Math.sqrt(1+dx*dx+dz*dz))*.65
 const rgb=h<0?[37,68,87]:h<55?[132,153,91]:h<147?[88,133,94]:h<362?[152,137,115]:h<520?[143,141,151]:[249,247,241]
 for(let c=0;c<3;c++)pixels[3*k+c]=rgb[c]*(h<0?1:shade)
}
console.log({low,high})
savePNG('tools/terrain/overview.png',n,n,pixels,3)
