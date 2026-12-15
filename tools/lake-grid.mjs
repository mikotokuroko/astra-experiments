import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readField} from '../src/world/terrain/geography.js'
import {waterFootprint,lakeGrid} from '../src/world/terrain/lake.js'

const bytes=readFileSync(new URL('../public/assets/textures/terrain/relief.bin',import.meta.url))
const field=readField(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length))
const ranges=waterFootprint(field),grid=lakeGrid(ranges)
const {n,values,extent,step}=field.fields[0]
const {width,height,widthSegments:sx,heightSegments:sz}=grid.parameters
const dx=width/sx,dz=height/sz,cells=new Set()
assert.equal(grid.index.count%6,0)
for(let i=0;i<grid.index.count;i+=6){
  const idx=grid.index.getX(i)
  cells.add(idx%(sx+1)+sx*Math.floor(idx/(sx+1)))
}
let wet=0,boxes=0
// The most distant terrain LOD skips sixteen source intervals. A triangle
// cannot enter the lake unless one of its vertices is at or below a crest.
// Check every water cell which could intersect that triangle, including
// the full one-neighbour span in both directions at the coarsest LOD.
const edge=16*step
for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  if(values[j*n+i]>.0961)continue
  wet++
  const x=i*step-extent,z=j*step-extent
  assert.ok(ranges.some(r=>x-edge>=r.min.x&&x+edge<=r.max.x&&z-edge>=r.min.z&&z+edge<=r.max.z))
  for(let row=Math.floor((z-edge+height*.5)/dz);row<=Math.floor((z+edge+height*.5)/dz);row++){
    for(let col=Math.floor((x-edge+width*.5)/dx);col<=Math.floor((x+edge+width*.5)/dx);col++){
      assert.ok(cells.has(row*sx+col))
      boxes++
    }
  }
}
assert.ok(cells.size<sx*sz*.4)
console.log({wet,boxes,strips:ranges.length,triangles:grid.index.count/3,original:sx*sz*2})
grid.dispose()
