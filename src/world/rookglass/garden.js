// The nineteenth-century winter garden and its older cellar undercroft.
import {pi,tau,sin,cos,random} from './masonry.js'
import {windowBay,seal} from './ornament.js'

const both=[-1,1]
function ivy(b,x,y,z,fall,spread,strands) {
  // Attachment point of every leaf lies on its stem. V=1 is the petiole.
  const rnd=b.rand
  for(let n=0;n<strands;n++){
    const t=(n+.5)/strands-.5
    const start=x+t*spread
    const len=fall*(.31+.72*rnd())*(1.06-.67*Math.abs(t))
    const phase=tau*rnd()
    const count=Math.floor(len/.22)+1
    const drift=(rnd()-.5)*.863
    const at=v=>[start+.13*sin(phase+v*6.3)+drift*v,y-len*v,z+.029+.097*(.5+.5*sin(v*5.73+phase))]
    let p=at(0)
    for(let i=1;i<=count;i++){
      const q=at(i/count)
      b.rod('wood',p,q,.016*(1.06-i/count*.68),.38,3)
      const side=(i%2===0?1:-1),r=(.23+.25*rnd())*(1.14-i/count*.44)
      const angle=side*(.31+.98*rnd()),sx=sin(angle),sy=cos(angle)
      const shade=rnd()*.34+.62
      const tip=.29+rnd()*.43
      const xy=(a,v)=>[p[0]+r*(sx*v+sy*a),p[1]+r*(-sy*v+sx*a),p[2]+r*(v*tip-Math.abs(a)*.181)]
      const m=xy(0,1),l=xy(-.5,1),w=xy(.5,1)
      b.face('ivy',l,m,p,xy(-.5,0),shade,.74*shade,0,0,.5,1)
      b.face('ivy',m,w,xy(.5,0),p,.95*shade,.66*shade,.5,0,.5,1)
      p=q
    }
  }
}

function planter(b,props,x,z,s=1){
  b.at(x,.008,z,0,()=>{
    b.tile('contact',0,.014,0,2.69*s,2.54*s,.96,0,true)
    b.box('darkStone',0,.074*s,0,.85*s,.157*s,.85*s,.46,.72)
    b.lathe('ashlar',0,0,0,[[.15,.42],[.22,.39],[.27,.27],[.43,.218],[.49,.31],[.537,.366],[.626,.439],[.821,.518],[.866,.462],[.92,.506],[.963,.511],[.968,.399],[.86,.389]].map(([y,r])=>[s*y,s*r]),12,.72,0,true)
    b.lathe('verdigris',0,0,0,[[.829*s,.511*s],[.863*s,.51*s]],12,.87)
    b.lathe('darkStone',0,0,0,[[.917*s,.416*s],[.925*s,.001]],12,.18)
    props.ferns.push([...b.xyz(0,.891*s,0),tau*b.rand(),s*2.61])
    props.ferns.push([...b.xyz(.064*s,.886*s,-.045*s),tau*b.rand(),s*1.91])
    if(x<0&&z>2)ivy(b,0,.951*s,.481*s,.76*s,.428*s,3)
  })
  props.solids.push([x-.51*s,x+.51*s,z-.51*s,z+.51*s])
}

function undercroft(b,props){
  b.at(-21.253,0,11.25,pi/2,()=>{
    const step=4.14
    b.box('ashlar',0,.37,.1,25.68,.74,.67,.54,.73)
    b.box('ashlar',0,.831,.11,25.8,.23,.81,.68,.92)
    b.box('ashlar',0,6.27,.22,25.83,.39,.78,.74,.88)
    b.box('verdigris',0,6.976,.395,25.83,.17,.463,.91)
    for(let i=-3;i<=3;i++) {
      const x=step*i
      b.taper('stone',x,-.15,.28,.93,1.11,6.57,.61,.69,.54,.84,0,-.09)
      b.box('ashlar',x,5.79,.29,.85,.33,1.01,.79,.91)
      b.box('ashlar',x,.64,.32,1.01,1.26,1.13,.57,.87)
      b.box('ashlar',x,1.31,.31,1.08,.21,1.16,.94)
      for(const side of both)b.shaft('ashlar',x+side*.234,1.28,.63,.101,4.49,.92,7)
      if(i%2===1||i===-1||i===-3){
        b.shaft('verdigris',x,.34,.776,.084,5.55,.91,8)
        b.rod('verdigris',[x,.991,.776],[x,.376,1.13],.084,1.07,8)
        b.lathe('verdigris',x,5.83,.776,[[0,.085],[.46,.097],[.81,.229],[1.12,.24]],8,.82)
        for(const y of [1.41,4.13,5.78])b.lathe('brass',x,y,.772,[[0,.121],[.071,.121]],8,.81)
      }
      if(i===3)continue
      const cx=x+step*.5
      windowBay(b,cx,1.432,.096,2.41,3.84,2,[.13,[.036,.061,.084],.28,[.061,.086,.097],.17,.086][i+3],'iron')
      b.arch('ashlar',cx,3.612,.161,1.55,2.07,.367,.486,.9,7,.21)
      for(const side of both)b.box('ashlar',cx+side*1.692,2.39,.135,.291,2.45,.436,.63,.91)
      b.box('ashlar',cx,1.28,.25,3.12,.22,.781,.8,.96)
      b.box('verdigris',cx,1.424,.236,3.023,.068,.65,.87)
      b.box('iron',cx,1.17,.184,2.56,.054,.186,.93)
      for(let j=-4;j<=4;j++)b.box('iron',cx+.261*j,2.63,.421,.029,2.42,.035,.66)
      for(const y of [2.4,3.69]) b.box('iron',cx,y,.421,2.691,.037,.056,.89)
    }
  })
  props.solids.push([-23.54,-20.17,-1.91,24.02])
  // Wrought upper frame with a clerestory and a pierced iron cresting.
  for(let i=0;i<13;i++){
    const z=2*i
    b.at(-21.83,6.73,z,pi/2,()=>{
      b.arch('iron',0,5.17,0,.951,.964,.071,.139,.94,5)
      b.box('iron',0,3.19,.042,.071,5.69,.091,.93)
      b.ring('iron',0,5.65,.062,.27,.043,.082,.81,10)
      b.shaft('brass',1,6.43,0,.047,1.11,.83,5,.014)
      if(i%4===0)b.lathe('brass',1,6.63,0,[[0,.09],[.71,.097],[.89,.153],[1.36,.012]],6,.95)
    })
    if(i%2===1)props.ferns.push([-23.11,7.076,z,b.rand()*tau,4.11+2*b.rand()])
  }
}

function gateFlank(b,side) {
  b.at(22.754*side,0,-5.428,-side*pi/2,()=>{
    // A weeping seam and a bronze boss in the buttress, seen past Sable.
    b.box('darkStone',0,.43,.17,4.16,.86,.56,.55,.77)
    b.taper('ashlar',0,.85,.166,4.28,.68,.434,3.76,.319,.72,.85,0,-.062)
    for(const s of both) {
      const dx=s*1.24
      b.rod('ashlar',[dx,1.17,.139],[dx*.74,8.79,-.191],.184,.84,8,.131)
      b.lathe('ashlar',dx,1.196,.127,[[0,.311],[.191,.299],[.244,.213],[.37,.188]],8,.87)
    }
    b.at(0,4.42,.073,0,()=>{
      b.ring('ashlar',0,0,0,.792,.171,.526,.84,24)
      b.ring('iron',0,0,-.096,.001,.796,.171,.86,24)
      seal(b,0,0,.036,.732,'brass',false)
    })
  })
}

export function winterGarden(b,props){
  b.chunk('Orangery • undercroft and pump house',279)
  const restore=b.rand
  b.rand=random(514498)
  undercroft(b,props)
  for(const s of both)gateFlank(b,s)
  b.chunk('Winter garden • hanging ground ivy',133,false)
  const cellar=b.rand
  b.rand=random(13237)
  b.at(0,0,-25.18,pi,()=>{
    for(const [x,y,z,h,n] of [[-7.14,-15.46,1.104,5.92,8],[-10.97,-16.26,.213,2.51,5],[.48,-15.48,1.071,3.76,5],[14.38,-15.47,1.11,5.86,7],[11.22,-16.28,.238,1.39,4]])ivy(b,x,y,z,h,1.74,n)
  })
  b.rand=cellar
  b.at(-21.253,0,11.25,pi/2,()=>{
    for(const [x,n,h] of [[-11.96,7,3.43],[-7.63,5,5.6],[-2.31,6,1.69],[.17,9,4.82],[4.03,6,3.84],[11.29,8,5.83]]) {
      ivy(b,x,6.91,.718,h,2.24,n)
    }
    for(const x of [-10.37,-2.07,6.21,10.37])ivy(b,x,1.44,.62,1.21,1.35,5)
  })
  for(const side of both) {
    b.at(side*20.19,0,-16.878,0,()=>ivy(b,side*1.07,2.76,-.214,2.38,1.84,7))
    b.at(side*6.21,0,22.86,pi,()=>ivy(b,side*.428,5.29,.321,3.82,1.04,6))
    b.at(side*13.29,0,22.86,pi,()=>ivy(b,.08,6.98,.343,3.74,2.18,8))
    b.at(side*23.48,0,2,-side*pi/2,()=>{
      for(const z of [-12.37,-5.82,5.69,15.22])ivy(b,z,.788,.288,.71,1.68,4)
    })
  }
  for(const [x,z,s] of [[-19.37,-.927,1.29],[-19.44,7.19,1.11],[-19.42,15.296,1.13],[-19.42,21.75,1.21],[9.54,22.83,1.32],[-9.54,22.83,1.32],[17.4,22.63,1.02],[21.34,7.83,1.16],[-21.88,-7.84,.94],[21.88,-7.84,.94]]) planter(b,props,x,z,s)
  b.rand=restore
}
