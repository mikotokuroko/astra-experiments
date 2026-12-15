// Bake a sparse, continuous ring of ridges beyond the valley. The inner
// square exactly follows the existing 12 m contour at +/− 1536 metres.
// Run with Node 24 from the project root, after terrain-bake.mjs.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {raw,southernCrest} from './terrain/geology.mjs'
import {erode,slump} from './terrain/erosion.mjs'
import {mix,smooth,readField} from '../src/world/terrain/geography.js'

const base='public/assets/textures/terrain/'
const source=readFileSync(base+'relief.bin')
const field=readField(source.buffer.slice(source.byteOffset,source.byteOffset+source.byteLength))
const unit=12,cells=1024,side=cells+1,half=cells/2,tile=128
const count=side*side
const samples=new Float32Array(count),bound=new Float32Array(count)
const {abs,max,min,hypot,round}=Math
const storage=new Uint8Array(count)
const tolerance=Number(process.argv[2])||14.6
console.time('Sample ridges')
for(let j=0,k=0;j<=cells;j++)for(let i=0;i<=cells;i++,k++){
  const x=(i-half)*unit,z=(j-half)*unit
  const edge=max(abs(x),abs(z)),range=hypot(x,z)
  if(edge<1536-unit)continue
  const y=edge<=1536?field.height(x,z):southernCrest(x,z,raw(x,z))
  samples[k]=round(16*y)/16
  if(edge===1536)storage[k]=1
  // Preserve the weathered ridgeline and simplify distant floors.
  const high=smooth(290,700,y)
  bound[k]=tolerance*(.58+1.45*smooth(1250,5040,range))*(1.21-high*.48)
}
const eroded=samples.slice()
erode(eroded,side,unit,410000)
slump(eroded,side,unit,6)
for(let j=0,k=0;j<=cells;j++)for(let i=0;i<=cells;i++,k++){
  const edge=max(abs(i-half),abs(j-half))*unit
  if(edge>1536)samples[k]=round(16*mix(samples[k],eroded[k],.73*smooth(1536,1784,edge)))/16
}
// An angular horizon survey marks ridges seen from the valley and from
// the upper air. Reduce geometric error locally, even in a low saddle.
const bins=1600
const horizons=[[166,293,365],[0,770,0],[0,940,950],[0,910,-880],[-880,815,0],[870,880,0]]
const prominence=new Float32Array(count)
for(const [cx,cy,cz] of horizons){
  const highest=new Float32Array(bins).fill(-Infinity)
  const columns=new Uint16Array(count),slope=new Float32Array(count)
  for(let j=0,k=0;j<=cells;j++)for(let i=0;i<=cells;i++,k++){
    const x=(i-half)*unit,z=(j-half)*unit,edge=max(abs(x),abs(z))
    if(edge<1536)continue
    const dx=x-cx,dz=z-cz
    const column=Math.floor(bins*(.5+Math.atan2(dx,dz)/(Math.PI*2)))%bins
    const angle=(samples[k]-cy)/hypot(dx,dz)
    slope[k]=angle;columns[k]=column
    highest[column]=max(highest[column],angle)
  }
  for(let i=0;i<count;i++)if(bound[i]){
    const d=highest[columns[i]]-slope[i]
    prominence[i]=max(prominence[i],1-smooth(.003,.037,d))
  }
}
for(let i=0;i<count;i++)bound[i]*=1-.761*prominence[i]
console.timeEnd('Sample ridges')

// A pair of right triangles share each hypotenuse. Mark a midpoint when
// the surface would deviate too far from a straight edge. On a summit a
// lost metre is more apparent than in a gully beneath a cloud bank.
const layers=Array.from({length:14},()=>[])
function test(a,b,c,level=0){
  if(level===14)return
  const m=(a+b)/2
  const error=samples[m]-(samples[a]+samples[b])*.5
  if(error>bound[m]||-error>1.92*bound[m])storage[m]=1
  if(level===13)return
  layers[level].push(m,(a+c)/2,(b+c)/2)
  test(c,a,m,level+1)
  test(b,c,m,level+1)
}
const patches=[]
for(let z=0;z<8;z++)for(let x=0;x<8;x++){
  if(x>=3&&x<5&&z>=3&&z<5)continue
  const a=z*side*tile+x*tile,b=a+tile,c=a+tile*side,d=c+tile
  // Wind toward the sky in the XZ plane.
  const pair=[[b,c,d],[c,b,a]]
  for(const tri of pair)test(...tri)
  patches.push({x,z,pair})
}
// Propagate each decision to both parents. All adjacent patches share
// the same midpoint table, including opposite sides of the grouping seam.
for(const layer of layers.reverse()){
  for(let i=0;i<layer.length;i+=3){
    if(storage[layer[i+1]]||storage[layer[i+2]])storage[layer[i]]=1
  }
}
const regions=new Map()
for(const patch of patches){
  const {x,z}=patch
  const coarse=x<2||z<2||x>=6||z>=6
  const id=coarse?'rim '+(x>>1)+' '+(z>>1):'crest '+x+' '+z
  if(!regions.has(id))regions.set(id,[])
  regions.get(id).push(...patch.pair)
}

let vertices=0,triangles=0,largest=0
const chunks=[]
const header=Buffer.alloc(8)
header.write('RGL7');header.writeUInt16LE(regions.size,4)
header.writeUInt16LE(unit,6);chunks.push(header)
for(const pairs of regions.values()){
  const points=[],indices=[],table=new Map()
  function use(k){
    if(table.has(k))return table.get(k)
    const id=points.length
    table.set(k,id);points.push(k)
    return id
  }
  function emit(a,b,c,level=0){
    const m=(a+b)/2
    if(level<14&&storage[m]){
      emit(c,a,m,level+1)
      emit(b,c,m,level+1)
    }else indices.push(use(a),use(b),use(c))
  }
  for(const tri of pairs)emit(...tri)
  const n=points.length
  largest=max(largest,n)
  assert.ok(n<65536)
  const bytes=Buffer.alloc(8+n*8+indices.length*2)
  bytes.writeUInt32LE(n,0)
  bytes.writeUInt32LE(indices.length,4)
  let offset=8
  for(const k of points){
    const i=k%side,j=(k-i)/side
    const dx=samples[i?k-1:k]-samples[i<cells?k+1:k]
    const dz=samples[j?k-side:k]-samples[j<cells?k+side:k]
    const f=127/hypot(dx,2*unit,dz)
    bytes.writeInt16LE(i-half,offset)
    bytes.writeInt16LE(round(samples[k]*16),offset+2)
    bytes.writeInt16LE(j-half,offset+4)
    bytes.writeInt8(round(dx*f),offset+6)
    bytes.writeInt8(round(dz*f),offset+7)
    offset+=8
  }
  for(const i of indices){bytes.writeUInt16LE(i,offset);offset+=2}
  chunks.push(bytes)
  vertices+=n;triangles+=indices.length/3
}
const packed=Buffer.concat(chunks)
console.log({tolerance,vertices,triangles,largest,chunks:regions.size,bytes:packed.length})
writeFileSync(process.argv[3]||base+'crests.bin',packed)
