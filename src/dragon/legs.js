import {V,Q,X,Y,Z,TAU,mix,bell,smooth,colour,randomStream,coord,aimChain,onChain,sample} from './mesh.js'
import {tailSway} from './spine.js'

// Each row gives the anchored stance, airborne tuck and two muscle radii.
// The knees point forward and the hocks backward. Claws roll with the wrist.
const front=[
  [.72,2.80,-1.38,.72,2.80,-1.38,.31,.32],
  [.91,2.54,-1.38,.91,2.54,-1.38,.435,.50],
  [1.03,2.18,-1.15,1.03,2.28,-1.04,.41,.45],
  [1.09,1.85,-.90,1.08,2.04,-.74,.365,.381],
  [1.10,1.58,-.77,1.12,1.84,-.37,.342,.365],
  [1.16,1.35,-1.03,1.05,1.56,-.57,.36,.363],
  [1.23,1.02,-1.37,.91,1.35,-.93,.302,.313],
  [1.27,.67,-1.67,.77,1.23,-1.21,.217,.226],
  [1.29,.46,-1.77,.70,1.15,-1.33,.22,.222],
  [1.31,.29,-1.86,.63,1.04,-1.34,.25,.173],
  [1.31,.19,-2.02,.55,.94,-1.39,.30,.135],
  [1.31,.17,-2.13,.52,.89,-1.41,.23,.087]
]
const rear=[
  [.57,2.64,1.79,.57,2.64,1.79,.37,.49],
  [.78,2.42,1.73,.78,2.42,1.73,.53,.65],
  [.93,2.18,1.54,.93,2.18,1.69,.585,.68],
  [1.12,1.91,1.30,1.04,1.86,1.60,.47,.56],
  [1.22,1.57,1.09,.98,1.68,1.80,.328,.345],
  [1.26,1.39,1.39,.979,1.63,2.16,.298,.361],
  [1.31,1.24,1.88,.931,1.58,2.47,.29,.31],
  [1.33,1.09,2.25,.858,1.60,2.78,.212,.235],
  [1.35,1.01,2.43,.794,1.67,2.91,.185,.19],
  [1.38,.79,2.37,.75,1.71,3.20,.155,.163],
  [1.4,.49,2.25,.69,1.74,3.47,.153,.166],
  [1.41,.29,2.17,.64,1.74,3.70,.2,.16],
  [1.41,.19,2.03,.62,1.66,3.92,.29,.15],
  [1.41,.16,1.87,.61,1.61,4.04,.235,.09]
]
export function legRig(rig,side,hind){
  const rows=hind?rear:front,n=rows.length-1
  const name=(hind?'Hind':'Fore')+(side<0?'.L':'.R')
  const bones=rig.chain(name,n+1),paw=rig.bone(name+'.Paw')
  const base=Q(),tuck=Q(),curl=Q()
  function pose(f){
    const air=f.gear??f.flight
    const brace=f.brake*air
    // The bind pose has an open foot. Curl only after the feet clear the pad
    // and let the toes fan out again as Sable brakes or reaches for stone.
    const grip=hind?smooth(.29,.96,f.gear??0)*(1-smooth(.06,.84,f.brake)):0
    // Roll the folded claws inward while leaving room for the tail to swing.
    const clear=hind?smooth(.33,.86,f.gear??0)*(1-smooth(.54,.94,f.brake)):0
    const drift=clear?tailSway(.3-.059*f.brake,f.t,f.bank)+.062*f.bank:0
    const lift=air*f.flap*Math.sin(f.beat-(hind?1.6:.92))*.08
    const stride=f.stride||0
    const step=f.step||0
    const phase=step + (side<0?0:Math.PI)+(hind?Math.PI+.56:0)
    const stance=side*(hind?.14:-.10)
    for(let i=0;i<=n;i++){
      const row=rows[i]
      const t=i/n,w=smooth(.18,.86,t)
      const fold=bell((t-(hind?.32:.36))/.22)
      const reach=bell((t-.66)/.19)
      const shift=f.drop*(1-smooth(hind?.34:.25,.94,t))
      const toe=(hind?-1:1)*f.crouch
      const x=mix(row[0],row[3],air)+fold*f.crouch*.25+reach*f.crouch*.16-.062*w*f.bank*side
      const y=mix(row[1],row[4],air)-shift+lift+(hind?.12:.065)*reach*f.crouch
        -.52*brace*w + stride*w*Math.max(0,Math.sin(phase))*.36
      const z=mix(row[2],row[5],air)+w*(1-air)*(stance-.17*toe)+fold*(hind?-.52:.43)*f.crouch
        +reach*(hind?.14:-.11)*f.crouch+stride*Math.cos(phase)*w*.65-brace*w*.46
      const foldBack=grip*smooth(.42,.92,t)
      const beside=clear*smooth(.46,.89,t)*((.282+.068*Math.abs(f.bank))*side+drift)
      bones[i].position.set(x*side+beside,
        y+foldBack*(.185+.075*side),z-foldBack*(.094+.124*side))
    }
    aimChain(bones,X)
    paw.position.copy(bones[n-1].position)
    base.setFromAxisAngle(Y,-side*(.13-.093*grip))
    tuck.setFromAxisAngle(X,hind?-2.87:-1.54)
    paw.quaternion.copy(base).multiply(tuck.slerp(base,1-air))
    if(hind){
      // The final link bends at the knuckles, independent of the ankle.
      paw.quaternion.multiply(curl.setFromAxisAngle(Z,-side*grip*(.294+.077*side)))
      const toes=bones[n]
      toes.position.set(0,.013,-.192).applyQuaternion(paw.quaternion).add(paw.position)
      toes.quaternion.copy(paw.quaternion).multiply(curl.setFromAxisAngle(X,-grip*(.766+.081*side)))
      toes.scale.set(1-.31*grip,1,1-.053*grip)
    }
  }
  return {rows,bones,paw,side,hind,pose}
}
const toeSpread=1.07
const toeLength=(hind,a)=>.55-.063*a*a+(hind?.02:0)
// Pad centre and average talon tip in paw space, before mirroring the foot.
export function pawContact(hind,a) {
  const length=toeLength(hind,a),spread=a*toeSpread
  return [.197*spread,-length*.84,.208*spread,-length-.1675]
}
export function buildLeg(work,{rows,bones,paw,hind,side}) {
  const rand=randomStream(137+(hind?14:0)+side)
  const end=rows.length-1,last=hind?end-1:end
  const surface=work.surface('skin')
  const a=rows.map(p=>p[6]),b=rows.map(p=>p[7])
  let ring
  const coat=work.scaledSkin(bones,23,3,(u,v,i)=>{
    const t=last*v
    if(!i)ring=onChain(bones,t)
    const ang=u*TAU
    const tendon=1+.045*Math.sin(ang*4+t*.73)+.031*Math.cos(ang*7-t*.5)
    // The triceps and the extensor mass overlap across the outside bend.
    const sleeve=hind?0:.136*bell((t-4.35)/1.38)*(.5+.5*Math.cos(ang))
    const x=Math.cos(ang)*sample(b,t)*(tendon+sleeve)
    const y=Math.sin(ang)*sample(a,t)*(tendon+.61*sleeve)
    const p=coord(ring.p,ring.q,x,y,0)
    let crease=0
    if(!hind){
      // Ease the inside of the bend across the joint. Without this the
      // shoulder and forearm rings double back on one another in a crouch.
      const crook=smooth(.19,.98,Math.cos(ang))
      p.y+=crook*(.137*bell((t-2.99)/.81)-.18*bell((t-4.84)/1.02))
      p.z-=crook*(.105*bell((t-3.54)/1.07)+.068*bell((t-5.08)/.72))
      crease=.87*smooth(.16,.79,Math.cos(ang))*bell((t-4.37)/1.11)
    }
    const shade=.79+.21*Math.cos(ang*3+t*.42)+.09*Math.sin(t*3.6)
    const tint=colour(0x374451,shade).lerp(colour(0x645c52),smooth(.14,.85,-Math.sin(ang)*side)*.6)
    surface.vert(p,tint,u*2.85,v*4.7,ring.w,crease)
  },last)
  // Armoured elbow, carpal and hock seams.
  for(let row=-2;row<=2;row++){
    for(let t=.91+.24*(Math.abs(row)%2);t<end-1;t+=.54){
      const ang=side*Math.PI/2+row*.38
      const r=sample(a,t)
      coat.scute(ang,t,.613,.867,.013+r*.052,
        colour(rand()>.8?0x604e43:0x3b4650,.75+rand()*.5),side*.11)
    }
  }
  // Smaller side scales soften the transition into pliant skin.
  for(const row of [-3,3]){
    for(let t=1.3;t<end-1.19;t+=.391){
      const r=sample(a,t)
      const ang=side*Math.PI/2+row*.361+.066*Math.sin(4.8*t+side)
      coat.scute(ang,t,.50,.609,.009+r*.048,
        colour(0x3e4852,1+.173*Math.cos(3.7*t+row)),side*.08)
    }
  }
  if(!hind){
    for(const edge of [-1,1])for(let t=1.5+(edge+1)*.09;t<8.26;t+=.355){
      const r=sample(a,t),ang=edge*.188+.042*Math.cos(5.51*t)
      coat.scute(ang,t,.418,.526,.008+.022*r,colour(0x3d4551,.91+.13*Math.sin(7*t)),edge*.07)
    }
  }
  const spur=onChain(bones,hind?8:4)
  const pp=(x,y,z)=>spur.p.clone().add(V(side*x,y,z))
  work.tube('horn',[pp(.07,0,.04),pp(.14,.02,.18),pp(.17,.12,.39),pp(.17,.21,.45)],
    [.161,.104,.056,.002],(u,v)=>colour(0x27262b).lerp(colour(0x89765e),v**2.3),spur.w,9)
  const toePos=(x,y,z)=>coord(paw.position,paw.quaternion,side*x,y,z)
  const digits=hind?bones[end]:paw,up=Y.clone().applyQuaternion(paw.quaternion)
  work.oval('skin',toePos(0,-.014,-.05),[.394,.172,.332],0x36393e,paw,paw.quaternion,19,11)
  for(let j=0;j<4;j++){
    const a=(j-1.5)*toeSpread,length=toeLength(hind,j-1.5)
    const [padX,padZ,tipX,tipZ]=pawContact(hind,j-1.5)
    const ps=[
      toePos(.116*a,.012,-.03),toePos(.142*a,.038,-.146),toePos(.158*a,.02,-.212),
      toePos(.174*a,-.02,-length*.68),toePos(padX,-.043,padZ),toePos(.204*a,-.077,-length*.94)
    ]
    // Transverse plates grow from each knuckle in one continuous sweep.
    const coords=['x','y','z'].map(key=>ps.map(p=>p[key]))
    const pads=[.121,.127,.109,.106,.089,.061]
    const bands=[0,.68,.92,1.12,1.21,1.36,1.77,1.95,2.02,2.34,2.79,2.97,3.08,3.37,3.76,3.91,4.01,4.48,5]
    const points=bands.map(t=>V(...coords.map(axis=>sample(axis,t))))
    const ridges=bands.map(t=>bell((t-1.03)/.174)+bell((t-1.84)/.157)+bell((t-2.82)/.17)+bell((t-3.78)/.16))
    const weight=k=>hind?[paw,digits,smooth(1.08,3.91,bands[k])]:paw
    work.tube('skin',points,bands.map(t=>sample(pads,t)),(u,v,k)=>{
      const exposed=Math.max(0,Math.sin(u*TAU))
      return colour(0x333b46,.51+.65*exposed).lerp(colour(0x5a514a),ridges[k]*exposed*.68)
    },weight,12,{flat:1.1,up,
      ridge:(a,v,k)=>1+.162*ridges[k]*Math.max(0,Math.sin(a))-.023*Math.cos(4*a),repeat:3.1})
    const tip=-tipZ+(rand()-.5)*.041
    // Bury the cap inside the last pad so it cannot reflect light below it.
    work.tube('horn',[ps[3].clone().lerp(ps[4],.48),toePos(.196*a,-.031,-length*.843),
      toePos(.201*a,-.04,-length*.94),toePos(.209*a,-.066,-length-.053),
      toePos(.21*a,-.114,-tip+.032),toePos(tipX,-.164,-tip)],
      [.036,.066,.068,.046,.022,.003],(u,v)=>colour(0x312d2a).lerp(colour(0xac9f81),v**2.24),
      digits,12,{flat:1.08,up})
  }
  const dew=onChain(bones,end-3.2)
  const p=(x,y,z)=>dew.p.clone().add(V(-side*x,y,z))
  work.tube('horn',[p(.08,0,.01),p(.19,0,.04),p(.28,-.085,.08),p(.285,-.21,.068),p(.265,-.248,.02)],
    [.105,.076,.055,.03,.002],0x706457,dew.w,9)
}
