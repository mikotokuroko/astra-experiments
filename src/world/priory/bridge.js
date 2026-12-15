import * as T from 'three'
import {Mason,lancet,offset,circle,lerp} from './masonry.js'
import {archivolts,bridgeCrown,foundations,bridgeWeather,bridgeScale,tollDoor,oldRoad} from './bridgeStone.js'
import {lancetPanel,seal,ivy,lantern,lanternGlow,standard} from './motifs.js'

const DEEP=13
const spans=[
  [0,67,11,84],
  [111,26,57,36],
  [176.5,24.5,65,31],
  [238.5,23.5,77,23]
]
const supports=[
  [76,18,-9],
  [145,15,12],
  [208,14,41],
  [268,12,72]
]

// The shaped collision follows the soffit itself. The middle of the waterway
// remains open; no bounding box spans the navigable void.
function span(b,d,m,ninth,air,x,a,spring,h) {
  const large=x===0
  const path=lancet(x,spring,a,h,large?24:10)
  const top=path.map(([u])=>[u,105.7])
  b.strip('stone',path,top,0,DEEP,.78)
  const last=path.length-1
  for(let i=0;i<last;i+=2) {
    const [xa,ya]=path[i], [xb,yb]=path[i+2]
    air.push([xa,xb,-7.13,7.13,Math.min(ya,yb),116.3])
  }
  for(const [v,w,depth,mat,t] of [
    [-.23,.7,.55,'ashlar',.65],[.89,1.47,.71,'lightStone',.79],
    [1.88,.32,.97,'darkStone',.54],[2.31,.57,1.28,'ashlar',.85],
    [3.31,1.39,.76,'stone',.65],[4.31,.81,1.16,'lightStone',.77]
  ]) {
    const contour=offset(path,v)
    for(const dir of [-1,1])b.band(mat,contour,dir*(DEEP*.5+depth*.24),w,depth,t)
  }
  if(large)archivolts(d,path)
  const inner=offset(path,.05),outer=offset(path,1.658)
  for(let i=0;i<last;i++) {
    const join=(p,j,step)=>p[j].map((v,k)=>lerp(v,p[j+step][k],.023))
    const lo=[join(inner,i,1),join(inner,i+1,-1)],hi=[join(outer,i,1),join(outer,i+1,-1)]
    for(const dir of [-1,1]) {
      d.strip('ashlar',lo,hi,dir*7.08,.64,.69+.21*d.rand())
    }
  }
  // Continuous transverse ribs, visible from the river and during low flight.
  for(const dz of [-5.76,-2.05,2.05,5.76]) b.band('darkStone',path,dz,.81,.87,.72)
  const bays=large?17:7,width=a*2/bays
  for(let i=0;i<bays;i++) {
    const xx=x-a+width*(i+.5), ar=width*.324, opening=lancet(xx,109.13,ar,3.71,4)
    b.strip('stone',opening,opening.map(([u])=>[u,113.84]),0,12.59,.77)
    for(const sign of [-1,1]) {
      b.block('stone',xx+sign*(ar+width*.5)*.5,109.77,0,width*.5-ar,8.14,12.59,.75)
      m.band('ashlar',opening,sign*6.48,.51,.65,.8)
      m.block('darkStone',xx+width*.5,109.19,sign*6.42,1.37,6.88,.65,.71)
    }
  }
  for(const dir of [-1,1]) {
    const angle=dir===1?0:Math.PI
    b.at(x,0,dir*6.47,angle,()=>{
      b.block('darkStone',0,104.31,.02,a*2.06,1.88,1.86,.7)
      b.block('ashlar',0,105.25,.32,a*2.04,.65,2.08,.95)
      const r=large?4.3:2.74,yy=large?100.7:100
      b.band('darkStone',circle(0,yy,r,27),1.04,.97,.95,.54)
      b.sheet('darkStone',circle(0,yy,r-.12,27),1.16,.56)
      seal(b,0,yy,1.72,r*.81,false,'trim',1.07,3)
      ninth.at(x,0,dir*6.47,angle,()=>seal(ninth,0,yy,1.72,r*.81,true,'trim',1.07,3))
    })
    m.at(x,0,dir*6.51,angle,()=>{
      for(const side of [-1,1])for(let j=1;j<=(large?6:2);j++){
        const xx=side*(j+.9)*width,fx=Math.max(.1,Math.abs(xx)-width*.32)
        const c=(a*a-h*h)/(2*a)
        // Follow the outer moulding where the slope steepens near the piers.
        const ledge=spring+Math.sqrt(Math.max(0,(a-c+4.78)**2-(fx-c)**2))+.64
        const spanH=102.78-ledge
        if(spanH>5)lancetPanel(m,xx,ledge,.06,width*.52,spanH,false,.74,spanH>9)
      }
    })
    d.at(x,0,dir*6.51,angle,()=>{
      for(let i=0;i<(large?19:6);i++) {
        const u=(d.rand()-.5)*a*1.71
        ivy(d,u,103.44,.097,1.75+d.rand()*3.9,.52,6)
      }
    })
  }
}

function cutwater(b,d,x,wide,base) {
  const w=wide*.5
  b.cut('darkStone',x,(base+114)*.5,0,wide,114-base,16.87,1.73,.72)
  for(const s of [-1,1]) {
    b.at(x,0,9*s,s===1?0:Math.PI,()=>{
      const w0=w*1.03
      b.turn('darkStone',0,0,[
        [base,w0,w0*1.27],[base+11,w0,w0*1.27],[base+14,.864*w,.977*w],
        [base+17,.878*w,w],[base+19,.722*w,.8*w],[99,.445*w,.512*w],
        [104,w*.5,w*.6],[108,w*.63,w*.67],[114,w*.64,w*.7]
      ],6,.71,Math.PI/2)
      b.block('lightStone',0,base+16,0,w*1.52,1.23,w*1.63,.74)
      for(const side of [-1,1]) {
        b.cut('lightStone',side*w*.74,(base+132)*.5,-.71,.171*w,92-base,4,.37,.66)
        b.cut('ashlar',side*w*.74,112.62,-.71,w*.24,1.4,4.15,.31,.8)
      }
      const top=base+21
      const yy=(top+93)*.5
      if(top<93)b.cut('stone',0,yy,w*.44,w*.61,93-top,w*.52,.52,.77)
      b.cut('ashlar',0,93.27,w*.44,w*.82,1.47,w*.73,.52,.73)
      b.turn('roof',0,w*.46,[[93.9,w*.49],[101,w*.035]],4,.85,Math.PI/4)
    })
    d.at(x,0,9*s,s===1?0:Math.PI,()=>{
      const y0=base+24
      for(let yy=y0;yy<88;yy+=16.1){
        lancetPanel(d,0,yy,w*.711,w*.32,Math.min(12.2,91-yy),false,.72,false)
      }
      for(let yy=base+21;yy<87;yy+=11.8) {
        d.cut('ashlar',0,yy,w*.40,w*.69,.42,w*.56,.43,.73)
      }
      for(const sig of [-1,1]) {
        const y=103.42
        const xx=sig*w*.782
        ivy(d,xx,y,1.306,10+3*d.rand(),1.47,14)
      }
    })
  }
}

function watch(b,d,x,z,height,broken,lamps) {
  const angle=z>0?0:Math.PI
  const width=height>20?6.49:4.6, w=width*.5
  b.at(x,115,z,angle,()=>{
    b.cut('stone',0,height*.5-.54,0,width,height+1.08,width,w*.31,.82)
    for(const sign of [-1,1]) {
      b.cut('lightStone',sign*w*.876,height*.5-1,w*.88,.37*w,height+2,.37*w,.124*w,.86)
      b.cut('lightStone',sign*w*.876,height*.5-1,-w*.88,.37*w,height+2,.37*w,.124*w,.76)
    }
    for(const y of [height*.45,height-.14]) {
      b.cut('lightStone',0,y,0,width*1.122,.83,width*1.122,.77,.79)
      b.cut('darkStone',0,y-.59,0,width*1.052,.29,width*1.052,.71,.54)
    }
    if(!broken){
      const peak=height+(height>20?15.72:8.2)
      b.turn('roof',0,0,[[height+.18,w*1.51],[height+1.41,w*1.2],[peak-1.6,.29],[peak,0]],8,.79,Math.PI*.125)
      b.turn('brass',0,0,[[peak-1.83,.28],[peak,.172],[peak+1.64,0]],6,.83)
      for(const i of [-1,1])for(const j of [-1,1]) {
        b.turn('ashlar',i*w*.98,j*w*.98,[[height,.504],[height+1.68,.49],[height+4.36,0]],5,.76)
      }
    }else{
      for(let i=0;i<8;i++) {
        const a=i*Math.PI/4,r=w*.91,h=.65+b.rand()*2.54
        b.block('stone',Math.sin(a)*r,height+h*.5,Math.cos(a)*r,1.34,h,1.29,.67+.16*b.rand())
      }
      b.pole('wood',[-1,height,0],[3,height+5.01,.85],.252,.6,4)
    }
    for(let i=0;i<4;i++)b.at(0,0,0,i*Math.PI/2,()=>{
      lancetPanel(b,0,height*.56,w+.02,width*.46,height*.342,false,.76,true)
    })
  })
  d.at(x,115,z,angle,()=>{
    for(let i=0;i<4;i++)d.at(0,0,0,i*Math.PI/2,()=>{
      if(height>20&&i===2)tollDoor(d,w,broken)
      else lancetPanel(d,0,height*.11,w+.023,width*.296,height*.289,false,.79,true)
      if(i<2)d.block('patina',0,height*.668,w+.092,width*.39,.174,.24,.88)
      if(i===0||i===2) {
        d.pole('iron',[0,height*.77,w],[0,height*.77,w+1.24],.092,.78)
        lantern(d,lamps,0,height*.77-1.87,w+1.23,1.35,1.11,.97)
      }
    })
  })
}

export function createBridge(ctx) {
  const root=new T.Group()
  root.name='The Widow’s Span'
  root.userData.waterReflection=true
  const local={...ctx}
  const b=new Mason(local,92),d=new Mason(local,388),m=new Mason(local,73),ninth=new Mason(local)
  bridgeWeather(b.p)
  const air=[],lamps=[],standards=[]
  for(const [x,a,y,h] of spans) {
    span(b,d,m,ninth,air,x,a,y,h)
    if(x)span(b,d,m,ninth,air,-x,a,y,h)
  }
  for(const [x,width,base] of supports)for(const s of [-1,1]) {
    const u=x*s,w=width/2
    cutwater(b,d,u,width,base)
    air.push([u-w,u+w,-15.7,15.7,base,116.8])
    if(x===268)continue
    for(const dir of [-1,1]) {
      const h=x===76?(s<0?27.66:21.4):x===145?13.17:9.12
      const broken=(x===76&&s>0&&dir===1)||(x===145&&s<0&&dir===-1)||x===208
      if(x===208&&s*dir>0)continue
      const z=dir*(x===76?9.46:8.46)
      watch(b,d,u,z,h,broken,lamps)
      air.push([u-4,u+4,z-4,z+4,115,115+h+(broken?3.2:16.25)])
      if(x===76) {
        standards.push(standard(root,d,u,109.91,dir*15.48,4.3,14.4,u*dir,dir))
        d.pole('iron',[u,111,dir*12],[u,109.91,dir*15.48],.14,.77)
      }
    }
  }
  b.block('darkStone',0,113.96,0,540,1.25,15,.78)
  b.block('paving',0,114.65,0,540,.7,14.76,.92)
  for(const dir of [-1,1]) {
    b.block('ashlar',0,114.55,dir*7.02,540,.58,1.02,.76)
    for(let i=0;i<90;i++) {
      const x=-267+i*6
      // The doorway steps meet the deck between the two parapet returns.
      if(Math.abs(Math.abs(x)-76)<5.2){
        const side=Math.sign(x), left=Math.min(72*side,84*side),right=left+12
        const a=side*76
        if(x<left+6)for(const [u,v] of [[left,a-1.57],[a+1.57,right]]){
          b.block('stone',(u+v)*.5,115.593,dir*6.41,v-u,1.19,.865,.78)
          d.block('ashlar',(u+v)*.5,116.28,dir*6.41,v-u,.215,1,.94)
        }
        continue
      }
      const ruined=(x>175&&x<204&&dir===-1)||(x>24&&x<53&&dir===1)||(x<-185&&x>-212)
      const hh=ruined?.24+b.rand()*.82:1.19
      b.block('stone',x,115+hh*.5,dir*6.41,5.98,hh,.865,.77+b.rand()*.14)
      if(!ruined)d.block('ashlar',x,116.28,dir*6.41,5.98,.215,1,.97)
      if(i%2===0)d.cut('lightStone',x,115.85,dir*6.41,1.1,1.77,1.25,.132,.87)
      if(i%6===2&&!ruined) {
        const z=dir*8.36
        d.pole('iron',[x,116,dir*6.5],[x,117.48,z],.09,.88)
        d.pole('iron',[x,117.48,z],[x,117.48,z+dir*.88],.083,.83)
        lantern(d,lamps,x,115.52,z+dir*.88,1.2,1.25,1.02)
      }
      if(ruined){
        for(let j=0;j<5;j++)d.at(x-2+4*d.rand(),115,dir*(5+d.rand()),3*d.rand(),()=>{
          d.fragment('stone',0,0,0,.53+d.rand()*.52,.25+.29*d.rand(),.76,.68+.21*d.rand())
        })
        d.at(x,114.79,dir*7.28,dir>0?0:Math.PI,()=>ivy(d,0,0,0,1.55+d.rand()*5.6,.84,11))
      }
    }
  }
  bridgeCrown(b,d,ninth,lamps)
  foundations(b,d,air,lamps)
  oldRoad(d)
  for(const batch of [b,m,d])bridgeScale(batch)
  b.finish(root,'Ribbed spans and watch houses')
  const middle=m.finish(root,'Pointed arcade and blind tracery',false)
  const near=d.finish(root,'Lantern gallery and carved archivolts',false)
  const restored=ninth.finish(root,'The final division',false)
  for(const mesh of near.children)if(mesh.material!==d.p.shine)mesh.userData.lowDetail=true
  for(const mesh of middle.children)mesh.userData.lowDetail=true
  const glow=lanternGlow(root,lamps,550)
  const update=frame=>{
    const p=frame.camera.position
    const dist=Math.hypot(Math.max(0,Math.abs(p.x)-270),p.y-79,p.z)
    middle.visible=dist<(frame.quality==='high'?985:842)
    near.visible=dist<(frame.quality==='high'?543:488)
    restored.visible=!!frame.restored
    d.p.ivy.userData.wind.value=frame.time
    for(const updateFlag of standards)updateFlag(frame.time,frame.restored)
    glow(frame.time)
  }
  return {root,air,bounds:[],solids:[],points:{},update}
}
