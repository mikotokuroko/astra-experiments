import * as T from 'three'
import {V,Q,X,Z,TAU,mix,bell,smooth,clamp,colour,signs,randomStream,coord,aimChain,onChain,sample} from './mesh.js'

// [distance along Z, neutral height, half-width, half-depth]. The cervical
// arch, breast, mobile flank, pelvis and caudal taper have separate rhythms.
const section=[
  [-4.71,3.87,.36,.36],[-4.45,4.00,.385,.42],[-4.16,4.13,.39,.46],
  [-3.86,4.15,.41,.50],[-3.56,4.06,.44,.52],[-3.27,3.88,.47,.56],
  [-3.02,3.62,.50,.61],[-2.75,3.34,.54,.68],[-2.46,3.1,.59,.76],
  [-2.12,2.88,.665,.87],[-1.76,2.71,.81,1.03],[-1.36,2.57,.94,1.19],
  [-.93,2.50,1.005,1.25],[-.47,2.46,1.02,1.22],[0,2.44,.965,1.12],
  [.43,2.4,.87,1.04],[.84,2.34,.80,.96],[1.26,2.30,.85,.94],
  [1.66,2.26,.90,.925],[2.06,2.21,.81,.81],[2.43,2.15,.65,.65],
  [2.79,2.10,.54,.54],[3.14,2.06,.48,.48],[3.50,2.03,.43,.44],
  [3.86,2.01,.39,.405],[4.22,2.01,.349,.365],[4.58,2.0,.32,.33],
  [4.94,2.0,.29,.295],[5.3,2.01,.26,.265],[5.66,2.02,.224,.235],
  [6.02,2.03,.197,.208],[6.38,2.05,.173,.18],[6.74,2.08,.155,.161],
  [7.10,2.12,.138,.141],[7.46,2.15,.118,.125],[7.82,2.16,.104,.108],
  [8.18,2.16,.086,.093],[8.54,2.15,.069,.074],[8.90,2.13,.05,.056],
  [9.26,2.1,.035,.042],[9.62,2.08,.003,.004]
]
const width=section.map(r=>r[2]), depth=section.map(r=>r[3])
const end=section.length-1
const _d=V(),_rot=Q()

// Common lateral sway keeps the hind feet alongside the moving tail.
export const tailSway=(u,t,bank)=>u*u*(.55*Math.sin(1.7*t-u*5.5)+bank*3.3)
export function backbone(rig) {
  const bones=rig.chain('Spine',section.length)
  const skull=rig.bone('Atlas')
  const seat=rig.bone('Saddle')
  const euler=new T.Euler(0,0,0,'YXZ')
  let incline=0
  function pose(f) {
    const {t,flight,crouch,bank,pitch,breath,beat,flap,look,nod,drop}=f
    const sway=(1-flight)*Math.sin(.72*t)*.038
    const rocking=flight*flap*Math.sin(beat-.84)
    const h= -drop + rocking*.125
    for(let i=0;i<=end;i++){
      const [z,y]=section[i],b=bones[i]
      const rib=bell((i-12)/4.0)
      b.position.set(sway*rib,y+h+rib*breath*.053,z)
      b.scale.set(1+rib*breath*.028,1+rib*breath*.017,1)
      if(i<10){
        const s=(10-i)/10,j=(10-i)*.1
        const compress=1-.23*flight
        b.position.y+=j*(.11*Math.sin(t*.71+.2*j)-nod*1.54-crouch*.42)
        b.position.y-=flight*(y-2.91)*smooth(.05,.82,s)
        b.position.y+=flight*(Math.sin(beat+.5*s)*flap*.088-.56*pitch)*s
        b.position.z-=flight*.68*s
        b.position.z+=crouch*s*.19+nod*s*.1
        b.position.x+=s*Math.sin(.94*t-.3*s)*.07
        const arc=look*s*.71
        const radius=(b.position.z+2.1)*compress
        b.position.x+=radius*Math.sin(arc) -bank*flight*s*s*.61
        b.position.z+=radius*(Math.cos(arc)-1)
      }
      if(i>18){
        const u=(i-18)/(end-18)
        const arch=smooth(.01,.59,u)
        const rest=section[i][3]+.035+(1-arch)*(1.30-drop*.93)+bell((u-.94)/.09)*.16
        b.position.y=mix(rest+bell((u-.32)/.2)*.14,
          y+h+u*(Math.sin(t*1.26-u*5.3)*.22+Math.sin(beat-u*3.8)*flap*.29+pitch*1.18),flight)
        b.position.x+=(1-flight)*(1.20*Math.sin(u*5.4)*u + .24*u*u*Math.sin(t*.75-u*5.4))
          + flight*tailSway(u,t,bank)
        b.position.z-= (1-flight)*(arch*.62+u**4*.52) + flight*u*u*bank*bank*.82
      }
    }
    aimChain(bones)
    for(let i=0;i<11;i++){
      const k=1-i/11
      bones[i].quaternion.multiply(_rot.setFromAxisAngle(Z,k*(-.11*look-.32*bank*flight)))
    }
    skull.position.copy(bones[0].position)
    const tilt=-.09-.18*nod+.038*Math.sin(t*.81)+.07*flight-.18*pitch
    const yaw=look*1.08+Math.sin(t*.59)*.043+flight*bank*.38
    // Set the final pitch from the actual Atlas joint after the neck turns.
    // The eyes take over directly under the chin or behind either shoulder.
    let target=0
    if(f.attention>0&&f.face){
      const dx=f.face.x-skull.position.x,dz=f.face.z-skull.position.z
      const horizontal=Math.hypot(dx,dz)
      const ahead=-(dx*Math.sin(yaw)+dz*Math.cos(yaw))
      const desired=Math.atan2(f.face.y+1.58-skull.position.y,horizontal)
      const safe=Math.max(1-f.protect,smooth(2.042,2.438,ahead))
      target=clamp(desired-tilt,-.351,.077)*smooth(1.17,2.,ahead)*safe*f.attention
    }
    incline+=(target-incline)*(1-Math.exp(-(f.dt||0)*(target>incline?8.61:6.74)))
    skull.quaternion.setFromEuler(euler.set(
      tilt+incline,
      yaw,
      -.14*look+.038*Math.sin(t*.49)+flight*bank*.48))
    seat.position.copy(bones[14].position).add(_d.set(0,1.34+breath*.019,.04))
    seat.quaternion.setFromEuler(euler.set(.02*rocking,0,.016*Math.sin(.79*t)-.012*breath))
  }
  return {bones,skull,seat,pose}
}
export function flank(t,a) {
  const x= Math.cos(a),y=Math.sin(a)
  const r=sample(width,t),h=sample(depth,t)
  const mu=bell((t-12)/4.2),hip=bell((t-17.8)/2.8)
  const breast=mu*bell((y+.28)/.57)
  const tendons=(.031*Math.cos(6*a+t*.33)+.017*Math.sin(11*a-t*.57)+.009*Math.cos(17*a+t*1.6))
  const base=1+tendons+breast*.094+hip*.078*bell((y-.24)/.31)
  const barrel=(1-mu*.34*smooth(.27,.99,y))*(1+.058*bell((y+.64)/.26))
  const px=x*r*base*barrel
  const py=y*h*(1+tendons*.39+.049*bell(x/.25))
  return [px,py]
}
function scuteColour(t,a) {
  const y=Math.sin(a),x=Math.cos(a)
  const ash=.55+.22*Math.cos(a*7+Math.sin(t*.93))+.14*Math.cos(a*16+t*1.71)+.08*Math.cos(a*33+t*3.23)
  const patch=smooth(.27,.92,ash)*smooth(-.92,-.21,y)
  const belly=smooth(-.52,-.87,y+.075*Math.sin(t*1.16+3*a))
  return colour(0x242b36).lerp(colour(0x435262),ash*.92)
    .lerp(colour(0x796150),patch*.40)
    .lerp(colour(0xa7a08e),belly*.9).multiplyScalar(.93+.17*Math.sin(t*3.07+a*6)+.05*x)
}
export function buildBody(work,body) {
  const spine=body.bones,s=work.surface('skin'),rand=randomStream(473)
  let ring
  const coat=work.scaledSkin(spine,44,3,(u,v,i)=>{
    const t=v*end,a=u*TAU
    if(i===0)ring=onChain(spine,t)
    const [x,y]=flank(t,a)
    s.vert(coord(ring.p,ring.q,x,y,0),scuteColour(t,a),u*5,v*13,ring.w)
  })
  // Gular and belly shields wrap obliquely around the keel.
  const scale=work.surface('plates')
  for(let t=.1;t<31;t+=.62){
    scale.grid(10,4,(u,v)=>{
      const a=mix(-2.32,-.82,u),b=(v-.5)*Math.min(.84,2*t)+.31*Math.sin(u*Math.PI)
      const wrap=Math.sin(u*Math.PI),lip=Math.sin(Math.PI*v)
      const lift=-.012+.056*lip*wrap**.4
      const shade=(.48+.58*smooth(0,.74,v))*(.68+.25*wrap+.15*rand())
      coat.vertex(a,t+b,lift,colour(0x969081,shade),u,v,.88*smooth(.031,-.012,lift))
    })
  }
  // Real relief silhouettes are concentrated on the cheek of the neck and
  // the leading edges of the shoulders where glancing light catches them.
  for(const side of signs)for(let row=0;row<8;row++){
    const angle=1.29-row*.282
    for(let t=.27+(row%2)*.25;t<34;){
      const r=sample(width,t)
      const a=(side===1?angle:Math.PI-angle)+(rand()-.5)*.046
      const w=.389+rand()*.074
      const len=(.96+rand()*.19)*(.10+.215*r)
      const hue=(row===1&&rand()>.34)?0x695a47:rand()<.12?0x484247:0x3e4c56
      const tint=colour(hue,.77+rand()*.44).lerp(scuteColour(t,a),.33)
      const pitch=Math.max(.24,len*1.76)
      if(rand()>.047)coat.scute(a,t,w,pitch*1.51,Math.min(.051,r*.077),tint,-side*.15)
      t+=pitch
    }
  }
  // The last rows narrow into the tail barbs at different lengths.
  for(const side of signs)for(let row=0;row<8;row++){
    const angle=1.29-row*.282
    for(let t=34.05+(row%2)*.12;t<37.6-row*.34;t+=.22){
      const a=(side===1?angle:Math.PI-angle)+.025*Math.sin(18*t+row)
      const taper=smooth(37.6-row*.34,34,t)
      coat.scute(a,t,.39,.331,sample(width,t)*.064*(.48+.52*taper),scuteColour(t,a),-side*.08)
    }
  }
  // Keratin spines blend into separate basal collars and smaller side spurs.
  for(let t=.24;t<39.6;){
    const k=onChain(spine,t)
    const r=sample(width,t),h=sample(depth,t)
    const l=(.24+.31*bell((t-4)/3.8)+.15*bell((t-19)/3))*(.79+.38*rand())*smooth(39,24,t)
    const saddle=smooth(10.6,8.7,t)+smooth(15.8,18,t)
    const rise=l*saddle
    const base=Math.min(r*.32,.16)
    if(rise>.026) {
      const points=[],rr=[]
      for(let j=0;j<=7;j++){
        const a=j/7
        points.push(coord(k.p,k.q,(rand()-.5)*.015*a,h*.954+rise*(1.46*a-.34*a*a),-.06+rise*(.24*a+.72*a*a)))
        rr.push((.018+(1-a)**.87)*base*.85)
      }
      work.tube('horn',points,rr,(u,v)=>colour(0x24252b).lerp(colour(0x8b806e),v**2.68),k.w,11,
        {flat:1.8,up:X,ridge:(a,v)=>1+.072*Math.sin(5*a+1.7*v)})
      for(const side of signs){
        const p=(i,j,z)=>coord(k.p,k.q,i*side,j,z)
        work.tube('horn',[p(r*.43,h*.72,-.04),p(r*.54+rise*.22,h*.84+rise*.22,.05),p(r*.56+rise*.36,h*.84+rise*.37,.09+rise*.42)],
          [base*.5,base*.29,.002],colour(0x514d46,.91+rand()*.38),k.w,7)
      }
    }
    t+=.61+.29*rand()
  }
  // Barbed paddle guarding the very end of the tail.
  for(const side of signs)for(let j=0;j<5;j++){
    const t=35.1+.75*j,k=onChain(spine,t)
    const rad=(.065+.18*bell((j-2)/1.6))
    const p=(x,y,z)=>coord(k.p,k.q,x*side,y,z)
    work.tube('horn',[p(.025,0,0),p(rad*.61,.045,.15),p(rad,.038,.34),p(rad*.8,.024,.63)],
      [.053,.044,.021,.001],0x59524b,k.w,7,{flat:.73})
  }
}
