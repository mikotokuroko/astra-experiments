// Bake the continuous runtime rig to a self-contained glTF for editing.
import * as T from 'three'
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createDragon} from '../src/dragon/index.js'
import {duration,chapters,cue,direct} from './sable-sequence.mjs'

const fps=24
const hero=createDragon()
const assembly=new T.Scene()
assembly.name='The Ninth Bell • Sable and Orrel'
assembly.add(hero.root,hero.rider)
assembly.userData={chapters,fps,duration}
const detached=[],channels=[],wings=[],lids=[],surfaces=new Set()
assembly.traverse(node=>{
  if(node.userData.runtimeOnly){detached.push(node);return}
  if(node.isMesh){
    surfaces.add(node.material)
    // Runtime directional relief is reconstructed from packed coordinates.
    node.geometry.deleteAttribute('growth')
    node.geometry.deleteAttribute('inset')
    const c=node.geometry.attributes.color
    const tint=node.material.color
    if(c)for(let i=0;i<c.count;i++)c.setXYZ(i,Math.min(1,tint.r*c.getX(i)),Math.min(1,tint.g*c.getY(i)),Math.min(1,tint.b*c.getZ(i)))
    const uv=node.geometry.attributes.uv
    if(uv)for(let i=0;i<uv.count;i++)uv.setY(i,1-uv.getY(i))
    if(node.parent.name==='Upper lid')lids.push({node,data:[]})
    if(node.material.userData.sableSurface==='patagium')wings.push({node,states:[]})
  }else if(!node.isScene){
    for(const key of ['position','quaternion','scale'])channels.push({node,key,data:[]})
  }
})
for(const node of detached)node.removeFromParent()
for(const surface of surfaces){
  surface.color.setScalar(1)
  surface.roughness=Math.min(1,surface.roughness)
}
const times=[],silks=[],tracks=[]
for(let i=0;i<=duration*fps;i++){
  const t=i/fps
  times.push(t)
  const f=cue(t,1/fps)
  direct(hero,f)
  for(const {node,data} of lids)data.push(...node.morphTargetInfluences)
  for(const {node,key,data} of channels){
    const v=node[key]
    if(key==='quaternion'){
      const j=data.length
      const negate=j&&(v.x*data[j-4]+v.y*data[j-3]+v.z*data[j-2]+v.w*data[j-1]<0)
      if(negate)data.push(-v.x,-v.y,-v.z,-v.w)
      else data.push(v.x,v.y,v.z,v.w)
    }else if(key==='scale')data.push(v.x,Math.max(.0002,v.y),v.z)
    else data.push(v.x,v.y,v.z)
  }
  // The taut sail needs dense sampling during a power stroke. Glides and
  // the quiet intervals can use a longer distance between shape keys.
  const interval=f.mode==='walk'?12:f.flap>.89?1:f.mode==='flying'&&f.flap<.08?4:2
  if(i%interval===0||i===duration*fps){
    silks.push(t)
    for(const {node,states} of wings){
      if(!states.length)node.userData.studyNormals=node.geometry.attributes.normal.clone()
      const p=node.geometry.attributes.position.clone()
      p.name='Sail F'+String(i).padStart(3,'0')
      states.push(p)
    }
  }
}
// Restore the first frame so applications with no active transport
// present the resting pose. Animation also includes every moving bone.
for(const {node,key,data} of channels){
  node[key].fromArray(data)
  const n=key==='quaternion'?4:3
  if(data.some((x,i)=>!Number.isFinite(x)))throw Error('Bad track '+node.name+'.'+key)
  if(!data.some((x,i)=>Math.abs(x-data[i%n])>1e-6))continue
  const Type=n===4?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack
  tracks.push(new Type(node.uuid+'.'+key,times,data).optimize())
}
for(const {node,data} of lids){
  node.morphTargetInfluences.fill(0)
  tracks.push(new T.NumberKeyframeTrack(node.uuid+'.morphTargetInfluences',times,data).optimize())
}
for(const {node,states} of wings){
  const g=node.geometry
  g.attributes.position.copyArray(states[0].array)
  g.attributes.normal=node.userData.studyNormals
  delete node.userData.studyNormals
  g.morphTargetsRelative=false
  g.morphAttributes.position=states.slice(1)
  node.updateMorphTargets()
  const n=states.length-1
  const values=new Float32Array(states.length*n)
  for(let i=1;i<states.length;i++)values[i*n+i-1]=1
  tracks.push(new T.NumberKeyframeTrack(node.uuid+'.morphTargetInfluences',silks,values))
}
const reel=new T.AnimationClip('The Ninth Bell • First flight',duration,tracks)
assembly.updateMatrixWorld(true)
if(!globalThis.FileReader){
  globalThis.FileReader=class {
    readAsArrayBuffer(blob){
      blob.arrayBuffer().then(data=>{this.result=data;this.onloadend?.()})
    }
  }
}
const raw=Buffer.from(await new GLTFExporter().parseAsync(assembly,{
  binary:true,trs:true,onlyVisible:false,animations:[reel]
}))
const jsonLength=raw.readUInt32LE(12)
const doc=JSON.parse(raw.toString('utf8',20,20+jsonLength))
const chunks=[raw.subarray(28+jsonLength)]
let offset=chunks[0].length
// Each finish in the game shares one skeleton. Keep the armature's
// actual common ancestor for the independently solved sibling bones.
const armatures=[],skinMap=[]
for(const skin of doc.skins){
  let index=armatures.findIndex(a=>a.joints.join(',')===skin.joints.join(','))
  if(index===-1){
    skin.skeleton=doc.nodes.findIndex(n=>n.children?.includes(skin.joints[0]))
    if(skin.skeleton<0)throw Error('Missing armature')
    skin.name=doc.nodes[skin.skeleton].name
    index=armatures.push(skin)-1
  }
  skinMap.push(index)
}
doc.skins=armatures
for(const node of doc.nodes)if(node.skin!==undefined)node.skin=skinMap[node.skin]
// JPEGs are embedded directly to avoid DOM/canvas dependencies in Node.
doc.samplers=[{magFilter:9729,minFilter:9987,wrapS:10497,wrapT:10497}]
doc.textures=[]
doc.images=[]
const textureCache=new Map()
function texture(name){
  if(!textureCache.has(name)){
    const bytes=readFileSync('public/assets/textures/sable-'+name+'.jpg')
    const pad=Buffer.alloc((4-bytes.length%4)%4)
    const bufferView=doc.bufferViews.push({buffer:0,byteOffset:offset,byteLength:bytes.length})-1
    chunks.push(bytes,pad)
    offset+=bytes.length+pad.length
    const source=doc.images.push({name:'Sable '+name,bufferView,mimeType:'image/jpeg'})-1
    textureCache.set(name,doc.textures.push({name,sampler:0,source})-1)
  }
  return textureCache.get(name)
}
for(const material of doc.materials){
  const tile=material.extras?.sableSurface
  if(!tile)continue
  const source=[...surfaces].find(m=>m.name===material.name)
  material.pbrMetallicRoughness.baseColorTexture={index:texture(tile)}
  material.pbrMetallicRoughness.metallicRoughnessTexture={index:texture(tile+'-r')}
  material.normalTexture={index:texture(tile+'-n'),scale:source.normalScale.x}
}
doc.buffers[0].byteLength=offset
doc.asset.generator='The Ninth Bell • Sable rig + Three.js glTF exporter'
const json=Buffer.from(JSON.stringify(doc))
const spaces=Buffer.alloc((4-json.length%4)%4,32)
const length=json.length+spaces.length
function word(n){const b=Buffer.alloc(4);b.writeUInt32LE(n);return b}
const glb=Buffer.concat([Buffer.from('glTF'),word(2),word(28+length+offset),word(length),Buffer.from('JSON'),json,spaces,word(offset),Buffer.from('BIN\0'),...chunks])
mkdirSync('blender/exports',{recursive:true})
writeFileSync('blender/exports/sable.glb',glb)
console.log('sable.glb',glb.length,'bytes',doc.meshes.length,'meshes',doc.skins.map(a=>a.joints.length),'joints',silks.length-1,'sail keys',doc.animations[0].channels.length,'channels',doc.images.length,'images')
hero.dispose()
