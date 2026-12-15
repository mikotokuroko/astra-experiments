// Run: node tools/wing-clearance.mjs
// Optional --dense samples 60 Hz instead of 30. --trace reports closest
// vertices, obstacle names, times within the phase and contact coordinates.
// --quay instead places the body in deliberately low, late entry poses.
// Only fly the approaches actually accepted by the game.
//
// Journey runs at 120 Hz. Start a new game, mount at the prompt, engage G
// after each launch and request landing when the guide yields. Replay with
// left or right bank before F, then with F at 304 and 275 m, and with F
// late in the glide (30 and 58 m at the priory, 95 and 112 m at home).
// The higher home approach stops offering F near 90 m. Test distances
// are along the valley, relative to the centre of the landing apron.
// The low run flies below each terrace before requesting assistance. The
// approach heading can vary. The direction of the final turn is scripted.
// Movement and story transitions run without coordinate edits. Check exact
// simulation poses, without render interpolation. Contacts between samples
// or in unrelated manual routes are outside the scope of this test.
//
// Compare both live membrane meshes and skinned Ala surfaces (including the
// hooks) with detailed opaque architecture, ornament, cliff, rock and terrain
// triangles. Static scene coordinates omit shader animation, optional GLB
// props, distant LOD changes, transparent surfaces and individual trees.
// Coplanar touches and wholly buried faces without a surface crossing are
// not counted by the segment test. Flight boxes and ground height probes
// are independent checks and may extend beyond the rendered stone.
//
// All distances in metres. "web" and "pad" are vertical gaps to nominal
// apron level for the membrane and all wing vertices, respectively. "clear"
// is a conservative lower bound to indexed scenery, including ornaments.
// "water" uses the worst possible crest from the two amplitudes in lake.js.
// "surface" samples membrane height over the flight map including trees.
// "air" counts vertex samples in avoidance boxes, "depth" the maximum inset.
// "hits" counts crossing triangle pairs, possibly several per single graze.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group,Vector3,Box3,Matrix4,Triangle,Ray} from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {world,setup,input,step,until} from '../tests/world.mjs'
import {HOME,PRIORY,TICK,ALIGHT_TIME} from '../src/core/layout.js'
import {createDragon} from '../src/dragon/index.js'
import {readBands} from '../src/world/terrain/walls.js'
import {buildEscarpments} from '../src/world/terrain/stone.js'
import {resolveForest} from '../src/world/terrain/canopy.js'

const read=path=>{
  const data=readFileSync(new URL('../public/assets/'+path,import.meta.url))
  return data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength)
}
const field=world.terrain,crags=new Group()
field.scans=(await new GLTFLoader().parseAsync(read('models/scans/crags.glb'),'')).scene
field.bands=readBands(read('textures/terrain/ledges.bin'))
const stone=buildEscarpments({materials:{rock:{},moss:{}}},field,crags)
world.terrain=resolveForest(field,stone.surface,stone.anchor)
const hero=createDragon(), web=hero.root.children.filter(m=>m.name.startsWith('Hand and arm membrane'))
assert.equal(web.length,2)

const hz=process.argv.includes('--dense')?60:30
const stride=Math.round(1/TICK/hz)
const frames=[],corridor=new Map()
const poseFields='time elapsed transition mode previous site beat bank pitch yaw mount mounted crouch stride flap flight brake speed clearance actorYaw restored walk gait summon'.split(' ')
const v=(...xyz)=>new Vector3(...xyz),fmt=n=>+n.toFixed(4)
const axis=x=>Math.max(-1,Math.min(1,x))
function sample(phase,g) {
  const f={label:phase,dt:stride*TICK,dragon:g.dragon.clone(),player:g.player.clone(),localPlayer:g.localPlayer.clone()}
  for(const key of poseFields)f[key]=g[key]
  frames.push(f)
  // Index the scenery along the measured route. Its bins are checked
  // against every transformed wing vertex during replay.
  const k=Math.floor(f.dragon.z/24)
  if(!corridor.has(k))corridor.set(k,new Box3())
  corridor.get(k).expandByPoint(f.dragon)
}
function journey(turn=0,ranges=null,low=false) {
  const g=setup(),forward={z:1},steer={...input,bank:turn}
  const suffix=turn<0?' left':turn>0?' right':''
  function walkTo(id,keys=forward){until(g,()=>g.focus===id,21,keys);g.interact()}
  function play(leg,mode,limit=20) {
    assert.equal(g.mode,mode)
    let i=0,held=0
    const dest=g.destination.id,range=ranges?.[dest]
    const approach=mode==='landing'||mode==='settling'
    const label=leg+(low?' low':approach&&ranges?' '+ranges[mode==='settling'?g.site:dest]+'m':suffix)
    while(g.mode===mode) {
      assert.ok(i<limit/TICK,'Timeout in '+leg)
      const flying=mode==='flying',bridge=flying&&Math.abs(g.dragon.z)<20
      if(i++%stride===0&&(!(turn||ranges)||approach)){
        sample(bridge?leg+' / bridge':label,g)
      }
      const bank=flying&&turn&&Math.abs(g.dragon.z-g.destination.dragonZ)<222
      if(bank)held++
      // Deliberately dive after the bridge to enter below the platform.
      // The 220 m castle only accepts approaches well above the river.
      const p=g.dragon,home=dest==='home'
      if(low&&flying&&(home?p.z>250:p.z<0)){
        const target=g.destination.dragonZ
        let delta=Math.atan2(p.x,p.z-target)-g.yaw
        delta=Math.atan2(Math.sin(delta),Math.cos(delta))
        steer.bank=axis(delta*3-g.yawRate*1.44)
        steer.throttle=axis(((home?29:11)-g.throttle)*1.9)
        steer.climb=home?axis((HOME.y-6-g.dragon.y)/60-g.vy*.008):-1
        g.step(TICK,steer)
      }else g.step(TICK,bank?steer:input)
      if(!flying)continue
      const ready=range?Math.abs(g.dragon.z-g.destination.dragonZ)<=range:turn?held>=.6/TICK:!g.guided
      if(ready){
        if(low){
          assert.ok(p.y<g.destination.y,'Low entry was above the deck')
          console.log(dest+' low request',{agl:fmt(p.y-g.ground(p.x,p.z)),below:fmt(g.destination.y-p.y),range:fmt(Math.abs(p.z-g.destination.dragonZ))})
        }
        if(turn)assert.ok(g.bank*turn>.5,'Banked entry was not reached')
        assert.equal(g.canLand,g.destination)
        g.callOrLand()
      }
    }
    return i*TICK
  }
  function cross(from,to) {
    walkTo('sable');play(from+' mount','mounting')
    g.jumpOrLaunch();play(from+' launch','takeoff')
    g.toggleGuideFlight();play('to '+to,'flying',low?96:43)
    play(to+' landing','landing')
    const settling=play(to+' settle','settling')
    step(g,2.2-settling)
    assert.equal(g.site,to)
  }
  // Retain the timings of the story test, including the incorrect seal
  // attempt, as approach speed and stroke phase depend on elapsed time.
  g.enter();step(g,18.15)
  cross('home','priory')
  g.interact()
  const dismount=play('priory dismount','dismounting')
  step(g,ALIGHT_TIME+.1-dismount)
  walkTo('lift');until(g,()=>g.mode==='walk')
  walkTo('seal');step(g,.4);g.turnRing(1);g.interact();step(g,.6);g.interact()
  g.escape();step(g,.3);step(g,2,forward);g.interact();step(g,.4)
  g.turnRing(-2);g.chooseRing(1);g.turnRing(2);g.chooseRing(2);g.turnRing(-4)
  step(g,.48);g.interact();until(g,()=>g.mode==='walk')
  walkTo('tree');until(g,()=>g.mode==='walk',13)
  walkTo('lift',{z:-1});until(g,()=>g.mode==='reunion')
  play('reunion','reunion')
  assert.equal(g.story,5)
  cross('priory','home')
  assert.equal(g.mode,'ending')
  until(g,()=>g.finished,16)
  assert.ok(g.progress.visited.includes('bridge'))
}
const quay=process.argv.includes('--quay')
let refused=0,accepted=0
if(quay){
  const run=(dist,height,x=0,bank=0,heading=0,beat=.655)=>{
    const g=setup({site:'home',stage:0,intro:true})
    g.enter(true);g.go('flying');g.mount=g.flight=1
    g.dragon.set(x,height,PRIORY.dragonZ+dist)
    g.player.copy(g.dragon)
    g.yaw=Math.atan2(x,dist)+heading;g.speed=34;g.beat=beat;g.flap=.87;g.bank=bank
    g.clearance=g.dragon.y-g.ground(g.dragon.x,g.dragon.z)
    if(g.canLand!==PRIORY){refused++;return}
    accepted++
    const name=[dist,height,x,bank,heading,beat].join(' ')
    g.callOrLand()
    for(let i=0;g.mode==='landing';i++){
      if(i%stride===0)sample(name,g)
      g.step(TICK,input)
    }
  }
  for(const dist of [28,31,34,36,38,41,44,47,51,58]){
    for(const y of [4.3,6.8,9.4,12.5])run(dist,y)
  }
  for(const s of [-1,1]){
    for(const dist of [28,35,41,48])for(const h of [-.96,.83])for(const x of [7,22]){
      run(dist,12.9,x*s,.39*s,h*s,.323)
    }
  }
  console.log({accepted,refused})
}else{
  for(const bank of [0,-1,1])journey(bank)
  journey(0,{priory:58,home:139},true)
  for(const [priory,home] of [[304,304],[275,275],[58,112],[30,95]])journey(0,{priory,home})
}
// Leave enough extra room to measure the bridge soffit and the launch arch.
for(const [i,box] of corridor)box.expandByScalar(Math.abs(i)<3?55:Math.abs(i)>22?23:14)

// Index the detailed static triangles into the swept path bins. A face
// may belong to more than one bin. Neither the centreline nor the authored
// avoidance boxes determine which triangles constitute a contact.
const bins=[...corridor.values()]
const inventory={},solids=[]
const tempBox=new Box3(),tri=new Triangle()
function put(a,b,c,name,source,targets) {
  tempBox.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c)
  for(const bin of targets)if(bin.intersectsBox(tempBox)){
    solids.push({tri:new Triangle(a.clone(),b.clone(),c.clone()),box:tempBox.clone(),source,name})
    inventory[source]=(inventory[source]||0)+1
    break
  }
}
function collect(root,source){
  root.updateMatrixWorld(true)
  root.traverseVisible(m=>{
    if(!m.isMesh||m.material.transparent||m.material.alphaTest>0||m.isSkinnedMesh)return
    const g=m.geometry,p=g.attributes.position,index=g.index?.array
    if(!g.boundingBox)g.computeBoundingBox()
    const matrix=new Matrix4()
    for(let i=0;i<(m.isInstancedMesh?m.count:1);i++){
      if(m.isInstancedMesh){m.getMatrixAt(i,matrix);matrix.premultiply(m.matrixWorld)}
      else matrix.copy(m.matrixWorld)
      tempBox.copy(g.boundingBox).applyMatrix4(matrix)
      const nearby=bins.filter(b=>b.intersectsBox(tempBox))
      if(!nearby.length)continue
      const n=index?.length??p.count
      for(let k=0;k<n;k+=3){
        tri.a.fromBufferAttribute(p,index?index[k]:k).applyMatrix4(matrix)
        tri.b.fromBufferAttribute(p,index?index[k+1]:k+1).applyMatrix4(matrix)
        tri.c.fromBufferAttribute(p,index?index[k+2]:k+2).applyMatrix4(matrix)
        put(tri.a,tri.b,tri.c,m.name||m.material.name,source,nearby)
      }
    }
  })
}
for(const area of ['home','priory','bridge'])collect(world[area].root,area)
collect(crags,'rocks')
for(const area of quay?['priory']:['home','priory','bridge','rocks'])assert.ok(inventory[area]>0,'No '+area+' geometry in the test corridor')
// Full-density triangles as in terrain/ranges.js, spanning both halves of
// every grid cell in a route bin. No bilinear smoothing across the diagonal.
const grid=field.fields[0],seen=new Set()
for(const bin of bins){
  const {min,max}=bin,{step:s,extent:e,n,values:h}=grid
  const cells=x=>(x+e)/s
  for(let j=Math.floor(cells(min.z));j<=cells(max.z);j++)for(let i=Math.floor(cells(min.x));i<=cells(max.x);i++){
    const x=i*s-e,z=j*s-e,k=j*n+i
    if(seen.has(k))continue
    seen.add(k)
    const a=v(x,h[k],z),b=v(x+s,h[k+1],z),c=v(x,h[k+n],z+s),d=v(x+s,h[k+n+1],z+s)
    put(a,c,b,'Ground','terrain',bins);put(b,c,d,'Ground','terrain',bins)
  }
}

// Keep surface coordinates indexed by the original source vertex so
// reported contacts can be reproduced in the model or a frame capture.
const parts=[]
// Cache the rest points in each bone's coordinates once. This is the
// attached two-influence case of SkinnedMesh.applyBoneTransform. Check
// every accelerated correspondence against Three on the first pose.
const other=v(),reference=v()
function skinPoint(m,j){
  const {position,skinIndex,skinWeight}=m.geometry.attributes
  assert.equal(m.bindMode,'attached')
  assert.equal(skinWeight.getZ(j)+skinWeight.getW(j),0)
  const influences=[]
  for(let k=0;k<2;k++){
    const weight=skinWeight.getComponent(j,k)
    if(!weight)continue
    const slot=skinIndex.getComponent(j,k)
    const local=v().fromBufferAttribute(position,j).applyMatrix4(m.bindMatrix).applyMatrix4(m.skeleton.boneInverses[slot])
    influences.push({local,weight,matrix:m.skeleton.bones[slot].matrixWorld})
  }
  return influences
}
let firstPose=true
function updatePoint(part,id){
  const {m,position,node,membrane,rest}=part
  const p=node[id]
  if(membrane)return p.fromBufferAttribute(position,id).applyMatrix4(m.matrixWorld)
  p.set(0,0,0)
  for(const {local,matrix,weight} of rest[id])p.addScaledVector(other.copy(local).applyMatrix4(matrix),weight)
  if(firstPose){
    m.applyBoneTransform(id,reference.fromBufferAttribute(position,id)).applyMatrix4(m.matrixWorld)
    assert.ok(p.distanceToSquared(reference)<1e-14)
  }
  return p
}
hero.root.traverse(m=>{
  const membrane=web.includes(m)
  if(!membrane&&!m.isSkinnedMesh)return
  const {position,skinIndex}=m.geometry.attributes
  const index=m.geometry.index.array
  for(const side of ['L','R']){
    if(membrane&&!m.name.endsWith(side))continue
    const node=[],ids=[],faces=[],rest=[]
    for(let j=0;j<position.count;j++){
      const bone=membrane?null:m.skeleton.bones[skinIndex.getX(j)]
      if(bone&&!bone.name.startsWith('Ala.'+side+'.'))continue
      ids.push(j)
      node[j]=v()
      if(!membrane)rest[j]=skinPoint(m,j)
    }
    if(!ids.length)continue
    for(let i=0;i<index.length;i+=3){
      const a=index[i],b=index[i+1],c=index[i+2]
      if(!node[a]&&!node[b]&&!node[c])continue
      assert.ok(node[a]&&node[b]&&node[c],'Mixed limb triangle')
      faces.push(a,b,c)
    }
    parts.push({m,position,rest,node,ids,faces,side,membrane})
  }
})

// Split along the longest axis. A disjoint box rejects a whole
// subtree, but a box overlap on its own is never reported as a strike.
function tree(items){
  const box=new Box3()
  for(const item of items)box.union(item.box)
  if(items.length<=10)return {box,items}
  const extent=box.getSize(v()),axis=extent.x>extent.y&&extent.x>extent.z?'x':extent.y>extent.z?'y':'z'
  items.sort((a,b)=>a.box.min[axis]+a.box.max[axis]-b.box.min[axis]-b.box.max[axis])
  const mid=items.length>>1
  return {box,left:tree(items.slice(0,mid)),right:tree(items.slice(mid))}
}
const environment=tree(solids)
const ray=new Ray(),touch=v()
function cuts(p,q,t){
  ray.origin.copy(p)
  ray.direction.subVectors(q,p)
  // intersectTriangle is homogeneous in the direction. Clamp a forward
  // ray hit to the length of this specific segment.
  return !!ray.intersectTriangle(t.a,t.b,t.c,false,touch)&&touch.distanceToSquared(p)<=ray.direction.lengthSq()+1e-12
}
function pierces(a,b,c,t){
  return cuts(a,b,t)||cuts(b,c,t)||cuts(c,a,t)
}

// A conservative Euclidean lower bound. Each moving part is enclosed
// by its box, each scene triangle by its own box. Geometry outside this
// bin cannot be closer than the distance to the bin's nearest boundary.
function gap(a,b){
  const x=Math.max(0,a.min.x-b.max.x,b.min.x-a.max.x)
  const y=Math.max(0,a.min.y-b.max.y,b.min.y-a.max.y)
  const z=Math.max(0,a.min.z-b.max.z,b.min.z-a.max.z)
  return x*x+y*y+z*z
}
function inspect(node,box,part,r,hit){
  if(gap(node.box,box)>r.bound)return
  if(!node.items){
    inspect(node.left,box,part,r,hit)
    inspect(node.right,box,part,r,hit)
    return
  }
  for(const item of node.items){
    const d=gap(item.box,box)
    if(d>r.bound)continue
    if(d>=1){
      r.bound=d;r.neighbour=item.name
      continue
    }
    // Within one metre refine the lower bound with the moving triangle
    // boxes, then test crossings in both directions for overlapping pairs.
    const {faces,node:points}=part
    for(let j=0;j<faces.length;j+=3){
      const a=points[faces[j]],b=points[faces[j+1]],c=points[faces[j+2]]
      tempBox.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c)
      const dist=gap(item.box,tempBox)
      if(dist<r.bound){
        r.bound=dist
        r.neighbour=[item.name,fmt(r.elapsed),part.side,part.m.name,faces[j],xyz(a),xyz(item.box.max)]
      }
      if(dist===0){
        const t=item.tri
        if(pierces(a,b,c,t)||pierces(t.a,t.b,t.c,tri.set(a,b,c)))hit(item,faces[j])
      }
    }
  }
}

const reports=new Map(),box=new Box3()
const air=['home','priory','bridge'].flatMap(name=>world[name].air.map(([a,b,c,d,e,h])=>new Box3(v(a,e,c),v(b,h,d))))
const xyz=p=>p.toArray().map(fmt)
const nWeb=web.reduce((sum,m)=>sum+m.geometry.attributes.position.count,0)
const nAll=parts.reduce((sum,part)=>sum+part.ids.length,0)
function measure(f) {
  const {label:phase,dragon}=f,pad=dragon.z>0?HOME:PRIORY
  if(!reports.has(phase))reports.set(phase,{frames:0,web:Infinity,pad:Infinity,wave:Infinity,surface:Infinity,bound:Infinity,boxes:0,deep:0,hits:0,contacts:new Map()})
  const r=reports.get(phase)
  r.frames++;r.elapsed=f.elapsed
  const bin=corridor.get(Math.floor(dragon.z/24))
  hero.root.position.copy(dragon);hero.root.rotation.set(f.pitch,f.yaw,f.bank,'YXZ')
  hero.rider.position.copy(f.player);hero.rider.rotation.set(0,f.actorYaw,0)
  hero.update(f)
  hero.root.updateMatrixWorld(true)
  const nearBoxes=air.filter(b=>b.intersectsBox(bin))
  for(const part of parts){
    box.makeEmpty()
    const {m,side,ids,membrane}=part
    for(const id of ids){
      const p=updatePoint(part,id)
      box.expandByPoint(p)
      if(membrane)r.surface=Math.min(r.surface,p.y-world.terrain.surface(p.x,p.z))
      // Shared landing lane, ending at the front row of stone at each site.
      const forward=(p.z-pad.dragonZ)*pad.dir
      if(Math.abs(p.x)<14&&forward>=-17&&forward<=(pad===HOME?18.92:18)){
        const gap=p.y-pad.y
        if(membrane)r.web=Math.min(r.web,gap)
        if(gap<r.pad){
          r.pad=gap;r.closest=[side,m.name,id,fmt(f.elapsed),fmt(f.transition),fmt(f.beat),xyz(p)]
        }
      }
    }
    for(const b of nearBoxes){
      if(!b.intersectsBox(box))continue
      const {min,max}=b
      for(const id of ids){
        const p=part.node[id]
        if(!b.containsPoint(p))continue
        r.boxes++
        const depth=Math.min(p.x-min.x,max.x-p.x,p.y-min.y,max.y-p.y,p.z-min.z,max.z-p.z)
        if(depth>r.deep){
          r.deep=depth
          r.volume={time:fmt(f.elapsed),pos:xyz(p),body:xyz(f.dragon),corner:xyz(max)}
        }
      }
    }
    if(!bin.containsBox(box))throw Error('Wing left the broad phase')
    const edge=Math.min(box.min.x-bin.min.x,box.min.y-bin.min.y,box.min.z-bin.min.z,
      bin.max.x-box.max.x,bin.max.y-box.max.y,bin.max.z-box.max.z)
    if(edge*edge<r.bound){r.bound=edge*edge;r.neighbour='bin boundary'}
    r.wave=Math.min(r.wave,box.min.y-.096)
    inspect(environment,box,part,r,(item,id)=>{
      r.hits++
      const key=side+' '+m.name+' -> '+item.source+' / '+item.name
      let contact=r.contacts.get(key)
      if(!contact){
        contact={first:fmt(f.elapsed),at:xyz(touch),id,samples:0}
        r.contacts.set(key,contact)
      }
      contact.last=fmt(f.elapsed);contact.samples++
    })
  }
  firstPose=false
}
assert.ok(nWeb>0&&nAll>nWeb,'Missing wing meshes')
console.log({hz,frames:frames.length,nWeb,nAll,inventory})
for(const f of frames)measure(f)
const table={}
let hits=0
for(const [phase,r] of reports){
  hits+=r.hits
  const value=n=>Number.isFinite(n)?fmt(n):'-'
  table[phase]={frames:r.frames,web:value(r.web),pad:value(r.pad),clear:Math.floor(Math.sqrt(r.bound)*1e3)/1e3,water:value(r.wave),surface:value(r.surface),air:r.boxes,depth:fmt(r.deep),hits:r.hits}
  if(r.contacts.size||process.argv.includes('--trace'))console.log(phase,JSON.stringify({near:r.neighbour,low:r.closest,volume:r.volume,contacts:[...r.contacts]}))
}
console.table(table)
if(quay){
  assert.equal(accepted+refused,72)
  assert.ok(accepted>=32&&reports.size===accepted)
}
else for(const id of ['home','priory']){
  assert.ok(reports.has('to '+id+' / bridge'),'Missed bridge')
  const times=id==='home'?[' 95m',' 112m']:[' 30m',' 58m']
  for(const variant of ['',' left',' right',' low',' 275m',' 304m',...times]){
    assert.ok(Number.isFinite(reports.get(id+' landing'+variant)?.pad),'Did not measure the landing apron')
  }
}
hero.dispose()
assert.equal(hits,0,'A wing crossed rendered stone or an ornament')
for(const [name,r] of reports){
  assert.ok(r.wave>0,name+' reached the water envelope')
  assert.ok(r.pad>0,name+' was below deck')
}

