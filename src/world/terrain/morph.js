import * as THREE from 'three'
import {smooth} from './geography.js'

// All inner patches share this uniform. A vertex on a tile boundary has
// zero displacement, even when its neighbour selects another density.
export const elevation=/* glsl */`
attribute vec4 tbRise;
uniform vec4 tbBlend[64];
float changeInLevel(vec3 p){
  ivec2 tile=ivec2(clamp(floor(p.xz/384.+4.),vec2(0.),vec2(7.)));
  return dot(tbRise,tbBlend[tile.x+8*tile.y])/64.;
}
`

const pitch=129
const begin=[162,380,794,1420],end=[224,498,968,1708]

// Assign trees to cells once. Those planted on projecting rock have a
// different support surface and do not follow the underlying soil.
function locate(data){
  const n=data.bases.length,slots=[],rise=new Int16Array(n*4)
  for(let i=0;i<n;i++){
    const x=data.forest[i*5]/16,z=data.forest[i*5+1]/16
    const h=data.height(x,z)
    if(data.bases[i]>h)continue
    const u=x/3+512,v=z/3+512
    const id=Math.floor(u/128)+Math.floor(v/128)*8
    const cells=slots[id]??=new Array(pitch*pitch)
    const a=Math.floor(u),b=Math.floor(v),cell=a%128+pitch*(b%128)
    cells[cell]={x:u-a,z:v-b,h,index:i*4,next:cells[cell]}
    rise.fill(32767,i*4,i*4+4)
  }
  return {slots,rise}
}

// Project the three-metre survey onto the actual reduced triangles. Record
// signed heights at 1/64 m. Work from the coarsest surface up so each
// tree can test both mesh states at the instant of a topology change.
function offsets(position,layers,cells,rise){
  const out=new Int16Array(position.count*4)
  for(let l=4;l>=0;l--){
    const indices=layers[l].array
    for(let i=0;i<indices.length;i+=3){
      const a=indices[i],b=indices[i+1],c=indices[i+2]
      const x=a%pitch,z=a/pitch|0,h=position.getY(a)
      const u=b%pitch-x,v=(b/pitch|0)-z,s=c%pitch-x,t=(c/pitch|0)-z
      const inv=1/(u*t-v*s)
      const dh=position.getY(b)-h,eh=position.getY(c)-h
      const x1=Math.max(0,u,s),z1=Math.max(0,v,t)
      for(let k=Math.min(0,v,t);k<=z1;k++)for(let j=Math.min(0,u,s);j<=x1;j++){
        const point=a+j+k*pitch
        if(l){
          const r=(j*t-k*s)*inv,w=(k*u-j*v)*inv
          if(r>=0&&w>=0&&r+w<=1)
            out[point*4+l-1]=Math.round(64*(h+dh*r+eh*w-position.getY(point)))
        }
        if(!cells||k===z1||j===x1)continue
        for(let tree=cells[point];tree;tree=tree.next){
          const m=j+tree.x,n=k+tree.z
          const r=(m*t-n*s)*inv,w=(n*u-m*v)*inv
          if(r<-.00001||w<-.00001||r+w>1.00001)continue
          const ground=64*(h+dh*r+eh*w-tree.h)
          const id=tree.index+l
          if(l)rise[id-1]=Math.min(rise[id-1],Math.floor(ground))
          if(l<4){
            const lift=out[a*4+l]*(1-r-w)+out[b*4+l]*r+out[c*4+l]*w
            rise[id]=Math.min(rise[id],Math.floor(ground+lift))
          }
        }
      }
    }
  }
  return out
}

export function rangeMotion(data){
  const weights=new Float32Array(256)
  const {slots,rise}=locate(data)
  function register(tile,id){
    const geometry=tile.mesh.geometry
    const values=offsets(geometry.attributes.position,tile.topology,slots[id],rise)
    geometry.setAttribute('tbRise',new THREE.BufferAttribute(values,4))
    tile.region=id
    slots[id]=null
  }
  function choose(id,d){
    const level=d<end[0]?0:d<end[1]?1:d<end[2]?2:d<end[3]?3:4
    const w=level<4?smooth(begin[level],end[level],d):0
    const k=4*id
    weights[k]=weights[k+1]=weights[k+2]=weights[k+3]=0
    if(level>0)weights[k+level-1]=1-w
    if(level<4)weights[k+level]=w
    return level
  }
  return {weights,register,choose,rise}
}
