import {Vector3,CatmullRomCurve3} from 'three'
import {HOME,PRIORY,WORLD_RADIUS} from '../core/layout.js'
import {PI,TAU,cos,sin,abs,hypot,min,max,atan2,clamp,smooth,damp,mix,angle,yawTo,within,track,angular,heading} from '../core/math.js'

// Time, distance down the runway, height relative to the pad, speed, pitch,
// wing extension, downstroke intensity. Sable clears the edge before falling.
const launch=[
  [0,0,0,0,0,0,0],[.44,.2,0,1,-.03,.12,0],[1,3,0,9,.02,.47,0],
  [1.48,9,.15,16,.09,.68,.09],[1.98,18.5,1.85,21,0,.83,.24],
  [2.4,28,1,24,-.17,.95,.32],[3,43,-4.6,29,-.37,1,.55],
  [3.47,56,-9.6,32,-.28,1,1],[3.94,72,-11.9,35,.025,1,1],
  [4.6,95,-8.4,37,.22,1,.95],[5.38,124,-2.2,38,.16,1,.87],
  [6,147,1.1,37,.117,1,.63]
]
export const LAUNCH_TIME=6
export function takeoff(g,t){
  const site=g.pad, p=g.dragon
  const near=site===PRIORY
  const v=n=>track(launch,t,n)
  g.flight=v(5);g.flap=v(6);g.speed=v(3);g.pitch=v(4)
  g.crouch=(smooth(0,.46,t)-smooth(.46,1.05,t))*.8
  g.stride=smooth(.2,.9,t)*(1-smooth(1.2,1.9,t))
  g.beat=t<3.23?.9+.1*smooth(.2,3.23,t):((t-3.23)*.84)%1
  const boost=near?smooth(1.28,3.52,t)*16+smooth(3.52,6,t)*6:0
  p.set(0,site.y+v(2)+boost,site.dragonZ+site.dir*v(1))
  if(near)g.pitch+=.33*(smooth(1.2,2.15,t)-smooth(2.3,3.9,t))
  g.vy=sin(g.pitch)*g.speed
  g.throttle=36
  g.yaw=site.yaw
}

// Approach height over the stair and the projecting piers of the Priory.
// At the foot of the stair the clearance joins the open-water glide. At
// its head it meets the height of the first point in the final turn.
function stairGlide(range){
  return 3.6+10*(1-smooth(18,43,range))
}

// Assisted arrivals use a tangent-matched arc, a turning flare over the
// outer apron, then a feet-first descent. Only offer paths from open air.
export function landingSite(g){
  const p=g.dragon
  for(const s of [HOME,PRIORY]){
    const dz=(p.z-s.dragonZ)*s.dir,dy=p.y-s.y
    if(dz<27||dz>305||abs(p.x)>min(139,18+dz*.52)||dy>min(170,dz*.53+37)||dy<max(-125,-.56*dz+2))continue
    if(abs(angle(yawTo(p,0,s.dragonZ)-g.yaw))>1.55)continue
    if(dz<86&&abs(p.x)>42)continue
    if(s===HOME&&(dy<0&&dz<96||dy>.49*dz+3||abs(p.x)>max(4.9,(dz-19)*.39)))continue
    if(dz<68&&abs(g.pitch)>.67)continue
    if(s===PRIORY){
      // A late sideways approach swings the outside wing into the last
      // cloister arch. Allow room to centre it before starting the flare.
      if(abs(p.x)>(dz-18)*.80)continue
      if(dz<43&&p.y<stairGlide(dz)+abs(sin(g.bank))*3.72)continue
    }
    // Never present a landing prompt whose projected glide clips a ridge.
    // In the open river lane all obstacles are below the approach. Outside
    // the lane test the slope that leads into it before offering assistance.
    if(abs(p.x)>32||dy<0){
      let clear=true
      for(let i=1;i<=9;i++){
        const u=i*.066
        const y=mix(p.y,s.y+18,u)
        if(y<g.ground(p.x*(1-u),p.z-s.dir*dz*u)+3.42){clear=false;break}
      }
      if(!clear)continue
    }
    return s
  }
  return null
}
export function planLanding(g,site){
  const p=g.dragon.clone(), dist=abs(p.z-site.dragonZ)
  const point=(x,y,z)=>new Vector3(x,site.y+y,site.dragonZ+z*site.dir)
  const lead=min(29,dist*.15)
  const approach=heading(new Vector3(),g.yaw,g.pitch).multiplyScalar(lead).add(p)
  const floor=()=>g.ground(approach.x,approach.z)+5.3
  // A steep dive is redirected into a flare over the lake. A tangent
  // pointing into the bank is progressively shortened against solid ground.
  for(let i=0;i<5&&floor()>p.y+lead*.39;i++)approach.lerp(p,.38)
  approach.y=max(approach.y,floor(),mix(p.y,site.y,.26)-lead*.29)
  if(dist<66){approach.x*=.79;approach.y=min(approach.y,site.y+max(14,dist*.43))}
  if(site===PRIORY)approach.y=max(approach.y,stairGlide(approach.z-site.dragonZ))
  const near=dist<82
  const path=[p,approach]
  if(!near){
    const halfway=point(p.x*.30,max(17,(p.y-site.y)*.38+8),dist*.45+9)
    halfway.y=max(halfway.y,g.ground(halfway.x,halfway.z)+16)
    path.push(halfway)
  }
  if(dist>49)path.push(point(0,10,35))
  // Keep a little extra height over the lamps and the topmost steps
  // when a short turn brings a wingtip close to the water.
  const shortTurn=site===PRIORY?1-smooth(61,84,dist):0
  path.push(point(0,4.6+2.3*shortTurn,17),point(0,2.5+1.15*shortTurn,6),point(0,0,0))
  const curve=new CatmullRomCurve3(path,false,'centripetal')
  const probe=new Vector3()
  // Fit any protruding tree crowns or outcrops into a continuous approach
  // by lifting the adjacent control points, before parameterising by length.
  if(abs(p.x)>24||p.y<site.y+8){
    const samples=(path.length-1)*14
    for(let pass=0;pass<3;pass++){
      let lifted=false
      for(let j=1;j<samples;j++){
        if(j%14===0)continue
        curve.getPoint(j/samples,probe)
        if(abs(probe.z-site.dragonZ)<19)break
        const water=site===PRIORY?max(4.3,stairGlide(probe.z-site.dragonZ)):4.3
        const rise=max(water,g.ground(probe.x,probe.z)+3.89)-probe.y
        if(rise>0){
          const n=Math.floor(j/14)
          if(n>0)path[n].y+=rise*.68
          path[n+1].y+=rise*(n===0?1.64:.68)
          lifted=true
        }
      }
      if(!lifted)break
    }
  }
  const length=curve.getLength()
  return {curve,site,length,duration:clamp(2.1+length/max(25,(g.speed+22)*.49),4.8,15.5),speed:g.speed,yaw:g.yaw,bank:g.bank,pitch:g.pitch,
    flap:g.flap??.34,brake:g.brake??0,tangent:new Vector3(),phase:0}
}
export function land(g,dt){
  const a=g.approach, site=a.site
  const u=clamp(g.elapsed/a.duration)
  const turn=smooth(.53,.996,u)
  const derivative=clamp(a.speed*a.duration/a.length,.78,1.5)
  const progress=u*u*(3-2*u)+derivative*u*(1-u)*(1-u)
  a.curve.getPointAt(progress,g.dragon)
  a.curve.getTangentAt(progress,a.tangent)
  if(abs(g.dragon.z-site.dragonZ)>19)g.dragon.y=max(g.dragon.y,g.ground(g.dragon.x,g.dragon.z)+3.61)
  const h=max(0,g.dragon.y-site.y)
  const course=atan2(-a.tangent.x,-a.tangent.z)
  const target=site.yaw+PI
  const follow=a.yaw+angle(course-a.yaw)*smooth(0,.24,u)
  const yaw=follow+angle(target-follow)*smooth(.23,.56,u)+PI*turn
  const delta=angle(yaw-g.yaw)
  const rate=2.26*dt
  g.yaw+=clamp(delta*(1-Math.exp(-(11+60*turn)*dt)),-rate,rate)
  g.bank=a.bank*(1-smooth(0,.35,u))+.24*sin(turn*PI)
  g.pitch=mix(a.pitch,clamp(Math.asin(a.tangent.y),-.52,.62),smooth(0,.19,u))*(1-smooth(.46,.8,u))+.25*sin(turn*PI)
  // Preserve the incoming bank and beat when taking over a manual flight.
  // Match the first loaded step of settling at the far end of the flare.
  const approach=smooth(0,.82,g.elapsed)
  const release=smooth(.94,1,u)
  const flare=smooth(.34,.85,u)*(1-release)
  g.brake=mix(a.brake,flare,approach)
  g.speed=max(0,(6*u*(1-u)+derivative*(1-4*u+3*u*u))*a.length/a.duration)
  g.flap=mix(a.flap,.34+.66*flare-.20*release,approach)
  g.beat=(g.beat+(.66+.42*g.brake)*dt)%1
  g.flight=1-.30*smooth(.87,.99,u)
  g.clearance=h
  g.vy=a.tangent.y*g.speed
  if(u>=1){g.yaw=site.yaw;g.bank=g.pitch=g.speed=g.vy=0;return true}
  return false
}

function guide(g){
  const p=g.dragon, s=g.destination
  const z=(p.z-s.dragonZ)*s.dir
  const accepted=z<=305&&landingSite(g)===s
  // A pass over the roof or a late high turn needs space to line up again.
  // Pick a fixed departure point in the open valley and keep it until there
  // is room for a banked reversal. Avoid chasing the closest point on the pad.
  if(!g.rejoin&&!accepted&&(z<112||(z<168&&abs(p.x)>78))){
    const distance=clamp(353+(p.y-s.y-92)*.86,356,782)
    g.rejoin={distance,z:s.dragonZ+s.dir*distance}
    g.notice('Circling for a clear approach.',2.46)
  }
  if(g.rejoin&&z>g.rejoin.distance-61&&abs(p.x)<135)g.rejoin=null
  const away=Math.sign(s.dragonZ-p.z)
  const lead=clamp(92+abs(p.x)*.42,95,250)
  const target=g.rejoin?g.rejoin.z:abs(z)<lead?s.dragonZ:p.z+away*lead
  const lookZ=abs(p.x)>200?Math.max(-485,Math.min(410,target)):target
  const inLane=abs(p.x)<90
  let y
  if(s===HOME)y=55+212*smooth(-30,488,target)
  else y=50+162*smooth(90,545,target)
  if(g.rejoin)y=max(y,s.y+42)
  if(!inLane)y=max(y,g.ground(p.x*.59,lookZ)+50)
  let wantYaw=yawTo(p,0,lookZ)
  if(!g.rejoin&&z<7&&abs(p.x)<80)wantYaw=s.yaw
  const turn=clamp(angle(wantYaw-g.yaw)*2.2,-1,1)
  const pitch=clamp(atan2(y-p.y,clamp(lead,70,150))*1.37,-.68,.64)
  if(!g.rejoin&&accepted&&z<183){
    g.guided=false;g.throttle=16
    g.notice('The landing is clear.',3)
  }
  return [turn,pitch]
}

export function resetFlight(g){
  g.speed=g.bank=g.pitch=g.vy=g.brake=g.flight=g.flap=g.beat=g.stride=g.crouch=g.yawRate=0
  g.mouseTurn=g.mousePitch=0
  g.clearance=0;g.guided=false;g.rejoin=null;g.throttle=34;g.glide=false
  g.airtime=0;g.recoverTime=0;g.boundaryTimer=0;g.lastAltitude=0
}

// The saddle can miss a sheer ledge while the neck or a wing root is
// already against it. Probe a fixed ring so banking never rotates the
// contact shape through the wall. Include the measured canopy envelope.
function flightFloor(g,x,z){
  const ground=g.ground(x,z)
  const surface=g.world.terrain.surface
  if(!surface)return ground
  const r=9.2,d=r*.707107
  return max(ground,max(surface(x-r,z),surface(x+r,z),surface(x,z-r),surface(x,z+r),
    surface(x-d,z-d),surface(x+d,z-d),surface(x-d,z+d),surface(x+d,z+d))-1.1)
}

// Use the same envelope for a predicted approach and the final 120 Hz
// contact test. A larger prediction box used as a floor traps Sable beside
// a pier until he has risen all the way to roadway level.
const reach=10.55,roof=10.2
function distanceToWall(x,z,b){
  return max(b[0]-x,x-b[1],b[2]-z,z-b[3])
}

export function fly(g,dt,input){
  const p=g.dragon, speed=g.speed, manual=input.bank||input.climb||input.throttle||abs(g.mouseTurn)>.05||abs(g.mousePitch)>.03
  g.airtime+=dt
  if(g.guided&&manual)g.guided=false
  g.recoverTime=max(0,g.recoverTime-dt)
  let turn=clamp(input.bank+g.mouseTurn,-1,1)
  let requested=clamp(input.climb*(input.climb<0?1.01:.725)+g.mousePitch,-1.04,.75)
  if(g.guided)[turn,requested]=guide(g)
  g.mouseTurn=damp(g.mouseTurn,0,3.3,dt)
  g.mousePitch=damp(g.mousePitch,0,2.2,dt)
  const radial=hypot(p.x,p.z)
  const edge=smooth(WORLD_RADIUS-225,WORLD_RADIUS-20,radial)
  if(edge>0){
    const error=angle(yawTo(p,0,0)-g.yaw)
    turn=mix(turn,clamp(error*2,-1,1),edge)
    if(edge>.47&&g.time>g.boundaryTimer){
      g.notice('The wind turns back at the ridge.',3.6);g.boundaryTimer=g.time+15
    }
  }
  g.throttle=clamp(g.throttle+input.throttle*dt*(input.throttle<0?21:12),11,47)
  if(g.guided){
    const ahead=Math.abs(p.z-g.destination.dragonZ)
    g.throttle=damp(g.throttle,g.rejoin?35:23+15*smooth(172,310,ahead),1.6,dt)
  }
  const needsClimb=clamp(requested*1.8)
  // Long cruises alternate a few deliberate strokes with a quiet glide.
  // During a climb, acceleration or a tight bank the load takes precedence.
  const cycle=.5+.38*sin(.93*g.elapsed-.83)+.12*sin(1.67*g.elapsed+1.09)
  const effort=.074+.774*smooth(.51,.91,cycle)*(1-smooth(.13,.59,-requested))
  const demand=clamp(.09+(g.throttle-speed)*.1+needsClimb*.86+max(0,input.throttle)*.35+.22*abs(g.bank))
  const power=g.glide&&input.climb<=0?0:max(effort*(1-.83*g.brake),demand)
  g.brake=damp(g.brake,input.throttle<0?.82:0,4,dt)
  const dive=smooth(-.12,-.94,g.pitch)
  g.flap=damp(g.flap,power*(1-dive),3.3,dt)
  g.flight=damp(g.flight,1-.24*dive,2.8,dt)
  g.beat=(g.beat+dt*(.40+g.flap*.47+.003*speed))%1
  const stroke=sin(g.beat*TAU)
  const turbulence=sin(g.time*.87+p.x*.006)*.012+sin(g.time*1.93+p.z*.009)*.007
  const drag=.0029*(speed*speed-19*19)+g.brake*8+abs(g.bank)*1.6
  const thrust=g.glide&&input.climb<=0?0:clamp((g.throttle-speed)*.85+drag*.87,-7,11)+stroke*g.flap*1.4
  const accel=thrust-drag-10.6*sin(g.pitch)
  g.speed=clamp(speed+accel*dt,10.4,64)
  g.bank=damp(g.bank,turn*.99+turbulence,3.7,dt)
  const wr=sin(g.bank)*(1.24-.0078*speed)+turn*.14
  g.yawRate=damp(g.yawRate,wr,6,dt)
  g.yaw=angle(g.yaw+g.yawRate*dt)
  const nx=-sin(g.yaw),nz=-cos(g.yaw)
  let floor=flightFloor(g,p.x,p.z)+3.6
  let clearance=p.y-floor+3.6
  const wingMargin=abs(sin(g.bank))*7.5
  let limit=-1.04
  // Anticipate ridges far enough ahead to pull out progressively. The short
  // final segment is checked again so a thin wall can never be skipped.
  for(const seconds of [.22,.53,1.04,1.72,2.6]){
    const ahead=g.speed*seconds
    const h=flightFloor(g,p.x+nx*ahead,p.z+nz*ahead)+4.1+wingMargin
    limit=max(limit,atan2(h-p.y,ahead)+(h<5.5?.012:.063))
  }
  for(const box of g.air){
    const [x0,x1,z0,z1,base,top]=box
    if(p.x<x0-131||p.x>x1+131||p.z<z0-131||p.z>z1+131)continue
    for(const seconds of [2.15,1.25,.65,.35,.12,0]){
      const ahead=g.speed*seconds
      if(!within(p.x+nx*ahead,p.z+nz*ahead,box,reach))continue
      // Passage below the bridge or a raised gallery is a valid route.
      if(p.y+max(g.vy,0)*min(.52,seconds)+roof<=base){
        if(seconds<1.25)requested=min(requested,atan2(base-roof-1-p.y,max(9,ahead)))
        continue
      }
      if(seconds>0)limit=max(limit,atan2(top+6-p.y,ahead)+.05)
      else if(p.y>=top+3.5)floor=max(floor,top+3.6)
    }
  }
  g.clearance=min(clearance,p.y-floor+3.6)
  const pullup=max(limit,-1.04)
  if(pullup>.85&&g.clearance<16)g.speed=damp(g.speed,15,4,dt)
  const altitudeLimit=.8-1.12*smooth(925,1000,p.y)
  requested=clamp(max(requested+(.15*stroke*g.flap+turbulence)*.085,pullup),-1.04,altitudeLimit)
  if(g.glide&&input.climb===0)requested=max(pullup,min(requested,-.052))
  g.pitch=damp(g.pitch,requested,pullup>.12?5.5:3.45,dt)
  const gravity=9.81, lift=gravity*(.97+.03*clamp(speed/20))+1.9*stroke*g.flap
  const targetV=sin(g.pitch)*g.speed
  g.vy+=dt*((targetV-g.vy)*5+lift-gravity+turbulence*14)
  const step=g.speed*cos(g.pitch)*dt
  const x=p.x+nx*step,z=p.z+nz*step
  floor=max(floor,flightFloor(g,x,z)+3.6+wingMargin)
  let current=Infinity,next=Infinity,obstacle,escape=0
  for(const b of g.air){
    if(!within(x,z,b,reach+1))continue
    const gap=distanceToWall(x,z,b)
    if(p.y+roof<=b[4]){
      if(gap<reach&&p.y+g.vy*dt>b[4]-roof){g.vy=min(0,g.vy);g.pitch=min(0,g.pitch)}
    }else if(p.y<b[5]+3.5){
      current=min(current,distanceToWall(p.x,p.z,b))
      if(gap<next){next=gap;obstacle=b}
    }else if(gap<reach)floor=max(floor,b[5]+3.6)
  }
  // Adjoining arch segments overlap. Slide along the boundary of their
  // union, so turning outward can leave a margin after a cancelled approach.
  const tolerance=current>4&&current<reach?.001:0
  const blocked=next<reach&&next<current-tolerance
  if(blocked){
    const ox=clamp(p.x,obstacle[0],obstacle[1])-p.x
    const oz=clamp(p.z,obstacle[2],obstacle[3])-p.z
    if(abs(nx*oz-nz*ox)>1.13)escape=Math.sign(nx*oz-nz*ox)
  }
  if(floor>p.y+1.2||blocked){
    // A sheer wall too tall to overfly at this angle. Bleed speed, pivot
    // along the wall and climb. Never teleport vertically to the rooftop.
    if(g.recoverTime<=0)g.escapeTurn=escape||(g.bank>=0?1:-1)
    g.recoverTime=.46
    g.yaw=angle(g.yaw+g.escapeTurn*dt*2.17)
    g.speed=damp(g.speed,11,7,dt);g.vy=max(g.vy,6.5);g.pitch=damp(g.pitch,.63,5,dt)
    p.y+=g.vy*dt
  }else{
    p.x=x;p.z=z
    p.y=max(floor,p.y+g.vy*dt)
    if(p.y<floor+.05){g.vy=max(0,g.vy);g.pitch=max(-.05,g.pitch)}
  }
  if(p.y>1010){p.y=1010;g.vy=min(0,g.vy)}
  if(g.clearance>11&&Number.isFinite(p.lengthSq())&&radial<WORLD_RADIUS)g.lastSafe.copy(p)
  if(!Number.isFinite(p.lengthSq())||p.y<0||radial>WORLD_RADIUS+180){
    p.copy(g.lastSafe);g.yaw=yawTo(p,0,0);g.pitch=.22;g.bank=g.vy=0;g.speed=19
  }
}
