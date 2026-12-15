import {TAU,circle,Mason} from './masonry.js'

// Flush hardware is forged into a backing strap. The patinated wash at the
// foot of each raised casting and the bevel catch different parts of the fire.
export function stud(m,x,y,z,r,mat='patina'){
  m.pole('iron',[x,y,z-.004],[x,y,z+.006],r*1.15,.34,10,r*1.09)
  m.pole(mat,[x,y,z+.006],[x,y,z+r*.58],r,.72,10,r*.82)
  m.pole(mat,[x,y,z+r*.58],[x,y,z+r*.89],r*.82,.9,10,r*.45)
  m.pole(mat,[x,y,z+r*.89],[x,y,z+r*.95],r*.45,.76,10,0)
}

function strap(m,x){
  const outline=[[0,-.947],[.07,-.783],[.064,-.69],[.112,-.596],[.076,-.52],[.067,-.207],[.204,-.046],
    [.199,.083],[.077,.264],[.103,.354],[.059,.41],[0,.619]]
  m.at(x,1.853,0,0,()=>{
    const edge=outline.concat(outline.slice(1,-1).reverse().map(([x,y])=>[-x,y]),[[0,-.947]])
    for(let i=0;i<outline.length-1;i++){
      const [a,b]=outline[i],[c,d]=outline[i+1]
      if(i===0)m.tri('iron',[0,b,.036],[c,d,.036],[-c,d,.036],.49)
      else if(i===outline.length-2)m.tri('iron',[-a,b,.036],[a,b,.036],[0,d,.036],.68)
      else m.face('iron',[-a,b,.036],[a,b,.036],[c,d,.036],[-c,d,.036],.57+.093*Math.sin(.7*i))
    }
    m.band('patina',edge,.024,.014,.034,.61)
    for(const y of [-.571,.351])stud(m,0,y,.037,.031,'brass')
    // The pivot is set into an eight-lobed rose with one empty seat.
    m.pole('iron',[0,0,-.029],[0,0,.048],.176,.46,36,.16)
    m.sheet('recess',circle(0,0,.161,36).slice(0,-1),.05,.63)
    m.band('brass',circle(0,0,.153,36),.053,.009,.019,.72)
    for(let k=1;k<=8;k++){
      const a=k*TAU/9
      const p=(u,r,z)=>[Math.sin(a+u)*r,Math.cos(a+u)*r,z]
      const center=p(0,.114,.102),corners=[p(0,.051,.073),p(.26,.106,.056),p(0,.15,.063),p(-.26,.106,.056)]
      for(let i=0;i<4;i++)m.tri('brass',corners[i],corners[(i+1)%4],center,.52+.115*i)
    }
    m.pole('iron',[0,0,.051],[0,0,.138],.077,.87,16,.059)
    m.pole('brass',[-.121,0,.132],[.121,0,.132],.035,.94,16)
    stud(m,0,0,.137,.062)
    // The heel knocks against a worn boss at the end of the strap.
    for(const y of [-.731,.493]){
      const side=y<0?-1:1
      m.sheet('brass',[[0,y-.059],[.029,y],[0,y+.059],[-.029,y]],.038,.86)
      m.block('patina',0,y+side*.088,.038,.009,.068,.008,.73)
    }
    m.pole('brass',[0,-.54,.034],[0,-.54,.061],.074,.64,18,.054)
    m.pole('brass',[0,-.54,.061],[0,-.54,.081],.054,.93,18,0)
  })
}

function drop(m,x){
  const points=[]
  // Hand-forged pear-shaped bow. Top eyes turn about the same horizontal
  // pin. The lower grip hangs just proud of a wooden plank.
  for(let i=0;i<=45;i++){
    const t=i/45,a=.655+(.5*TAU-.655)*2*t
    const breadth=.175-.055*Math.cos(a)
    points.push({x:x+breadth*Math.sin(a),y:.077+.317*(Math.cos(a)-1),z:-.011+.013*Math.cos(a)})
  }
  m.stem('brass',points,.034,.034,.95,14)
  const wire=points.map(p=>({...p,z:p.z+.031}))
  m.stem('patina',wire,.005,.005,.72,5)
  for(const s of [-1,1]){
    const at=(a)=>[x+s*a,.004,0]
    m.pole('iron',at(.042),at(.131),.055,.84,16)
    for(const r of [.059,.116])m.pole('brass',at(r-.007),at(r+.007),.061,.88,16)
    m.pole('patina',at(.129),at(.147),.056,.8,16,.022)
    m.pole('patina',at(.147),at(.154),.022,.9,16,0)
  }
  const grip=points.slice(18,28)
  m.stem('iron',grip,.042,.042,.91,12)
  for(const k of [17,19,22,25,27]){
    const a=points[k],b=points[k+1]
    const middle=[(a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2]
    m.pole('patina',[a.x,a.y,a.z],middle,.047,.85,16)
    m.pole('brass',middle,[b.x,b.y,b.z],.047,.99,16,.035)
  }
}

export function gateFurniture(ctx,m,gate){
  const brass=new Mason(ctx,1108)
  for(const side of [-1,1]){
    strap(m,side*2.17)
    drop(brass,side*2.17)
  }
  // Dark seat and chased lip pick up the outline of the signet housing.
  m.sheet('iron',circle(0,1.65,1.309,96).slice(0,-1),-.009,.49)
  m.band('patina',circle(0,1.65,1.283,96),.004,.016,.024,.71)
  m.band('iron',circle(0,1.65,1.315,96),-.013,.017,.037,.84)
  for(let n=0;n<18;n++){
    const a=(n+.5)*TAU/18
    stud(m,1.281*Math.sin(a),1.65+1.281*Math.cos(a),.015,.018,'brass')
  }
  const bows=brass.finish(gate,'Orrel • drop handles',false)
  bows.position.set(0,1.853,.132)
  return u=>{
    // Small inertial swing during the lift, settling before the gate stops.
    const start=Math.sin(Math.PI*u)
    bows.rotation.x=-.063*start*(1+.87*Math.sin(TAU*3*u))
  }
}
