import * as T from 'three'
import {ancestralPairs,recoveredName} from '../../core/house.js'
import {Mason,TAU,circle,lancet,offset,clamp,ease,lerp,dice} from './masonry.js'
import {seal,polar} from './motifs.js'
import {votive} from './cryptLight.js'
import {gateFurniture,stud} from './fittings.js'
import {reliefStone,tablet,bough,leaf} from './relief.js'

function lettering(root,name,x,y,z,w,h,scale=.545) {
  if(typeof document==='undefined'){
    if(!root.userData.inscriptions)root.userData.inscriptions=[]
    root.userData.inscriptions.push({name,x,y,z,w,h,scale})
    return null
  }
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=256
  const c=canvas.getContext('2d')
  c.textAlign='center'
  c.textBaseline='middle'
  c.font='500 '+Math.round(256*scale)+'px "Iowan Old Style", "Palatino Linotype", Georgia, serif'
  const metal=c.createLinearGradient(0,58,0,194)
  metal.addColorStop(0,'#fffdf3')
  metal.addColorStop(.367,'#f4ddbf')
  metal.addColorStop(.44,'#e6cfa8')
  metal.addColorStop(.91,'#fff1d7')
  metal.addColorStop(1,'#bb9670')
  c.strokeStyle='rgba(13,6,2,.94)'
  c.lineWidth=7
  c.fillStyle=metal
  c.letterSpacing='10px'
  c.strokeText(name,512,136,980)
  c.fillText(name,512,134,980)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  const mat=new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,color:0xd9ab68})
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat)
  mesh.name='Incised letters / '+name
  mesh.position.set(x,y,z)
  root.add(mesh)
  return mesh
}

export function register(ctx,root,b,lights) {
  const z=-54.08
  const rows=[
    [ancestralPairs[0],3.98,2.39],
    [ancestralPairs[1],5.23,4.56],
    [ancestralPairs[2],3.31,6.69],
    [ancestralPairs[3],1.49,8.446]
  ]
  const layers=[]
  const stoneZ=z-.415
  b.block('darkStone',0,6.18,stoneZ-.51,19.63,12.37,1,.83)
  b.cut('ashlar',0,.247,stoneZ+.38,16.04,.481,1.12,.231,.81)
  b.block('ashlar',0,.567,stoneZ+.28,16.28,.167,1.08,.91)
  b.block('darkStone',0,.116,stoneZ+.958,16.164,.232,.146,.73)
  b.block('patina',0,.44,stoneZ+.966,16.03,.057,.077,.91)
  for(let i=-13;i<=13;i++){
    const xx=i*.571
    b.cut('stone',xx,.337,stoneZ+.951,.483,.193,.088,.035,.61+.13*b.rand())
    b.sheet('trim',[[xx,.266],[xx+.055,.337],[xx,.406],[xx-.055,.337]],stoneZ+1.009,.77)
  }
  const relief=reliefStone(b,stoneZ+.129)
  const arch=[[ -7.153,.619],...lancet(0,3.58,7.153,7.949,17),[7.153,.619]]
  b.band('ashlar',arch,stoneZ+.246,.417,.539,.73)
  b.band('trim',offset(arch,-.44),stoneZ+.223,.079,.171,.93)
  b.band('iron',offset(arch,-.594),stoneZ+.176,.128,.158,.84)
  b.band('ashlar',offset(arch,.418),stoneZ+.224,.273,.379,.83)
  const halo=circle(0,5.622,4.39,81)
  b.band('brass',halo,z-.197,.078,.104,.73)
  b.band('ashlar',offset(halo,.189),z-.224,.084,.093,.62)
  const rng=dice(529)
  for(let i=0;i<81;i++) {
    const a=TAU*i/81, v=polar(0,5.622,4.36,a),w=polar(0,5.622,i%9===0?4.012:4.247,a)
    b.pole('trim',[...v,z-.159],[...w,z-.159],i%9===0?.023:.011,.76,4)
  }
  // Each stratum has its own emissive bronze. Its light travels from the
  // extinguished roots up through the names, then settles to a low ember.
  function layer(id,seed) {
    const mb=new Mason(ctx,seed)
    mb.p=Object.create(mb.p)
    const m=mb.p.nacre=mb.p.gold.clone()
    m.color.setHex(0xffedbe)
    m.metalness=.54
    m.roughness=.57
    m.emissive.setHex(0xffb85b)
    m.emissiveIntensity=0
    // Light follows the carved relief. Each bough wakes where it meets
    // the trunk. At the advancing edge the patina remains dark in recesses.
    const cycle={value:new T.Vector2(id,0)}
    m.onBeforeCompile=shader=>{
      shader.uniforms.orrelBranch=cycle
      shader.vertexShader='varying vec2 branchPoint;\n'+shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nbranchPoint=position.xy;')
      shader.fragmentShader='varying vec2 branchPoint; uniform vec2 orrelBranch;\n'+shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          vec2 p=branchPoint;
          float level=orrelBranch.x;
          float t=orrelBranch.y;
          float age=.165+.045*max(0.,p.y-.6);
          if(level>.5)age+=.018*abs(p.x)+.012*level;
          else age+=.024*abs(p.x);
          if(level>4.5)age=.048+.045*abs(p.x);
          float delta=t-age;
          float pulse=1.-smoothstep(.008,.073,abs(delta));
          float core=1.-smoothstep(.002,.024,abs(delta));
          float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
          float hot=clamp(diffuseColor.r*1.42,.21,1.);
          vec3 bronze=vec3(1.,.505,.176)*max(.45,hot);
          totalEmissiveRadiance+=bronze*(.054*smoothstep(-.024,.051,delta)
              +(.42+.49*edge)*pulse)+vec3(.675,.429,.155)*core;
        `)
    }
    m.customProgramCacheKey=()=> 'OrrelLuminousBronze1'
    const texts=[]
    layers.push({id,m,texts,cycle})
    return {mb,texts}
  }
  function wood(mb,points,at,r0,r1,segments=15,leaves=false) {
    const curve=new T.CatmullRomCurve3(points.map(([x,y],i)=>new T.Vector3(x,y,at+.019*Math.sin(i*3.74))))
    const p=curve.getPoints(segments)
    bough(mb,p,r0,r1)
    relief.cast(p,r0,r1)
    for(let i=0;i<segments;i++) {
      const a=p[i],d=p[i+1],t=i/segments

      if(leaves&&i%2===1) {
        for(const sign of [-1,1]) {
          const angle=Math.atan2(d.y-a.y,d.x-a.x)+sign*(.39+rng()*.661)
          const h=.178+.189*rng()
          leaf(mb,a,angle,h,h*.219,sign)
        }
      }
    }
    return curve
  }
  const base=layer(0,742).mb
  for(const sign of [-1,1]) {
    for(let i=0;i<6;i++) wood(base,[[0,1.417],[.61*sign,.9],[(.79+.413*i)*sign,.737],[sign*(1.42+.461*i),.656+rng()*.458]],z,.102,.011,8)
    wood(base,[[.22*sign,.665],[.16*sign,1.643],[.32*sign,2.3],[.05*sign,3.67],[sign*.47,5.217],[-.076*sign,6.34],[sign*.09,8.691]],z,.244,.01,36)
  }
  wood(base,[[0,.6],[.181,1.419],[-.1,3.11],[.19,4.17],[-.141,5.657],[.059,7.207],[0,9.483]],z+.023,.276,.033,43)
  base.finish(root,'Bloodroot',false)
  rows.forEach(([[left,right],dx,y],index)=>{
    const {mb,texts}=layer(index+1,395+index)
    for(const sign of [-1,1]) {
      const tx=dx*sign
      const y0=Math.max(1.42,y-2.13)
      const branch=[[.135*sign,y0],[sign*dx*.28,y-.855],[sign*dx*.63,y-.668],[tx,y-.168]]
      const fork=wood(mb,branch,z+.016,.136-index*.013,.044,16)
      for(let i=0;i<5;i++) {
        const f=(i+.52)/5,twig=fork.getPoint(.21+.61*f),sx=twig.x,sy=twig.y
        const up=i%3!==0
        const ex=sx+sign*(.59+rng()*1.04),ey=sy+(up?.473+rng()*.932:-.369-rng()*.357)
        wood(mb,[[sx,sy],[sx+sign*.226,sy+.072],[ex-sign*.232,ey-.077],[ex,ey]],z,.043,.005,7,true)
      }
      const name=sign<0?left:right
      tablet(mb,relief,tx,y,z+.214,1.935,.569)
      texts.push(lettering(root,name,tx,y,z+.237,1.729,.457,.56))
    }
    mb.finish(root,'Register / '+index,false)
  })
  const {mb,texts}=layer(5,831)
  tablet(mb,relief,0,1.611,-53.789,2.811,.707,true)
  relief.shadow(0,9.672,.46,.45,.52,.6)
  relief.finish()
  const vestige=lettering(root,recoveredName.toUpperCase(),0,1.611,-53.745,2.583,.537,.59)
  if(vestige)vestige.material.opacity=0
  mb.finish(root,'A scraped line in the register',false)
  seal(b,0,9.672,z+.171,.861,false,'trim',.94)
  const completed=new Mason(ctx)
  const crown=completed.p.trim.clone()
  crown.color.setHex(0xffdfa1)
  crown.emissive.setHex(0xffb058)
  crown.transparent=true
  crown.depthWrite=false
  completed.p=Object.create(completed.p)
  completed.p.nacre=crown
  seal(completed,0,9.672,z+.171,.861,true,'nacre',1.13)
  const last=completed.finish(root,'A ninth return',false)
  lights.push([0,1.67,-53.41,4.17,.39],[0,6.57,-53.54,6.5,.81,1],[0,4.291,-53.28,10,1.39,2])
  return (f,restored)=>{
    const q=restored?1:clamp(f)
    for(const {id,m,texts,cycle} of layers) {
      const t=id===5?.024:.15+id*.103
      const active=ease((q-t)/.152)
      cycle.value.y=q
      m.emissiveIntensity=.009+.016*active
      for(const mesh of texts)if(mesh)mesh.material.color.setRGB(.584+.699*active,.388+.494*active,.186+.259*active)
    }
    if(vestige)vestige.material.opacity=ease((q-.024)/.148)
    const returnOfSeal=ease((q-.488)/.057)
    last.visible=returnOfSeal>0
    crown.opacity=returnOfSeal
    crown.emissiveIntensity=.13+1.31*(1-ease(Math.abs(q-.545)/.079))
  }
}

// A narrow inscription hugs the inner flare. From the nave one can read
// it only by standing under the lip, or as the yoke swings overhead.
function castWords(cradle) {
  if(typeof document==='undefined'){cradle.userData.bellWords=true;return}
  const canvas=document.createElement('canvas')
  canvas.width=2048;canvas.height=208
  const ink=canvas.getContext('2d')
  ink.textBaseline='middle'
  ink.textAlign='center'
  ink.letterSpacing='22px'
  ink.font='600 128px "Iowan Old Style", Georgia, serif'
  ink.fillStyle='#fff0c4'
  ink.fillText('LET HIM CHOOSE',1024,113,1728)
  ink.fillRect(47,17,1954,3);ink.fillRect(47,194,1954,3)
  for(const x of [74,1974]){
    ink.beginPath();ink.moveTo(x,64);ink.lineTo(x+24,104)
    ink.lineTo(x,146);ink.lineTo(x-24,104);ink.closePath();ink.fill()
  }
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=8
  const verts=[],uv=[],faces=[],N=46
  for(let i=0;i<=N;i++) {
    const f=i/N,a=(f-.5)*1.881
    for(const [r,y,v] of [[1.959,-4.911,0],[1.679,-4.694,1]]){
      verts.push(Math.sin(a)*r,y,-Math.cos(a)*r)
      uv.push(f,v)
    }
    if(i>0){
      const j=2*i
      faces.push(j-2,j,j+1,j-2,j+1,j-1)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(faces);geo.computeVertexNormals()
  const mat=new T.MeshStandardMaterial({
    color:0xffedbd,map:tex,metalness:.27,roughness:.48,
    alphaTest:.39,emissive:0xdfb065,emissiveMap:tex,emissiveIntensity:.369
  })
  for(let i=0;i<3;i++){
    const name=new T.Mesh(geo,mat)
    name.name='Let him choose'
    name.rotation.y=TAU*i/3
    cradle.add(name)
  }
}

export function buriedBell(ctx,root,b,lights) {
  const z=-46.5
  const cradle=new T.Group()
  cradle.name='The ninth bell'
  cradle.position.set(0,8.986,z)
  root.add(cradle)
  for(const x of [-5.86,5.86]) {
    b.cut('stone',x,4.341,z,1.349,8.682,1.711,.216,.73)
    for(const y of [.497,7.988,8.539])b.cut('ashlar',x,y,z,1.692,.302,2.01,.26,.85)
    b.pole('wood',[x,6.041,z],[x*.553,8.846,z],.279,.84,4)
  }
  b.block('wood',0,9.009,z,13.442,.724,.87,.79)
  for(const x of [-6.13,-5.52,-3.022,-1.33,1.33,3.022,5.52,6.13]) {
    b.block('iron',x,9.009,z,.181,.853,.981,.74)
  }
  const bell=new Mason(ctx,172)
  const metal=bell.p.brass.clone()
  metal.vertexColors=false
  metal.metalness=.47
  metal.roughness=.79
  metal.color.setHex(0xcfab82)
  metal.emissive.setHex(0xec9d48)
  const profile=[
    [1.972,-4.912],[2.191,-5.058],[2.308,-5.056],[2.386,-4.987],[2.397,-4.923],
    [2.339,-4.854],[2.19,-4.81],[1.99,-4.655],[1.825,-4.47],[1.702,-4.278],
    [1.679,-4.245],[1.712,-4.212],[1.701,-4.169],[1.625,-4.146],[1.56,-3.983],
    [1.48,-3.713],[1.41,-3.37],[1.348,-2.97],[1.299,-2.488],[1.257,-1.946],
    [1.229,-1.565],[1.238,-1.531],[1.25,-1.476],[1.186,-1.441],[1.135,-1.29],
    [1.004,-1.14],[.823,-1.02],[.518,-.941],[0,-.881],[0,-1.139],[.72,-1.301],
    [.961,-1.42],[1.041,-1.807],[1.128,-2.981],[1.206,-3.641],[1.349,-4.121],
    [1.47,-4.384],[1.686,-4.692],[1.972,-4.912]
  ]
  const geometry=new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),72)
  const uv=geometry.attributes.uv
  for(let i=0;i<uv.count;i++) {
    const row=i%profile.length
    uv.setXY(i,uv.getX(i)*3,(profile[row][1]+5.1)/3)
  }
  const body=new T.Mesh(geometry,metal)
  body.name='Bronze bell with a cast lip'
  body.castShadow=false
  body.receiveShadow=true
  cradle.add(body)
  castWords(cradle)
  for(const [y,r] of [[-4.889,2.354],[-4.391,1.801],[-4.219,1.706],[-3.769,1.527],[-1.986,1.272],[-1.574,1.243]]) {
    bell.turn('trim',0,0,[[y-.031,r-.019],[y-.027,r+.017],[y+.023,r+.014],[y+.038,r-.018]],54,.9)
  }
  for(let i=0;i<9;i++)bell.at(0,0,0,i*TAU/9,()=>{
    const p=lancet(0,-2.967,.387,.602,8)
    bell.band('patina',p,1.348,.059,.114,.87)
    bell.pole('trim',[-.387,-2.967,1.35],[-.391,-3.691,1.454],.03,.76,5)
    bell.pole('trim',[.387,-2.967,1.35],[.391,-3.691,1.454],.03,.76,5)
    bell.pole('trim',[0,-2.63,1.337],[0,-3.41,1.43],.038,.73,6)
    bell.pole('trim',[0,-3.41,1.43],[0,-3.63,1.49],.108,.89,6,0)
  })
  for(const s of [-1,1])bell.at(0,0,0,s===1?0:Math.PI,()=>{
    bell.sheet('iron',circle(0,-2.952,.576,27),1.495,.74)
    bell.band('trim',circle(0,-2.952,.595,27),1.473,.046,.102,.9)
    seal(bell,0,-2.952,1.527,.513,false,'nacre',.91)
  })
  for(const x of [-.649,0,.649]){
    bell.band('brass',circle(x,-.731,.336,15),0,.161,.298,.79)
    bell.block('iron',x,-.328,0,.187,.512,.312,.81)
  }
  // The old iron socket stays visible inside the empty bell. The tongue
  // returns from this bearing, 1.14 m below the axis of the wooden yoke.
  const bearing=1.14
  bell.turn('iron',0,0,[[-1.317,0],[-1.297,.136],[-1.221,.196],[-1.151,.244],[-1.089,.202]],18,.79)
  bell.turn('patina',0,0,[[-1.233,.191],[-1.211,.227],[-1.176,.245]],18,.81)
  bell.finish(cradle,'Cast ribs and crown',false)
  for(const s of [-1,1])bell.at(0,0,0,s===1?0:Math.PI,()=>seal(bell,0,-2.952,1.527,.513,true,'nacre',.92))
  const final=bell.finish(cradle,'Restored bell seal',false)
  bell.turn('iron',0,0,[
    [-5.338,0],[-5.318,.068],[-5.279,.105],[-5.218,.114],[-5.179,.099],
    [-5.019,.098],[-4.995,.143],[-4.961,.146],[-4.91,.204],[-4.841,.252],
    [-4.753,.279],[-4.693,.284],[-4.574,.262],[-4.509,.218],[-4.413,.128],
    [-4.354,.112],[-4.287,.098],[-4.241,.089],[-1.093,.095],[-1.077,0]
  ],26,.82)
  for(const [y,r] of [[-5.179,.114],[-5.014,.128],[-4.35,.118],[-3.153,.101]]) {
    bell.turn('patina',0,0,[[y-.071,r*.924],[y-.032,r*1.13],[y+.028,r*1.13],[y+.067,r*.933]],24,.73)
    bell.turn('brass',0,0,[[y-.014,r*1.151],[y+.012,r*1.151]],24,.84)
  }
  const clapper=bell.finish(cradle,'The tongue',false)
  clapper.position.y=-bearing
  for(const part of clapper.children)part.geometry.translate(0,bearing,0)
  const rim=new T.PointLight(0xa9c7fe,10.7,8.35,1.93)
  rim.position.set(2.81,6.88,z+2.48)
  root.add(rim)
  lights.push([0,4.25,z,5.98,.82,1],[0,5.112,z,6.79,1.22,2])
  return (f,restored,time)=>{
    const q=restored?1:clamp(f)
    const swing=Math.sin(Math.PI*ease((q-.344)/.654))
    cradle.rotation.x=.162*swing*Math.sin((q-.381)*23.156)
    rim.intensity=10.7+swing*14.3
    clapper.visible=q>.232
    clapper.scale.y=Math.max(.013,ease((q-.232)/.19))
    clapper.rotation.x=clamp(-.367*swing*Math.sin((q-.347)*23.156),-.345,.345)
    metal.emissiveIntensity=.003+.011*ease((q-.466)/.348)+.027*swing
    final.visible=q>.58
  }
}

export function portcullis(ctx,root,b,lights) {
  const m=new Mason(ctx,48)
  const gate=new T.Group()
  root.add(gate)
  gate.name='Register gate'
  gate.position.set(0,0,-37)
  // Front plane is exactly z = -798 world. The separate Blender-backed
  // signet mechanism mounts at y=1.65 and travels upward with this face.
  for(let j=-6;j<=6;j++) {
    const x=j*.436
    m.cut('wood',x,3.779,-.261,.432,7.558,.452,.015,.454+.131*m.rand())
  }
  for(const x of [-2.648,2.648,-2.17,2.17,-1.593,1.593]){
    m.cut('iron',x,3.77,-.023,.139,7.54,.054,.011,.78)
    for(let i=0;i<=12;i++) {
      const y=.168+i*.592
      stud(m,x,y,.005,.033,'brass')
    }
  }
  for(const y of [.169,3.191,4.784,6.127,7.192]) {
    m.block('iron',0,y,-.028,5.694,.166,.056,.94)
    m.block('brass',0,y+.102,-.021,5.687,.028,.041,.91)
  }
  const drops=gateFurniture(ctx,m,gate)
  for(let i=0;i<5;i++){
    const x=(i-2)*1.032
    m.band('iron',lancet(x,5.649,.491,.873,7),.012,.063,.12,.81)
    for(const k of [-1,1])m.block('iron',x+k*.443,5.218,.012,.067,1.016,.12,.82)
    m.band('trim',circle(x,5.596,.244,12),.054,.049,.081,.87)
  }
  m.finish(gate,'Oxidised portcullis',false)
  for(const s of [-1,1]) {
    b.block('stone',s*4.19,5.742,-37.44,2.963,11.484,1.884,.68)
    b.cut('ashlar',s*2.885,3.63,-36.49,.467,7.26,.648,.11,.91)
    b.block('iron',s*2.789,4.03,-36.835,.179,8.06,.189,.74)
  }
  const threshold=lancet(0,4.565,2.746,3.013,12)
  b.strip('stone',threshold,threshold.map(([x])=>[x,11.48]),-37.431,1.856,.72)
  b.band('ashlar',threshold,-36.44,.379,.47,.87)
  b.band('brass',offset(threshold,.264),-36.34,.069,.21,.87)
  b.band('ashlar',threshold,-38.397,.297,.351,.75)
  lights.push([0,2.91,-36.18,5.6,.85,1])
  return fraction=>{gate.position.y=clamp(fraction)*7.5;drops(clamp(fraction))}
}

export function folios(ctx,root,b,fires,lights) {
  const x=-3.91,z=-14.04
  b.at(x,0,z,0,()=>{
    b.cut('wood',0,.918,0,2.104,.14,1.37,.071,.83)
    b.block('brass',0,.872,.669,2.054,.046,.051,.89)
    for(const dx of [-.83,.83])for(const dz of [-.478,.478]){
      b.turn('wood',dx,dz,[[0,.09],[.11,.103],[.21,.074],[.31,.057],[.73,.059],[.89,.125]],7,.89)
    }
    b.block('leather',0,1.027,.074,1.109,.075,.819,.81)
    for(const s of [-1,1]) {
      b.block('paper',s*.27,1.097,.074,.523,.121,.769,.91)
      b.block('brass',s*.536,1.064,.074,.034,.049,.801,.79)
    }
    // Leave an uneven fore edge between projecting leather boards.
    for(let i=0;i<4;i++)b.at(-.774+.013*Math.cos(i),1.044+i*.112,-.219,.14*Math.sin(i*4.31),()=>{
      const leather=i%2?'leather':'felt',thick=.056,shade=.59+.083*i
      for(const s of [-1,1])b.block(leather,0,s*(thick-.008),0,.401,.016,.551,shade)
      b.block('paper',0,0,.002,.366,.081,.533,.68)
      b.block(leather,-.187,0,0,.039,.101,.549,shade)
      for(let j=0;j<11;j++){
        const tone=.42+.21*Math.cos(j+2*i),k=Math.sin(5.5*j+i)
        b.block('paper',0,-.037+.007*j,.2686+.001*k,.368,.0022,.004,tone)
      }
      for(const edge of [-1,1]){
        b.block('patina',edge*.172,thick+.001,0,.002,.0012,.483,.9)
        b.block('patina',0,thick+.001,edge*.241,.347,.0012,.002,.9)
        b.block('brass',edge*.169,thick-.007,.272,.051,.02,.011,.77)
        b.block('patina',-.192,0,edge*.163,.038,.108,.018,.83)
      }
    })
    for(const s of [-1,1])for(let j=0;j<14;j++){
      const tone=.389+.23*Math.abs(Math.sin(j*3.14+7.4*j+s))
      b.block('paper',s*.27,1.049+j*.008,.459+.001*Math.cos(6.57*j),.523,.0019,.0041,tone)
    }
    b.block('felt',0,1.071,.462,.021,.085,.008,.89)
    const tail=[[0,1.07,.462],[.004,1.067,.487],[.012,1.014,.507],[.016,.991,.541],[.069,.991,.666]]
    for(let j=1;j<tail.length;j++){
      const [u,v,w]=tail[j-1],[a,h,d]=tail[j]
      b.face('felt',[a-.014,h,d],[a+.014,h,d],[u+.014,v,w],[u-.014,v,w],.89)
    }
  })
  for(const [a,c] of [[.763,-.34],[.832,.12],[.638,-.18]])votive(b,fires,x+a,.991,z+c,.192+.24*b.rand(),.046,true)
  lights.push([x+.76,1.51,z-.03,3.853,1.27])
  const file='/assets/textures/records/ledger.webp'
  const tex=typeof document==='undefined'?new T.Texture():new T.TextureLoader(ctx.loading).load(file)
  tex.userData.disk=file
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=8
  const stock=new T.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0x8c6442,emissiveIntensity:.49,roughness:.96})
  stock.name='Orrel / The keeper’s corrections'
  const leaves=new T.PlaneGeometry(1.047,.766,60,8)
  // Gather the paper at the spine. Its outer edge and ends touch the text block.
  const v=leaves.attributes.position
  for(let j=0;j<v.count;j++){
    const u=Math.abs(v.getX(j))/.5235,t=Math.abs(v.getY(j))/.383
    const fold=(1-Math.exp(-u*15))*(1-u)*(.031+.004*Math.sin(12*u+2*t))
    v.setZ(j,fold*(1-t**6))
  }
  leaves.computeVertexNormals()
  const book=new T.Mesh(leaves,stock)
  book.rotation.x=-Math.PI/2
  book.position.set(x,1.159,z+.074)
  book.name='The excised entry'
  root.add(book)
}
