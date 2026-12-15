import {Vector3} from 'three'
import {RETURN,BOARD_TIME} from '../core/layout.js'
import {TAU,clamp,bell,smooth,signs,Rig,Workshop,group} from './mesh.js'
import {palette,releasePalette} from './palette.js'
import {backbone,buildBody} from './spine.js'
import {legRig,buildLeg} from './legs.js'
import {wingRig,buildWing,membranes} from './wings.js'
import {saddle,girths} from './tack.js'
import {heir} from './heir.js'
import {createBreath} from './breath.js'
import {headRig} from './skull.js'

// Horizontal distance from the heir to the moving centre of the jaw.
// The camera is independent, so this works on both sides and in first person.
function jawGap(local,yaw){
  const x=local.x+2.51*Math.sin(.71*yaw),z=local.z+2.1+2.51*Math.cos(.71*yaw)
  const dx=Math.sin(1.08*yaw),dz=Math.cos(1.08*yaw)
  const along=clamp(-x*dx-z*dz,0,1.92)
  return Math.hypot(x+along*dx,z+along*dz)
}

function movement(){
  const state={t:0,flight:0,crouch:0,drop:0,bank:0,pitch:0,breath:0,beat:0,flap:0,brake:0,look:0,nod:0,exhale:0,step:0,stride:0}
  function advance(frame){
    const t=frame.time||0
    const dt=clamp(frame.dt??1/60,0,.1)
    const local=frame.mode==='title'?null:frame.localPlayer
    const flight=clamp(frame.flight||0)
    const u=frame.transition||0
    const mount=clamp(frame.mount??(frame.mounted?1:0))
    const reach=local?Math.hypot(local.x,local.z+3.3):50
    const remaining=frame.summon||0
    const call=smooth(2.93,3.72,remaining)*smooth(4.5,4.19,remaining)
    // A call gets a brief answer, then a quiet dip towards the ring.
    // At the priory Sable repeats that gesture without having to be asked.
    const reunion=frame.mode==='reunion'?frame.elapsed-RETURN.touchdown
      :frame.mode==='walk'&&frame.previous==='reunion'?frame.elapsed+RETURN.finish-RETURN.touchdown:-4
    const homecoming=smooth(-.35,.72,reunion)*smooth(7.14,4.1,reunion)
    state.greeting=smooth(-.03,.88,reunion)*smooth(3.48,2.04,reunion)*(1-mount)*(1-clamp(frame.walk||0))
    const welcome=Math.max(homecoming,smooth(.06,1.35,remaining)*smooth(3.99,2.35,remaining))
    const response=frame.mode==='intro'?smooth(.75,.98,u):1
    const attentive=Math.max(smooth(14+3.5*response,2.25,reach),call,welcome)*(1-flight)*(1-mount)
    // Looking through the tail would require a half turn. Ease off when
    // the heir passes directly behind, where atan2 switches from +π to −π.
    const blindSpot=local?smooth(-3.6,-.2,local.z)*smooth(1.94,.06,Math.abs(local.x)):0
    const playerAngle=local?clamp(Math.atan2(-local.x,-local.z-3.2),-1.04,1.04)*(1-blindSpot):0
    const idle=.14*Math.sin(.49*t)+.071*Math.sin(.79*t)
    let gaze=(playerAngle*attentive+idle)*(1-flight)
    // The head travels in an arc as the cervical joints turn. Aim again
    // from that moved position, particularly as the heir reaches the cheek.
    const meeting=frame.mode==='walk'?1:frame.mode==='intro'?smooth(.784,.965,u):0
    const watch=Math.max(homecoming,call,smooth(15.72,9.85,reach)*meeting,
      frame.mode==='reunion'?smooth(10.2,5.74,reach):0)*(1-flight)*(1-mount)
    if(watch&&local){
      const x=-local.x+.07*Math.sin(.94*t-.3),z=-local.z-2.1
      const neck=Math.min(2.52,.66*Math.hypot(x,z))
      // Find a stable yaw even when the moving jaw overtakes its target.
      // Near the throat, aim from part way down the neck to avoid a flip.
      let lo=-1.37,hi=1.37
      for(let i=0;i<10;i++){
        const mid=(lo+hi)*.5,arc=.71*mid
        const bearing=Math.atan2(x-neck*Math.sin(arc),z-neck*Math.cos(arc))
        if(bearing>mid*1.08+Math.sin(t*.59)*.043)lo=mid
        else hi=mid
      }
      const yaw=(lo+hi)*.5*(1-blindSpot)
      gaze+=(yaw+.16*idle-gaze)*watch
    }
    // When the heir walks level with his elbow, Sable follows with his
    // eyes. He keeps his chin forward and leaves the dismount lane clear.
    const behind=local&&frame.mode!=='intro'?smooth(-3.85,-.81,local.z):0
    gaze*=1-.794*behind
    const settle=frame.mode==='intro'?smooth(.69,.23,u):frame.mode==='title'?.40:0
    const near=Math.max(meeting*smooth(11.46,3.77,reach)*.912,smooth(6.9,2.65,reach)*.82)
    const greet=Math.max(near,welcome*(.71+.27*smooth(9.1,4.1,reach)))
    const dip=.06+.082*Math.sin(t*.52)+greet*(1-mount)+settle*.58-.12*call
    const hold=homecoming*(1-clamp(frame.walk||0))
    let nod=(dip+(.962+.039*Math.sin(t*.84)-dip)*hold)*(1-flight)*(1-.76*behind)
    const change=(gaze-state.look)*(1-Math.exp(-dt*(2.43+1.73*watch)))
    const limit=dt*1.49
    state.look+=frame.mode==='walk'&&limit>0?limit*Math.tanh(change/limit):change
    let lift=0
    if(frame.mode==='walk'&&local&&reach<8){
      const step=clamp(frame.walk||0),jump=clamp((frame.jump||0)*1.68)
      const gap=Math.min(jawGap(local,state.look),jawGap(local,gaze))
      lift=1-smooth(.9,2.08+.92*step+.68*jump,gap)
      const ceiling=.70-.10*step-.41*jump
      nod-=lift*Math.max(0,nod-ceiling)
    }
    state.nod+=(nod-state.nod)*(1-Math.exp(-dt*(2.03+1.26*hold+(nod<state.nod?6.44*lift:0))))
    state.attention=meeting*watch*(1-behind)*(1-homecoming)
    state.protect=lift
    state.face=local
    state.call=call*(.65+.35*bell(((frame.summon||0)-3.54)/.39))
    state.t=t
    state.dt=dt
    // Near touchdown the feet are taking the load. Shallow the low
    // recovery arc before the outside hand can sweep the landing stones.
    state.apron=frame.mode==='landing'?smooth(.58,.827,u)
      :frame.mode==='reunion'?smooth(.756,.90,u)
      :frame.mode==='settling'?1-smooth(0,.38,u):0
    // A late request gives less height for the turn than a full glide.
    // Reduce the descending half of that beat over the court and stairs.
    if(frame.mode==='landing'){
      const close=smooth(4.8,.84,frame.clearance??10)*smooth(.15,.51,u)*smooth(.962,.856,u)
      state.apron+=(1.74-state.apron)*close
    }
    state.flight=flight
    state.crouch=clamp(frame.crouch??0)
    state.drop=state.crouch*.88
    state.bank=frame.bank||0
    state.pitch=frame.pitch||0
    state.breath=Math.cos(TAU*(t%6.2)/6.2)
    state.exhale=smooth(0,.62,t%6.2)*smooth(2.39,.88,t%6.2)
    state.beat=TAU*(frame.beat||0)
    state.flap=clamp(frame.flap??0)
    state.brake=clamp(frame.brake??0)
    state.mount=mount
    state.stride=clamp(frame.stride??0)
    // Fold the wings independently of foot contact. Takeoff and landing
    // have a different sequence of joint targets at the same wingspan.
    state.gear=frame.mode==='takeoff'?smooth(1.27,2.35,frame.elapsed??u*6)
      :frame.mode==='landing'?1-smooth(.68,.916,u)
      :frame.mode==='settling'?0
      :frame.mode==='reunion'?1-smooth(.796,.968,u)
      :frame.mode==='flying'?1:smooth(.19,.89,flight)
    // Leave the web down until the rider has cleared the saddle and the
    // camera is behind. On mounting the folded wing settles a quarter
    // second after the rider does, even when launch is immediate.
    const closing=state.foldAt!=null&&(frame.mode==='perched'||frame.mode==='takeoff')
    if(!closing){
      state.climbSide=frame.localPlayer?.x>0?1:-1
      state.railOffset=clamp((frame.localPlayer?.z??-.33)+.33,-.14,.64)
    }
    if(frame.mode==='mounting'){
      state.foldAt=t+(1-u)*BOARD_TIME
      state.mounting=smooth(.132,.456,u)*(1-smooth(.877,1.086,u))
    }else if(closing){
      state.mounting=1-smooth(-.123*BOARD_TIME,.086*BOARD_TIME,t-state.foldAt)
      if(!state.mounting)state.foldAt=null
    }else{
      state.foldAt=null
      state.mounting=frame.mode==='dismounting'?smooth(0,.21,u)*(1-smooth(.68,1,u)):0
    }
    state.step+=state.stride*dt*(6.22+Math.min(17,frame.speed||0)*.22)
    return state
  }
  return {state,advance}
}
export function createDragon(ctx={}) {
  const materials=palette(ctx)
  const root=group('Sable')
  const rig=new Rig(root,'Sable armature')
  const body=backbone(rig)
  const legs=signs.flatMap(side=>[legRig(rig,side,false),legRig(rig,side,true)])
  const wings=signs.map(side=>wingRig(rig,side))
  // Camera blockers follow the head, spine and folded pinions. Bones in
  // this rig share a parent, so each centre needs only a single transform.
  const blockers=[]
  const zone=(bone,radius,x=0,y=0,z=0)=>blockers.push({bone,radius,offset:new Vector3(x,y,z),p:new Vector3()})
  zone(body.skull,.73,0,.09,-.3);zone(body.skull,.58,0,.05,-1.08)
  zone(body.skull,.453,0,-.047,-1.71)
  for(const [i,r] of [[1,.55],[3,.61],[6,.68],[8,.83],[10,1.01],[12,1.25],[14,1.21],
    [16,1.16],[18,1.05],[20,.82],[22,.66],[24,.59],[26,.44],[28,.365],[30,.3]])zone(body.bones[i],r)
  for(const {bones} of legs){
    zone(bones[2],.614)
    zone(bones[4],.428)
    zone(bones[6],.397)
  }
  for(const {fingersRig,arm} of wings){
    zone(arm[3],.46)
    for(const row of [0,2,4])for(let i=1;i<=8;i++)zone(fingersRig[row][i],.457)
  }
  const motion=movement()
  function articulate(f){
    body.pose(f)
    for(const leg of legs)leg.pose(f)
    for(const wing of wings)wing.pose(f)
  }
  articulate({...motion.state,flight:1})
  rig.bind()
  const geom=new Workshop(root,materials,rig)
  buildBody(geom,body)
  girths(geom,body.bones)
  for(const leg of legs)buildLeg(geom,leg)
  for(const wing of wings)buildWing(geom,wing)
  geom.finish()
  const webs=wings.map(w=>membranes(root,materials,w))
  const skull=headRig(body.skull,materials)
  const breath=createBreath(root,body.skull,skull.nostrils)
  const head=group('Sable gaze target',skull.skull)
  head.position.set(0,.10,-.715)
  const seat=body.seat
  saddle(seat,materials)
  const rider=group('Orrel heir')
  const actor=heir(rider,seat,materials,wings)
  function update(frame){
    const f=motion.advance(frame)
    if(root.visible){
      articulate(f)
      skull.pose(f)
      breath.pose(f)
      for(const web of webs)web.update(f)
      if((frame.mode==='walk'||frame.mode==='dismounting')&&!f.flight){
        root.updateWorldMatrix(true,false)
        for(const b of blockers)b.p.copy(b.offset).applyQuaternion(b.bone.quaternion)
          .add(b.bone.position).applyMatrix4(root.matrixWorld)
      }
    }
    materials.seal.visible=!!frame.restored
    if(rider.visible)actor.pose(f,frame)
  }
  update({time:0,dt:0})
  function dispose(){
    for(const o of [root,rider]){
      o.traverse(m=>m.geometry?.dispose())
      o.removeFromParent()
    }
    breath.dispose()
    rig.skeleton.dispose()
    actor.rig.skeleton.dispose()
    releasePalette(materials)
  }
  return {root,rider,head,blockers,eye:root.getObjectByName('Eye L'),seat,update,dispose,dragonFeet:legs.map(leg=>leg.paw),heirFeet:actor.feet}
}
