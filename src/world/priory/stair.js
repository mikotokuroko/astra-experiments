import {clamp,ease,lerp,lancet,offset,circle,TAU} from './masonry.js'
import {ivy,lantern,seal} from './motifs.js'
import {tablet} from './inscriptions.js'
import {ferryman} from '../../core/house.js'

// Local elevations are relative to the upper cloister. The continuous slope
// carries the pelvis and camera. Each boot can plant on a discrete nosing.
const rise=.19, tread=.32, count=24, drop=rise*count
const top=-.15, turn=top+tread*count, paving=-2*drop
const west=26.14,east=30.14, axis=(west+east)/2
const lowerEnd=-7.63
export const waterStair=[
  [22.24,27.02,-2.43,-.61],
  [25.27,27.02,-.94,9.52],
  [25.27,31,8.043,9.52],
  [29.27,31,-5.46,9.52],
  [25.31,31,-5.46,-3.532]
]
// R follows the corners of the same walkable switchback in reverse.
export function wayOut(x,y,z){
  if(z< -3.499&&y< -7&&x<29.52)return [east,paving,-4.43]
  if(x>28.95&&z<8.28)return [east,-drop,8.79]
  if(z>turn&&x>26.642)return [west,-drop,8.79]
  if(z>-.832)return [west,0,-1.54]
  return [19.32,0,-1.54]
}
export const gradeAt=(x,z)=>ease((x-23.07)/1.41)*ease((z-top+1.35)/1.26)*ease((turn+1.32-z)/1.255)
export function waterLevel(x,z,plant=false){
  if(x<23)return 0
  const steps=clamp((z-top)/tread,0,count)
  let n=steps
  if(plant==='boot'){
    const i=Math.floor(steps)
    n=i+ease((steps-i-.245)/.51)
  }else if(plant)n=Math.round(steps)
  const delta=rise*n
  return x<axis&&z>-3.04?-delta:paving+delta
}

// Test the boom in three dimensions. A handrail can hide the player from
// below while still allowing a view out across the lake from the top landing.
export function wallAt(x,y,z){
  if(x<22.21||x>34.84||z<lowerEnd-1.25||z>12.7)return false
  if(x<23.59&&y<-.08)return true
  if(x<23.34&&y<1.23&&(z< -2.6||z>-.43))return true
  if(x<24.79&&y<.1&&Math.abs(z+3-Math.round((z+3)/8)*8)<1.36)return true
  if(x>31.42&&x<34.15&&Math.abs(z-1.273-Math.round((z-1.273)/9.385)*9.385)<1.34)return true
  if(z< -6.01&&x>26.41&&x<31.4&&y< -3.8)return true
  if(x<27.7&&z<top&&z> -3.08&&y<.13)return true
  if(x>=27.24&&x<27.68&&z<top&&z> -3.08&&y<1.18)return true
  if(z>=top-.12&&z<turn+.17){
    for(const mid of [west,east]){
      const w=Math.abs(x-mid)
      if(w>1.5)continue
      const head=y-waterLevel(mid,z)
      if(head<.27||w>1.045&&head<1.27)return true
    }
  }
  return z>turn&&z<10.29&&x>24.65&&x<31.66&&y< -drop+.25
}

function railing(d,a,b,n,bulbStart=true,bulbEnd=true){
  const pos=(k,h)=>[lerp(a[0],b[0],k),h+lerp(a[1],b[1],k),lerp(a[2],b[2],k)]
  for(const [h,r,m] of [[.176,.027,'iron'],[.844,.023,'iron'],[.975,.044,'iron'],[1.003,.035,'brass']]){
    d.pole(m,pos(0,h),pos(1,h),r,.79,8)
  }
  for(let i=0;i<=n*3;i++){
    if(i===0&&!bulbStart||i===n*3&&!bulbEnd)continue
    const k=i/(n*3),[x,y,z]=pos(k,0)
    if(i%3===0) {
      d.turn('iron',x,z,[[y-.105,.103],[y+.076,.103],[y+.107,.061],[y+.82,.044],
        [y+.86,.075],[y+.901,.076],[y+.952,.056],[y+1.05,.055],[y+1.14,.009]],7,.74)
      d.turn('patina',x,z,[[y+1.014,.052],[y+1.062,.081],[y+1.109,.044],[y+1.206,0]],7,.93)
    }else {
      d.pole('iron',pos(k,.175),pos(k,.844),.021,.76,5)
      const height=i%2?.43:.6
      d.turn('iron',x,z,[[y+height-.108,.019],[y+height,.054],[y+height+.108,.019]],5,.76)
    }
  }
}

function stairs(b,d,mid,hand){
  const first=hand>0
  const at=i=>first?top+i*tread:turn-i*tread
  const level=i=>(first?0:-drop)-rise*i
  // A battered plinth of older masonry carries the two flights. A narrow
  // drain along each stringer leads from the gutter to the flooded floor.
  b.at(mid,0,0,-Math.PI/2,()=>{
    const edge=[[top,first?0:paving],[turn,-drop]]
    b.strip('darkStone',[[top,-10.33],[turn,-10.33]],offset(edge,-.204),0,2.51,.794)
    for(const sign of [-1,1]){
      b.band('lightStone',offset(edge,-.3),1.266*sign,.413,.289,.772)
      b.band('ashlar',offset(edge,-.182),1.268*sign,.084,.314,.906)
    }
  })
  for(let i=0;i<=count;i++){
    const z=at(i),y=level(i)
    const shade=(.782+.149*b.rand())*(1+.038*y)
    b.cut('lightStone',mid,y-.205,z,2.681,.398,.33,.034,shade*.82)
    b.cut('flagstone',mid,y-.038+(i===0||i===count?.006:0),z+hand*.012,2.736,.076,.346,.029,shade)
    d.block('ashlar',mid,y-.036,z+hand*.18,2.625,.052,.012,shade*.87)
    for(const s of [-1,1]){
      const x=mid+s*1.161
      d.block('darkStone',x,y+.002,z,.058,.006,.31,.598)
      if(i%4===3||i===1) {
        d.at(x+s*.131,y+.006,z,d.rand()*TAU,()=>{
          d.cut('moss',0,.004,0,.166+d.rand()*.109,.018,.169,.07,.57)
        })
      }
    }
  }
  for(const s of [-1,1]){
    const x=mid+s*1.267
    railing(d,[x,level(0),at(0)],[x,level(count),at(count)],8)
  }
}

function bollard(d,x,y,z,lamps,light=0) {
  d.cut('darkStone',x,y+.326,z,.46,.652,.464,.081,.79)
  d.cut('ashlar',x,y+.735,z,.523,.173,.528,.083,.947)
  d.turn('iron',x,z,[[y+.81,.205],[y+.887,.173],[y+.926,.126],[y+.986,.124],[y+1.027,.211],[y+1.073,.227],[y+1.09,0]],8,.83)
  if(light)lantern(d,lamps,x,y+1.09+.506*light,z,light,0,.844)
}

function wetStone(b,d,ferns){
  // The surviving rib over the upper stairs is two courses higher than
  // the rest of the bays. Seat both springers on projecting corbels.
  for(const [x,s] of [[23.07,1],[32.732,-1]]){
    b.cut('stone',x,-1.266,1.273,1.366,1.625,1.36,.142,.75)
    b.cut('lightStone',x,-.465,1.273,1.598,.342,1.541,.216,.769)
    for(const [u,y] of [[.09,-1.763],[.11,-1.569],[.2,-.738]]){
      d.cut('ashlar',x+s*u,y,1.273,1.547,.169,1.597,.217,.829)
    }
  }
  for(const z of [-8.112,1.273,10.658]){
    const x=32.73
    d.turn('darkStone',x,z,[[-9.34,1.102],[-8.747,1.101],[-8.56,1],[-8.447,1],[-8.346,.93],[-8.221,.823]],8,.649,Math.PI/8)
    d.turn('moss',x,z,[[-9.231,1.109],[-8.884,1.106],[-8.824,1.096]],8,.48,Math.PI/8)
    for(const y of [-8.53,-6.212,-4.06,-3.844]){
      d.turn('ashlar',x,z,[[y-.077,.847],[y-.03,.933],[y+.04,.931],[y+.087,.879]],8,.74,Math.PI/8)
    }
    for(let i=0;i<8;i++){
      const a=i*TAU/8+Math.PI/8
      const u=x+Math.cos(a)*.864,v=z+Math.sin(a)*.864
      d.turn('ashlar',u,v,[[-8.6,.097],[-8.331,.071],[-3.976,.055],[-3.076,.097]],6,.69+.124*d.rand())
    }
    ivy(d,32.15,-2.238,z+.772,3.407+d.rand()*3.088,.814,16)
    ivy(d,31.604,-2.104,z+.14,4.311+d.rand()*2.647,.636,21)
    ferns.push([31.94,-8.68,z+.65,.985,1.23])
  }
  // Shade the damp edge of the stringer and interrupt the continuous
  // surface with short stone courses, runoff stains and creeping ivy.
  for(let i=0;i<5;i++){
    const z=1.072+i*1.406, y=-1.331-.811*i
    d.cut('ashlar',27.376,y-.237,z,.274,.426,1.011,.108,.705)
    d.cut('lightStone',27.368,y+.013,z,.354,.141,1.144,.083,.817)
    if(i%2===0)d.at(27.53,0,z,Math.PI/2,()=>ivy(d,0,y+.064,.012,2.189+d.rand()*1.08,.75,16))
  }
  for(const x of [25.152,31.283])for(let i=0;i<3;i++){
    const z=x<28?-5.12+i*.247:-5.602+i*1.981
    const u=x+(d.rand()-.5)*.4
    // Reeds root below the stone shelf. A fold down the middle catches
    // two different sky values and produces a thin blade at a distance.
    for(let j=0;j<18;j++){
      const len=.247+d.rand()*.669,w=.007+.0191*d.rand()
      const rise=-9.16+len
      d.at(u+d.rand()*.29-.143,0,z+d.rand()*.346-.17,d.rand()*TAU,()=>{
        const tone=.53+d.rand()*.429
        const reach=len*d.rand()*.66
        for(const s of [-1,1]){
          const a=[0,-9.268,0],p=[reach*.28,rise-.3,w]
          const c=[reach,rise,0],v=[reach*.28+s*w,rise-.3,-w*.3]
          const m=j%5===0?'patina':'moss'
          d.face(m,a,v,c,p,tone)
          d.face(m,p,c,v,a,tone*.76)
        }
      })
    }
  }
}

function chapel(root,b,d,ninth,lamps,ferns){
  const x=28.94,y=paving,z=-6.86
  const l=lowerEnd
  b.cut('darkStone',axis,y-.77,(l+top)/2,6.891,1.337,top-l,.137,.83)
  for(let i=0;i<4;i++)for(let j=0;j<6;j++){
    b.cut('flagstone',axis+(i-1.5)*1.7,y-.079,l+(j+.5)*(top-l)/6,1.692,.158,(top-l)/6-.007,.024,.67+.18*b.rand())
  }
  for(const r of [.401,.556,1.224,1.618]){
    d.turn('darkStone',28.39,-3.694,[[y+.007,r+.107],[y+.006,r-.089]],47,.81)
    d.turn('patina',28.39,-3.694,[[y+.009,r+.03],[y+.009,r-.03]],47,.864)
  }
  // The ferryman's stone stands inside the broken east window. The gold
  // lines converge at a shallow keel beneath the written account.
  b.cut('stone',x,y+.217,z,4.486,.537,1.69,.22,.701)
  b.cut('lightStone',x,y+.528,z,4.205,.183,1.48,.217,.801)
  b.cut('darkStone',x,y+.678,z,3.571,.143,1.31,.172,.772)
  const crown=lancet(x,y+2.211,1.546,2.17,11)
  b.strip('ashlar',crown.map(([u])=>[u,y+.675]),crown,z,.83,.808)
  for(const [off,mat,w,tone] of [[0,'lightStone',.259,.911],[.215,'ashlar',.164,.837],[-.179,'darkStone',.118,.739],[-.284,'brass',.031,.91]]){
    d.band(mat,offset(crown,off),z+.422,w,.223,tone)
  }
  const upper=offset(crown,.138),lower=offset(crown,-.044)
  for(let i=0;i<crown.length-1;i++){
    const f=(w,k,j)=>w[k].map((u,p)=>lerp(u,w[j][p],.018))
    d.strip('ashlar',[f(lower,i,i+1),f(lower,i+1,i)],
      [f(upper,i,i+1),f(upper,i+1,i)],z+.512,.126,.69+.19*d.rand())
  }
  for(const side of [-1,1]){
    const u=x+side*1.543
    b.turn('lightStone',u,z,[[y+.58,.389],[y+.739,.292],[y+.826,.236],[y+2.066,.219],[y+2.139,.352],[y+2.23,.349]],8,.84)
    d.turn('lightStone',u,z+.396,[[y+.692,.143],[y+.869,.105],[y+2.121,.082],[y+2.219,.138]],8,.855)
    for(let i=0;i<5;i++){
      const angle=.79+i*.145
      const w=.543*Math.sin(angle),h=.543*Math.cos(angle)
      const pts=Array.from({length:10},(_,k)=>{
        const p=k/9
        return [x+side*(w+(.651+i*.122-w)*p),y+3.069-h+.178*p*p-(.462+i*.092)*p]
      })
      d.band('darkStone',pts,z+.444,.087,.053,.48)
      d.band('patina',pts,z+.471,.036,.041,.939)
    }
    const lampX=x+side*1.969
    d.turn('iron',lampX,z+.272,[[y+.563,.192],[y+.69,.114],[y+1.777,.057],[y+1.963,.153],[y+2.01,.148]],7,.87)
    lantern(d,lamps,lampX,y+2.299,z+.272,.582,0,.88)
    ivy(d,u,y+2.283,z+.574,1.154,.406,9)
    ferns.push([lampX,y+.622,z+.391,.75,.62*side])
  }
  d.sheet('darkStone',circle(x,y+3.069,.568,45),z+.461,.541)
  d.band('patina',circle(x,y+3.069,.566,45),z+.463,.047,.058,.843)
  seal(d,x,y+3.069,z+.492,.464,false,'brass',.961)
  seal(ninth,x,y+3.069,z+.492,.464,true,'brass',1.147)
  for(const s of [-1,1])d.band('patina',[[x+s*.18,y+2.525],[x+s*.111,y+2.317],[x,y+2.154]],z+.485,.037,.053,.884)
  const plateY=y+1.498,plateZ=z+.463
  tablet(root,d,x,plateY,plateZ,2.243,.73,'THE WATER STAIR',ferryman)
  bollard(d,25.033,y,-6.18,lamps)
  bollard(d,31.477,y,-2.887,lamps,.612)
  bollard(d,25.033,y,-3.526,lamps)
  // Broken mooring ring and a slack anchor chain running into the lake.
  for(const side of [-1,1]){
    const u=side<0?25.033:31.477,t=side<0?-6.18:-2.887
    d.band('iron',circle(u,y+.718,.146,21),t+.262,.047,.044,.89)
    for(let i=0;i<12;i++){
      const q=i/10
      d.at(u+side*.351*q,y+.559-.573*q,t+.278+.443*q*q,i%2?Math.PI/2:0,()=>{
        d.band('iron',circle(0,0,.038,9,0,TAU,.064),0,.018,.018,.86)
      })
    }
  }
  return [x,plateY,plateZ+.163]
}

export function dressStair(root,b,d,ninth,lamps,ferns){
  const bridgeY=-.191
  b.cut('darkStone',25.04,-.443,-1.51,5.315,.879,2.735,.099,.79)
  b.cut('flagstone',25.137,bridgeY/2+.003,-1.504,4.888,-bridgeY,2.728,.045,.796)
  for(const side of [-1,1]) {
    const z=-1.501+side*1.218
    bollard(d,22.882,.004,z,lamps,side<0?.736:.58)
    railing(d,[23.119,0,z],[side<0?27.406:24.873,0,z],side<0?4:2,false,false)
  }
  railing(d,[27.406,0,-2.719],[27.406,0,top],2,true,false)
  stairs(b,d,west,1)
  stairs(b,d,east,-1)
  const end=10.129
  b.cut('darkStone',axis,(-10.5-drop)/2,(turn+end)/2,6.654,10.5-drop,end-turn,.162,.773)
  b.cut('flagstone',axis,-drop-.098,(turn+end)/2,6.769,.196,end-turn,.076,.836)
  railing(d,[24.873,-drop,turn],[24.873,-drop,9.931],2,false,false)
  railing(d,[24.873,-drop,9.931],[31.407,-drop,9.931],6)
  railing(d,[31.407,-drop,9.931],[31.407,-drop,turn],2,false,false)
  railing(d,[27.407,-drop,turn],[28.873,-drop,turn],1,false,false)
  bollard(d,25.021,-drop,9.871,lamps,.714)
  bollard(d,31.241,-drop,9.871,lamps,.621)
  for(const x of [24.814,27.504,28.788,31.49])ivy(d,x,-drop-.089,end+.049,2.6+d.rand()*1.32,.72,13)
  wetStone(b,d,ferns)
  return chapel(root,b,d,ninth,lamps,ferns)
}

