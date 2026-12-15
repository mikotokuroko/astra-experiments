import * as T from 'three'
import {V,X,Y,Z,TAU,mix,smooth,bell,colour,randomStream,coord,aimChain,onChain,sample} from './mesh.js'

// The thumb is free. Five elongated digits support the hand membrane.
// [horizontal reach from carpus, aft reach, falling tip, folded X/Y/Z]
const fingers=[
  [5.26,3.92,.46,1.24,2.33,4.64],
  [4.24,5.78,.91,1.62,1.86,4.48],
  [2.48,6.72,1.04,1.89,1.36,3.95],
  [.18,6.73,1.14,2.04,1.15,3.34],
  [-1.85,5.76,1.28,2.08,1.25,2.68],
]
const SEG=8
const E=3,W=7
const leadingRadius=[.28,.365,.292,.224,.199,.141,.107,.131]
const drive=(a,force)=>Math.cos(a)*force*(Math.cos(a)>0?.99:.54)
const _a=V(),_b=V(),_c=V()
function interpolate(p,first,last,t,dx,dy,dz){
  p.lerpVectors(first,last,t)
  const sin=Math.sin(t*Math.PI)
  p.x+=dx*sin;p.y+=dy*sin;p.z+=dz*sin
}
export function wingRig(rig,side) {
  const label='Ala.'+(side>0?'R':'L')
  const arm=rig.chain(label+'.Arm',W+1)
  const fingersRig=fingers.map((_,i)=>rig.chain(label+'.Digit'+(i+1),SEG+1))
  const border=Array.from({length:SEG+1},()=>V())
  const inner=Array.from({length:SEG/2+1},()=>V())
  const shoulder=arm[0].position, elbow=arm[E].position,wrist=arm[W].position
  function pose(f){
    const {t,flight,crouch,beat,flap,bank,pitch,brake,breath,drop}=f
    const dive=smooth(-.15,-.9,pitch)*flight*(1-brake)
    const sideBeat=beat+side*bank*.1
    const cushion=(f.apron||0)*(1-.78*smooth(.13,.87,Math.cos(sideBeat-.87)))
    const load=flap*(1-.13*side*bank)*(1-.48*cushion)
    const arch=.132+.16*brake-.10*dive
    const strut=drive(sideBeat,load)+arch+.15*side*bank
    const recovery=Math.max(0,-Math.sin(sideBeat-.52))**2*load
    const fore=drive(sideBeat-.44,load)+.052-.56*recovery+.15*side*bank+.19*brake
    const s=smooth(0,.93,flight), fan=smooth(.11,1,flight)
    const twitch=Math.sin(t*.84+side*.62)*.048+breath*.036
    const part=side===f.climbSide?(f.mounting||0):0
    const spring=Math.sin(beat-.84)*flight*flap*.125
    shoulder.set(side*.695,3.005-drop+breath*.052+spring,-1.32)
    const swept=dive*.67+recovery*.24
    const armSpan=2.54-.94*swept
    _a.set(side*(.695+armSpan*Math.cos(strut)),shoulder.y+armSpan*Math.sin(strut),.09+swept*1.03)
    // Crouch and offer the inner elbow as a step, then lift the elbow
    // and sweep it aft as the near boot clears the scale-covered ridge.
    const offer=part*(1-smooth(.31,.69,f.mount||0))
    elbow.set(side*(1.76+crouch*.12+twitch*.27+.34*offer),3.34-drop+twitch-.44*part-.78*offer,
      1.23+.56*part-(2.02-(f.railOffset||0))*offer).lerp(_a,s)
    elbow.x+=side*.29*Math.sin(Math.PI*s)
    const carpus=2.51-.92*swept
    _b.set(_a.x+side*carpus*Math.cos(fore),_a.y+carpus*Math.sin(fore),_a.z-2.46+swept*1.45+brake*.44)
    wrist.set(side*(1.55+.13*crouch+twitch*.6+.54*part),5.13-drop+twitch-1.77*part,
      -1.48-.05*breath+2.39*part+.58*offer).lerp(_b,s)
    wrist.x+=side*.77*Math.sin(Math.PI*s)
    wrist.y+=.57*Math.sin(Math.PI*s)
    for(let i=1;i<E;i++)interpolate(arm[i].position,shoulder,elbow,i/E,side*.081,.087,-.03)
    for(let i=E+1;i<W;i++)interpolate(arm[i].position,elbow,wrist,(i-E)/(W-E),side*.095,.074,.054)
    aimChain(arm,Z)
    for(let k=0;k<fingers.length;k++){
      const [extent,trail,fall,rx,ry,rz]=fingers[k]
      const joint=fingersRig[k]
      const tuck=.57*dive+.16*recovery
      for(let j=0;j<=SEG;j++){
        const u=j/SEG,arc=Math.sin(Math.PI*u)
        // The bend travels from humerus to distal phalanges. During recovery
        // the wrist pronates first, then the outer fingers collapse slightly.
        const twist=drive(sideBeat-.61-u*.74,load)-.087+.12*side*bank+brake*.33-.57*recovery
        const reach=extent*(1-tuck)+tuck*.24
        const lift=(Math.sin(twist)*Math.max(0,reach)+.32*side*bank-(fall+.5*brake)
          +.52*flap*Math.sin(sideBeat-.93-u*.82)*(trail/6.7))*u
        const sweep=trail*(1-.16*swept)+Math.max(extent,0)*tuck*1.39
        const curve=arc*(1-k*.17)*.8
        const flyingX=side*(reach*Math.cos(twist)*u+curve)
        const flyingY=lift+arc*(.31+.06*k)+Math.sin(t*3.3+u*5.8+side*.45)*.047*u
        const flyingZ=sweep*u-arc*(1.12-k*.26)-.44*brake*u
        const foldedX=side*(rx-1.61-.17*crouch+arc*(.37+.15*k)+arc*.55*crouch)
        const foldedY=(ry-5.13+.47*drop+1.61*part)*u+arc*(1.37-.32*k-.48*part)
        const foldedZ=(rz+1.48-1.49*part)*u+arc*(.33-.13*k)
        const p=joint[j].position
        p.set(
          wrist.x+mix(foldedX*u,flyingX,fan)+side*Math.sin(fan*Math.PI)*u*(.98-k*.15),
          wrist.y+mix(foldedY,flyingY,fan)+Math.sin(fan*Math.PI)*u*1.38,
          wrist.z+mix(foldedZ,flyingZ,fan))
      }
      aimChain(joint,Y)
    }
    // A sixth seam runs down the ulna, then from elbow to pelvis. The
    // second patch closes the space under the arm without a visible crack.
    for(let j=0;j<=SEG/2;j++){
      border[j].copy(arm[W-j].position)
      const u=j/(SEG/2)
      inner[j].set(side*(.69+.15*Math.sin(u*Math.PI)),mix(shoulder.y,2.46-drop,u)+.37*flight*Math.sin(u*Math.PI),mix(shoulder.z,2.43,u))
    }
    for(let j=1;j<=SEG/2;j++)interpolate(border[SEG/2+j],elbow,inner[SEG/2],j/(SEG/2),side*.12,.39*flight,.04)
  }
  return {side,arm,fingersRig,border,inner,pose}
}

export function buildWing(work,{side,arm,fingersRig}) {
  const rand=randomStream(side>0?113:571)
  const s=work.surface('skin')
  let ring
  const coat=work.scaledSkin(arm,22,5,(u,v,i)=>{
    if(!i)ring=onChain(arm,v*W)
    const a=u*TAU
    const r=sample(leadingRadius,v*W)*(1+.056*Math.sin(a*5+v*5)+.048*Math.cos(8*a-v*4))
    const p=coord(ring.p,ring.q,r*Math.cos(a),r*.94*Math.sin(a),0)
    const tint=colour(0x323d4c).lerp(colour(0x55463e),.44+.36*Math.cos(a*2+v*3))
    s.vert(p,tint,u*1.86,v*5.7,ring.w)
  })
  // Distinct ulna and radius, visible on the inside of the fold.
  const radius=[],radii=[],parts=[]
  for(let i=0;i<=16;i++){
    const u=i/16,k=onChain(arm,E+u*(W-E))
    radius.push(k.p.clone().add(V(.039*side,.021,.19*Math.sin(Math.PI*u))))
    radii.push(.045+.041*Math.sin(Math.PI*u));parts.push(k.w)
  }
  work.tube('plates',radius,radii,0x413f44,j=>parts[j],10)
  for(let t=.3;t<W-.22;t+=.194){
    const r=sample(leadingRadius,t)
    for(let j=-1;j<=1;j++){
      const angle=(side<0?Math.PI:0)+side*(j*.52-.49)
      coat.scute(angle,t+.084*Math.abs(j),.793,.30,.012+r*.084,
        colour(rand()<.28?0x635348:0x434954,.73+rand()*.58),side*.08)
    }
  }
  const wrist=arm[W],p=(x,y,z)=>wrist.position.clone().add(V(side*x,y,z))
  work.tube('skin',[p(-.13,-.01,.154),p(-.05,.005,.076),p(.018,.022,-.026),p(.038,.071,-.128)],
    [.119,.148,.132,.093],0x353c46,wrist,13,{flat:.77})
  // The old carpal hook is shorter on the left.
  const l=side<0?.72:1
  work.tube('horn',[p(0,0,-.05),p(.04,.055,-.16),p(.088,.134,-.28),p(.113,.244*l,-.38*l-.05),
    p(.112,.489*l,-.495*l),p(.081,.606*l,-.464*l)],
    [.126,.113,.088,.06,.031,side<0?.013:.002],
    (u,v)=>colour(0x27272c).lerp(colour(0xa39279),v**2.7),wrist,13,{ridge:(a,v)=>1+.066*Math.sin(a*7+v)})
  for(let k=0;k<fingersRig.length;k++){
    const digit=fingersRig[k],f=work.surface('plates')
    f.grid(10,SEG*3,(u,v,i)=>{
      if(!i)ring=onChain(digit,v*SEG)
      const a=u*TAU
      const joints=bell((v-.36)/.038)+bell((v-.735)/.03)
      const r=(.089-.072*v+joints*.018)*(k===0?1.35:.87)
      const p=coord(ring.p,ring.q,r*Math.cos(a),r*Math.sin(a)*.89,0)
      const pigment=colour(0x2b2b37).lerp(colour(0x6a5348),.27+.31*v+.15*Math.sin(4*a))
      f.vert(p,pigment,u,v*3,ring.w)
    },false,true)
    const end=digit[SEG],tip=(x,y,z)=>coord(end.position,end.quaternion,x,y,z)
    work.tube('horn',[tip(0,0,-.11),tip(0,0,0),tip(0,-.025,.152),tip(0,-.096,.257)],
      [.026,.029,.019,.001],0x746858,end,7)
    // Small spurs on the exposed leading edge.
    if(k===0)for(let j=1;j<SEG;j++){
      const bone=digit[j],p=(x,y,z)=>coord(bone.position,bone.quaternion,x*side,y,z)
      work.tube('horn',[p(.014,.004,0),p(.11,.048,.09),p(.22,.11,.25)],[.066,.046,.002],0x534c48,bone,7)
    }
  }
}

// Membrane panels are evaluated in rest-local metres from the same joints as
// the bony spars. This avoids shrinkage artifacts from interpolating joints
// rotating in opposite directions during a full fold.
export function membranes(root,materials,wing) {
  const {arm,fingersRig,border,inner,side}=wing
  const pos=[],col=[],uv=[],indices=[],patches=[]
  const rand=randomStream(971+(side>0?17:0))
  function patch(left,right,steps,cols,which) {
    const offset=pos.length/3,last=left.length-1
    const count=steps*last
    const params=[]
    for(let j=0;j<=count;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/count
      const rib=Math.sin(u*Math.PI)
      const crease=Math.exp(-Math.min(u,1-u)*19)
      const sin=Math.sin(v*Math.PI)
      const scar=which===1&&side<0?.23*bell((u-.37)/.089):which===2&&side>0?.145*bell((u-.62)/.064):0
      const nick=which<4?(.029*(rand()-.17)+scar+.035*bell((u-.82)/.046)):0
      const ripple=(.25+.23*Math.sin(TAU*(u*3.24+v*.23))+.24*Math.sin(TAU*(u*7.3-v*.73)))*rib
      const hem=which<4?rib**.82*(.39+.15*which+nick*3.9):0
      params.push([rib*sin,rib*Math.sin(v*1.81),hem*v**5,ripple*sin,rib*v,crease])
      pos.push(0,0,0)
      const base=colour(0x31272f).lerp(colour(0x905456),(.25+.43*sin+.18*v+.07*rand())*(1-crease*.83))
      base.lerp(colour(0x262630),.71*smooth(.85,1,v)+.41*(1-smooth(0,.46,v)))
      if(which>=4)base.multiplyScalar(.74)
      col.push(base.r,base.g,base.b)
      uv.push(u*(.65+.35*v)+which*.163+side*.069,v*.94+side*which*.142)
      if(i&&j){
        const d=offset+j*(cols+1)+i
        const a=d-cols-2,b=a+1,c=d-1
        indices.push(a,b,c,c,b,d)
      }
    }
    patches.push({left,right,cols,offset,count,steps,params,which})
  }
  const seams=fingersRig.map(bones=>bones.map(b=>b.position))
  for(let k=0;k<seams.length;k++)patch(seams[k],seams[k+1]||border,4,17,k)
  const gusset=[arm[0].position,arm[1].position,arm[2].position,arm[3].position]
  const under=Array.from({length:5},()=>V())
  patch(under,inner,4,11,5)
  const g=new T.BufferGeometry()
  const attr=new T.Float32BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position',attr)
  g.setAttribute('color',new T.Float32BufferAttribute(col,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(indices)
  g.boundingSphere=new T.Sphere(V(0,2,0),14)
  const skin=new T.Mesh(g,materials.membrane)
  skin.name='Hand and arm membrane '+(side>0?'R':'L')
  skin.castShadow=true
  skin.receiveShadow=true
  root.add(skin)
  // A rectangular strip has a fixed neighbourhood. Centred derivatives are
  // both smoother at long thin triangles and cheaper than rebuilding an
  // indexed normal accumulator for every frame.
  const ns=new T.Float32BufferAttribute(new Float32Array(pos.length),3).setUsage(T.DynamicDrawUsage)
  g.setAttribute('normal',ns)
  function normals(offset,cols,count){
    const a=attr.array,n=ns.array,row=(cols+1)*3
    let k=offset*3
    for(let j=0;j<=count;j++)for(let i=0;i<=cols;i++,k+=3){
      const r=i===cols?k:k+3,l=i===0?k:k-3
      const b=j===count?k:k+row,t=j===0?k:k-row
      const x=a[r]-a[l],y=a[r+1]-a[l+1],z=a[r+2]-a[l+2]
      const u=a[b]-a[t],v=a[b+1]-a[t+1],w=a[b+2]-a[t+2]
      const nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u
      const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz+1e-14)
      n[k]=nx*inv;n[k+1]=ny*inv;n[k+2]=nz*inv
    }
    // The fan converges to one point at the wrist.
    n.copyWithin(offset*3,offset*3+row,offset*3+2*row)
  }
  function update(f){
    const {flight,flap,beat,t,brake}=f
    const fold=1-smooth(.23,.89,flight)
    const load=.21+.15*flap*Math.sin(beat-.71)+brake*.125
    const billow=flight*load
    const twist=t*3.47+side*.31
    for(let j=0;j<=4;j++)under[j].copy(border[4+j])
    for(const {left,right,cols,offset,count,steps,params,which} of patches){
      let vertex=0
      for(let j=0;j<=count;j++){
        const seg=Math.min(Math.floor(j/steps),left.length-2),r=j/steps-seg
        const v=j/count
        _a.lerpVectors(left[seg],left[seg+1],r)
        _b.lerpVectors(right[seg],right[seg+1],r)
        const lag=Math.sin(beat-v*1.45-1.15)
        const flutter=Math.sin(twist-v*8.7+which)*.029
        for(let i=0;i<=cols;i++){
          const u=i/cols, [inflation,twistLift,scallop,ripple,flutterTip]=params[vertex]
          _c.lerpVectors(_a,_b,u)
          if(which===5){
            const p=(1-u)*E, k=Math.min(E-1,Math.floor(p))
            _c.x+= (mix(gusset[k].x,gusset[k+1].x,p-k)-mix(gusset[3].x,gusset[0].x,u))*(1-v)
            _c.y+= (mix(gusset[k].y,gusset[k+1].y,p-k)-mix(gusset[3].y,gusset[0].y,u))*(1-v)
            _c.z+= (mix(gusset[k].z,gusset[k+1].z,p-k)-mix(gusset[3].z,gusset[0].z,u))*(1-v)
          }
          const bunch=fold*(inflation*.13+ripple*.093)
          const edge=flutter*flutterTip
          const x=_c.x+side*(bunch+edge*.27-.18*scallop*(1-fold))
          let y=_c.y+inflation*billow+fold*.53*scallop+ripple*.085 +flight*lag*flap*twistLift*.19+edge
          const z=_c.z-scallop*(.41+.59*flight)+ripple*.061
          if(which>=4&&Math.abs(x)<2.3&&z>.12&&z<2.74){
            // The inner membrane drapes above the flexed thigh, even when
            // the humerus leads the wrist into a deep downstroke.
            const ridge=3.08-.84*f.drop-.69*(z-1.49)**2-.82*(Math.abs(x)-.95)**2
            const blend=smooth(.38,.85,flight)*smooth(2.28,1.58,Math.abs(x))
            y+=Math.max(0,ridge-y)*blend
          }
          attr.setXYZ(offset+vertex++,x,y,z)
        }
      }
      normals(offset,cols,count)
    }
    attr.needsUpdate=true
    ns.needsUpdate=true
  }
  return {skin,update}
}
