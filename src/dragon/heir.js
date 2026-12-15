import * as T from 'three'
import {V,Q,X,Y,TAU,mix,bell,smooth,clamp,signs,colour,group,between,Workshop,Rig} from './mesh.js'
import {orrel,trim,handRail} from './tack.js'

const coat=0x393c48,satin=0x76263b,shoe=0x443735,thread=0xb08752
const belt=0x643e32
const seatOffset=.843
const barRotation=side=>Q().setFromRotationMatrix(new T.Matrix4().makeBasis(V(0,side,0),V(0,0,1),V(side,0,0)))
const _v=V(),_u=V(),_k=V(),_e=new T.Euler(),_q=Q(),_qr=Q()
const _local=new T.Matrix4(),_hold=new T.Matrix4()
const _rail=V(),_ledge=V(),down=V(0,-1,0),downForward=V(0,-.75,-.66).normalize()
// The shortest swing from the neutral limb has no roll singularity when
// a knee or elbow passes horizontal during the mount.
function swingJoint(bone,next,neutral=down){
  bone.quaternion.setFromUnitVectors(neutral,_v.subVectors(next.position,bone.position).normalize())
}
function bodyPart(rig,side) {
  const s=side<0?'.L':'.R'
  return {
    side,gripRotation:barRotation(side),hip:rig.bone('Thigh'+s),knee:rig.bone('Shin'+s),ankle:rig.bone('Boot'+s),
    shoulder:rig.bone('UpperArm'+s),elbow:rig.bone('Forearm'+s),wrist:rig.bone('Glove'+s)
  }
}
function joint(a,b,out,axis,length){
  // Offset the hinge along a preferred plane. Squared distances prevent
  // flicker as a nearly straight leg reaches its furthest contact.
  _v.subVectors(b,a)
  const d=Math.max(.001,_v.length())
  _v.divideScalar(d)
  const h=Math.sqrt(Math.max(.00034,length*length-.25*d*d))
  _u.copy(axis).addScaledVector(_v,-axis.dot(_v)).normalize()
  out.lerpVectors(a,b,.5).addScaledVector(_u,h)
}
function rigging(anchor) {
  const rig=new Rig(anchor,'Heir armature')
  const pelvis=rig.bone('Pelvis'),chest=rig.bone('Ribcage'),head=rig.bone('Cowl')
  const limbs=signs.map(side=>bodyPart(rig,side))
  const cloak=rig.chain('Cape',6)
  function pose(f,frame){
    const {t,pitch,brake,flap,beat,mount=0}=f
    const flight=f.flight*mount,bank=f.bank*mount
    const run=frame.running??(frame.run?1:0)
    const walking=(frame.walk||0)*(1-mount)
    const stair=frame.heightAt?smooth(21.7,24.555,frame.player.x):0
    const grade=stair?frame.location?.gradient?.(frame.player.x,frame.player.z)??0:0
    const jumping=clamp((frame.jump||0)*2)*(1-mount)
    const climb=Math.sin(Math.PI*mount)
    const seatSide=frame.localPlayer?.x>0?1:-1
    const gait=(frame.mode==='walk'||frame.mode==='reunion'||frame.mode==='mounting'?(frame.gait||0):t*1.83)*TAU
    const load=flight*flap*Math.sin(beat-.96)
    const nod=Math.cos(t*1.96)*.002+Math.sin(t*1.43)*.003
    const strideHeight=Math.pow(Math.sin(gait),2)
    const bob=walking*(strideHeight*(.041+.02*run)-.034+run*.019)
    const tilt=-.027-walking*(.07+.18*run)-mount*(.128+.31*flight+load*.052-.21*pitch-.19*brake)-climb*.25
    const idle=frame.bind?0:(1-walking)*(1-mount)*(1-jumping)
    const lean=idle*(.62+.33*Math.sin(t*.77)+.15*Math.cos(t*1.24))
    const reach=idle*bell((Math.sin(t*.43)+1)/.092)
    const signal=smooth(4.5,3.92,frame.summon||0)*smooth(2.12,3.18,frame.summon||0)*(1-mount)
    const breathe=Math.sin(t*1.43)*idle
    const twist=-Math.sin(gait)*(.114+.074*run)*walking+lean*.133+.035*breathe-.090*signal
    const sway=Math.cos(gait)*walking*.033+.044*lean
    pelvis.position.set(sway,.964+bob-.049*jumping-.017*idle,.005+.027*lean)
    chest.quaternion.setFromEuler(_e.set(tilt-.038*idle,twist,flight*.39*bank+.031*walking*Math.sin(gait)-lean*.058,'YXZ'))
    chest.position.set(0,.177+nod,0).applyQuaternion(chest.quaternion).add(pelvis.position)
    pelvis.quaternion.setFromEuler(_e.set(tilt*.29,-twist*.54,flight*.21*bank+sway*.41+.055*lean,'YXZ'))
    head.position.set(0,.402,0).applyQuaternion(chest.quaternion).add(chest.position)
    const inspect=frame.mode==='reunion'?.26-.13*f.greeting:frame.focus==='sable'||f.greeting>0?.13:frame.focus?-.21:.014
    const glance=Math.sin(t*.58)*.085+Math.sin(t*.97)*.034
    head.quaternion.setFromEuler(_e.set(tilt*.29+.036*Math.sin(t*.72)+idle*inspect,
      glance+.29*twist+.37*bank+.14*idle*Math.sin(t*.26),bank*.13-.066*lean,'YXZ'))
    for(const {side,hip,knee,ankle,shoulder,elbow,wrist,gripRotation} of limbs){
      const a=gait+(side>0?Math.PI:0)
      const trailing=Math.sin(a),swing=Math.max(0,-trailing)
      const active=side===seatSide?1:-1
      const legSpread=smooth(.34,.83,mount)
      hip.position.set(.112*side,-.028,0).applyQuaternion(pelvis.quaternion).add(pelvis.position)
      // Feet travel linearly during ground contact, easing through recovery.
      const legBack=2*Math.asin(Math.cos(a))/Math.PI
      const reach=walking*((.481+.115*run)*(1-stair)+(.32-(1-run)*.16*grade)*stair)
      const toeOff=walking*bell((Math.cos(a)+1)/.30)
      const heel=walking*(.162+.14*run-.057*stair*run)*Math.sin(swing*Math.PI*.50)+.063*toeOff
      const front=-(reach*legBack)+jumping*side*.18
      ankle.position.set(side*(.125+.044*idle),.089+heel+jumping*(.127+.078*side),front+side*.109*idle)
      if(stair){
        const yaw=frame.actorYaw,p=frame.player,a=ankle.position
        const x=p.x+a.x*Math.cos(yaw)+a.z*Math.sin(yaw),z=p.z+a.z*Math.cos(yaw)-a.x*Math.sin(yaw)
        // During recovery, lift cleanly from the last tread and extend
        // to the next. Sampling directly under a swinging boot would jump
        // the ankle vertically by a full riser in a single rendered frame.
        const plant=u=>frame.heightAt(x,u,'boot')
        let support=plant(z)
        if(trailing<0&&grade>0){
          const t=.5+.5*legBack,dz=4*reach*Math.cos(yaw)
          const lift=plant(z+t*dz),land=plant(z-(1-t)*dz)
          support=mix(support,mix(lift,land,smooth(0,1,t)),grade)
        }
        a.y+=clamp(support-p.y+(frame.jump||0),-.31,.31)*stair*(1-jumping)+.048*swing*walking
      }
      ankle.position.lerp(_v.set(side*.807,.343,-.098),legSpread)
      ankle.position.y+=climb*(active>0?.42:.12)
      ankle.position.z-=climb*(active>0?.26:-.14)
      if(f.mounting&&active>0){
        const weight=smooth(.17,.345,mount)*(1-smooth(.425,.59,mount))
        _v.subVectors(_ledge,hip.position).clampLength(0,.89).add(hip.position)
        ankle.position.lerp(_v,weight)
      }
      _k.set(side*(.094+legSpread*.53),.03+legSpread*.3,-1)
      joint(hip.position,ankle.position,knee.position,_k,.432)
      knee.position.lerp(_v.set(side*.508,.714,-.257),legSpread)
      swingJoint(hip,knee)
      swingJoint(knee,ankle)
      ankle.quaternion.setFromEuler(_e.set(-.43*heel*2.6-.235*toeOff-.17*jumping-.07*legSpread+walking*.066*Math.max(0,Math.cos(a)),-(.093+idle*(side<0?.25:.115))*side,-side*legSpread*.42,'YXZ'))
      shoulder.position.set(side*(.195+.007*breathe),.294+side*.014*idle+.006*breathe+.015*signal,
        .001-.015*reach-.02*signal).applyQuaternion(chest.quaternion).add(chest.position)
      const grip=smooth(.15,.92,mount)
      const armAmp=walking*(.255+.108*run)
      wrist.position.set(side*(.264+.036*walking),-.307+.16*walking*run+.031*walking*Math.abs(trailing)+.145*jumping,
        -.073+Math.cos(a)*armAmp-.12*run*walking).applyQuaternion(chest.quaternion).add(chest.position)
      if(side>0){
        // The gloved hand rests on the fastener at the hip between steps.
        wrist.position.lerp(_v.set(.222+.017*Math.cos(t*1.03),1.101+.018*Math.sin(t*1.23),-.143),idle*(.84+.105*Math.sin(t*.86)))
        wrist.position.lerp(_v.set(.138,1.39,-.286),signal)
        if(f.greeting)wrist.position.lerp(_v.set(.261,1.365,-.482),f.greeting)
      }else{
        wrist.position.z+=idle*(-.035+.026*Math.sin(t*1.24))
        wrist.position.x-=.012*lean+.011*breathe
        wrist.position.y+=.035*lean+.008*breathe
        wrist.position.lerp(_v.set(-.212,1.018,-.154),reach)
      }
      // The first part of the climb bears on the wing. The fingers gather
      // over the leather rail as the rider puts weight into the seat.
      const lock=smooth(.49,.966,mount)
      wrist.position.lerp(_v.set(side*.184,1.152,-.337),grip)
      wrist.position.y+=climb*(active>0?.072:.29)
      wrist.position.z-=climb*.21
      wrist.position.lerp(_v.set(side*handRail.grasp,seatOffset+handRail.height+.04,handRail.depth+.095),lock)
      if(f.mounting){
        // Both gloves brace on the extended wing. Limit the target to
        // forearm reach so the hands release as the torso rises.
        const contact=f.mounting*(1-smooth(.19,.41,mount))
        _v.copy(_rail);_v.x=side*Math.max(.108,side*_v.x+.133)
        _v.y=Math.min(_v.y,shoulder.position.y+.035)
        _v.sub(shoulder.position).clampLength(0,.615).add(shoulder.position)
        wrist.position.lerp(_v,contact)
      }
      _k.set(side*(.22+.32*grip+.21*idle+.037*breathe),-.36-grip-.39*signal-.34*(f.mounting||0),.89-.203*idle)
      joint(shoulder.position,wrist.position,elbow.position,_k,.321)
      swingJoint(shoulder,elbow)
      swingJoint(elbow,wrist,downForward)
      wrist.quaternion.setFromEuler(_e.set(.17+grip*1.06-.42*walking*Math.cos(a)+idle*(side>0?.34:.11)+.041*breathe,
        -side*.08+.12*reach,-side*.04-idle*(side>0?.48:.03)+.36*reach-.06*breathe,'YXZ'))
      if(f.mounting)wrist.quaternion.slerp(_q.setFromEuler(_e.set(1.117,.13*side,-.135*side)),f.mounting*(1-smooth(.19,.43,mount)))
      if(side>0&&signal)wrist.quaternion.slerp(_q.setFromEuler(_e.set(2.19,-.105,-.46,'YXZ')),signal)
      if(lock)wrist.quaternion.slerp(gripRotation,lock)
      if(frame.bind){ankle.quaternion.identity();wrist.quaternion.identity()}
    }
    for(let i=0;i<cloak.length;i++){
      const b=cloak[i],v=i/(cloak.length-1)
      const billow=flight*.39+walking*(.11+.09*run)+.13*mount+.027*idle
      const wave=(.024+.023*walking+.025*flight)*Math.sin(t*(3.51+flight*4.4)-v*3.83)
      const y=.374-.815*v+Math.pow(v,1.5)*billow*.81
      const z=.108+.058*v+v*v*billow+wave*v
      b.position.set(v*v*(Math.sin(t*1.19)*.072+bank*.26+.018*idle),y,z).applyQuaternion(chest.quaternion).add(chest.position)
      b.quaternion.copy(chest.quaternion).multiply(_q.setFromEuler(_e.set(-v*(billow*.92+wave*2.7),v*bank*.21,v*wave*.78)))
    }
  }
  return {rig,pelvis,chest,head,limbs,cloak,pose}
}

// Horizontal profile rings are deliberately noncircular at shoulders and
// knees. Baked folds use a finer pitch than the animated cloth silhouette.
function tailoring(w,key,rows,tint,weight,wrinkle=0,cols=24) {
  const s=w.surface(key)
  s.grid(cols,rows.length-1,(u,v,i,j)=>{
    const [y,rx,rz,cx=0,cz=0]=rows[j]
    const a=TAU*u
    const fold=(Math.cos(a*11+v*5.6)+.64*Math.sin(7*a-v*8.2)+.34*Math.cos(20*a+3.5*v))*wrinkle
    const p=V(cx+Math.cos(a)*(rx+fold),y,cz+Math.sin(a)*(rz+fold))
    const c=typeof tint==='function'?tint(u,v,j):tint
    s.vert(p,c,u*1.7,v*1.46,typeof weight==='function'?weight(p,j):weight)
  },true,true)
}
function ridingCoat(w,b){
  const {pelvis,chest}=b
  const torso=p=>between(pelvis,chest,smooth(.949,1.24,p.y))
  tailoring(w,'velvet',[
    [.926,.239,.157],[.937,.233,.154],[.959,.218,.146],[.996,.195,.133],
    [1.052,.155,.117],[1.137,.159,.111],[1.211,.181,.128],[1.296,.207,.143],
    [1.374,.225,.142],[1.431,.238,.13],[1.469,.198,.099],[1.496,.111,.091],[1.519,.084,.081]
  ],(u,v)=>colour(coat,.86+.13*Math.sin(TAU*u*8+v*3.5)),torso,.0036)
  tailoring(w,'hide',[[1.021,.165,.127],[1.027,.169,.13],[1.088,.166,.128],[1.096,.163,.126]],belt,torso,.001)
  for(const y of [1.025,1.090])w.band('hide',[0,y,0],[.168,0,0],[0,0,.129],.0048,thread,torso(V(0,y,0)))
  w.tube('gold',[[-.042,1.087,-.133],[.042,1.087,-.133],[.042,1.032,-.133],[-.042,1.032,-.133],[-.042,1.087,-.133]],.007,trim,torso(V(0,1.056,0)),7)
  // High oxblood collar, folded lapels and the double row of shank buttons.
  tailoring(w,'velvet',[[1.424,.153,.124],[1.488,.149,.123],[1.508,.138,.116],[1.525,.139,.117]],satin,chest,.0018)
  for(const side of signs){
    const p=(x,y,z)=>V(side*x,y,z)
    const collar=[p(.126,1.492,-.070),p(.139,1.452,-.105),p(.115,1.411,-.133),p(.097,1.352,-.144),p(.061,1.267,-.151),p(.036,1.196,-.133)]
    const panel=w.surface('velvet')
    panel.grid(4,5,(u,v,i,j)=>{
      const p=collar[j].clone()
      p.x+=side*(u-.5)*(.065-.052*v)
      p.z+=.011*Math.cos(Math.PI*u)-.011*Math.sin(Math.PI*u)
      panel.vert(p,colour(satin,.8+.22*u),u,v,chest)
    })
    w.tube('gold',collar.map(v=>v.clone().add(V(0,0,-.015))),.0027,trim,chest,5)
    for(let j=0;j<5;j++){
      const y=1.144+j*.059
      w.oval('gold',p(.052+.006*j,y,-.115-.007*j),[.011,.011,.006],trim,torso(V(0,y,0)),null,8,5)
    }
    const button=p(.168,1.454,-.097)
    w.oval('gold',button,[.028,.026,.014],trim,chest,null,12,9)
    w.tube('gold',[button,p(.156,1.431,-.138),p(.092,1.399,-.168),p(0,1.376,-.179)],.0049,trim,chest,5)
    w.tube('hide',[p(.172,.994,-.034),p(.203,1.041,-.046),p(.172,1.109,-.037)],[.039,.038,.02],belt,torso(V(0,1.041,0)),8)
  }
  // Open riding skirts split at the front and back. The two panels settle
  // against the thighs when the rider straddles the saddle.
  for(const {side,hip} of b.limbs){
    const skirt=w.surface('velvet')
    const part=v=>between(pelvis,hip,.93*smooth(.04,.66,v))
    const panel=(u,v,offset=0)=>{
      const a=-1.738+3.57*u+.65*v*(1-u)
      const x=.105+.013*v+.004*Math.cos(3.54*v)
      const r=.138+.007*Math.sin(13*a+v*1.25)+.012*v+offset
      const z=.013+.019*v
      const drop=.14+.187*smooth(.22,.91,u)
      return V(side*(x+r*Math.cos(a)),.993-drop*v,z+(r+.037)*Math.sin(a))
    }
    skirt.grid(26,12,(u,v)=>{
      const c=u<.042||v>.94?0x42242e:coat
      skirt.vert(panel(u,v),colour(c,(.74+.13*Math.sin(43*u+v*1.65))*(1-.31*v)),u,v,part(v))
    },side<0)
    w.tube('hide',Array.from({length:13},(_,i)=>panel(.033,i/12,.003)),.0036,0x89534a,i=>part(i/12),6)
    w.tube('hide',Array.from({length:27},(_,i)=>panel(i/26,.981,.004)),.003,0x6f4937,part(.981),5)
  }
  // An old folio case and brass catch on the belt.
  w.oval('hide',[.207,.974,.018],[.059,.089,.077],belt,pelvis,null,12,8)
  w.oval('gold',[.263,.98,.012],[.008,.014,.014],trim,pelvis,null,7,5)
}
// A short riding cape covers the join between hood, shoulder and mantle.
// Its weight sits on the chest instead of following the swinging upper arm.
function capelet(w,{chest}){
  const section=(a,t)=>{
    const c=Math.cos(a),s=Math.sin(a),arm=Math.abs(c),back=Math.max(0,s),front=Math.max(0,-s)
    const fold=(.0047*Math.cos(a*16+t*1.3)+.0023*Math.sin(a*23-t*3.5))*t
    const rise=.059*Math.sin(t*Math.PI)
    const width=.153+.158*t+rise*.72+fold
    const radius=.15+(.043+.064*back-.019*front)*t+(.008+.018*back)*Math.sin(t*Math.PI)+fold
    const y=1.526-.125*t+.017*Math.sin(t*3.2)-.072*t*t*(back**5+arm**9)-.006*front
    return V(c*width,y,s*radius+.007*t)
  }
  const base=1.5*Math.PI+.54,arc=TAU-1.08
  const yoke=w.surface('velvet')
  yoke.grid(52,8,(u,v)=>{
    const a=base+arc*u
    const shade=(.66+.13*Math.cos(16*a+v*1.3)+.15*Math.sin(v*4.2))
    const shadeBase=v>.87?0x593037:0x3d404e
    yoke.vert(section(a,v),colour(shadeBase,shade),u*3.2,v*.49,chest)
  })
  for(const [t,r,key,c] of [[1,.0054,'hide',0x4e2725],[.913,.0029,'gold',thread],[.832,.0018,'gold',0x9a7c59],[.137,.0034,'hide',0x6d4137]]){
    const hem=Array.from({length:57},(_,j)=>{
      const p=section(base+arc*j/56,t)
      p.x*=1.012;p.z*=1.019
      return p
    })
    w.tube(key,hem,r,c,chest,5)
  }
  for(const s of signs){
    const seam=Array.from({length:9},(_,j)=>section(s>0?base:base+arc,j/8))
    w.tube('hide',seam,.006,0x502428,chest,6)
    const clasp=section(s>0?base+.205:base+arc-.205,.615)
    clasp.z-=.007
    w.oval('gold',clasp,[.024,.024,.013],trim,chest,null,10,7)
    w.oval('velvet',clasp.clone().add(V(0,0,-.011)),[.015,.014,.006],0x722337,chest,null,9,6)
    for(let j=0;j<3;j++){
      const loop=Array.from({length:10},(_,i)=>{
        const u=i/9
        return clasp.clone().lerp(V(s*.016,1.397,-.185),u).add(V(0,-(.019+j*.012)*Math.sin(Math.PI*u),-.021*Math.sin(Math.PI*u)-.004))
      })
      w.tube('gold',loop,.0023,0xa67c44,chest,5)
    }
    // Folded, tapering welts radiate from a decorated shoulder seam.
    for(const angle of [.69,1.17,1.59,2.25]){
      const piping=[],points=[]
      for(let k=0;k<=9;k++){
        const v=k/10
        const p=section(1.5*Math.PI+s*(angle+.105*v),v)
        p.x*=1.014;p.y+=.002;p.z*=1.018
        piping.push(p)
        points.push(.00315+.00213*Math.sin(Math.PI*v))
      }
      w.tube('velvet',piping,points,0x262330,chest,6)
    }
  }
  const pendant=V(0,1.395,-.19)
  w.oval('gold',pendant,[.025,.032,.010],trim,chest,null,12,8)
  w.oval('velvet',pendant.clone().add(V(0,0,-.007)),[.021,.026,.006],0x48162c,chest,null,12,8)
  orrel(w,pendant.clone().add(V(0,0,-.014)),V(-1,0,0),Y,.017,chest)
  // The tall collar rolls toward the hood. Its upper border is left
  // supple so the head can turn down toward the hand and signet.
  tailoring(w,'velvet',[
    [1.486,.161,.15],[1.493,.163,.156],[1.505,.158,.154],[1.521,.153,.149],
    [1.531,.158,.15],[1.542,.154,.146],[1.548,.157,.147],[1.552,.155,.146]
  ],(u,v)=>colour(0x48242d,.73+.11*Math.sin(30*u+v*4)),chest,.0012,32)
  for(const y of [1.493,1.548])w.band('gold',[0,y,0],[.16,0,0],[0,0,.15],.0028,thread,chest,36)
}

function cowl(w,b){
  const head=b.head
  // The heir wears a fitted hood and mourning veil. Only the brow and
  // warm patch of skin behind the opening catch direct light.
  w.oval('velvet',[0,1.661,.006],[.112,.149,.108],0x130f12,head,null,24,16)
  const hood=w.surface('velvet')
  const profile=[
    [1.485,.151,.125,.008,.54],[1.529,.143,.143,.009,.70],[1.558,.131,.152,.013,.87],
    [1.618,.128,.153,.013,.89],[1.668,.133,.162,.006,.78],[1.697,.133,.169,-.001,.67],[1.714,.136,.17,-.009,.59],[1.744,.128,.168,-.01,.46],
    [1.772,.116,.14,-.018,.34],[1.788,.102,.126,-.012,.26],[1.809,.078,.095,.004,.15],[1.822,.043,.056,.013,.04],[1.826,.001,.001,.016,0]
  ]
  function cut(u,j,lining=0){
    const [y,rx,rz,z,hole]=profile[j],v=j/(profile.length-1)
    const a=1.5*Math.PI+hole+u*(TAU-2*hole),front=Math.max(0,-Math.sin(a))
    const tuck=(1-smooth(.33,.86,v))*(.0063*Math.cos(a*3+v*4.63)+.0047*Math.cos(11*a-v*4))
    const crinkle=tuck+(.0033*Math.sin(7*a+v*2.31)+.0017*Math.sin(13*a+v*6))*(1-smooth(.66,1,v))
    const outer=1-lining*.23
    const drop=front**9*(.081+.007*Math.cos(2*a))*smooth(.29,.55,v)*(1-smooth(.66,1,v))
    const p=V(Math.cos(a)*(rx+crinkle)*outer,y+crinkle*.46-drop,z+Math.sin(a)*(rz+crinkle)*outer)
    const shade=.79+.15*Math.sin(7*a+v*2.31)+.075*Math.cos(a*12-v*4.1)
    return {p,shade}
  }
  for(const lining of [0,1]){
    hood.grid(54,profile.length-1,(u,v,i,j)=>{
      const {p,shade}=cut(u,j,lining)
      hood.vert(p,colour(lining?0x25171d:0x383943,shade),u*1.75,v,head)
    },!lining)
  }
  for(const edge of [0,1]){
    // The aperture turns inward at the binding. This hem hides both the
    // hairline and the cut edge of the veil from a side view.
    const line=[],threadLine=[]
    hood.grid(4,profile.length-1,(u,v,i,j)=>{
      const p=cut(edge,j,u).p
      p.z-=Math.sin(Math.PI*u)*.006
      hood.vert(p,colour(0x4b1c2a,.37+.53*(1-u)),u*.2,v,head)
      if(!i)line.push(p)
      if(i===1)threadLine.push(p.clone().add(V(0,0,-.006)))
    },edge>0)
    w.tube('velvet',line,.0067,0x58212c,head,7)
    w.tube('gold',threadLine,.002,thread,head,5)
  }
  // Lapped centre seam and twin lines of fine saddle stitch.
  const seam=(u,lift)=>profile.slice(0,-1).map((_,i)=>cut(u,i).p.add(V(0,.0006,lift)))
  w.tube('velvet',seam(.5,.002),.0039,0x26232d,head,6)
  for(const u of [.488,.512])w.tube('velvet',seam(u,.0029),.0017,0x655049,head,5)
  function facePoint(x,y){
    const eye=bell((Math.abs(x)-.036)/.025)
    const bridge=bell(x/.011)*bell((y-1.645)/.038)
    const orbit=eye*bell((y-1.669)/.012)
    const brow=eye*bell((y-1.688)/.012)
    const cheek=bell((Math.abs(x)-.049)/.023)*bell((y-1.648)/.016)
    const z=.109*Math.sqrt(Math.max(0,1-(x/.102)**2))
    return V(x,y,-.006-z-.022*bridge+.006*orbit-.007*brow-.005*cheek)
  }
  const face=w.surface('complexion')
  face.grid(42,31,(u,v)=>{
    const x=(u-.5)*.195,y=mix(1.605,1.746,v)
    const p=facePoint(x,y)
    const recess=bell((Math.abs(x)-.037)/.032)*bell((y-1.672)/.016)
    const shade=.42*smooth(1.699,1.644,y)*smooth(.092,.045,Math.abs(x))*(1-.71*recess)
    p.z+=.036*smooth(1.684,1.736,y)
    face.vert(p,colour(0x996753,shade+.009),u,v,head)
  },true)
  for(const side of signs){
    // Narrow wet line, sclera, iris and eyelid share the orbital surface.
    const eyes=w.surface('wet'),lid=[],brow=[],edges=[]
    eyes.grid(24,8,(u,v,i,j)=>{
      const x=side*(.018+.034*u)
      const h=Math.sin(Math.PI*u)
      const y=1.6685+.003*u+(.010*v-.0045)*h
      const p=facePoint(x,y)
      p.z-=.001+.002*h
      const r=Math.hypot(x-side*.035,y-1.6705)
      const c=r<.003?0x080708:r<.0056?0x514333:0x847469
      eyes.vert(p,colour(c,.58-.32*v),u,v,head)
      if(j===8){
        lid.push(p)
        const f=facePoint(x,1.672+.003*u+.0078*h)
        f.z-=.0013
        edges.push(f)
      }
    },side>0)
    for(let i=0;i<=17;i++){
      const u=i/17
      const point=facePoint(side*(.012+u*.052),1.683+.006*Math.sin(3.14*u)-u*.0011)
      point.z-=.0013
      brow.push(point)
    }
    w.tube('velvet',lid,.0012,0x231a17,head,5)
    w.tube('complexion',edges,.0015,0x583526,head,6)
    w.tube('velvet',brow,brow.map((_,i)=>.0005+.0028*Math.sin((i+3)*Math.PI/21)),0x291b16,head,6)
    const light=facePoint(side*.033,1.672)
    light.z-=.0031
    w.oval('wet',light,[.0009,.0007,.0004],0xd9bb8f,head,null,6,4)
    for(let j=0;j<6;j++){
      const x=.068+.0036*j
      w.tube('horn',[V(side*x,1.742,-.081),V(side*(x-.003),1.696,-.092),V(side*(x+.002),1.64,-.087),V(side*(x+.013),1.564,-.076)],
        [.004,.006,.004,.001],0x422e24,head,5)
    }
  }
  const veil=w.surface('velvet')
  veil.grid(48,24,(u,v)=>{
    const a=TAU*u
    const ridge=Math.cos(19.2*v+Math.cos(a)*2.1+.4*Math.sin(a*3))
    const front=Math.max(0,-Math.sin(a))
    const depth=.112+ridge*.004+.019*front**7+.011*bell((v-.8)/.22)
    const y=1.526+.122*v+.011*front**7*v+.004*Math.cos(a)*v
    const p=V(Math.cos(a)*(.112+.006*ridge),y,Math.sin(a)*depth)
    veil.vert(p,colour(0x41212a,.52+.17*ridge+.15*front),u,v,head)
  },true,true)
}
function sleeves(w,l){
  const {side,shoulder,elbow,wrist}=l
  const points=[],radii=[],weights=[]
  // Gather the broadcloth above the elbow and let a pair of softer pleats
  // settle against the reinforced cuff. Each fold drifts around the arm.
  const cut=[
    [-.11,.038],[-.06,.065],[.03,.083],[.12,.088],[.24,.081],[.32,.079],
    [.38,.084],[.421,.082],[.457,.077],[.504,.079],[.604,.075],[.69,.073],
    [.741,.077],[.785,.07],[.814,.076],[.855,.074],[.9,.068],[.941,.065],
    [1,.068],[1.08,.069],[1.135,.073],[1.184,.066],[1.234,.071],[1.28,.069],
    [1.36,.066],[1.414,.063],[1.45,.066],[1.499,.063],[1.545,.058],
    [1.619,.054],[1.73,.049],[1.98,.043]
  ]
  for(const [s,r] of cut){
    const p=s<1?shoulder.position.clone().lerp(elbow.position,s):elbow.position.clone().lerp(wrist.position,s-1)
    points.push(p);radii.push(r)
    weights.push(s<1?between(shoulder,elbow,smooth(.65,1,s)*.5):between(elbow,shoulder,.5*smooth(1.31,1,s)))
  }
  const fold=(a,v,j)=>{
    const s=cut[j][0],t=s*29+Math.sin(a+.45)*2.9
    return .03*Math.cos(a*7+s*2.8)+.024*Math.sin(a*4-s*3.8)
      +(.045+.027*bell((s-.9)/.16))*Math.sin(t+a*2)
      +.024*Math.cos(t*1.7+a*3)
  }
  w.tube('velvet',points,radii,(u,v,j)=>colour(coat,.91+fold(u*TAU,v,j)*2.3),i=>weights[i],24,
    {ridge:(a,v,j)=>1+fold(a,v,j),flat:.953,wrap:1.32,repeat:1.8})
  for(const [start,stop,rad,key,c] of [[.51,.96,.061,'hide',0x533737],[.53,.57,.065,'gold',thread],[.86,.915,.057,'gold',thread]]){
    const a=elbow.position.clone().lerp(wrist.position,start)
    const b=elbow.position.clone().lerp(wrist.position,stop)
    w.tube(key,[a,b],[rad,rad*(start===.51?.85:1)],c,elbow,14)
  }
  const braid=[.539,.581,.75,.857,.919].map(v=>elbow.position.clone().lerp(wrist.position,v).add(V(side*(.074-.021*v),0,0)))
  w.tube('hide',braid,.005,0x37211e,elbow,6)
  for(const i of [1,2,3]){
    w.oval('gold',braid[i],[.005,.009,.009],trim,elbow,null,7,5)
  }
  const p=(x,y,z)=>wrist.position.clone().add(V(side*x,y,z))
  w.oval('hide',p(.004,-.032,-.006),[.041,.067,.054],shoe,wrist,null,14,9)
  for(let j=-1;j<=1;j++){
    const z=j*.021
    w.tube('hide',[p(.03,-.002,z*.75),p(.046,-.03,z*.83),p(.041,-.054,z),p(.03,-.073,z*1.3)],
      [.0015,.0026,.0026,.0015],0x704b3c,wrist,5)
  }
  for(let i=0;i<4;i++){
    const z=(i-1.5)*.024
    const y=.124-.012*Math.abs(i-1)
    w.tube('hide',[p(.009,-.061,z),p(.007,-y+.014,z),p(-.017,-y-.018,z),p(-.041,-y-.012,z-.004)],
      [.016,.015,.013,.008],shoe,wrist,7)
    if(side>0&&i===1){
      const center=p(.01,-.091,z)
      w.band('gold',center,V(.017,0,0),V(0,0,.017),.0049,trim,wrist,12,TAU,0,5)
      w.oval('gold',p(.026,-.091,z),[.007,.015,.015],0x86653a,wrist,null,9,7)
      orrel(w,p(.032,-.091,z),V(0,0,-1),Y,.013,wrist)
    }
  }
  w.tube('hide',[p(-.018,-.023,-.029),p(-.036,-.052,-.067),p(-.048,-.083,-.059)],[.024,.02,.012],shoe,wrist,8)
}
function breeches(w,l){
  const {side,hip,knee,ankle}=l
  const p=hip.position.clone(),k=knee.position.clone(),a=ankle.position.clone()
  const t=(v)=>p.clone().lerp(k,v)
  const s=(v)=>k.clone().lerp(a,v)
  w.tube('velvet',[t(-.05),t(.1),t(.31),t(.54),t(.75),t(.88),t(1),s(.08),s(.15),s(.33)],
    [.106,.113,.108,.094,.082,.074,.071,.074,.076,.072],0x504950,
    j=>between(hip,knee,smooth(4,8,j)),14,{ridge:(a,v)=>1+.049*Math.sin(a*5+v*4)+.038*Math.cos(a*2+v*35)})
  w.tube('hide',[s(.14),s(.21),s(.31),s(.51),s(.71),s(.846),s(.91),s(1.06)],
    [.073,.075,.080,.065,.049,.053,.051,.042],shoe,knee,16,{ridge:(a,v)=>1+.024*Math.sin(a*5+v*3)+.034*Math.cos(4*a+v*32)})
  for(const [top,bottom,r,c] of [[.14,.238,.082,belt],[.155,.18,.084,thread],[.83,.92,.057,belt]]){
    w.tube('hide',[s(top),s(bottom)],r,c,knee,14)
    w.oval('gold',s((top+bottom)/2).add(V(side*r,0,0)),[.009,.014,.021],trim,knee,null,8,5)
  }
  // A stacked leather heel sits below the arch and a narrow welt follows
  // the toe. The boot last tapers independently at the instep and heel.
  const boot=w.surface('hide')
  const rows=[
    [.001,.000,.000,-.059,0x161519],[.002,.049,.129,-.060,0x19181b],
    [.014,.054,.131,-.060,0x251f1d],[.020,.055,.131,-.060,0x5b4737],
    [.023,.051,.128,-.060,0x2e2322],[.034,.051,.127,-.060,shoe],
    [.052,.050,.119,-.055,shoe],[.068,.048,.103,-.041,shoe],
    [.088,.046,.076,-.019,shoe],[.122,.048,.059,-.006,shoe],
    [.145,.050,.055,.001,shoe]
  ]
  const contour=(x,p)=>Math.sign(x)*Math.abs(x)**p
  boot.grid(24,rows.length-1,(u,v,i,j)=>{
    const [y,rx,rz,cz,dye]=rows[j]
    const angle=TAU*u
    const front=contour(Math.sin(angle),.78)
    const z=cz+rz*front
    const arch=bell((z+.034)/.041)
    const taper=1-.103*smooth(-.087,.041,z)-.105*arch
    const x=rx*contour(Math.cos(angle),.88)*taper
    const relief=1-smooth(.035,.089,y)
    const rise=.017*smooth(-.113,-.018,z)+.006*smooth(-.162,-.19,z)
    boot.vert(V(a.x+x,y+relief*rise,z),colour(dye,.86+.14*Math.sin(2*angle)),u,v,ankle)
  },true,true)
  tailoring(w,'hide',[
    [.001,.001,.001,a.x,.021],[.001,.041,.041,a.x,.021],
    [.017,.043,.043,a.x,.021],[.030,.044,.043,a.x,.021]
  ],0x211c1b,ankle,0,20)
  const rear=[]
  for(const q of [.20,.33,.51,.7,.85]){
    const r=.058+.023*bell((q-.31)/.17)
    rear.push(s(q).add(V(0,0,r)))
  }
  w.tube('hide',rear,.003,0x6c5145,knee,5)
  const seam=[]
  for(let j=0;j<=12;j++){
    const q=j*Math.PI/12
    seam.push(V(a.x+.047*Math.cos(q),.042+.026*Math.sin(q),-.122-.003*Math.sin(q)))
  }
  w.tube('hide',seam,.002,0x705442,ankle,5)
}
function mantle(w,b){
  const panel=w.surface('velvet'),cloth=b.cloak
  const row=(v)=>{const k=v*(cloth.length-1),i=Math.min(cloth.length-2,Math.floor(k));return between(cloth[i],cloth[i+1],k-i)}
  function field(u,v,lining=0){
    const x=u*2-1
    const gather=.023*Math.cos(u*TAU*5.36+v*.93)+.008*Math.sin(49*u+v*4)+.012*Math.sin(u*16.9+v*6.25)
    const y=1.493-.888*v-.086*x*x*(1-v)+(.079*Math.sin(u*TAU*1.5)+.134*x+.091*x*x)*v*v
    const z=.139+.057*smooth(0,.204,v)+.105*v-.089*x*x+gather*(.23+.77*smooth(0,.44,v))+lining
    const width=.156+.097*smooth(.062,.306,v)+.041*Math.sin(v*Math.PI)+v*v*.102
    return V(x*width,y,z)
  }
  for(const lining of [false,true]){
    panel.grid(42,24,(u,v)=>{
      const edge=Math.min(u,1-u,v,1-v)
      const tint=lining?0x952e43:edge<.04?0x533b41:0x71283c
      panel.vert(field(u,v,lining?-.008:0),colour(tint,.88+.11*Math.cos(27*u+v*2)),u,v*1.25,row(v))
    },!lining)
  }
  // Fold the lining over the edges so it stays closed as the hem lifts.
  for(const u of [0,1]){
    panel.grid(2,24,(a,v)=>{
      const p=field(u,v,-.008*a)
      p.x+=(u-.5)*.004*Math.sin(Math.PI*a)
      panel.vert(p,0x462533,a*.033,v*1.25,row(v))
    },u===1)
  }
  panel.grid(42,2,(u,v)=>{
    const p=field(u,1,-.008*v)
    p.y-=.002*Math.sin(Math.PI*v)
    panel.vert(p,0x56293a,u,v*.033,row(1))
  })
  for(const side of [.036,.964]){
    const line=Array.from({length:25},(_,i)=>field(side,i/24,.003))
    w.tube('gold',line,.0037,thread,i=>row(i/24),5)
  }
  const hem=Array.from({length:43},(_,i)=>field(i/42,.94,.005))
  w.tube('gold',hem,.004,thread,row(.94),5)
  // Embroider the division marks into the cloth. Solve the raised thread
  // against the actual folds and share the cape's joint weights, including
  // the separate ninth segment that reappears after the crypt.
  const threads=['gold','seal'].map(key=>w.surface(key))
  const offsets=threads.map(s=>s.positions.length/3)
  const centerY=field(.5,.367).y
  orrel(w,V(0,centerY,0),X,Y,.098,row(.367),'gold',0xc49b63)
  for(const [n,s] of threads.entries()){
    const xyz=s.positions
    for(let i=offsets[n];i<xyz.length/3;i++){
      const x=xyz[3*i],y=xyz[3*i+1]
      let v=.367-(y-centerY)/.88,u=.5
      for(let j=0;j<4;j++){
        u=.5+x/(2*field(1,v).x)
        v+=(field(u,v).y-y)/.888
      }
      xyz[3*i+2]=field(u,v,.0053+xyz[3*i+2]*.65).z
      const [a,b,t]=row(v)
      s.joints[i*4]=a.slot;s.joints[i*4+1]=b.slot
      s.weights[i*4]=1-t;s.weights[i*4+1]=t
    }
  }
  for(const side of signs){
    // A hanging stem and double embroidered edge frame the missing segment.
    const motif=[],braid=[]
    for(let j=0;j<=24;j++){
      const v=j/24
      const x=.5+side*(.115+.167*Math.sin(v*Math.PI*.84))*(1-v)
      motif.push(field(x,.437+v*.282,.006))
      braid.push(field(.5+side*(.431-.018*Math.sin(19*v)),v,.007))
    }
    w.tube('gold',motif,.0026,thread,i=>row(.437+i/24*.282),5)
    w.tube('gold',braid,.0021,thread,i=>row(i/24),5)
  }
}
export function heir(rider,seat,materials,wings) {
  const anchor=group('Heir pose',rider)
  const b=rigging(anchor)
  b.pose({t:0,mount:0,flight:0,flap:0,bank:0,pitch:0,beat:0,brake:0},{bind:true})
  b.rig.bind()
  const w=new Workshop(anchor,materials,b.rig)
  ridingCoat(w,b)
  capelet(w,b)
  cowl(w,b)
  for(const l of b.limbs){sleeves(w,l);breeches(w,l)}
  mantle(w,b)
  w.finish()
  function pose(f,frame){
    const m=f.mount
    if(m>0||f.mounting){
      // World-space seat correction keeps the pelvis fixed at the pommel
      // throughout bank, pitch and the downward beat, including the last
      // frame of a mount where the simulation changes coordinate systems.
      seat.updateWorldMatrix(true,false)
      rider.updateWorldMatrix(true,false)
      _local.copy(rider.matrixWorld).invert().multiply(seat.matrixWorld)
      _local.decompose(_v,_q,_u)
      _u.set(0,-seatOffset,0).applyQuaternion(_q)
      _v.add(_u)
      const lift=Math.sin(m*Math.PI)
      anchor.position.copy(_v).multiplyScalar(smooth(.08,.944,m))
      anchor.position.y+=lift*(.58+.18*m)
      _u.set(0,0,-.219*lift).applyQuaternion(_q)
      anchor.position.add(_u)
      _qr.setFromAxisAngle(Y,f.climbSide*Math.PI*.5).premultiply(_q)
      const ready=frame.mode==='mounting'?smooth(.33,.467,frame.transition):1
      anchor.quaternion.identity().slerp(_qr,f.mounting*ready).slerp(_q,smooth(.19,.97,m))
    }else{
      anchor.position.set(0,0,0)
      anchor.quaternion.identity()
    }
    if(f.mounting){
      anchor.updateWorldMatrix(true,false)
      const arm=wings[f.climbSide>0?1:0].arm
      arm[0].parent.updateWorldMatrix(true,false)
      _hold.copy(anchor.matrixWorld).invert().multiply(arm[0].parent.matrixWorld)
      _rail.copy(arm[3].position).add(_v.set(.147*f.climbSide,.229,-.05)).applyMatrix4(_hold)
      _ledge.lerpVectors(arm[3].position,arm[2].position,.28)
        .add(_v.set(.051*f.climbSide,.286,.069)).applyMatrix4(_hold)
    }
    b.pose(f,frame)
  }
  return {pose,rig:b.rig,anchor,feet:b.limbs.map(l=>l.ankle)}
}
