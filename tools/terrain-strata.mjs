import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Group} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {readField} from '../src/world/terrain/geography.js'
import {buildEscarpments} from '../src/world/terrain/stone.js'
import {bandKey,readBands,unpackBand} from '../src/world/terrain/walls.js'

const directory='public/assets/textures/terrain/'
const data=readField(readFileSync(directory+'relief.bin').buffer)
data.scans=(await new GLTFLoader().parseAsync(readFileSync('public/assets/models/scans/crags.glb').buffer,'')).scene
const header=Buffer.alloc(4)
header.writeUInt32BE(0x52474c35)
const records=[header],sources=[]
function captureCliff(profile,nx,ny,shape) {
  const {positions,ambient,mask}=shape
  const {x,z,nx:dx,nz:dz}=profile
  const block=Buffer.alloc(8+mask.length*6)
  block.writeUInt32BE(bandKey(profile))
  block.writeUInt32BE(mask.length*6,4)
  for(let i=0;i<mask.length;i++) {
    const q=8+i*6
    const d=(positions[i*3]-x)*dx+(positions[i*3+2]-z)*dz
    block.writeInt16LE(Math.round(d*64),q)
    block.writeInt16LE(Math.round(64*positions[i*3+1]),q+2)
    block.writeUInt8(Math.round(220*ambient[i]),q+4)
    block.writeUInt8(mask[i],q+5)
  }
  sources.push({profile,nx,ny,shape})
  records.push(block)
}
buildEscarpments({materials:{rock:{},moss:{}},captureCliff},data,new Group())
const packed=Buffer.concat(records)
const bands=readBands(packed.buffer)
assert.equal(bands.size,sources.length)
let max=0
for(const {profile,nx,ny,shape} of sources) {
  const result=unpackBand(bands,profile,nx,ny)
  assert.deepEqual(result.mask,shape.mask)
  for(let i=0;i<shape.positions.length;i++)max=Math.max(max,Math.abs(result.positions[i]-shape.positions[i]))
}
assert(max<.011)
writeFileSync(directory+'ledges.bin',packed)
console.log(bands.size,'faces',packed.length,'bytes. Maximum coordinate error',max,'m')
