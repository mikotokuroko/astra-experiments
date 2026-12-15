import {muzzle,cheek} from './muzzle.js'
import {crownHorn} from './crown.js'
import {V,TAU,clamp,mix,bell,smooth,sample,colour,signs,randomStream,group,Workshop,orient} from './mesh.js'

// The nasal bridge slopes away from the skull. The lower edge doubles as
// a guide for the uneven interlocking teeth and the dark oral seam.
const profile=[
  [-1.95,.024,-.124,-.14],[-1.90,.166,-.017,-.175],[-1.83,.236,.032,-.212],
  [-1.69,.28,.056,-.233],[-1.52,.269,.023,-.245],[-1.31,.28,.046,-.258],
  [-1.12,.323,.115,-.254],[-.92,.39,.211,-.242],[-.75,.49,.356,-.217],
  [-.56,.553,.429,-.204],[-.34,.591,.472,-.201],[-.12,.546,.429,-.197],
  [.10,.439,.389,-.204],[.29,.346,.326,-.24],[.43,.15,.19,-.112],[.53,.01,.04,.019]
]
function form(z) {
  const i=Math.max(1,profile.findIndex(row=>row[0]>=z))
  const a=profile[i-1],b=profile[i]
  const t=clamp((z-a[0])/(b[0]-a[0]))
  return [mix(a[1],b[1],t),mix(a[2],b[2],t),mix(a[3],b[3],t)]
}
const cut=(x,e)=>Math.sign(x)*Math.abs(x)**e
function naris(z,a){
  const angle=Math.asin(Math.sin(a))
  const u=(z+1.713)/.117,v=(angle-.561+.109*u)/.314
  return Math.hypot(u,v)
}
function skullSurface(z,a,lower=false) {
  let [r,top,base]=form(z)
  const sy=cut(Math.sin(a),.77),sx=cut(Math.cos(a),.79)
  if(lower){
    top=base-.008
    base-=.103+.179*bell((z+.55)/.57)+.042*bell((z+1.69)/.21)
    r*=.88
  }
  let y=mix(base,top,.5+.5*sy)
  let x=r*sx*(1-.093*bell((z+.715)/.197)*bell((y-.097)/.18))
  if(z< -1.79){
    const depth=lower?.113:.168
    const k=clamp((-z-1.79)/depth)
    const radius=Math.sqrt(Math.max(0,1-k*k))
    x=(lower?(.218-.029*k):.246)*radius*sx
    const mid=lower?mix(-.287,-.25,k):-.093
    y=mid+sy*radius*(lower?mix(.068,.049,k):.122)
  }
  const ridge=sy>0?.028*(1-sx*sx)*Math.cos(5.2*sx)*smooth(-1.78,-1.32,z):0
  const pit=naris(z,a)
  const hollow=lower?0:.068*smooth(1.03,.36,pit)-(.012+.009*smooth(.3,1,sy))*bell((pit-1.18)/.26)
  return V(x-Math.sign(x)*hollow*.68,y+ridge-hollow*.72,z)
}
function skullLoft(work,lower){
  const s=work.surface('plates')
  const knots=(count,refine)=>{
    const domain=[]
    for(let i=0;i<count;i++){
      const n=lower?1:refine((i+.5)/count)
      for(let k=0;k<n;k++)domain.push((i+k/n)/count)
    }
    return [...domain,1]
  }
  // Spend the small extra sampling budget at the folded nostril. Using
  // a single surface here prevents the inner lining breaking through.
  const arc=knots(lower?40:76,t=>Math.abs(Math.asin(Math.sin(TAU*t))-.56)<.58?2:1)
  const lengths=knots(lower?38:85,t=>Math.abs(mix(-1.958,.53,t)+1.718)<.188?3:1)
  s.grid(arc.length-1,lengths.length-1,(_,__,i,j)=>{
    const u=arc[i],v=lengths[j],a=TAU*u
    const z=lower?mix(-1.903,.16,v):mix(-1.958,.53,v)
    const p=skullSurface(z,a,lower)
    const hue=lower?colour(0x453d3f).lerp(colour(0x9b9183),.56-.39*Math.sin(a)):
      colour(0x313644).lerp(colour(0x634f41),smooth(-.1,-.85,Math.sin(a))*.8)
    hue.multiplyScalar(.96+.12*Math.sin(a*7+13*v)+.091*Math.cos(8*a-21*v))
    const pit=lower?3:naris(z,a)
    if(!lower)hue.multiplyScalar((.016+.984*smooth(.61,1.092,pit))*(1+.18*bell((pit-1.15)/.146)))
    else hue.multiplyScalar(1-.44*smooth(-.48,-1.5,z))
    const cap=smooth(-1.74,-1.93,z)
    s.vert(p,hue,mix(u*1.85,p.x*1.9+.39,cap),mix(v*2.3,p.y*2.1,cap),null,smooth(1.12,.67,pit))
  },false,true)
}
// The pupil and iris share a continuous convex cornea. Each annulus grows
// from a vertical slit to a round limbus. The colours carry into glTF even
// when the runtime sky reflection and fine pigment filaments are absent.
function amberEye(globe,mats,side){
  const eye=new Workshop(globe,mats)
  const s=eye.surface('iris')
  const rand=randomStream(side<0?870:217)
  const spokes=108
  const pigment=Array.from({length:spokes},()=>[rand(),rand(),rand()])
  const rings=[-1,-.52,-.03,0,.024,.054,.11,.17,.246,.32,.42,.53,.65,.76,.84,.91,.953,1]
  s.grid(spokes,rings.length-1,(u,v,i,j)=>{
    const [hue,ridge,depth]=pigment[i%spokes]
    const t=rings[j],f=Math.max(0,t)
    const a=TAU*u+.025*Math.sin(3*TAU*u+f*4.38)*f
    const c=Math.cos(a),k=Math.sin(a)
    const slit=.0215*c*(1-.26*k*k)
    const x=mix(slit,.107*c,f)*Math.min(1,1+t)
    const y=mix(.059,.085,f)*k*Math.min(1,1+t)
    const lens=(x/.107)**2+(y/.085)**2
    const p=V(x,y,.096-.030*lens)
    const stria=hue*.56+.19*Math.sin(a*17+3*f)+.16*Math.cos(27*a-f*5)+.23*ridge
    const rim=.246+.066*Math.sin(9*a)+.048*Math.cos(27*a)+.058*(depth-.5)
    const fleck=bell((t-rim)/.048)
    const amber=colour(0x672809).lerp(colour(0xffad34),clamp(.02+stria))
    amber.lerp(colour(0x542d17),smooth(.51,.94,f)*.92)
    amber.lerp(colour(0xffd776),.22*fleck+.093*bell((t-.45)/.14)*ridge)
    const light=.09+.91*bell((f-.37)/.33)+.49*fleck
    const shadow=.042+.958*smooth(.044,-.005,y-side*x*.18)
    const grain=.76+.42*rand()+.24*depth-.27*bell((f-rim+.076)/.062)
    const tint=amber.multiplyScalar(light*grain*shadow*smooth(1,.80,t)*smooth(.002,.064,t))
    tint.add(colour(0x090707))
    s.vert(p,tint,.5+.5*x/.107,.5+.5*y/.085)
  },true,true)
  eye.finish()
  // At the centre of a radial mesh, each duplicated pole would inherit its
  // own triangle normal. Use the lens derivative to keep the highlight whole.
  const {position,normal}=globe.children[0].geometry.attributes
  const n=V()
  for(let i=0;i<position.count;i++){
    n.set(.060*position.getX(i)/.107**2,.060*position.getY(i)/.085**2,1).normalize()
    normal.setXYZ(i,n.x,n.y,n.z)
  }
}
function buildEye(parent,mats,side){
  const root=group('Eye '+(side>0?'R':'L'),parent)
  root.position.set(.441*side,.104,-.723)
  orient(root.quaternion,V(.78*side,.107,-.608))
  const socket=new Workshop(root,mats)
  socket.oval('orbit',[0,.002,.009],[.179,.123,.061],(u,v)=>colour(0x180e0c,.5+.24*Math.sin(74*u)*Math.cos(34*v)),null,null,22,11)
  // Eyelid margins lie on the cornea and meet at tapered canthi.
  for(const top of signs){
    const points=[],radii=[],rim=[],tear=[]
    const n=44
    for(let i=0;i<=n;i++){
      const u=i/n,x=(u-.5)*.347,d=Math.sin(Math.PI*u)
      const p=V(x,top*d*(top>0?.082:.068)+side*x*.18,.054+d*.023)
      const radius=.0115+.021*d+.0013*Math.sin(17*u+top)+.00084*Math.cos(39*u)
      points.push(p)
      radii.push(radius)
      if(i>2&&i<n-2){
        rim.push(p.clone().add(V(0,-top*.78*radius,.63*radius)))
        tear.push(.00048+.0023*d*d)
      }
    }
    const base=top>0?0x393234:0x524338
    const fold=(a,v)=>.5+.5*Math.sin(73*v+2*Math.sin(a)+.61*Math.cos(2*a+21*v)+.47*Math.cos(29*v))
    socket.tube('plates',points,radii,(u,v)=>colour(base,.93+.15*Math.sin(19*v)+.16*Math.cos(17*u)-.29*fold(u*TAU,v)**4),null,12,
      {ridge:(a,v)=>1+.041*Math.sin(a*4+v*2)+.039*Math.cos(a*7+v*5)-.066*fold(a,v)**3,wrap:.61,repeat:2.2})
    socket.tube('wet',rim,tear,(u,v)=>colour(top>0?0x261b16:0x936f5e,.48+.36*Math.cos(6*v-3.9)+.16*Math.sin(16*v)),null,6)
    // Fine folds sit behind the wet inner margin. Vary their depth
    // and length along the rim so they taper toward the corners.
    const crease=points.slice(3,n-2).map((p,i)=>{
      const t=(i+3)/n
      const r=radii[i+3]
      return p.clone().add(V(0,top*r*(.45+.11*Math.cos(t*12)),r*.85))
    })
    const layer=crease.map((p,i)=>.0017+.0048*Math.sin(Math.PI*i/(crease.length-1))**.68)
    socket.tube('plates',crease,layer,(u,v)=>colour(top>0?0x37302f:0x574334,.68+.19*Math.cos(26*v)),null,5)
  }
  socket.finish()
  const globe=group('Amber iris',root)
  amberEye(globe,mats,side)
  const lid=group('Upper lid',root)
  const cover=new Workshop(lid,mats)
  const shutter=cover.surface('plates')
  // Hold the upper fold beneath the orbit. Only the lower margin
  // unfurls, clearing the convex cornea and meeting the tear line.
  function surface(u,v,step){
    const x=(u-.5)*.347,d=Math.sin(u*Math.PI)
    const wave=Math.sin(u*8.3+side*.86)*.004
    const y=mix(mix(.065,-.047,step)+wave*Math.sin(step*Math.PI),.093,v)
    const crease=.5+.5*Math.cos(15*v+3*u+.8*Math.sin(9*u))
    const high=.056+.026*d
    const front=.035+(.061+.019*Math.sin(Math.PI*step)+.006*step)*d**.65
    const z=mix(front,high,v**2)+d*(.0027*Math.sin(4*v)-.002*crease-.001*bell(v/.14))
    return V(x,y*d+side*x*.18,z)
  }
  const columns=32,rows=11
  shutter.grid(columns,rows,(u,v)=>{
    const crease=.5+.5*Math.cos(15*v+3*u+.8*Math.sin(9*u))
    const shade=(.57+.28*v+.18*crease)*(.32+.68*smooth(0,.17,v))*(1-.52*smooth(.44,1,v))
    shutter.vert(surface(u,v,0),colour(0x524742,shade),u*.91,v*.43)
  })
  cover.finish()
  const flap=lid.children[0],geo=flap.geometry
  geo.morphAttributes.position=[];geo.morphAttributes.normal=[]
  for(const step of [.5,1]){
    const key=geo.attributes.position.clone()
    key.name=step===1?'Closed':'Half blink'
    for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
      const p=surface(i/columns,j/rows,step)
      key.setXYZ(i+j*(columns+1),p.x,p.y,p.z)
    }
    const curved=geo.clone()
    curved.setAttribute('position',key);curved.computeVertexNormals()
    geo.morphAttributes.position.push(key)
    geo.morphAttributes.normal.push(curved.attributes.normal)
    curved.dispose()
  }
  flap.updateMorphTargets()
  return {root,globe,lid,flap,side}
}

function sculptHorns(work,side) {
  const p=(x,y,z)=>V(x*side,y,z)
  crownHorn(work,side)
  // A swept fan on the temporal arch, with webbing between the lower points.
  for(let j=0;j<5;j++){
    const z=-.41+.035*j,y=.164-.111*j
    const m=1-.126*j+[.014,-.081,.041,-.027,.047][j],drop=.31-.164*j
    const wear=Math.sin(3.48*j+side*.43)
    const horn=[],section=[]
    for(let i=0;i<=9;i++){
      const u=i/9
      const curl=(.049+.034*wear)*Math.sin((u-.41)*6)*u+.047*u*u*Math.sin(j*2.7+side*.69)
      horn.push(p(.432+(.249+.235*m)*Math.sin(1.74*u**.72)+.027*u*wear,
        y+drop*(1.18*u-.18*u*u)+curl+.029*wear*u,
        z+.036+(1.134+.079*wear)*m*u))
      section.push(.002+(.136+.012*wear)*(1-u)**.88*(1+.095*Math.sin(i*2.38-j)))
    }
    work.tube('horn',horn,section,
      (u,v)=>colour(0x2f2b2b).lerp(colour(0x92826c),v**2.62)
        .multiplyScalar(.90+.12*Math.cos(u*5*TAU+v)+.08*Math.cos(v*28+j)),null,12,
      {ridge:(a,v)=>1+.106*Math.sin(5*a+3*v)+.048*Math.sin(3*a+v),flat:.73,repeat:1.42})
    if(j<4){
      const s=work.surface('plates')
      s.grid(7,4,(u,v)=>{
        const t=.74*u*(1-.29*Math.sin(Math.PI*v))
        const k=j+v,m=1-.126*k,d=.31-.164*k
        s.vert(p(.53+.33*t,.164-.111*k+d*t,-.41+.035*k+.092+1.03*m*t),colour(0x483a36,.58+.45*u),u,v)
      },side>0)
    }
  }
}
// Fit the small relief scales to the changing slope of the nasal bridge.
// Reconstruct the frame before mirroring to preserve outward-facing normals.
function scaleFrame(z,a,side){
  const point=skullSurface(z,a)
  const tangent=skullSurface(z+.005,a).sub(skullSurface(z-.005,a))
  const across=skullSurface(z,a+.005).sub(skullSurface(z,a-.005))
  const slope=tangent.length()/.01
  const normal=across.cross(tangent).normalize()
  point.x*=side
  tangent.x*=side
  normal.x*=side
  return {point,normal,along:tangent.normalize(),slope}
}
// Close views resolve the keel, abraded tips and shaded leading lip of
// each larger head shield. Sink the edges into the neighbouring scales.
function shield(work,frame,width,length,lift,base,central=false){
  const {point,normal,along}=frame
  const cross=V().crossVectors(along,normal).normalize()
  const axis=V().crossVectors(normal,cross).normalize()
  const s=work.surface('plates')
  const seed=point.y*86+point.z*64+point.x*17
  const lean=Math.sin(seed)*.048
  const reach=Math.cos(seed*1.98)
  const breadth=[.26,.42,.49,.48,.405,.247,.028]
  const rise=[-.29,.44,.81,1,.93,.66,-.14]
  s.grid(central?8:4,6,(u,v,i,j)=>{
    const w=u*2-1
    const edge=Math.abs(w)
    const chip=Math.sin(seed*1.1+v*11+w*4)
    const cheek=breadth[j]*w*(1+.043*chip)
    const b=cheek+lean*(v-.27)
    const t=v-.44+.057*reach*v*v-.066*w*w+.037*chip*edge
    const h=rise[j]*(1.12-.34*edge)-.81*edge**3+.068*chip
    const p=point.clone().addScaledVector(cross,b*width)
      .addScaledVector(axis,t*length).addScaledVector(normal,h*lift)
    const colourShift=.83+.089*chip+.23*rise[j]-.21*edge+(j===5?.085:0)
    const i0=s.vert(p,base.clone().multiplyScalar(colourShift),b*.67+seed,t*.81-seed*.7,null,.81*smooth(.43,-.21,h))
    s.grown(i0,.5+b,.43+.94*t,.5+.484*Math.sin(seed*2.27))
  })
}
function orbitalRidge(work,side){
  const x=[.239,.34,.406,.488,.579,.604,.616]
  const y=[.024,.135,.224,.284,.309,.34,.392]
  const z=[-1.17,-.99,-.831,-.714,-.54,-.373,-.168]
  const r=[.002,.062,.081,.097,.102,.066,.001]
  const centre=t=>V(side*sample(x,t),sample(y,t),sample(z,t))
  const knots=[]
  for(let i=0;i<=50;i++){
    const count=side<0&&i>=19&&i<25?4:1
    for(let k=0;k<count;k++)knots.push((i+k/count)/50)
  }
  // Shape the growth bands directly in the horn. Bend the mesh rings
  // along the cut so the pale, puckered scar stays continuous in profile.
  const s=work.surface('plates')
  s.grid(20,knots.length-1,(u,v,i,j)=>{
    const a=u*TAU,k=knots[j]
    const skew=side>0?0:-.122*Math.sin(a-.22)+.012*Math.sin(4*a+.2)+.006*Math.cos(7*a)
    const t=k+skew*4*k*(1-k)
    const point=centre(6*t)
    const dir=centre(6*t+.01).sub(centre(6*t-.01)).normalize()
    const across=V(dir.z,0,-dir.x).normalize()
    const up=V().crossVectors(dir,across)
    const seam=(.5+.5*Math.cos(TAU*(7.46*t+.117*Math.sin(14*t))
      -1.64*side*Math.cos(a)+.48*Math.cos(5*a+18*t)))**4
    const d=(k-.445)/(.014+.002*Math.sin(a*6))
    const scar=side>0?0:smooth(.14,.86,.5-.5*Math.cos(a-.19))*(.78+.22*Math.sin(a*4))
    const ridge=1+.093*Math.sin(a*5+3*t)+.048*Math.cos(8*a+6*t)-.106*seam
      +scar*(-.119*bell(d/.54)+.038*bell((d+.8)/.42)+.028*bell((d-.7)/.5))
    const radius=sample(r,6*t)*ridge
    point.addScaledVector(across,radius*Math.cos(a)).addScaledVector(up,.78*radius*Math.sin(a))
    const tint=colour(0x393534).lerp(colour(0x75634e),.16+.42*t)
    const stria=1+.18*Math.cos(5*a+3*t)+.13*Math.sin(7*a+t)-.47*seam
    const edge=scar*(.58*bell((d+.86)/.54)+.18*bell((d-.65)/.45))
    tint.multiplyScalar(stria).lerp(colour(0xc5967a),edge).multiplyScalar(1-.62*scar*bell(d/.44))
    s.vert(point,tint,u,t*1.63)
  },false,true)
}
export function headRig(parent,mats){
  const skull=group('Mask of Sable',parent)
  const lower=group('Mandible',skull)
  const face=new Workshop(skull,mats),jaw=new Workshop(lower,mats)
  const random=randomStream(9164)
  skullLoft(face,false)
  skullLoft(jaw,true)
  const eyes=signs.map(side=>buildEye(skull,mats,side))
  const nostrils=[]
  for(const side of signs) {
    const p=(x,y,z)=>V(side*x,y,z)
    sculptHorns(face,side)
    orbitalRidge(face,side)
    cheek(face,side)
    face.tube('plates',[p(.30,-.085,-1.12),p(.37,-.045,-.92),p(.448,-.027,-.743),p(.528,.017,-.595),p(.574,.12,-.444)],
      [.027,.049,.065,.085,.046],0x444047,null,11)
    nostrils.push(p(.203,.014,-1.713))
    // Smaller plates seat the nasal spur and guard the upstream rim of
    // the nostril. Their points converge with the main brow ridges.
    const speckle=randomStream(226+side)
    for(let j=0;j<2;j++){
      let z=-1.894+.03*j
      for(let i=0;i<13&&z< -1.07;i++){
        const a=1.25-.245*j-.176*smooth(-1.44,-1.15,z)+.05*speckle()
        const frame=scaleFrame(z,a,side)
        if(naris(z,a)>1.22)shield(face,frame,.078+.028*speckle(),.085+.061*speckle(),
          .012+.011*speckle(),colour(j?0x494141:0x353b48,.75+.48*speckle()))
        z+=.053+.043*speckle()
      }
    }
    const gum=[],rim=[]
    for(let i=0;i<=28;i++){
      const z=mix(-1.794,-.395,i/28),[r,,lo]=form(z)
      gum.push(p(.64*r,lo-.015,z))
      rim.push(p(.807*r,lo+.008+.009*Math.sin(i*.9),z))
    }
    face.tube('plates',rim,rim.map((v,i)=>.018+.013*smooth(0,4,i)),0x2c282b,null,9)
    face.tube('wet',gum,gum.map((v,i)=>.036+.023*smooth(0,3,i)),0x211517,null,8)
    for(let j=0;j<15;j++){
      if((j===5&&side<0)||(j===11&&side>0))continue
      const z=-1.784+j*.09+random()*.027
      const [r,,lo]=form(z)
      const fang=j===2||j===7
      const length=(fang?.093:.025)+.048*random()
      const x=r*(fang?.865:.746+.074*Math.cos(4.7*j*side))+.011
      face.tube('horn',[p(x-.016,lo+.028,z),p(x+.003,lo+.005,z),p(x+.006,lo-.51*length,z+.017),p(x+.009,lo-length,z+.034+random()*.025)],
        [.028,.021,.013,.0015],(u,v)=>colour(0x534336).lerp(colour(0xa99b86),v),null,8)
      if(j%3===0)jaw.tube('horn',[p(x-.046,lo-.077,z+.04),p(x-.036,lo-.047,z+.045),p(x-.024,lo+.021,z+.03)],
        [.027,.024,.002],0x97846f,null,7)
    }
    // Pointed relief scales shrink toward the lip, avoiding the orbit.
    for(let j=-2;j<=4;j++){
      const a=j*.28+.16
      for(let z=-1.79+.056*(j%2);z<.16;z+=.096+random()*.049){
        const frame=scaleFrame(z,a,side)
        const {point,normal,along,slope}=frame
        const orbit=(Math.abs(point.x)-.441)*.615+(z+.723)*.788
        if((orbit/.213)**2+((point.y-.104+.18*orbit)/.153)**2<1)continue
        if(z<-1.4&&point.y>-.118)continue
        const len=(.89+random()*.31)*(.151+.049*smooth(-1.44,-.35,z))
        const grey=colour(random()>.67?0x575048:0x39424a,.70+.48*random())
        along.x+=.095*side
        if(j>=1&&z<-.26)shield(face,frame,len*.73,len*slope*1.05,.028,grey)
        else face.plate('plates',point,normal,along,len*.69,len*slope,.028,grey)
      }
    }
    // A small swept beard under the hinge.
    for(let j=0;j<4;j++){
      const z=-.93+j*.12,[r,,lo]=form(z)
      jaw.tube('horn',[p(r*.52,lo-.14,z),p(r*.75,lo-.21,z+.04),p(r*.88,lo-.28,z+.14),p(r*.91,lo-.31,z+.31)],
        [.078,.063,.041,.002],0x66594e,null,10)
    }
    if(side<0){
      // The older muzzle scar peeks through where the scutes have worn.
      const scar=face.surface('plates')
      scar.grid(3,24,(u,v)=>{
        const z=-1.205+.256*v+.022*(u-.5)
        const a=-.864+v*1.12-(u-.5)*.052+.047*Math.sin(v*7)
        const point=skullSurface(z,a)
        point.x=(point.x+.009)*side
        scar.vert(point,colour(0x996e60,(u===0||u===1)?.63:.97),u,v)
      })
    }
  }
  for(let j=0;j<13;j++){
    const z=-1.67+.145*j,[r]=form(z)
    const frame=scaleFrame(z,Math.PI*.5,1)
    frame.point.addScaledVector(frame.normal,-.008)
    shield(face,frame,r*.747,.248*frame.slope,.049,colour(0x484849,.65+random()*.52),true)
  }
  for(let j=0;j<4;j++){
    const z=-.58+.203*j,h=.11+j*.083,[,y]=form(z)
    face.tube('horn',[V(0,y-.04,z),V(0,y+h*.45,z+.04),V(0,y+h*.78,z+.139),V(0,y+h,z+.28)],
      [.106,.075,.041,.003],0x4b4643,null,9,{flat:1.25})
  }
  const spur=face.surface('horn')
  spur.grid(24,20,(u,v)=>{
    const a=TAU*u
    const h=v*4*(1-v)
    const band=Math.sin(TAU*(6.4*v+.088*Math.cos(3*a)+.12*Math.sin(a+2*v)))
    const wear=.066*Math.sin(7*a+v)+.09*Math.cos(3*a+1.7*v)
    const r=(.002+.094*(1-v)**.79)*(1+wear-.078*bell((band+.98)/.15))
    const p=V(r*Math.cos(a)-.017*v*v,-.025+.223*v+.012*h*Math.sin(a),-1.814+.119*v*v-r*Math.sin(a))
    const c=colour(0x393537).lerp(colour(0x8c7b63),smooth(.02,.94,v))
    c.multiplyScalar(.87+.123*band+.87*wear+.17*bell((v-.96)/.05))
    spur.vert(p,c,u*1.3,v)
  },false,true)
  // A broad palate and a curved tongue close the throat, even with
  // the mandible lowered. The incisors sit behind the front edge of lip.
  for(const top of [false,true]){
    const inside=(top?face:jaw).surface('wet')
    inside.grid(20,23,(u,v)=>{
      const a=TAU*u,c=Math.cos(a),s=Math.sin(a)
      const z=mix(-1.904,-.395,v),[r,,lo]=form(z)
      const radius=.63*r*smooth(0,.13,v)*smooth(1,.88,v)
      const front=smooth(-1.69,-1.897,z)
      const y=top?lo-.022+.045*s:lo-.019+.055*s+.015*front
      const tint=top?0x150f11:0x592c31
      inside.vert(V(radius*c,y-.012*bell(c/.19),z),colour(tint,.49+.36*s+.19*Math.sin(v*12)),u,v)
    },false,true)
  }
  face.oval('wet',[0,-.248,-.915],[.204,.145,.434],0x1a1112,null,null,17,10)
  face.oval('wet',[0,-.162,-1.774],[.183,.073,.148],0x201617,null,null,21,10)
  for(let j=0;j<8;j++){
    const a=(j+.50)*Math.PI/8
    const x=.164*Math.cos(a),z=-1.79-.099*Math.sin(a)
    const y=-.188+.014*Math.sin(a),l=.051+.016*random()+.019*Math.abs(Math.cos(a))**5
    if(j===3||j===5)continue
    face.tube('horn',[V(x,y+.035,z),V(x,y-.012,z),V(.98*x,y-l*.7,z+.009),V(.95*x,y-l,z+.024)],
      [.021,.016,.009,.001],(u,v)=>colour(0x473c32).lerp(colour(0xa08e71),v),null,7)
  }
  muzzle(face,jaw,skullSurface)
  face.finish()
  jaw.finish()
  function pose(f){
    const blinkTime=(f.t+1.65)%8.7
    const blink=clamp(bell((blinkTime-1.22)/.104)+bell((blinkTime-5.19)/.116)+.64*bell((blinkTime-5.58)/.077))
    for(const {globe,lid,flap,side} of eyes){
      // The eye draws back slightly as the lid crosses the cornea.
      globe.position.x=Math.sin(f.t*.86)*.006+side*.017*Math.min(1,Math.abs(f.look))
      globe.position.y=-.013*f.nod+.005*Math.sin(f.t*.74)
      globe.position.z=-.006*smooth(.66,.97,blink)
      lid.visible=blink>.012
      flap.morphTargetInfluences[0]=1-Math.abs(2*blink-1)
      flap.morphTargetInfluences[1]=Math.max(0,2*blink-1)
    }
    lower.rotation.x=-(.003+.010*smooth(.2,1,f.exhale)+.031*f.flap*f.flight+.003*Math.sin(f.t*1.51)+.055*(f.call||0))
  }
  return {skull,nostrils,pose}
}
