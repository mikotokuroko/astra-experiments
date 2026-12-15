import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {Mason,TAU,circle,lancet,offset,lerp} from './masonry.js'
import {ivy,lantern,lanternGlow,lancetPanel,pier,rose,seal} from './motifs.js'
import {makeLift} from './lift.js'
import {waterStair,waterLevel,wallAt,dressStair,gradeAt,wayOut} from './stair.js'
import {clues} from './inscriptions.js'
import {shaftRings} from './stonecarving.js'
import {westwork} from './westwork.js'
import {weatherPriory} from './skylight.js'

const ORIGIN=-740, FLOOR=9
const worldRect=([x1,x2,z1,z2,...rest])=>[x1,x2,z1+ORIGIN,z2+ORIGIN,...rest]
const bounds=[
  [-22.52,22.52,-13.31,24.5],
  [-3.47,3.47,-17.88,-12.64],
  [-2.51,2.51,-23.51,-17.23],
  ...waterStair
].map(worldRect)
const air=[
  [-23.42,23.42,-25.22,25.23,-2.9,FLOOR],
  [-23.42,23.42,-25.98,-24.12,-2.9,9.62],
  // The lake stair extends past the apron. Its three pairs of masonry
  // pedestals stand above the treads at different heights.
  [-8.34,-5.97,25.11,26.86,-2.9,10.61],
  [5.97,8.34,25.11,26.86,-2.9,10.61],
  [-5.97,5.97,25.22,26.86,-2.9,FLOOR],
  [-8.34,8.34,26.86,32.56,-2.9,6.26],
  [-8.34,8.34,32.56,38.47,-2.9,3.24],
  [-10.73,10.73,-16.87,-12.05,FLOOR,44],
  [-6,6,-26.42,-15.7,FLOOR,21.35],
  [-9.36,9.36,-24.47,-16.1,FLOOR,17.35],
  [-22.88,-9,-23.48,-13.38,FLOOR,31],
  [9,22.88,-23.48,-13.38,FLOOR,28],
  [-35.89,-23.24,-24.89,-10.88,-3,61],
  [-38.13,-23.1,-10.72,22.58,-3,17.23],
  [23,36.65,-17.96,20,-3,14.12],
  [-17.36,-14.42,-13.12,21.21,FLOOR,22.6],
  [14.42,17.36,-13.12,21.21,FLOOR,22.6]
].map(worldRect)

// Sculpted stone and plants are a single scan each, replicated as instanced
// geometry. Neither is needed to activate an interaction or support the player.
function attachScans(ctx,parent,name,instances,cast) {
  ctx.source?.scans.push({name,instances,parent:parent.uuid})
  if(typeof document==='undefined'||!instances.length)return
  const loader=new GLTFLoader(ctx.loading)
  loader.load('/assets/models/scans/'+name+'.glb',gltf=>{
    gltf.scene.updateMatrixWorld(true)
    gltf.scene.traverse(obj=>{
      if(!obj.isMesh)return
      const material=obj.material
      if(name==='statue'){
        material.color.multiplyScalar(1.43)
        material.envMapIntensity=1.43
        material.metalness*=.45
        material.roughness=.798
        // Warm spill from the lamp over each figure, baked into its albedo.
        material.emissiveMap=material.map
        material.emissive.setHex(0xffd2ab)
        material.emissiveIntensity=.126
      }
      const mesh=new T.InstancedMesh(obj.geometry,material,instances.length)
      const m=new T.Matrix4(),spin=new T.Quaternion()
      instances.forEach(([x,y,z,w,angle],i)=>{
        spin.setFromAxisAngle(new T.Vector3(0,1,0),angle)
        m.compose(new T.Vector3(x,y,z),spin,new T.Vector3(w,w,w)).multiply(obj.matrixWorld)
        mesh.setMatrixAt(i,m)
      })
      mesh.castShadow=cast
      mesh.receiveShadow=true
      mesh.name=name==='statue'?'Witnesses in chains':'Hart’s tongue ferns'
      mesh.computeBoundingSphere()
      parent.add(mesh)
    })
  },undefined,()=>console.warn('Optional priory scan unavailable:',name))
}

function ground(b,d) {
  // Four foundation courses leave the real shaft open below the car.
  b.cut('darkStone',0,-5.88,3.662,46.08,10.37,42.986,1.43,.69)
  for(const s of [-1,1]) b.cut('darkStone',s*13.112,-5.88,-21.492,19.856,10.37,7.326,.083,.69)
  b.block('darkStone',0,-5.88,-24.681,6.368,10.37,.948,.66)
  b.block('lightStone',0,-.52,3.7,46,.94,42.56,.74)
  for(const s of [-1,1]) {
    b.block('lightStone',s*13.1,-.52,-21.24,19.8,.94,7.54,.75)
    b.block('darkStone',s*22.99,-1.21,0,1.02,.91,49.94,.81)
    b.block('ashlar',s*22.9,-.385,0,.56,.26,49.99,.94)
    for(const z of [-19,-11,-3,5,13,21]) {
      b.cut('darkStone',s*22.73,-5.78,z,3.83,10.64,2.34,.41,.84)
      b.cut('lightStone',s*22.73,-.67,z,3.86,.52,2.42,.41,.85)
    }
  }
  // Weathered flags vary in colour per paving patch. Narrow inset bronze
  // lines depict an old astronomical instrument, now partly washed away.
  for(let j=0;j<10;j++)for(let i=0;i<10;i++) {
    const x=(i-4.5)*4.6,z=(j-4.5)*5
    if(j<2&&(i===4||i===5))continue
    b.block('flagstone',x,-.059,z,4.6,.118,5,.79+.18*b.rand())
  }
  b.block('flagstone',0,-.059,-16.39,9.2,.118,2.78,.88)
  for(const s of [-1,1])b.block('flagstone',s*3.83,-.059,-21.39,1.54,.118,7.22,.88)
  b.block('flagstone',0,-.059,-24.566,6.12,.118,.868,.78)
  for(const r of [4.99,5.16,8.99,9.39]) {
    d.turn('darkStone',0,5,[[.019,r+.076],[.019,r-.076]],81,.73)
    d.turn('brass',0,5,[[.022,r+.025],[.022,r-.025]],81,.89)
  }
  for(let j=0;j<9;j++)d.at(0,0,5,-j*TAU/9,()=>{
    d.block('darkStone',0,.018,-7.11,.183,.011,3.92,.68)
    d.block('patina',0,.027,-7.11,.049,.01,3.8,.84)
    d.turn('brass',0,-8.291,[[.03,.234],[.03,.155]],9,.74)
  })
  // Southern revetment worn through by waves. Keep the full central launch
  // corridor and wing clearance open in both directions.
  for(const s of [-1,1]) {
    b.block('stone',s*17.07,-1.29,24.86,11.08,2.42,.76,.74)
    for(let i=0;i<6;i++) {
      const h=b.rand()*.83+.23,x=s*(12.46+i*1.88)
      b.cut('lightStone',x,h*.5,24.72,1.87,h,.816,.09,.76)
      if(i!==2&&i!==3)d.block('ashlar',x,h+.064,24.72,1.87,.143,.94,.91)
      if(i===3||i===5)ivy(d,x,h+.03,25.23,2.82,.53,11)
    }
    for(let i=0;i<14;i++) {
      const z=-12.2+i*2.66,h=(i===4||i===6?.25:.62)+.49*b.rand()
      if(s>0&&i===4)continue
      b.cut('lightStone',s*22.79,h*.5,z,.733,h,2.62,.083,.76)
      if(i%4!==2)d.block('ashlar',s*22.79,h+.061,z,.852,.132,2.63,.86)
    }
  }
  // The lake used to be lower. The lowest flights and the flood-gates
  // beneath the terrace have vanished under the present waterline.
  b.at(0,0,24.94,-Math.PI/2,()=>{
    b.strip('darkStone',[[0,-10.91],[14.52,-10.91]],[[0,-.261],[14.52,-9.852]],0,13.5,.69)
  })
  for(let i=0;i<34;i++) {
    const t=i/33, yy=-.148-i*.284,zz=25.16+i*.429
    b.block(i<24?'lightStone':'stone',0,yy,zz,13.44,.29,.49,(.704+.218*b.rand())*(1-.68*t*t))
    if(i<26&&i%3===0) {
      for(const s of [-1,1]){
        d.at(s*(6.52-.42*b.rand()),yy+.147,zz,b.rand()*Math.PI,()=>{
          d.cut('moss',0,.023,0,.291+.331*d.rand(),.064,.391,.101,.58)
        })
      }
    }
  }
}

function lakeside(b,d,lamps) {
  for(const sign of [-1,1]) {
    b.at(sign*6.977,0,25.01,-Math.PI/2,()=>{
      const top=[[0,.498],[13.29,-8.396]],low=[[0,-10.6],[13.29,-10.6]]
      b.strip('darkStone',low,top,0,.919,.642)
      b.band('ashlar',top,0,.281,1.087,.87)
      b.band('lightStone',offset(top,-.281),0,.272,.994,.74)
    })
    for(const [xx,z,y] of [[7.161,25.67,.847],[7.057,31.38,-2.941],[7.118,36.17,-6.164],[15.51,25.31,.87],[21.704,25.39,1.12]]){
      const x=xx*sign
      b.cut('darkStone',x,(y-10.831)*.5,z,1.976,y+10.831,1.943,.285,.718)
      b.cut('lightStone',x,y-.314,z,2.227,.476,2.186,.291,.873)
      b.cut('ashlar',x,y,z,2.341,.194,2.291,.342,.887)
      if(y>0) {
        b.turn('lightStone',x,z,[[y+.071,1.171],[y+.486,.911],[y+.525,.724],[y+.714,.389],[y+.734,0]],8,.769)
        if(xx>10){
          d.turn('iron',x,z,[[y+.669,.318],[y+.787,.24],[y+1.082,.161]],8,.93)
          lantern(d,lamps,x,y+1.427,z,.815,0,.841)
        }
        ivy(d,x+.41*sign,y-.017,z+1.17,1.96+3.93*d.rand(),.942,16)
      }
      if(z<31) {
        b.cut('lightStone',x,-6.337,z,2.219,.468,2.186,.326,.642)
        b.cut('stone',x,-8.821,z,2.357,4.432,2.322,.332,.418)
      }
    }
    for(const u of [11.381,18.867]) {
      const x=sign*u
      const width=u<14?5.85:3.979
      const y=-5.714,profile=[[x-width*.5,-9.916],...lancet(x,y,width*.5,3.71,7),[x+width*.5,-9.916]]
      b.sheet('darkStone',profile.slice().reverse(),25.181,.163)
      b.band('stone',profile,25.228,.679,.571,.597)
      b.band('lightStone',offset(profile,.167),25.531,.213,.233,.807)
      b.band('ashlar',offset(profile,-.223),25.451,.132,.276,.69)
      for(let i=0;i<9;i++) {
        const xx=x+width*(i-4)/10
        const h=5.91-.148*(i-4)**2
        d.block('iron',xx,-9.1+h*.5,25.338,.078,h,.137,.47)
      }
      d.block('iron',x,-5.936,25.417,width*.923,.186,.101,.481)
      d.block('iron',x,-7.534,25.417,width*.923,.186,.101,.481)
      for(let i=0;i<3;i++) {
        ivy(d,x+(d.rand()-.5)*width,-1.152,25.59,1.82+d.rand()*3.711,.71,16,.535)
      }
    }
    b.block('ashlar',sign*14.993,-.453,25.063,14.1,.374,.828,.789)
    b.block('stone',sign*14.993,-1.065,25.114,14.1,.782,.621,.689)
  }

}

// Missing segments retain hanging springers and fractured ends. Their dark
// intrados contrast with the sunlit limestone on the lake-facing side.
function arcade(b,d,x,z,a,spring,h,depth,yaw,damage=0) {
  const path=lancet(0,spring,a,h,8)
  const runs=damage?[path.slice(0,damage===1?7:4),path.slice(damage===1?13:10)]:[path]
  b.at(x,0,z,yaw,()=>{
    for(const p of runs) {
      b.strip('lightStone',p,offset(p,.923),0,depth,.83)
      for(const side of [-1,1]) {
        b.band('ashlar',offset(p,.08),side*depth*.491,.209,.233,.94)
        b.band('ashlar',offset(p,.84),side*depth*.49,.192,.244,.95)
      }
    }
    if(!damage) {
      const top=spring+h+1.14
      b.strip('lightStone',offset(path,.78),path.map(([u])=>[u,top]),0,depth*.931,.72)
      b.block('ashlar',0,top+.048,0,a*2,.204,depth*1.19,.89)
      b.block('darkStone',0,top+.224,0,a*2,.172,depth*1.18,.7)
    }
  })
  d.at(x,0,z,yaw,()=>{
    for(const p of runs) {
      const outer=offset(p,.716),inner=offset(p,.197)
      for(let i=0;i<p.length-1;i++) {
        const shorten=(path,i,s)=>path[i].map((u,k)=>lerp(u,path[i+s][k],.016))
        const lo=[shorten(inner,i,1),shorten(inner,i+1,-1)]
        const hi=[shorten(outer,i,1),shorten(outer,i+1,-1)]
        d.strip('ashlar',lo,hi,0,depth*1.038,.72+.2*d.rand())
      }
    }
    if(!damage)for(const sign of [-1,1]) {
      ivy(d,sign*a*.899,spring+h+1.39,depth*.611,1.58+d.rand()*3.87,.66,14)
    }
  })
}

function cloisters(b,d,solids,ferns,lamps) {
  for(const side of [-1,1]) {
    const x=side*16.16
    for(let i=0;i<5;i++) {
      const z=-13.4+i*8.65
      const short=(i===4&&side>0)
      pier(b,x,z,0,short?2.83:6.83,.797,.92,true)
      shaftRings(d,x,z,short?2.83:6.83,.797,false)
      solids.push([x-1.2,x+1.2,z-1.2,z+1.2])
      for(let j=0;j<6;j++) {
        const ang=d.rand()*TAU,radius=1.18+.3*d.rand()
        ferns.push([x+Math.cos(ang)*radius,.01,z+Math.sin(ang)*radius,.79+d.rand()*.88,ang])
      }
      if(i<4) {
        const damage=(side<0&&i===2)?2:(side>0&&i===1)?1:0
        if(!(short||side>0&&i===3)) {
          arcade(b,d,x,z+4.325,4.325,6.82,5.039,1.43,Math.PI*.5,damage)
        }else {
          const p=lancet(0,6.82,4.325,5.039,8).slice(11)
          b.at(x,0,z+4.325,Math.PI*.5,()=>b.band('lightStone',offset(p,.47),0,.89,1.43,.79))
        }
        if(i===0||i===3&&side<0) {
          // Disconnected high ribs from the former vaulted ambulatory.
          for(const k of [-1,1]) {
            const path=lancet(0,6.825,5.364,5.86,9)
            b.at(side*19.21,0,z+4.325,k*.95,()=>b.band('ashlar',path,0,.365,.487,.86))
          }
          const xx=side*22.06
          for(const zz of [z,z+8.65]) {
            b.cut('lightStone',xx,3.53,zz,1.26,7.06,1.41,.166,.82)
            // A transverse stone arch carries the exposed ends of each
            // surviving vault, including the partly collapsed west walk.
            const spring=lancet(side*19.11,3.612,2.95,3.206,10)
            b.strip('lightStone',spring,spring.map(([u])=>[u,7.197]),zz,1.089,.764)
            b.cut('ashlar',xx,3.61,zz,1.526,.283,1.652,.159,.911)
            b.cut('darkStone',xx,3.463,zz,1.44,.118,1.57,.135,.681)
            b.cut('darkStone',xx,.198,zz,1.592,.394,1.652,.143,.687)
            b.cut('ashlar',xx,.452,zz,1.528,.126,1.593,.115,.861)
            b.cut('ashlar',xx,7.188,zz,1.524,.271,1.593,.174,.792)
            for(const k of [-1,1]){
              b.turn('ashlar',xx-side*.609,zz+.514*k,[[.47,.166],[.623,.136],[3.24,.129],[3.43,.183]],7,.76)
              b.turn('ashlar',xx-side*.609,zz+.514*k,[[3.781,.162],[3.883,.134],[6.927,.127],[7.071,.172]],7,.81)
            }
            for(const k of [-1,1]){
              b.band('ashlar',offset(spring,.029),zz+.498*k,.201,.266,.921)
              b.band('darkStone',offset(spring,.214),zz+.51*k,.136,.189,.662)
              b.band('ashlar',offset(spring,.366),zz+.502*k,.127,.221,.867)
            }
            solids.push([xx-.68,xx+.68,zz-.74,zz+.74])
          }
          for(let k=0;k<7;k++) {
            const p=lancet(0,6.9,4.35,5.05,7)
            const span=i===3||k===5?p.slice(0,5+k%3):p
            b.at(side*(16.53+.83*k),0,z+4.32,Math.PI*.5,()=>b.band('stone',span,0,.39,.84,.68))
          }
          if(i===0)lantern(d,lamps,x+side*2.84,8.17,z+4.26,.91,3.34,.76)
        }
      }
      if(!short&&i!==2){
        const q=lancet(0,6.64,4.68,5.32,9)
        const cut=q.slice(0,i===3?4:6)
        b.at(side*11.48,0,z,side===1?Math.PI:0,()=>b.band('ashlar',cut,0,.58,.684,.82))
      }
    }
    for(const a of [0,1,2]) {
      const z=a===0?-8.8:a===1?1.8:18.18
      const x0=side*(17.22+b.rand()*2.61)
      for(let j=0;j<24;j++) {
        const r=.081+d.rand()*.301
        d.at(x0+(d.rand()-.5)*3.81,0,z+(d.rand()-.5)*4.1,d.rand()*TAU,()=>{
          d.fragment('lightStone',0,0,0,r*1.62,r*.791,r*1.165,.59+d.rand()*.28)
        })
      }
    }
  }
}

function front(b,d,ninth,statues,lamps,solids) {
  const z=-14.73
  const cy=19.74,r=6.93,half=9.8,portal=4.47,ys=5.12
  const path=lancet(0,ys,portal,6.234,14)
  b.at(0,0,z,0,()=>{
    b.strip('lightStone',path,path.map(([x])=>[x,12.34]),0,1.79,.87)
    for(const side of [-1,1]) {
      b.block('lightStone',side*(half+portal)/2,6.17,0,half-portal,12.34,1.79,.87)
      b.block('lightStone',side*(half+r)/2,19.88,0,half-r,15.08,1.79,.87)
    }
    const lower=circle(0,cy,r,27,Math.PI,TAU),upper=circle(0,cy,r,27,Math.PI,0)
    b.strip('lightStone',lower.map(([x])=>[x,12.34]),lower,0,1.79,.87)
    b.strip('lightStone',upper,upper.map(([x])=>[x,27.42]),0,1.79,.87)
    const gable=[[-9.8,27.71],[-7.8,29.24],[-4.13,32.0],[-2.41,33.16],[-1.89,32.7],[-.98,32.22],[.04,32.2],[.41,31.61],[1.27,31.57],[2.4,30.92],[4.9,30.2],[6.4,29.01],[8.96,28.26],[9.8,27.62]]
    b.strip('lightStone',gable.map(([x])=>[x,27.42]),gable,0,1.79,.87)
    b.band('ashlar',gable.slice(0,4),0,.59,2.36,.83)
    b.band('darkStone',gable.slice(4),0,.49,1.92,.76)
    b.band('ashlar',path,.96,.372,.69,.94)
    b.band('darkStone',offset(path,.338),1.059,.244,.64,.72)
    b.band('ashlar',offset(path,.676),1.23,.369,.869,.92)
    b.band('lightStone',offset(path,1.036),1.074,.29,.67,.76)
    b.band('ashlar',path,-.911,.372,.5,.81)
    rose(b,0,cy,.97,r,true)
    for(const sign of [-1,1]) {
      for(const off of [0,.53]) {
        pier(b,sign*(portal+.208+off),1.032,0,ys,.35,.92,true)
        pier(b,sign*(portal+.208+off),-.901,0,ys,.32,.8,false)
      }
      b.cut('lightStone',sign*9.41,13.95,.05,2.176,27.9,3.65,.309,.78)
      for(const y of [1.33,9.77,15.52,25.96,28.11]) {
        b.cut('ashlar',sign*9.41,y,.05,2.552,.41,4.14,.332,.93)
      }
      b.turn('lightStone',sign*9.41,.05,[[28.24,1.44],[29.84,1.28],[30.1,1.13],[sign<0?34.86:30.96,0]],4,.88,Math.PI*.25)
      const xx=sign*6.988
      b.cut('ashlar',xx,.49,1.961,2.548,.98,2.687,.238,.69)
      b.cut('ashlar',xx,1.028,1.961,2.762,.178,2.88,.274,.94)
      lancetPanel(b,xx,1.01,.93,2.74,6.59,false,.94,false)
      b.cut('lightStone',xx,7.84,1.64,2.903,.46,2.16,.32,.84)
      b.turn('ashlar',xx,1.64,[[8.04,1.47],[8.55,1.53],[10.74,.23],[11.31,0]],6,.88)
      statues.push([xx,1.12,z+2.22,1.63,-sign*.19])
      solids.push(sign<0?[-10.68,-4.12,z-1.82,z+3.41]:[4.12,10.68,z-1.82,z+3.41])
      b.pole('iron',[xx,6.08,2.61],[xx,7.76,2.61],.041,.81,5)
      lantern(b,lamps,xx,5.69,2.61,.776,0,.79)
      b.block('ashlar',sign*8.235,12.5,1.05,3.01,.296,.492,.89)
      b.block('ashlar',sign*5.1,27.31,.014,8.79,.302,2.45,.86)
      b.block('darkStone',sign*5.1,27.62,.014,8.79,.246,2.29,.69)
    }
  })
  ninth.at(0,0,z,0,()=>seal(ninth,0,cy,.97+.093*r,.213*r,true))
  d.at(0,0,z,0,()=>{
    for(const side of [-1,1]){
      const xx=side*9.41
      for(let k=0;k<6;k++) {
        const y=5.32+k*3.71
        d.block('ashlar',xx,y,1.881,1.61,.108,.25,.84)
      }
      for(let i=0;i<6;i++) {
        const u=side*(7.65+d.rand()*2.42)
        ivy(d,u,i<2?28.24:15.673,Math.abs(u)>8.42?2.02:1.08,1.3+d.rand()*6.79,1,19)
      }
      ivy(d,side*7.3,8.05,2.903,2.36,1,14)
      ivy(d,side*5.24,5.09,1.61,3.03,.56,18)
      for(let i=0;i<7;i++){
        const x=side*(1.93+.798*i)
        const y=27.38
        d.block('ashlar',x,y-.31,1.06,.377,.482,.421,.94)
        if(d.rand()>.61)ivy(d,x,y+.135,1.371,1.15+d.rand()*2.85,.653,12,.612)
      }
    }
    for(let i=0;i<26;i++){
      const x=-2.46+10*d.rand(), y=32.2-Math.max(0,x)*.56+.82*d.rand()
      d.at(x,y-.6,(d.rand()-.5)*1.27,d.rand()*1.37,()=>{
        d.cut('lightStone',0,0,0,.43+d.rand()*.85,.57+d.rand()*.76,.56+d.rand()*.48,.121,.83)
      })
    }
  })
  // The passage beyond the gate shelters the hoist.
  for(const s of [-1,1]) {
    const xx=s*4.51
    b.block('darkStone',xx,3.81,-20.36,1.55,7.62,9.22,.67)
    b.block('ashlar',xx,7.93,-20.36,1.81,.64,9.6,.88)
    b.block('stone',s*7.07,3.87,-22.96,4.06,7.74,2.63,.73)
    b.cut('darkStone',s*3.51,3.67,-17.61,.94,7.34,1.32,.123,.75)
    lantern(d,lamps,s*3.114,2.61,-16.518,.776,1.98,1.12)
    d.pole('iron',[s*3.114,5.04,-16.518],[xx,5.04,-16.918],.058,.7,5)
    // Low, eroded confessional wings flank the open nave.
    const ux=s*14.14
    arcade(b,d,ux,-14.78,3.91,6.823,5.22,1.982,0,s<0?0:2)
    b.block('lightStone',s*19.75,5.62,-14.832,4.86,11.24,2.1,.78)
    b.cut('lightStone',s*19.75,11.3,-14.832,5.125,.44,2.48,.12,.95)
    b.at(0,0,-13.72,0,()=>lancetPanel(b,s*19.75,1.95,.04,3.714,8.443,false,.78,true,'roof'))
    b.block('lightStone',s*14.38,1.586,-15.31,9.18,3.17,1.74,.69)
    d.at(0,0,-13.49,0,()=>{
      for(let j=0;j<6;j++)ivy(d,s*(17.52+d.rand()*4.64),11.45,.03,1.1+d.rand()*5.76,.9,18)
    })
  }
  b.block('stone',0,8.358,-20.442,10.88,.881,9.29,.77)
  b.block('roof',0,8.875,-20.442,11.13,.246,9.46,.83)
  b.block('stone',0,4.157,-24.75,8.04,8.314,1.04,.73)
  for(let i=0;i<3;i++)b.block('wood',0,7.132,-17.823-i*2.74,8.18,.52,.553,.69)
  b.block('iron',0,6.01,-21,7.71,.36,.26,.83)
  for(const x of [-2.73,2.73])for(const z0 of [-18.26,-23.74]){
    b.pole('iron',[x,4.7,z0],[x,8.036,z0],.116,.77)
  }
}

function tower(b,d,lamps) {
  const x=-29.14,z=-17.2
  b.at(x,0,z,0,()=>{
    b.cut('darkStone',0,-5.11,0,14.71,13.69,14.71,1.173,.7)
    b.cut('lightStone',0,1.92,0,14.923,.531,14.923,1.217,.76)
    b.cut('lightStone',0,13.796,0,11.277,23.467,11.277,.737,.8)
    for(const floor of [3.33,14.34,24.87]) {
      b.cut('ashlar',0,floor,0,11.983,.629,11.983,.792,.91)
      b.cut('darkStone',0,floor-.613,0,11.72,.477,11.72,.69,.68)
    }
    for(let j=0;j<4;j++)b.at(0,0,0,j*Math.PI*.5,()=>{
      for(const u of [-1,1]) {
        lancetPanel(b,u*1.739,5.25,5.655,2.641,8.134,false,.91,true,'roof')
        lancetPanel(b,u*1.739,15.73,5.655,2.921,8.009,false,.94,false,'roof')
        for(let k=0;k<12;k++) {
          if((k===8||k===7)&&u>0&&j===0)continue
          const w=k>9?1.33:k>8?2.04:2.56
          b.block('wood',u*1.739,16.12+k*.561,5.736,w,.357,.18,.524)
          b.block('iron',u*1.739,16.01+k*.561,5.829,w,.056,.107,.709)
        }
      }
      b.cut('lightStone',4.87,14.45,5.18,2.413,28.91,2.437,.331,.77)
      b.block('ashlar',4.87,22.83,5.18,2.619,.511,2.691,.87)
      const path=lancet(0,32.16,3.91,6.48,9)
      const parts=(j===0||j===3)?[path]:[path.slice(0,5),path.slice(-5)]
      for(const p of parts) {
        b.strip('lightStone',p,offset(p,1.092),5.251,1.661,.89)
        b.band('ashlar',p,6.112,.44,.667,.88)
      }
      for(const k of [-1,1]) {
        b.cut('lightStone',k*4.66,28.64,5.17,1.69,7.269,1.833,.327,.8)
        b.turn('ashlar',k*3.993,6.18,[[25,.482],[25.616,.382],[31.79,.38],[32.34,.573]],7,.89)
      }
      const h=[17,9,11.32,18.643][j]
      b.cut('stone',4.993,25.31+h*.5,4.993,2.331,h,2.338,.325,.66)
      b.cut('ashlar',4.993,25.37+h,4.993,2.606,.452,2.628,.263,.86)
      if(j===3)b.turn('ashlar',4.993,4.993,[[44.07,1.54],[45.1,1.34],[50.177,0]],4,.91,Math.PI/4)
      if(j===1||j===2)for(let a=0;a<6;a++) {
        const h0=1+b.rand()*2.51
        b.cut('stone',4.39+b.rand()*1.1,25.34+h+h0*.5,4.56+b.rand(),1.129,h0,1.148,.136,.74)
      }
    })
    b.pole('wood',[-4.5,32.44,4.7],[5.14,28.61,-3.72],.453,.81,6)
    b.pole('wood',[-4.5,36.17,4.96],[-3.21,24.14,-1.52],.437,.77,5)
    b.pole('wood',[-4.81,30.64,-4.51],[4.97,30.64,-4.51],.339,.85,6)
    lantern(b,lamps,0,27.51,-4.51,1.536,2.26,1.27)
  })
  d.at(x,0,z,0,()=>{
    for(let j=0;j<4;j++)d.at(0,0,0,j*Math.PI*.5,()=>{
      for(let i=0;i<8;i++){
        const xx=-5.23+1.51*i
        d.cut('ashlar',xx,24.23,5.96,.527,.857,.518,.103,.82)
        if(i%3!==1)ivy(d,xx,25.11,6.16,2.12+d.rand()*10.9,1.19,28,.71)
        if(i%3!==0)ivy(d,xx,14.69,6.22,1.68+d.rand()*4.29,1.11,19,.78)
      }
    })
  })
  b.block('darkStone',-22.77,1.33,-16.88,4.79,2.67,6.29,.79)
}

function flood(b,d) {
  for(const s of [-1,1]) {
    const x=s*32.73
    const posts=s<0?4:5
    for(let i=0;i<posts;i++) {
      const z=20.043-i*9.385
      const ruined=s>0&&i===0
      pier(b,x,z,-10.18,ruined?3.79:8.13,.898,.73,false)
      if(i===0&&s===1)continue
      if(i<posts-1)arcade(b,d,x,z-4.6925,4.6925,-2.06,5.91,1.42,Math.PI*.5,i===1&&s>0?2:0)
      if(i%2===0) {
        const aboveStair=s>0&&i===2
        const p=lancet(0,aboveStair?-.31:-2.08,4.836,aboveStair?4.31:5.91,9)
        b.at(s*27.905,0,z,s<0?Math.PI:0,()=>{
          b.band('lightStone',p,0,.813,1.08,.71)
          b.band('ashlar',offset(p,.451),.54,.149,.34,.82)
        })
      }
      for(let j=0;j<3;j++){
        const t=z+1.22*d.rand()
        ivy(d,x-s*.92,-2.13,t,1.11+d.rand()*5.12,.64,12)
      }
    }
    // Caps of the collapsed undercroft protrude through the lake surface.
    for(let j=0;j<12;j++) {
      const xx=s*(25.61+11.83*d.rand()),zz=-8.51+30.7*d.rand()
      const inChapel=xx>23&&xx<32.6&&zz<11.7&&zz> -9
      d.at(inChapel?xx+9.8:xx,-9.34,zz,d.rand()*3.61,()=>{
        d.fragment('darkStone',0,0,0,1+d.rand()*1.76,1.72*d.rand()+.71,1.27+d.rand(),.63)
      })
    }
  }
}

export function createPriory(ctx,sky=null) {
  const root=new T.Group(),exterior=new T.Group()
  root.name='The Drowned Priory'
  root.userData.waterReflection=true
  exterior.name='Ruined nave'
  exterior.position.set(0,FLOOR,ORIGIN)
  root.add(exterior)
  const local={...ctx}
  const b=new Mason(local,3209),d=new Mason(local,9213),ninth=new Mason(local,96)
  weatherPriory(b.p,sky)
  const lamps=[],ferns=[],statues=[],solids=[
    [-23,-3.871,-15.866,-13.678],[3.871,23,-15.866,-13.678],
    [-5.24,-3.719,-24.14,-15.427],[3.719,5.24,-24.14,-15.427],
    [-3.911,-2.778,-24.01,-18.09],[2.778,3.911,-24.01,-18.09],
    [-4.71,4.71,-25.481,-24.071]
  ]
  ground(b,d)
  lakeside(b,d,lamps)
  front(b,d,ninth,statues,lamps,solids)
  tower(b,d,lamps)
  cloisters(b,d,solids,ferns,lamps)
  flood(b,d)
  const marks=clues(exterior,d,ninth,solids,ferns,lamps)
  // Silt, loose fragments of the canopy and ferns collect against the bases.
  // The south face of the right plinth carries the rule and remains clear.
  for(const side of [-1,1])for(const edge of [-1,1]) {
    const u=side*6.988+edge*1.293
    for(let j=0;j<15;j++) {
      const size=.053+.227*d.rand()**2
      const x=u+edge*(d.rand()*.48-.07),z=-11.551+d.rand()*.493
      d.at(x,0,z,TAU*d.rand(),()=>{
        d.fragment(j%4===0?'moss':'ashlar',0,0,0,size*1.63,size*.67,size*1.132,.54+.28*d.rand())
      })
    }
    for(let j=0;j<2;j++)ferns.push([u+edge*(.08+d.rand()*.534),.012,-11.347+.291*d.rand(),1.05+1.036*d.rand(),TAU*d.rand()])
  }
  const [vx,vy,vz]=dressStair(exterior,b,d,ninth,lamps,ferns)
  marks.votive=[vx,FLOOR+vy,ORIGIN+vz]
  westwork(b,d)
  b.finish(exterior,'The last west window')
  const near=d.finish(exterior,'Silted cloisters',false)
  const sealLight=ninth.finish(exterior,'The western ninth',false)
  const glow=lanternGlow(exterior,lamps,318)
  attachScans(ctx,exterior,'statue',statues,true)
  attachScans(ctx,near,'fern',ferns,false)
  const mechanism=makeLift(ctx,root)
  function update(frame) {
    const f=frame.indoors||0
    exterior.visible=f<.104
    d.p.ivy.userData.wind.value=frame.time
    mechanism.update(frame)
    if(exterior.visible){
      const p=frame.camera.position
      near.visible=Math.hypot(p.x,p.y-FLOOR,p.z-ORIGIN)<(frame.quality==='high'?217:147)
      sealLight.visible=!!frame.restored
      glow(frame.time)
    }
  }
  function heightAt(x,z,plant=false){return FLOOR+waterLevel(x,z-ORIGIN,plant)}
  function clipCamera(from,to){
    if(from.x<17.5)return 1
    const length=from.distanceTo(to),n=Math.ceil(length/.078)
    for(let i=1;i<=n;i++){
      const t=i/n
      if(wallAt(lerp(from.x,to.x,t),lerp(from.y,to.y,t)-FLOOR,lerp(from.z,to.z,t)-ORIGIN))return (i-1)/n
    }
    return 1
  }
  function returnMark(p){
    const [x,y,z]=wayOut(p.x,p.y-FLOOR,p.z-ORIGIN)
    return [x,FLOOR+y,ORIGIN+z]
  }
  const gradient=(x,z)=>gradeAt(x,z-ORIGIN)
  return {root,bounds,air,heightAt,gradient,returnMark,clipCamera,solids:solids.map(worldRect),points:{lift:[0,10,-761],...marks},lift:mechanism.lift,shaft:mechanism.shaft,update,dispose:()=>sky?.dispose()}
}
