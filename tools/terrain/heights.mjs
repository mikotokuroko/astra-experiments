// Independent barycentric sampler for the indexed, rendered terrain.
import assert from 'node:assert/strict'
const local=k=>k%129
const line=k=>Math.floor(k/129)
export function sampleGeometry(geo,weights=null) {
  const vertex=geo.attributes.position,tri=geo.index.array
  let area=0
  const edges=new Set()
  const y=vertex.getY.bind(vertex),rise=geo.getAttribute('tbRise')
  const height=weights?i=>y(i)+(rise.getX(i)*weights[0]+rise.getY(i)*weights[1]+
    rise.getZ(i)*weights[2]+rise.getW(i)*weights[3])/64:y
  const cells=Array.from({length:128*128},()=>[])
  for(let i=0;i<tri.length;i+=3){
    const a=tri[i],b=tri[i+1],c=tri[i+2]
    const x=local(a),z=line(a),dx=local(b)-x,dz=line(b)-z,tx=local(c)-x,tz=line(c)-z
    const det=dx*tz-dz*tx,base=height(a)
    assert.ok(det<0,'Backfacing or degenerate land triangle')
    area-=det
    for(let j=0;j<3;j++){
      const l=tri[i+j],r=tri[i+(j+1)%3]
      if(!edges.delete(l+65536*r))edges.add(r+65536*l)
    }
    const q={x,z,dx,dz,tx,tz,det,base,dy:height(b)-base,ty:height(c)-base}
    for(let u=x+Math.min(0,dx,tx);u<x+Math.max(0,dx,tx);u++)
      for(let v=z+Math.min(0,dz,tz);v<z+Math.max(0,dz,tz);v++)cells[u+128*v].push(q)
  }
  // Opposite directed edges must cancel, leaving exactly the four sides.
  assert.equal(area,2*128*128)
  assert.equal(edges.size,512)
  for(const edge of edges){
    const a=edge%65536,b=Math.floor(edge/65536)
    const sameX=local(a)===local(b)&&(local(a)===0||local(a)===128)
    const sameZ=line(a)===line(b)&&(line(a)===0||line(a)===128)
    assert.ok((sameX&&Math.abs(a-b)===129)||(sameZ&&Math.abs(a-b)===1),'Interior crack')
  }
  return (u,v)=>{
    for(const q of cells[Math.floor(u)+128*Math.floor(v)]){
      const x=u-q.x,z=v-q.z
      const r=(x*q.tz-z*q.tx)/q.det,s=(z*q.dx-x*q.dz)/q.det
      if(r>=-1e-6&&s>=-1e-6&&r+s<=1+1e-6)return q.base+r*q.dy+s*q.ty
    }
    throw Error('Uncovered area at '+u+' '+v)
  }
}

