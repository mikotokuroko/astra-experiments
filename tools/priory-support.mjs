// Offline contact diagnosis for permanent stone, leadwork and carpentry.
// A group here can be hidden entirely inside a larger closed solid. Use
// the report to aim inspection cameras, including above and behind gables.
import assert from 'node:assert/strict'
import {Box3,Ray,Triangle,Vector3} from 'three'
import {createPriory} from '../src/world/priory.js'
import {writeFileSync,mkdirSync} from 'node:fs'

const nave=createPriory({}).root.children[0]
const faces=[],root=[],sizes=[]
const vec=()=>new Vector3(),hash=new Map()
const precision=Number(process.argv[2])||.024
const leaves=process.argv.includes('--ivy')
function find(i){
  while(root[i]!==i){root[i]=root[root[i]];i=root[i]}
  return i
}
function join(a,b) {
  let i=find(a),j=find(b)
  if(i===j)return
  if(sizes[i]>sizes[j])[i,j]=[j,i]
  root[i]=j;sizes[j]+=sizes[i]
}
for(const group of nave.children.slice(0,2))for(const mesh of group.children) {
  if(!mesh.geometry)continue
  const mat=mesh.material.name.split(' / ').at(-1)
  if(!leaves&&['ivy','moss'].includes(mat))continue
  const {attributes,index}=mesh.geometry
  const points=Array.from({length:attributes.position.count},(_,i)=>vec().fromBufferAttribute(attributes.position,i))
  for(let k=0;k<index.array.length;k+=3){
    const i=faces.length
    const a=points[index.array[k]],b=points[index.array[k+1]],c=points[index.array[k+2]]
    const tri=new Triangle(a,b,c),box=new Box3().setFromPoints([a,b,c]).expandByScalar(precision*.5)
    faces.push({i,mat,tri,box})
    root.push(i);sizes.push(1)
    for(const p of [a,b,c]){
      const id=Math.round(p.x*1024)+131072*(Math.round(p.y*1024)+131072*Math.round(p.z*1024))
      if(hash.has(id))join(i,hash.get(id))
      else hash.set(id,i)
    }
  }
}
hash.clear()
const ray=new Ray(),hit=vec(),out=vec()
function crosses(p,q,s) {
  if(p.distanceToSquared(s.closestPointToPoint(p,out))<=precision*precision)return true
  ray.origin.copy(p)
  ray.direction.subVectors(q,p)
  return ray.intersectTriangle(s.a,s.b,s.c,false,hit)&&hit.distanceToSquared(p)<=ray.direction.lengthSq()+1e-8
}
function contact(a,b){
  return crosses(a.a,a.b,b)||crosses(a.b,a.c,b)||crosses(a.c,a.a,b)
}
const bins=new Map()
function cells(a){return Math.floor(a/.79)}
for(const {i,tri,box} of faces){
  const {min,max}=box
  for(let x=cells(min.x);x<=cells(max.x);x++)
    for(let y=cells(min.y);y<=cells(max.y);y++)
      for(let z=cells(min.z);z<=cells(max.z);z++){
        const key=x+y*1024+z*1048576
        let bucket=bins.get(key)
        if(!bucket){bins.set(key,[i]);continue}
        for(const j of bucket) {
          if(find(i)===find(j))continue
          const other=faces[j]
          if(!box.intersectsBox(other.box))continue
          if(contact(tri,other.tri)||contact(other.tri,tri))join(i,j)
        }
        bucket.push(i)
      }
}
const islands=new Map()
for(const {i,box,mat} of faces){
  const head=find(i)
  let component=islands.get(head)
  if(!component){
    component={box:new Box3(),faces:sizes[head],mats:new Set()}
    islands.set(head,component)
  }
  component.box.union(box)
  component.mats.add(mat)
}
const nums=v=>v.toArray().map(x=>+x.toFixed(3))
const groups=Array.from(islands.values(),({faces,mats,box})=>({faces,materials:[...mats],p:nums(box.getCenter(vec())),size:nums(box.getSize(vec()))})).sort((a,b)=>b.faces-a.faces)
const key=leaves?'ivy':'masonry'
mkdirSync('.cache/qa',{recursive:true})
writeFileSync('.cache/qa/support-'+key+'.json',JSON.stringify(groups,null,2))
console.log(precision,faces.length,'triangles',groups.length,'components')
// Fallen boulders and a single broken pier stand alone in the lake. Test
// every disconnected component whose lower extent clears the water.
const loose=groups.slice(1).filter(g=>g.p[1]-g.size[1]/2>-8.96)
console.log(loose.length,'separate components entirely above the water')
if(process.argv.includes('--strict'))assert.deepEqual(loose,[])
console.log('Largest components relative to the centre of the court')
for(const o of groups.slice(0,16))console.log(o.faces,o.materials.join(','),o.p.join(' '),'extent',o.size.join(' '))

