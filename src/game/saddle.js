import {CatmullRomCurve3,Vector3} from 'three'
import {clamp,smooth,angular,atan2,hypot,min,max} from '../core/math.js'

// The rider has to go round a shoulder or hip, even if E is pressed
// head on. Keep the first stride lateral when the nose is straight ahead.
export function saddlePath(g){
  const a=g.startPos,b=g.endPos,d=g.dragon
  const side=g.seatSide,z=a.z-d.z,x=Math.abs(a.x),span=Math.abs(z)
  const point=(x,z)=>new Vector3(side*x,g.pad.y,d.z+z)
  const sites=[a]
  if(span>2.74){
    const step=span>5.17&&x<.98?0:Math.min(.48,(span-2.74)*.78)
    sites.push(point(max(3.22,x-.37),z-Math.sign(z)*step))
    sites.push(point(3.21,Math.sign(z)*1.49))
  }else if(span>1.74&&x<2.98)sites.push(point(2.93,z*.52))
  sites.push(b)
  const path=new CatmullRomCurve3(sites,false,'centripetal')
  path.arcLengthDivisions=768
  // A nearly stationary rider can be directly underneath the step.
  const length=path.getLength()
  const duration=max(length/(.83*6.58),min(1.336,.35+.208*length))
  return {path,length,duration,extra:max(0,duration-1.336),lead:.29*(1-smooth(.09,3,length))}
}

// Constant speed between acceleration and braking. Carry the walk cycle
// over from free movement so the step sounds stay with the boots.
function stride(t){
  const end=1-t
  return (t<.14?t*t/.28:end<.2?.83-end*end/.4:t-.07)/.83
}
export function board(g,dt,u){
  const {path,duration,length,lead}=g.boarding
  const before=g.player,x=before.x,z=before.z
  const t=clamp((g.elapsed-lead)/duration)
  if(t===1)g.player.copy(g.endPos)
  else if(length>.001)path.getPointAt(stride(t),g.player)
  const dx=g.player.x-x,dz=g.player.z-z,step=hypot(dx,dz)
  const yaw=atan2(g.seatSide,0)
  g.run=length/duration>3.11&&t<1
  g.walk=clamp(step/(dt*(g.run?4.51:3.58)))
  g.gait+=step/(g.run?2.45:1.94)
  if(step>.001&&t<.85)g.actorYaw=angular(g.actorYaw,atan2(-dx,-dz),13,dt)
  g.actorYaw=angular(g.actorYaw,yaw,16*smooth(.69,.95,t),dt)
  g.crouch=smooth(.04,.349,u)*(1-smooth(.735,1,u))
  g.mount=smooth(.425,.852,u)
}

