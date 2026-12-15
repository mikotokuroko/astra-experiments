// Earlier work at the cliff's edge. The five-sided piers carry the old
// defensive wall, with later buttresses rising beyond the original parapet.
import { pi,sin,cos,tau,random } from './masonry.js'
import {windowBay,crenels,pinnacle,balustrade} from './ornament.js'

const both=[-1,1]
const stone=[.56,.585,.617]
const pocked=[.49,.472,.433]

// A flying buttress is a raking sill over a segmental arch. Its springing
// block and ribs penetrate the abutments so the span holds at grazing angles.
export function flier(b,p,q,s=1) {
  const dx=q[0]-p[0],dz=q[2]-p[2],w=Math.hypot(dx,dz)
  const h=q[1]-p[1],N=13
  b.at(p[0],p[1],p[2],-Math.atan2(dz,dx),()=>{
    const at=(t,d)=>[w*t,h*t+s*d]
    const high=[],low=[],rib=[],cap=[],hip=[]
    for(let j=0;j<=N;j++){
      const t=sin(j/N*pi*.5)
      const fall=1-Math.sqrt(Math.max(0,1-t*t))
      const vault=-1.46+1.92*t-4.61*fall
      high.push(at(t,.46))
      low.push(at(t,vault))
      rib.push(at(t,vault+.38))
      cap.push(at(t,.81))
      hip.push(at(t,.902))
    }
    b.band('stone',high,low,0,1.43*s,.84,.16)
    b.band('ashlar',rib,low,0,1.73*s,.98,.09)
    b.band('ashlar',cap,high,0,1.94*s,.83)
    b.band('verdigris',hip,cap,0,1.91*s,.83)
    for(let k=1;k<=4;k++){
      const t=k*.172,lower=at(t,-.29),upper=at(t,.51)
      b.box('ashlar',w*t,(lower[1]+upper[1])*.5,0,.29*s,.97*s,1.81*s,.64,.96)
      if(k%2===1)pinnacle(b,w*t,upper[1]+.26*s,0,s*.76,3.84*s,1)
      else b.lathe('ashlar',w*t,upper[1]+.21*s,0,[[0,.34*s],[.55*s,.22*s],[.76*s,.29*s],[1.66*s,.016]],6,.84)
    }
  })
}

function slit(b,x,y,z,h,rare=false){
  const w=h*.178
  b.lancet('darkStone',x,y,z,w*.89,h*.823,h*.306,.24,.43,4)
  b.arch('ashlar',x,y+h*.81,z,w*.72,h*.32,.24,.53,stone,4,.28)
  for(const a of both) b.box('ashlar',x+a*w*.83,y+h*.411,z,w*.35,h*.842,.41,.48,.66)
  b.lancet('iron',x,y+.14,z+.028,w*.39,h*.67,h*.17,.15,.26,3)
  if(rare) b.panel('light',x,y+h*.45,z+.067,w*.223,h*.58,[.38,.155,.056])
  b.box('ashlar',x,y-.067,z,w*2.24,.25,.61,stone)
}

// Flanking the terrace gate is the remaining pair of faceted icebreakers.
// Built half into the tower's plinth rather than set upon the cliff face.
function pier(b,x,z,cap,r,base,turn,damaged=false){
  b.at(x,cap,z,turn,()=>{
    const n=8,v=pi/n,c=cos(v),r2=r*c,y=base-cap
    const lower=Math.min(-12.9,y+8.7)
    b.lathe('darkStone',0,0,0,[[y,r*1.25],[lower,r*1.08],[-9.1,r*1.03],[-8.7,r],[-2.6,r],[-1.4,r*1.093],[-.32,r*1.119]],n,.74,v)
    b.lathe('stone',0,0,0,[[-9.66,r*1.03],[-9.35,r*1.092],[-8.91,r*1.075],[-8.54,r]],n,.72,v)
    b.lathe('ashlar',0,0,0,[[-2.81,r*.985],[-2.16,r*1.045],[-1.81,r*1.04],[-1.82,r*1.099],[-.75,r*1.12],[-.48,r*1.162],[0,r*1.162],[.043,.015]],n,.57,v)
    if(z===-25.92) {
      b.lathe('stone',0,0,0,[[-26,1.32*r],[-17.48,r*1.171],[-16.95,r*1.158],[-14.21,r*1.049],[-13.95,r*1.03]],n,.59,v)
      b.lathe('ashlar',0,0,0,[[-17.94,r*1.15],[-17.58,r*1.21],[-17.18,r*1.21],[-17,r*1.15]],n,.64,v)
      b.lathe('ashlar',0,0,0,[[-14.37,r],[-14.29,r*1.094],[-13.81,r*1.094],[-13.59,r*1.015]],n,.69,v)
    }
    for(let i=-2;i<=2;i++){
      b.at(r2*sin(i*2*v),0,r2*cos(i*2*v),i*2*v,()=>{
        const w=2*r*sin(v)
        for(const side of both){
          b.taper('stone',side*w*.361,-3.99,.08,.46,.36,2.37,.68,.87,.46,.74,0,.22)
          if(!damaged||b.rand()>.24) {
            const t=damaged?.52+b.rand()*1.12:1.48
            b.box('darkStone',side*w*.297,t*.5,.18,w*.326,t,1.07,pocked,stone)
            b.box('ashlar',side*w*.297,t,.18,w*.347,.192,1.16,.79)
          }
        }
        if(Math.abs(i)<2)slit(b,0,-7.82,.136,3.66,damaged&&i===-1)
      })
    }
  })
}

function curtain(b,props,x,y,z,yaw,length,damage=false) {
  b.at(x,y,z,yaw,()=>{
    const n=Math.round(length/8.6),w=length/n
    const low=-52
    b.taper('darkStone',0,low,-1.94,length,6,-low-2.6,length,3.87,.36,.74)
    b.taper('stone',0,-2.91,-1.19,length,3.07,2.78,length,4.4,.48,.71)
    b.box('ashlar',0,-.24,-.87,length,.58,4.1,.56,.9)
    b.box('darkStone',0,.37,.51,length,.91,1.21,.56,.75)
    for(let i=0;i<n;i++){
      const off=w*(i-(n-1)*.5)
      const lost=damage&&(i===1||i===2)
      if(!lost)crenels(b,off,.85,.52,w,2.14,1.26,.98,true)
      else for(let d=0;d<6;d++) {
        const a=.24+b.rand()*.66
        b.taper('darkStone',off+(d-2.5)*w/6,.79,.5,w/6,1.11,a,w/8,.96,.79,.89,b.rand()*.31-.15,b.rand()*.16)
      }
      for(const side of both){
        b.taper('ashlar',off+side*w*.289,-3.52,.02,.68,.87,2.81,.83,1.34,.54,.74,0,.36)
        b.box('ashlar',off+side*w*.289,-.71,.69,1.06,.41,1.54,.76)
      }
      b.arch('stone',off,-10.97,.1,w*.333,6.61,.97,1.29,.73,6,.24)
      const j=off-w*.5
      b.taper('stone',j,low,1.33,4.12,5.11,-low-3.45,2.11,1.7,.31,.64,0,-.92)
      b.box('ashlar',j,-8.72,.62,2.77,.72,2.59,.69)
      b.taper('ashlar',j,-4.35,.46,2.64,2.11,1.45,1.91,1.15,.44,.86,0,-.51)
      slit(b,off,-12.34,.468,4.91,i%4===1)
    }
    const a=b.xyz(-length*.5,0,-4),d=b.xyz(length*.5,0,1.75)
    props.air.push([Math.min(a[0],d[0]),Math.max(a[0],d[0]),Math.min(a[2],d[2]),Math.max(a[2],d[2]),-55,y+2])
  })
}

function eastKeep(b,props) {
  // The original eastern gatehouse was an open loggia. A taller survey
  // lantern now leans against its south wall, over a sheltered stair.
  const x=97,z=9,r=6.65
  for(const a of [pi,pi/2,0]){
    b.at(x+r*sin(a),0,z+r*cos(a),a,()=>{
      for(const s of both){
        const val=s*5.56
        b.taper('darkStone',val,-15,1.14,2.42,3.3,33.8,1.37,1.39,.42,.78,0,-.63)
        b.box('ashlar',val,3.3,1.07,2.45,.49,2.56,.73)
        b.taper('ashlar',val,18.73,.65,1.87,1.98,1.81,1.44,1.41,.63,.92,0,-.3)
        b.taper('ashlar',val,20.42,.36,1.25,1.39,20.58,.89,.88,.61,.79)
        pinnacle(b,val,40.95,.35,1.68,s===1?9.31:6.93,1)
      }
      for(const y of [2.83,16.27,29.58]){
        b.box('darkStone',0,y,.45,12.76,.71,1.72,.62)
        b.box('ashlar',0,y+.43,.5,13.17,.31,1.93,.82)
        for(let i=-3;i<=3;i++){
          b.taper('stone',i*1.61,y-1.56,.21,.47,.46,1.33,.68,1.42,.52,.84,0,.39)
        }
      }
      b.box('stone',0,39.74,.14,1.06,4.33,.83,.63)
    })
  }
  const x0=104.7,z0=15.39,top=35.63
  b.lathe('stone',x0,0,z0,[[-43,5.1],[-5,3.91],[2,3.38],[top-3,3.18],[top-2,3.75],[top,3.85]],8,.57,pi/8)
  for(let j=0;j<9;j++) {
    const turn=pi*.5+j*pi*.25
    b.at(x0+3.38*sin(turn),0,z0+3.38*cos(turn),turn,()=>{
      windowBay(b,0,1.4+j*3.17,.055,.97,3.6,1,j%3===0?.24:[.09,.12,.16])
    })
  }
  for(const y of [-1.7,18,32.7,35.6]) b.lathe('ashlar',x0,y,z0,[[0,3.48],[.3,3.89],[.76,3.92]],8,.73,pi/8)
  b.lathe('roof',x0,36.19,z0,[[0,4.12],[2.36,3.09],[2.58,3.31],[8.32,1.96],[8.59,2.08],[17.28,.084]],8,.84,pi/8)
  b.shaft('brass',x0,52.92,z0,.123,3.71,.94,6,.036)
  flier(b,[103.33,28.93,8.22],[117.77,14.07,8.67],1.28)
  const px=117.77,pz=8.67
  b.taper('darkStone',px,-67,pz,8.15,8.59,80.88,3.71,4.18,.33,.72)
  for(const y of [-12,-1,7,13.56])b.box('stone',px,y,pz,5.12,.95,5.51,.69)
  pinnacle(b,px,14.02,pz,3.73,13.58,2)
  // A narrow walk passes from the tower to the lantern under the flier.
  // Below it a second arch carries the lower remnant of the curtain wall.
  const span=12.47,middle=109.73
  b.box('darkStone',middle,2.65,pz,span,.87,3.74,.54,.82)
  b.box('ashlar',middle,3.19,pz,span,.29,4.18,.81)
  b.arch('stone',middle,-6.66,pz,5.71,8.25,.98,3.69,.69,7,.19)
  b.arch('darkStone',middle,-21.63,pz,5.21,10.19,1.08,3.41,.68,7,.18)
  b.box('darkStone',middle,-10.23,pz,span,.68,3.56,.72)
  for(const a of both){
    b.box('ashlar',middle,-10.14,pz+a*1.66,span,.26,.62,.71)
    b.arch('ashlar',middle,-6.66,pz+a*1.884,5.61,8.1,.33,.491,.87,8)
    b.arch('ashlar',middle,-21.63,pz+a*1.76,5.17,10.12,.36,.42,.62,8)
    balustrade(b,middle,3.25,pz+a*1.72,span,1.34,false)
  }
  for(const x of [104.13,115.53]){
    b.taper('darkStone',x,-46,pz,4.57,5.69,42.32,1.73,3.77,.37,.64)
    b.box('ashlar',x,-6.64,pz,2.88,.59,4.16,.67)
    b.box('stone',x,-1.31,pz,1.78,7.39,3.77,.63)
  }
  props.air.push([100,109,11,19.7,-41,57],[113,122,4,13,-64,30],[104,117,6,11,-53,30])
}

export function marches(b,props) {
  b.section('Marches • gatehouse, ramparts and the ice piers')
  const saved=b.rand
  b.rand=random(5319)
  for(const s of both) {
    const x=20.19*s
    pier(b,x,-25.92,-4.06,4.81,-61,pi,s<0)
    props.air.push([x-5.1,x+5.1,-31.44,-22.66,-61,-2.11])
  }
  curtain(b,props,43.55,-3.16,-7.44,pi,39.09)
  curtain(b,props,80.39,-8.89,-2.14,pi,42.92,true)
  curtain(b,props,105.97,-10.32,40.8,pi/2,58.41,true)
  curtain(b,props,-34.98,-3.85,-4.33,pi,20.74,true)
  for(const [x,z,cap,r,low,yaw,d] of [[60.5,-6.28,-.25,5.84,-49,pi,false],[98.95,-1.71,-7.88,6.32,-47,pi,true],[105.67,69.09,-8.69,5.37,-62,pi*.25,false],[-44.13,-4.06,-2.36,4.12,-78,pi*1.29,true]]) {
    pier(b,x,z,cap,r,low,yaw,d)
    props.air.push([x-r,x+r,z-r,z+r,low,cap+1.55])
  }
  eastKeep(b,props)
  b.rand=saved
}
