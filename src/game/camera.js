import { Vector3, Quaternion, Matrix4, CatmullRomCurve3 } from 'three'
import { clamp,heading,damp,mix,smooth,sin,cos,PI,angle,angular,track,hypot,min,max,intersectRect } from '../core/math.js'
import {RETURN} from '../core/layout.js'
const V=(...v)=>new Vector3(...v)
const up=V(0,1,0),a=V(), b=V(), dir=V(),m=new Matrix4(),q=new Quaternion(),fit=new Quaternion()
// Keyframed crane move. Local curve parameter preserves each authored timing.
const makePath=(keys)=>new CatmullRomCurve3(keys.map(p=>V(...p)),false,'centripetal')
const opening=makePath([[178,315,319],[132,290,383],[67,263,458],[18,246,535],[2,235,577],[-.75,228,594],[-.91,224.42,603],[-2.94,224.22,605.83],[-5.52,223.91,605.23],[-8.49,223.44,603.79],[-11.42,222.31,602.16],[-12.58,221.62,602.6]])
const openingAttention=makePath([[59,263,651],[53,269,659],[26,272,660],[10,247,638],[3,235,617],[.2,226,609],[0,223.9,608],[-.38,223.77,607.66],[-.57,223.81,607.8],[-.26,223.18,608.62],[-1.55,222.42,608.58],[-2.72,221.91,607.95]])
const pacing=[[0,0,48],[.12,.08,45],[.32,.26,46],[.47,.435,52],[.59,.54,49],[.72,.626,40],[.83,.745,48],[.94,.90,56],[1,1,59]]
// A look at the physical object beside its transcription. Eye and subject
// offsets are in world metres relative to the approach marker. A camera
// offset applied after aiming keeps the same margin at different heights.
const reading={
  letter:   [[-.593,.76,.104],[-.025,-.018,.153],45],
  register: [[-.173,1.126,-1.035],[-.134,-.039,-.175],48],
  portrait: [[.243,.171,-3.807],[0,.112,.03],47],
  tablet:   [[-.344,.86,2.856],[0,.022,0],44],
  votive:   [[-.452,.35,3.018],[0,.119,0],45],
  grave:    [[.615,.452,2.563],[0,.241,-.064],42],
  records:  [[.052,1.401,1.088],[.067,.164,.038],46],
  bell:     [[2.023,-2.436,1.979],[0,1.59,0],69],
  tree:     [[-.741,.272,4.686],[0,.055,.04],46]
}
const inspection={letter:34,register:40,portrait:49,tablet:35,grave:39,votive:37,records:37,bell:70,tree:36}
const finalCamera=makePath([[-5.8,224.1,622.3],[-14,226.4,614],[-7,229,590],[10,245,551],[54,270,507],[125,302,422],[190,329,383]])
const finalAim=makePath([[0,223,611],[0,225,611],[1,226,613],[17,278,633],[29,331,655],[34,318,664],[27,279,646]])

export class CameraRig{
  constructor(camera,hero){
    this.blockers=hero?.blockers
    this.spine=hero?.root
    this.offsetLens=V()
    this.cowl=hero?.rider?.getObjectByName('Cowl')
    this.camera=camera;this.pos=V();this.aim=V();this.origin=V();this.desired=V();this.offset=V()
    this.yaw=0;this.tilt=0;this.fov=45;this.initial=true;this.distance=0;this.roll=0
    this.oldMode='';this.oldPhase=0;this.anchor=V();this.readSide=0;this.readLift=0
  }
  avoidWalls(g,from,to){
    const loc=g.location
    let hit=loc.clipCamera?.(from,to)??1
    for(const r of loc.solids){
      const u=intersectRect(from.x,from.z,to.x,to.z,r,.18)
      if(u>0&&u<hit)hit=u
    }
    if(g.site==='crypt'&&!g.unlocked&&to.z<-797.53&&from.z>-797.53)hit=min(hit,(from.z+797.53)/(from.z-to.z))
    if(g.site==='crypt'&&to.z<-815.25&&from.z>-815.25)hit=min(hit,(from.z+815.25)/(from.z-to.z))
    if(hit<1)to.lerpVectors(from,to,max(.03,hit-.03))
  }
  avoidDragon(from,to){
    if(!this.blockers)return
    const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z
    const length=hypot(dx,dy,dz)
    if(length<.85)return
    let hit=length
    for(const {p,radius} of this.blockers){
      const x=p.x-from.x,y=p.y-from.y,z=p.z-from.z
      const r=radius+.173,along=(x*dx+y*dy+z*dz)/length
      if(along<=0||along>=hit+r)continue
      const side=x*x+y*y+z*z-along*along
      if(side>=(r+.88)**2)continue
      const front=along-Math.sqrt(max(0,r*r-side))
      const fade=smooth(r*r,(r+.88)**2,side)
      hit=min(hit,mix(max(.82,front-.083),length,fade))
    }
    if(hit<length)to.lerpVectors(from,to,hit/length)
  }
  avoidFlight(g,from,to){
    if(g.mode==='flying')return this.clearChase(g,from,to,2.1)
    let hit=1
    for(const r of g.air){
      const h=intersectRect(from.x,from.z,to.x,to.z,r,.42)
      if(h<=0||h>=hit)continue
      const y=mix(from.y,to.y,h)
      if(y<r[4]-.45||y>r[5]+.45)continue
      hit=h
    }
    if(hit<1)to.lerpVectors(from,to,max(.14,hit-.035))
    to.y=max(to.y,g.ground(to.x,to.z)+2)
  }
  // The spring can cut a corner even when both end poses are clear.
  // Resolve the sightline from the saddle after damping, including the
  // vertical slab of the bridge so flying under the span remains legal.
  clearChase(g,from,to,margin=.75){
    const dx=to.x-from.x,dy=to.y-from.y,dz=to.z-from.z
    const length=hypot(dx,dy,dz)
    if(length<.01)return false
    let end=1,lift=0
    const samples=Math.max(16,Math.ceil(length/.56))
    for(let i=1;i<=samples;i++){
      const u=i/samples
      const h=g.ground(from.x+dx*u,from.z+dz*u)+margin
      const rise=(h-from.y)/u-dy
      if(rise>6){
        end=Math.max(.03,(i-1.4)/samples)
        break
      }
      lift=max(lift,rise)
    }
    const vy=dy+lift
    for(const box of g.air){
      let lo=0,hi=end
      for(let axis=0;axis<3;axis++){
        const a=axis===0?from.x:axis===1?from.z:from.y
        const v=axis===0?dx:axis===1?dz:vy
        const lower=box[axis*2]-.38,upper=box[axis*2+1]+.38
        if(Math.abs(v)<1e-6){
          if(a<lower||a>upper){hi=-1;break}
          continue
        }
        const t=(lower-a)/v,s=(upper-a)/v
        lo=max(lo,min(t,s));hi=min(hi,max(t,s))
        if(lo>hi)break
      }
      if(lo>0&&lo<=hi)end=max(.02,lo-.2/length)
    }
    if(end>=1&&lift<=0)return false
    to.set(from.x+dx*end,from.y+vy*end,from.z+dz*end)
    return true
  }
  compute(g,f){
    const {pos:p,aim:t,camera}=this,d=f.dragon,v=f.player
    camera.position.sub(this.offsetLens)
    const u=g.transition,s=g.mode,dt=f.dt,time=g.time,motion=g.prefs.reduced?.15:1
    const changed=s!==this.oldMode
    let follow=0,roll=0,F=58,rate=11,attention=13,exact=false,readSide=0,readLift=0
    const portrait=camera.aspect<1.3
    switch(s){
    case 'title':{
      const clock=sin(time*.067)
      p.set(166+clock*15,293+3*sin(time*.09),356+cos(time*.067)*9)
      t.set(portrait?29:98,portrait?287:274,648)
      F=portrait?53:42
      exact=true;break
    }
    case 'intro':{
      const pos=track(pacing,u,1)
      opening.getPoint(pos,p);openingAttention.getPoint(pos,t)
      F=track(pacing,u,2)
      // Sable is already breathing on the title screen. Blend the crane
      // target onto the real eye, independent of the phase of that breath.
      const gaze=smooth(.552,.674,u)*(1-smooth(.737,.824,u))
      if(f.dragonEye&&gaze>0){
        p.lerp(f.dragonEye,.237*gaze)
        dir.subVectors(f.dragonEye,p).cross(up).normalize()
        this.origin.copy(f.dragonEye).addScaledVector(dir,-.133)
        this.origin.y-=.059
        t.lerp(this.origin,gaze)
        F-=6.28*gaze
      }
      rate=2.15+smooth(0,.1,u)*18;attention=rate
      break
    }
    case 'reading':case 'walk':{
      const yaw=g.walkYaw,tilt=g.walkPitch,first=g.firstPerson
      const bob=.034*g.walk*motion*sin(g.gait*PI*4)
      const stair=g.site==='priory'?smooth(19.82,24.4,v.x):0
      const shoulder=first?0:.59-.32*stair
      const distance=first?0:g.site==='crypt'?3.6:4.6-1.593*stair
      const grade=stair*smooth(-741.32,-739.11,v.z)*(1-smooth(-733.23,-731.16,v.z))
      const downhill=(v.x<28.14?-1:1)*cos(yaw)*grade
      heading(dir,yaw,tilt-clamp(downhill,-.47,1)*(first?.193:.361))
      this.origin.copy(v);this.origin.y+=1.57+bob
      p.copy(this.origin).addScaledVector(dir,-distance)
      p.x+=cos(yaw)*shoulder;p.z-=sin(yaw)*shoulder
      p.y=max(p.y,v.y+.45)
      if(!first){
        this.avoidWalls(g,this.origin,p)
        if(s==='walk'&&g.site!=='crypt'&&v.distanceToSquared(d)<260)this.avoidDragon(this.origin,p)
      }
      t.copy(this.origin).addScaledVector(dir,first?4:6.6)
      t.y+=first?0:.41
      if(s==='reading'&&reading[g.page]&&g.location.points[g.page]){
        const [eye,look,lens]=reading[g.page]
        const [x,y,z]=g.location.points[g.page]
        const tall=camera.aspect<=1.04
        const margin=tall?.5:mix(.722,.664,smooth(1.35,2.21,camera.aspect))
        p.set(x+eye[0],y+eye[1],z+eye[2])
        t.set(x+look[0],y+look[1],z+look[2])
        F=tall?min(85,lens*1.64):lens+max(0,1.57-camera.aspect)*24
        // A shifted lens keeps ruled lines straight on the near page
        // without swinging the opposite edge of a book into perspective.
        readSide=.5-margin
        if(tall)readLift=.2085
        if(g.showOriginal){
          if(g.page==='letter'){t.z=z+.173;t.x=x-.053}
          if(g.page==='register'){t.x=x+.021;t.z=z-.216}
          if(g.page==='records')t.x=x-.11
          const field=Math.tan(inspection[g.page]*PI/360)
          F=2*Math.atan(field*max(1,1.38/camera.aspect))*180/PI
          readSide=0;readLift=0
        }
        rate=7.8;attention=8.65
      }else {
        F=(first?69:59)+3*g.walk*(g.running??(g.run?1:0))*motion
        rate=first?31:17;attention=20
      }
      break
    }
    case 'mounting':case 'dismounting':{
      const towardHome=g.site==='home'?1:-1
      // Follow the moving rider to the shoulder, then crane up and orbit
      // around the outside of the folded wing. A straight chord cuts
      // through the web, particularly on the reverse approach at the lake.
      const up=s==='mounting',raise=g.mount,side=g.seatSide
      const arc=up?smooth(.553,1,u):1-smooth(0,.48,u)
      const angle=arc*1.731-.16
      const guide=up?1-smooth(.29,.481,u):0
      const distance=mix(7.58+max(0,Math.abs(v.x)-3.17)*guide,12.6,arc)
      p.copy(d)
      p.x+=side*distance*cos(angle)+1.03*towardHome*arc
      p.z+=towardHome*distance*sin(angle)+(v.z-d.z)*.87*guide
      const climb=up?1.63*smooth(.148,.498,u)*(1-smooth(.529,.863,u)):0
      p.y+=mix(2.54+2.58*raise+climb,6.32,arc)
      t.copy(d)
      t.x+=side*(1-.72*raise)*(1-arc)
      t.y+=mix(1.72+1.97*raise,3.22,arc)
      t.z-=towardHome*mix(.81,5.75,arc)
      if(this.cowl){
        this.cowl.getWorldPosition(a)
        a.y+=.17-.44*raise
        t.lerp(a,(.83-.46*raise)*(1-arc))
      }
      F=58+2.4*sin(PI*arc)
      rate=7.1;attention=9.2
      if(!up&&u>.51){
        // Return to the exact collision-limited walking boom before
        // handing back control. The rider is already facing the path.
        const turn=smooth(.51,1,u)
        heading(dir,g.walkYaw,g.walkPitch)
        this.origin.copy(v);this.origin.y+=1.57
        b.copy(this.origin).addScaledVector(dir,-4.6)
        b.x+=cos(g.walkYaw)*.59;b.z-=sin(g.walkYaw)*.59
        this.avoidWalls(g,this.origin,b)
        this.avoidDragon(this.origin,b)
        const start=Math.atan2((p.z-v.z)*g.pad.dir,(p.x-v.x)*side)
        const finish=Math.atan2((b.z-v.z)*g.pad.dir,(b.x-v.x)*side)
        const bearing=mix(start,finish,turn)
        const radius=mix(hypot(p.z-v.z,p.x-v.x),hypot(b.z-v.z,b.x-v.x),turn)
        p.set(v.x+side*radius*cos(bearing),mix(p.y,b.y,turn),v.z+g.pad.dir*radius*sin(bearing))
        b.copy(this.origin).addScaledVector(dir,6.6);b.y+=.41
        t.lerp(b,Math.pow(turn,1.72))
        F+=turn;rate=mix(rate,17,turn);attention=mix(attention,20,turn)
      }
      break
    }
    case 'perched':case 'settling':case 'takeoff':case 'flying':case 'landing':{
      const take=s==='takeoff',settle=s==='settling',land=s==='landing',air=s==='flying'
      // Pull back as the wrists spread so a pause, graphics resize or a
      // skipped frame does not depend on spring lag to keep both tips in.
      const lift=take?smooth(.044,.489,u):settle?1-smooth(0,.85,u):land?1-smooth(.53,1,u):air?1:0
      const speed=clamp(g.speed/60)
      const yawTarget=g.yaw+g.freeYaw
      if(changed&&['perched','takeoff'].includes(s))this.yaw=g.yaw
      this.yaw=angular(this.yaw,yawTarget,land?8:5.9,dt)
      this.tilt=damp(this.tilt,(g.pitch*.65)+g.freePitch,6.5,dt)
      // Carry a profile view back behind Sable before passing between
      // the piers. The last turns then share the normal landing camera.
      const profile=g.cameraMode===3?(land?1-smooth(.05,.55,u):settle?0:take?.72+.28*smooth(.37,.86,u):air?1:.72):0
      const side=1.1*profile,close=g.cameraMode===1
      const yaw=this.yaw+side
      const h=heading(dir,yaw,this.tilt)
      // Give the low wing room on a steep turn. Respond to attitude, not
      // the individual beats, to avoid pumping the lens with the wing cycle.
      const rise=smooth(.12,.69,g.pitch)
      const arc=smooth(.23,.949,Math.abs(g.bank))
      const room=(close?0:1)*lift
      const chase=close?7.1:g.cameraMode===2?27:16.95+speed*3.85+3.84*rise+2.29*arc+2.91*profile
      const spread=take&&!close?smooth(.034,.213,u)*(1-smooth(.26,.57,u)):0
      const normal=close?6.1:12.6+1.42*spread
      const narrow=smooth(1.56,1.31,camera.aspect)
      const flare=close?0:land?smooth(.47,.718,u):settle?1-smooth(.078,.795,u):0
      // The wall behind the priory court starts 19.85 m from touchdown.
      // Keep even the far lens in front of the rose window as the wings close.
      const dist=mix(mix(normal,chase,lift)*(portrait?1.24:1),19.36,flare)
      this.origin.copy(d);this.origin.y+=3.1
      p.copy(this.origin).addScaledVector(h,-dist)
      p.y+=mix(3.22,close?2.3:4.46+speed*1.68,lift)
      // The near view deliberately frames the saddle between the wings.
      // While banking, the delayed camera trails outside the turn. Bring
      // the lens inward with the rider and above the rising elbow.
      const saddle=close&&air?1-smooth(.13,1.24,Math.abs(g.freeYaw)):0
      follow=saddle
      const inside=saddle*(2.82*g.bank+1.12*g.yawRate)
      p.y+=saddle*(1.26*rise+.28*arc)
      const shift=close?.72*(1-saddle*rise)-inside:(1-lift)*(1.03-.63*spread)
      p.x+=cos(yaw)*shift;p.z-=sin(yaw)*shift
      p.y+=sin(g.beat*2*PI-.45)*.105*g.flap*motion
      if(take)p.y+=sin(PI*u)*motion*1.37
      t.copy(this.origin).addScaledVector(h,(close?3.5:5.75)+lift*3.6)
      t.y+=mix(.12,1.34,lift)-room*(1.16*rise+1.52*arc+1.41*profile)
      if(saddle>0&&this.cowl){
        this.cowl.getWorldPosition(a)
        a.addScaledVector(h,1.36);a.y+=.24
        t.lerp(a,saddle*(.214*arc+.361*rise))
      }
      if(flare>0){
        // Hold the wider composition through the last extended beat. As
        // Sable turns, carry the lens up inside the clear space between
        // the two oriels instead of sweeping sideways through the stone.
        t.lerp(this.origin,.87*flare)
        t.y+=.34*flare
        p.y+=2.55*flare
        if(land){
          const span=Math.abs(p.x-d.x),start=11.25
          if(span>start){
            const side=start+1.46*Math.tanh((span-start)/1.46)
            p.x=d.x+Math.sign(p.x-d.x)*side
            p.y+=(span-side)*1.12
          }
        }
      }
      if(air||land||settle)this.avoidFlight(g,this.origin,p)
      F=mix(mix(54,close?63:57+speed*10*motion,lift),64,flare)+(close?0:narrow*6.25)
      roll=g.bank*.17*motion
      rate=land?8.5:take?5.9:7.8;attention=air?10.6:8.5;break
    }
    case 'descent':case 'ascent':{
      const sign=s==='ascent'?-1:1
      p.set(1.22,v.y+2.14,-761+sign*2.05)
      t.set(-.24,v.y+1.12,-761-sign*1.1)
      rate=10;attention=12;F=64
      if(u>.20&&u<.90)exact=true
      break
    }
    case 'puzzle':case 'opening':{
      const h=g.location.points.seal
      const far=s==='opening'?smooth(.04,.63,u):0
      p.set(0,h[1]-.17,h[2]+(portrait?4.53:3.72)+far*3.2)
      t.set(0,h[1]-.17+far*1.68,h[2]-far*9)
      F=52+far*7;rate=8;attention=8
      break
    }
    case 'ritual':{
      const h=g.location.points.tree
      // Draw back under the lip so the viewer sees the erased branch fill in.
      // Cut below the bell a beat before the clapper strikes on the swing.
      const cut=.614
      if(u<cut){
        const rise=smooth(.027,.463,u)
        // Keep all nine divisions inside the letterbox for the last beat.
        // Preserve the same view of the signature on a tall window.
        const aspect=Math.max(.59,camera.aspect)
        const close=Math.max(46,360*Math.atan(.454/aspect)/PI)
        const open=360*Math.atan(Math.max(1.337,1.608/aspect))/PI
        p.set(-1.91*motion*(1-rise),h[1]+.11+rise*3.846,h[2]+3.93+rise*.54)
        t.set(0,h[1]+.18+rise*3.819,h[2]-.17)
        F=mix(close,open,rise)
      }else{
        const sweep=smooth(cut,1,u)
        p.set(1.98+motion*sweep*3.72,-53.55+1.84*sweep,-805.63+4.71*sweep)
        t.set(0,-50.67+1.98*sweep,-807.49-2.46*sweep)
        F=72-14*sweep
        exact=this.oldPhase<cut
      }
      rate=5.6;attention=6.1
      break
    }
    case 'reunion':{
      // Start inside the broken arch, then move into a profile for the flare.
      const arc=smooth(.55,.95,u)
      p.set(-1.12-10.81*arc,11.77+sin(u*PI)*3.84,-751.58+19.59*arc)
      t.copy(d);t.y+=3.04
      F=36-16*sin(PI*u)+18*arc;rate=5.25;attention=7.6
      const turn=smooth(RETURN.touchdown-.76,RETURN.finish-.24,g.elapsed)
      if(turn>0){
        // Resolve to the exact over-the-shoulder pose so control passes
        // back without a fade, a cut, or an extra correction of the lens.
        heading(dir,g.walkYaw,g.walkPitch)
        const shoulder=.59
        a.copy(v);a.y+=1.57
        b.copy(a).addScaledVector(dir,-4.6)
        b.x+=cos(g.walkYaw)*shoulder;b.z-=sin(g.walkYaw)*shoulder
        this.avoidWalls(g,a,b)
        p.lerp(b,turn)
        p.x-=1.72*sin(turn*PI)*motion
        a.addScaledVector(dir,6.6);a.y+=.41
        t.lerp(a,turn)
        F=mix(F,59,turn);rate=mix(5.25,17,turn);attention=mix(7.6,20,turn)
      }
      break
    }
    case 'ending':{
      finalCamera.getPoint(u,p);finalAim.getPoint(u,t)
      rate=4.12;attention=4.58;F=49-5*sin(PI*u);break
    }
    }
    // A straight line between an arbitrary walk view and a close-up can
    // carry the lens through the object or turn it through 180 degrees.
    // Stage dissolves the two valid views without visiting that line.
    const closeup=m=>m==='reading'||m==='puzzle'
    this.dissolve=!this.initial&&!f.snap&&(
      (s==='walk'&&closeup(this.oldMode))||(this.oldMode==='walk'&&closeup(s))||
      (s==='walk'&&this.oldMode==='walk'&&g.firstPerson!==this.oldFirst)||
      (s==='walk'&&this.oldMode==='reunion'&&g.firstPerson)||
      (s==='mounting'&&this.oldMode==='walk'&&(this.oldFirst||camera.position.distanceToSquared(p)>14))||
      (s==='dismounting'&&this.oldMode==='perched'&&camera.position.distanceToSquared(p)>25))
    this.oldFirst=g.firstPerson
    const doSnap=this.initial||exact||f.snap||this.dissolve||this.lastCut!==g.cameraCut
    this.lastCut=g.cameraCut
    if(doSnap){camera.position.copy(p);this.anchor.copy(t);this.roll=roll;this.fov=F}
    else {
      camera.position.lerp(p,1-Math.exp(-dt*rate))
      this.anchor.lerp(t,1-Math.exp(-dt*attention))
      this.roll=damp(this.roll,roll,5,dt);this.fov=damp(this.fov,F,5.6,dt)
    }
    camera.fov=this.fov;camera.near=g.indoors>.1?.062:.135
    m.lookAt(camera.position,this.anchor,up);q.setFromRotationMatrix(m)
    if(follow&&this.spine){
      // The upper digit sweeps back on recovery. Keep the lens inside
      // the shoulder line in Sable's local frame even on a fast reversal.
      a.set(1,0,0).applyQuaternion(this.spine.quaternion)
      const off=b.subVectors(camera.position,d).dot(a)
      const adjust=2.05*Math.tanh(off/2.05)-off
      const weight=follow*smooth(19.76,14.2,b.length())
      this.offsetLens.copy(a).multiplyScalar(adjust*weight)
    }else if(!doSnap&&(s==='flying'||s==='landing')){
      this.offsetLens.multiplyScalar(Math.exp(-dt*11))
    }else this.offsetLens.set(0,0,0)
    if(this.offsetLens.lengthSq()>1e-7){
      a.copy(camera.position)
      camera.position.add(this.offsetLens)
      this.avoidFlight(g,this.origin,camera.position)
      this.offsetLens.subVectors(camera.position,a)
    }else this.offsetLens.set(0,0,0)
    if(s==='flying'&&this.clearChase(g,this.origin,camera.position)){
      m.lookAt(camera.position,this.anchor,up);q.setFromRotationMatrix(m)
    }
    // During a rapid free look the camera trails the head turn. Keep
    // the rider inside the close lens, without steering an ordinary bank.
    if(s==='flying'&&g.cameraMode===1){
      if(this.cowl)this.cowl.getWorldPosition(a)
      else a.copy(this.origin)
      b.subVectors(a,camera.position).applyQuaternion(fit.copy(q).invert())
      const edge=max(Math.abs(b.x)/camera.aspect,Math.abs(b.y))/
        (max(.05,-b.z)*Math.tan(camera.fov*PI/360))
      if(edge>.55){
        m.lookAt(camera.position,a,up)
        q.slerp(fit.setFromRotationMatrix(m),.82*smooth(.55,1.49,edge))
      }
    }
    camera.quaternion.copy(q)
    this.readSide=doSnap?readSide:damp(this.readSide,readSide,attention,dt)
    this.readLift=doSnap?readLift:damp(this.readLift,readLift,attention,dt)
    if(Math.abs(this.readSide)+Math.abs(this.readLift)>.0001){
      const w=camera.aspect
      camera.setViewOffset(w,1,w*this.readSide,this.readLift,w,1)
    }else if(camera.view?.enabled)camera.clearViewOffset()
    else camera.updateProjectionMatrix()
    if(this.roll)camera.rotateZ(this.roll)
    camera.updateMatrixWorld()
    this.initial=false;this.oldMode=s;this.oldPhase=u
  }
}
