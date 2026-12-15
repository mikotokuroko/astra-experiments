import * as T from 'three'
import {Mason,TAU,clamp,ease,lancet,offset} from './masonry.js'
import {pier,seal,lancetPanel,lantern,lanternGlow} from './motifs.js'
import {lightVolume,flames,votive,moisture} from './cryptLight.js'
import {register,buriedBell,portcullis,folios} from './heirlooms.js'
import {shaftRings,archivolt,clerestory} from './stonecarving.js'

const floor=-55,origin=-761
const rect=([x0,x1,z0,z1])=>[x0,x1,z0+origin,z1+origin]
const bounds=[
  [-2.49,2.49,-3.64,2.42],[-5.11,5.11,-35.93,-3.25],
  [-2.409,2.409,-38.86,-35.27],[-8.85,8.85,-53.4,-38.75]
].map(rect)
const points={
  lift:[0,-54,-761],
  records:[-3.8,-54,-775],
  seal:[0,-53.35,-798],
  bell:[0,-50.8,-807.5],
  tree:[0,-53.4,-814.75]
}

// A proper groin, rather than an arch laid across a flat ceiling. The high
// points of neighbouring barrel vaults meet along diagonals above each bay.
function crossVault(b,x,y,z,a,d,h,steps=12) {
  const c=(a*a-h*h)/(2*a)
  const rise=u=>h>=a?Math.sqrt(Math.max(0,(a-c)**2-(Math.abs(u)*a-c)**2)):h*Math.sqrt(Math.max(0,1-u*u))
  const row=[]
  for(let i=0;i<=steps;i++) {
    const f=2*i/steps-1
    row[i]=[]
    for(let j=0;j<=steps;j++){
      const q=2*j/steps-1
      row[i][j]=[x+a*f,y+Math.max(rise(f),rise(q)),z+d*q]
      if(i&&j){
        const A=row[i-1][j-1],B=row[i][j-1],C=row[i][j],D=row[i-1][j]
        const t=.58+b.rand()*.112
        if((f>0)===(q>0)){
          b.tri('stone',A,B,C,t)
          b.tri('stone',A,C,D,t)
        }else{
          b.tri('stone',A,B,D,t)
          b.tri('stone',B,C,D,t)
        }
      }
    }
  }
  for(const sx of [-1,1])for(const sz of [-1,1]){
    const n=15,t=a>5?.212:.109
    let prev=[x,y+h-.08,z]
    for(let i=1;i<=n;i++) {
      const u=Math.sin(i/n*Math.PI*.5)
      const p=[x+sx*u*a,y+rise(u)-.069,z+sz*u*d]
      b.pole('ashlar',prev,p,t,.79,7,t*1.061)
      prev=p
    }
  }
  const r=a>5?.53:.264
  b.turn('darkStone',x,z,[[y+h-.283,r*.631],[y+h-.224,r],[y+h-.157,r*1.082],[y+h-.033,r*1.071],[y+h+.071,r*.79]],9,.83)
  b.turn('brass',x,z,[[y+h-.402,.014],[y+h-.321,r*.297],[y+h-.217,r*.794]],9,.71)
  for(let i=0;i<9;i++) {
    const a=i*TAU/9,xx=x+r*.656*Math.sin(a),zz=z+r*.656*Math.cos(a)
    b.turn('ashlar',xx,zz,[[y+h-.351,.004],[y+h-.263,r*.269],[y+h-.1,r*.275]],5,.89)
  }
}

function sarcophagus(b,ninth,fires,lights,x,z,orientation=0) {
  b.at(x,0,z,orientation,()=>{
    b.cut('darkStone',0,.133,0,1.406,.265,2.816,.22,.78)
    b.cut('ashlar',0,.306,0,1.332,.103,2.697,.186,.82)
    b.cut('lightStone',0,.655,0,1.239,.59,2.531,.173,.74)
    b.cut('ashlar',0,.972,0,1.361,.121,2.667,.17,.87)
    b.cut('ashlar',0,1.101,0,1.221,.163,2.487,.149,.77)
    b.cut('stone',0,1.198,0,1.059,.099,2.321,.128,.68)
    b.block('brass',0,1.262,0,.081,.031,1.758,.88)
    b.block('patina',0,1.262,-.412,.662,.031,.091,.87)
    for(const s of [-1,1]) {
      b.at(s*.623,0,0,s*Math.PI/2,()=>{
        for(let j=-2;j<=2;j++) {
          const x=j*.411
          b.sheet('darkStone',[[x-.151,.391],[x+.151,.391],[x+.151,.723],[x,.875],[x-.151,.723]],.008,.49)
          b.band('ashlar',lancet(x,.686,.151,.189,3),.028,.031,.065,.86)
        }
      })
      b.cut('brass',s*.423,.637,1.247,.068,.434,.071,.019,.76)
    }
    seal(b,0,.655,1.277,.267,false,'nacre',.87,3)
  })
  ninth.at(x,0,z,orientation,()=>seal(ninth,0,.655,1.277,.267,true,'nacre',.87,3))
  if(b.rand()>.42) {
    for(let i=0;i<3;i++)votive(b,fires,x-.36+i*.25,1.25,z+.827,.151+b.rand()*.201,.043)
    lights.push([x,1.631,z+.839,3.54,.42])
  }
}

function torch(b,fires,lights,x,y,z,side) {
  const xx=x-side*.35
  b.block('iron',x,y-.348,z,.167,.712,.252,.73)
  b.pole('iron',[x,y-.542,z],[xx,y-.268,z],.06,.89,6)
  b.turn('iron',xx,z,[[y-.49,.012],[y-.421,.063],[y-.376,.041],[y-.269,.142],[y-.119,.19],[y-.068,.184],[y-.031,.164],[y-.024,.001]],12,.67)
  b.turn('brass',xx,z,[[y-.128,.197],[y-.089,.194]],12,.72)
  for(let j=0;j<9;j++) {
    const a=j*TAU/9,dx=Math.cos(a),dz=Math.sin(a)
    b.pole('iron',[xx+dx*.137,y-.27,z+dz*.137],[xx+dx*.199,y+.031,z+dz*.199],.019,.84,4,.003)
  }
  for(let i=0;i<4;i++) {
    const a=i*TAU/4
    fires.push([xx+.067*Math.cos(a),y-.029,z+.061*Math.sin(a),1.21+b.rand()*.798])
  }
  fires.push([xx,y+.051,z,2.16])
  lights.push([xx-side*.155,y+.189,z,6.534,1.32])
}

function plainWindow(b,x,y,z,s,w,h) {
  b.at(x,y,z,s>0?-Math.PI/2:Math.PI/2,()=>{
    lancetPanel(b,0,0,.031,w,h,false,.66,true)
    for(let i=0;i<6;i++){
      const u=w*(i/5-.5)*.763
      b.block('iron',u,h*.312,.149,.031,h*.604,.065,.8)
    }
    for(const f of [.115,.46])b.block('iron',0,h*f,.158,w*.852,.061,.05,.72)
  })
}

function hall(b,ninth,fires,lamps,lights,solids) {
  const x=3.275,h=3.539,h2=4.07,depth=6.474,begin=-4.02
  b.block('flagstone',0,-.232,-20.23,11.38,.464,34.28,.86)
  b.block('darkStone',0,-.258,1.723,11.38,.446,9.731,.66)
  b.block('stone',0,4.129,6.591,11.79,8.521,.711,.62)
  // The ceiling is a collar around the guide rails. Keep the opening clear
  // through the full descent, including the cage roof above the camera.
  b.block('darkStone',0,7.951,-3.666,11.71,.632,1.052,.56)
  b.block('darkStone',0,7.951,6.144,11.71,.632,6.008,.56)
  for(const s of [-1,1])b.block('darkStone',s*4.4975,7.951,0,2.715,.632,6.28,.56)
  for(const s of [-1,1]){
    b.block('darkStone',s*5.894,4.081,-15.211,.869,8.233,43.56,.69)
    b.block('ashlar',s*5.361,.247,-15.218,.297,.494,43.533,.78)
    b.block('ashlar',s*5.365,3.651,-15.234,.273,.226,43.533,.72)
    b.block('stone',s*4.372,5.847,-20.229,2.348,4.47,33.486,.59)
    b.block('stone',s*4.487,2.368,-.072,2.139,4.735,7.841,.67)
    b.block('iron',s*2.539,.004,-20.037,.351,.009,31.773,.74)
    for(const q of [-1,1])b.block('ashlar',s*2.539+q*.196,.013,-20.037,.076,.026,31.773,.61)
    for(let i=0;i<6;i++){
      const z=begin-depth*i
      const u=s*x
      pier(b,u,z,0,h,.369,.88,true)
      shaftRings(b,u,z,h,.369,i%2===0||i===5)
      solids.push([u-.56,u+.56,z-.56,z+.56])
      if(i<5){
        const cz=z-depth*.5
        const p=lancet(0,h,depth*.5,h2,12)
        b.at(u,0,cz,Math.PI*.5,()=>{
          b.band('ashlar',p,0,.299,.45,.71)
          b.band('darkStone',offset(p,.231),0,.213,.43,.68)
        })
        clerestory(b,s*3.19,cz,s)
        plainWindow(b,s*5.456,.627,cz,s,3.6,3.093)
        if(s>0||i!==1) {
          const tx=s*4.23
          sarcophagus(b,ninth,fires,lights,tx,cz)
          solids.push([tx-.703,tx+.703,cz-1.416,cz+1.416])
        }
      }
      if(i%2===(s>0?0:1)||i===0||i===5) {
        torch(b,fires,lights,u-s*.429,2.647,z,s)
      }else{
        ninth.at(x*s-s*.381,0,z,-s*Math.PI/2,()=>seal(ninth,0,2.729,.191,.156,true,'patina',.77,3))
        b.at(x*s-s*.381,0,z,-s*Math.PI/2,()=>{
          b.block('wood',0,2.632,.115,.427,1.164,.116,.74)
          seal(b,0,2.729,.191,.156,false,'patina',.77,3)
          b.block('trim',0,2.341,.183,.247,.016,.017,.87)
        })
      }
    }
    plainWindow(b,s*3.404,.616,.366,s,3.921,3.734)
    b.block('iron',s*3.049,2.968,-.031,.202,6.043,6.231,.77)
    for(const i of [-1,1]) {
      const xx=s*2.93
      b.block('iron',xx,3.247,2.788*i,.213,6.605,.184,.82)
      b.block('brass',xx,2.997,2.788*i,.251,.284,.244,.84)
    }
  }
  // The entry is a continuous slot from the base of the shaft into the cloister.
  for(let i=0;i<=5;i++) {
    const z=begin-depth*i
    const profile=lancet(0,h,x,h2,13)
    archivolt(b,profile,z,i%3===1)
    if(i<5){
      const cz=z-depth*.5
      crossVault(b,0,h,cz,x,depth/2,h2)
      if(i%2===0){
        lantern(b,lamps,0,5.187,cz,.693,1.82,1.02)
        lights.push([0,5.187,cz,4.526,.84])
      }
      lights.push([0,6.518,cz,7.547,.93,1])
    }
  }
  b.block('ashlar',0,.041,-37.205,5.639,.087,2.387,.79)
  b.block('flagstone',0,-.163,-37.205,5.568,.329,2.362,.76)
  b.block('brass',0,.089,-36.141,5.103,.011,.127,.78)
  for(const s of [-1,1]) {
    b.block('ashlar',s*2.109,.263,-35.51,1.108,.526,.761,.81)
    for(let j=0;j<5;j++){
      votive(b,fires,s*2.106-.35+j*.175,.53,-35.53+.128*Math.cos(j*3.21),.228+b.rand()*.271,.052)
    }
    lights.push([s*2.1,1.1,-35.43,3.832,1.03])
    solids.push(s<0?[-2.682,-1.548,-35.916,-35.112]:[1.548,2.682,-35.916,-35.112])
  }
}

function apse(b,ninth,fires,lamps,lights,solids) {
  b.block('flagstone',0,-.144,-46.746,19.47,.288,17.622,.817)
  for(const s of [-1,1]) {
    b.block('stone',s*9.811,6.184,-46.742,.929,12.526,17.612,.586)
    b.block('stone',s*7.64,6.117,-37.446,4.316,12.519,1.931,.671)
    b.block('ashlar',s*9.267,.392,-46.529,.39,.841,17.31,.784)
    for(let i=0;i<3;i++){
      const z=-38.71-i*7.828
      pier(b,s*8.916,z,0,7.312,.655,.83,true)
      shaftRings(b,s*8.916,z,7.312,.655,true)
      const x=s*8.916
      solids.push([x-.962,x+.962,z-.962,z+.962])
      if(i<2) {
        const cz=z-3.912
        plainWindow(b,s*9.35,1.241,cz,s,5.96,7.351)
        sarcophagus(b,ninth,fires,lights,s*7.918,cz)
        solids.push([s*7.918-.72,s*7.918+.72,cz-1.422,cz+1.422])
        torch(b,fires,lights,s*8.318,3.427,z,s)
      }
    }
    solids.push([s*5.86-.731,s*5.86+.731,-47.39,-45.61])
    for(const z of [-42.414,-50.712]){
      lantern(b,lamps,s*4.139,6.014,z,.84,4.919,1.058)
      lights.push([s*4.141,6.065,z,5.473,.806])
    }
    for(let j=0;j<11;j++){
      // The family added tapers in pairs and small, uneven groups.
      const row=s<0?[.874,1.204,1.436,2.337,2.653,3.574,3.84,4.113,4.999,5.871,6.137]:
        [.824,1.177,1.885,2.173,2.428,3.339,3.593,4.51,5.347,5.602,5.933]
      const x=s*row[j],y=.651
      const z=-53.833+.058*Math.cos(j*2.874+s)
      votive(b,fires,x,y,z,.122+b.rand()*.479,.057+.011*Math.sin(x*3.77),j<6)
      if(j%3===1)lights.push([x,.985,-53.62,3.549,.73])
    }
    for(let i=0;i<3;i++){
      const x=s*(4.697+.503*i)
      for(let j=0;j<4;j++) {
        const z=-48.562-j*.236
        votive(b,fires,x+.103*b.rand(),.016,z,.158+b.rand()*.361,.058)
      }
    }
    lights.push([s*5.17,.612,-48.91,4.682,.936])
    solids.push([s*5.17-.717,s*5.17+.717,-49.508,-48.431])
    lights.push([s*4.921,5.231,-51.43,6.536,.65,1])
  }
  for(const z of [-42.62,-50.457])crossVault(b,0,7.238,z,9.409,3.931,5.117,18)
  b.block('darkStone',0,12.526,-46.527,20.378,.719,16.729,.703)
  for(const r of [1.75,2.28,2.39,4.16,4.441]) {
    b.turn('darkStone',0,-46.5,[[.017,r+.061],[.017,r-.061]],81,.69)
    b.turn('trim',0,-46.5,[[.023,r+.025],[.023,r-.025]],81,.73)
  }
  for(let j=0;j<9;j++)b.at(0,0,-46.5,j*TAU/9,()=>{
    b.block('darkStone',0,.013,3.341,.187,.018,2.064,.74)
    b.block('patina',0,.023,3.341,.057,.013,2.064,.82)
  })
  lights.push([0,9.259,-46.56,9.73,.941,1])
  lights.push([0,1.437,-46.481,6.941,.739,2])
}

export function createCrypt(ctx) {
  // Separate cloned materials keep the local bounce volume out of outdoor shaders.
  const local={...ctx}
  const root=new T.Group()
  root.name='The Sepulchre'
  root.position.set(0,floor,origin)
  const b=new Mason(local,792),ninth=new Mason(local,144)
  b.p.iron.roughness=.61
  b.p.nacre.metalness=.178
  b.p.wood.color.setHex(0xc7ccca)
  const lamps=[],fires=[],lights=[],solids=[
    [-7.2,7.2,6.2,7],[-10,10,-55.83,-54.318],
    [-9.762,-2.736,-38.413,-36.583],[2.736,9.762,-38.413,-36.583],
    [-6.37,-5.431,-36.7,-3.59],[5.431,6.37,-36.7,-3.59],
    [-10.31,-9.329,-54.59,-38.29],[9.329,10.31,-54.59,-38.29],
    [-5.36,-2.756,-3.19,3.64],[2.756,5.36,-3.19,3.64]
  ]
  hall(b,ninth,fires,lamps,lights,solids)
  apse(b,ninth,fires,lamps,lights,solids)
  folios(local,root,b,fires,lights)
  solids.push([-4.972,-2.846,-14.733,-13.349])
  const setGate=portcullis(local,root,b,lights)
  const setBell=buriedBell(local,root,b,lights)
  const setNames=register(local,root,b,lights)
  b.finish(root,'Sepulchral arcade',false)
  const returned=ninth.finish(root,'The restored aisle',false)
  const glow=lanternGlow(root,lamps,56)
  const fire=flames(root,fires)
  const drops=moisture(root)
  if(ctx.source)ctx.source.lights=lights
  const volume=lightVolume(b.p,lights)
  const lanternLight=new T.PointLight(0xffc17d,6.42,8.38,1.78)
  const apseLight=new T.PointLight(0xffbd72,21.68,13.65,1.92)
  apseLight.position.set(.31,3.872,-51.44)
  root.add(lanternLight,apseLight)
  root.visible=false
  function update(frame) {
    root.visible=(frame.indoors||0)>.72||frame.site==='crypt'
    if(!root.visible)return
    const t=frame.time||0,f=clamp(frame.phase||0),q=frame.restored?1:f
    const player=frame.player||frame.camera.position
    const surge=Math.sin(Math.PI*ease((q-.313)/.647))
    const camera=frame.camera?.position||player
    const dx=camera.x-player.x,dz=camera.z-player.z
    const distance=Math.hypot(dx,dz)||1
    lanternLight.position.set(player.x+(dx-.48*dz)/distance,2.347,player.z-origin+(dz+.48*dx)/distance)
    lanternLight.intensity=7.137+.167*Math.sin(6.23*t)+.094*Math.sin(9.49*t)
    apseLight.intensity=18.591+8.42*ease((q-.187)/.687)+21.1*surge
    apseLight.position.y=3.631+surge*1.656
    setGate(frame.gateOpen??(frame.unlocked?1:0))
    returned.visible=q>.58
    setBell(f,frame.restored,t)
    setNames(f,frame.restored)
    volume.update(t,ease((q-.224)/.474)*.37+surge*.86)
    glow(t);fire(t);drops(t,surge)
  }
  return {root,points,bounds,solids:solids.map(rect),air:[],update,dispose:volume.dispose}
}
