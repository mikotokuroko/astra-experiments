import {V,TAU,mix,bell,signs,colour,Workshop,group,onChain,coord,smooth} from './mesh.js'
import {flank} from './spine.js'

export const trim=0xb7955a
// Centreline of the horizontal leather-wrapped rail, in the saddle frame.
export const handRail=Object.freeze({half:.161,grasp:.093,height:.274,depth:-.406,radius:.043})
// Eight inset brass arcs on a nine-fold circle. The separate last arc is
// toggled by the story state, never added to the regular gold batch.
export function orrel(work,o,axisX,axisY,radius,weight=null,finish='gold',tint=trim) {
  const x=axisX.clone().multiplyScalar(radius),y=axisY.clone().multiplyScalar(radius)
  const n=V().crossVectors(x,y).normalize()
  const step=TAU/9
  for(let i=0;i<9;i++){
    const p=-Math.PI/2+step*i
    const key=i===0?'seal':finish
    work.band(key,o,x,y,radius*.077,tint,weight,6,step*.765,p-step*.3825,5)
    const at=(r,z=0)=>o.clone().addScaledVector(x,r*Math.cos(p)).addScaledVector(y,r*Math.sin(p)).addScaledVector(n,z*radius)
    work.tube(key,[at(.62),at(.79,.055),at(.94)],[radius*.007,radius*.055,radius*.036],tint,weight,5)
  }
  work.band(finish,o,x.clone().multiplyScalar(.50),y.clone().multiplyScalar(.50),radius*.033,tint,weight,21)
  work.tube(finish,[o.clone().addScaledVector(y,-.61),o.clone().addScaledVector(y,.54)],radius*.034,tint,weight,5)
  for(const side of signs){
    const path=[o.clone().addScaledVector(y,-.17),o.clone().addScaledVector(x,side*.253).addScaledVector(y,.03),o.clone().addScaledVector(x,side*.34).addScaledVector(y,.286)]
    work.tube(finish,path,radius*.037,tint,weight,5)
  }
}
// Bind both straps and every fitting to the sampled rib cage. The wood
// saddle still moves as a rigid unit. The girths expand with the breath.
export function girths(work,bones) {
  const band=work.surface('hide')
  for(const station of [13.02,15.26]){
    const section=v=>station+(v-.5)*.358
    function girth(u,v,extra=0){
      const a=mix(-Math.PI-.514,.514,u)
      const t=section(v),ring=onChain(bones,t)
      const [x,y]=flank(t,a)
      const lip=.011*Math.sin(v*Math.PI)
      const flankLift=smooth(-.7,-.105,Math.sin(a))
      const h=.041+lip+extra+.023*flankLift-.092*smooth(.257,.524,Math.sin(a))
      return coord(ring.p,ring.q,x+Math.cos(a)*h,y+Math.sin(a)*h,0)
    }
    const weight=v=>onChain(bones,section(v)).w
    band.grid(73,6,(u,v)=>{
      const hide=colour(v===0||v===1?0x71472c:0x43251c,.97+.23*Math.sin(11*u+7*v))
      band.vert(girth(u,v),hide,u*4,v*.183,weight(v))
    })
    for(const v of [.041,.959]){
      const bead=Array.from({length:74},(_,i)=>girth(i/73,v,.002))
      work.tube('hide',bead,.01,0x8c6344,weight(v),6)
    }
    for(let i=0;i<26;i++){
      const u=.093+i*.814/25
      work.oval('gold',girth(u,.5,.002),[.023,.021,.022],trim,weight(.5),null,7,4)
    }
  }
}

export function saddle(parent,materials) {
  const root=group('Orrel saddle',parent)
  const w=new Workshop(root,materials)
  const leather=0x512b22,pad=0x5a1625,edge=0x99704a
  function blanket(u,v) {
    const x=u*2-1
    const z=mix(-.77,1.025,v)-.087*x*x+.11*bell(x/.33)*(1-v)
    const a=Math.PI*.512*x
    const radius=1.045-.183*z+.071*Math.sin(v*Math.PI)
    const y=-1.34-.09*z+(1.25-.19*z)*Math.cos(a)+.047*Math.cos(21*u)*Math.sin(a)**2
    return V(Math.sin(a)*radius*.955,y,z)
  }
  const cloth=w.surface('velvet')
  cloth.grid(42,17,(u,v)=>{
    const border=Math.min(u,1-u,v,1-v)
    const c=colour(border<.056?0x39171f:pad,.86+.13*Math.sin(32*u+v))
    cloth.vert(blanket(u,v),c,u*2,v*1.3)
  },true)
  for(const v of [0,.94,1]){
    const path=Array.from({length:37},(_,i)=>blanket(i/36,v))
    w.tube(v===.94?'gold':'hide',path,v===.94?.012:.028,v===.94?edge:leather,null,6)
  }
  // The dipped seat has a pommel, cantle, piping and two fleece pads.
  for(const side of signs) {
    w.oval('hide',[side*.245,-.197,.015],[.225,.137,.584],0x473128,null,null,17,10)
    const p=(x,y,z)=>V(side*x,y,z)
    const padline=[p(.116,-.063,-.39),p(.29,-.139,-.24),p(.339,-.222,-.097),p(.33,-.159,.069),p(.343,-.163,.21),p(.308,.01,.428)]
    w.tube('hide',padline,[.104,.095,.091,.088,.094,.112],leather,null,13,{flat:1.43})
  }
  const shell=w.surface('hide')
  function cushion(u,v) {
    const x=u*2-1
    // Lower the leather under each thigh. The raised rim returns towards
    // the cantle after the rider's leg has cleared it.
    const relief=x*x*.176*bell((v-.284)/.187)
    const y=-.021+x*x*.049+(.125+.06*x*x)*bell((v-.02)/.183)+.204*bell((v-.997)/.168)-relief
    return V(x*(.298+.046*v),y,mix(-.422,.472,v)+.049*x*x)
  }
  shell.grid(18,27,(u,v)=>shell.vert(cushion(u,v),colour(leather,.86+.24*Math.sin(v*Math.PI)),u,v))
  for(const u of [0,1]){
    const points=Array.from({length:26},(_,i)=>cushion(u,i/25))
    w.tube('hide',points,.024,0x613e2d,null,9)
    const welt=points.map(p=>p.clone().add(V((u-.5)*.033,.016,0)))
    w.tube('gold',welt,.004,0x9c7650,null,5)
  }
  for(const v of [0,1]){
    const path=Array.from({length:15},(_,i)=>cushion(i/14,v))
    w.tube('hide',path,.059,leather,null,9)
    w.tube('gold',path.map(p=>p.add(V(0,.045,0))),.016,trim,null,7)
  }
  const {half,height,depth,radius}=handRail
  const pommel=[[-.265,.159,-.316],[-.234,.235,-.363],[-half,height,depth],[half,height,depth],[.234,.235,-.363],[.265,.159,-.316]]
  w.tube('gold',pommel,.039,trim,null,11)
  w.tube('hide',pommel.slice(1,-1),radius,0x4e281e,null,16)
  for(const x of [-.157,-.15,-.033,.033,.15,.157]){
    w.band('gold',[x,height,depth],[0,radius,0],[0,0,radius],.0036,trim,null,16)
  }
  for(const side of signs){
    const wrap=Array.from({length:73},(_,i)=>{
      const u=i/72,t=u*TAU*6
      return V(side*mix(.04,.144,u),height+Math.sin(t)*radius,depth+Math.cos(t)*radius)
    })
    w.tube('hide',wrap,.0035,0x694232,null,6)
  }
  for(const side of signs) {
    const p=(x,y,z)=>V(side*x,y,z)
    for(const z of [-.32,.20]){
      const strap=[p(.24,-.09,z),p(.44,-.157,z+.042),p(.566,-.245,z+.04),p(.768,-.428,-.125+.29*z),p(.839,-.533,-.126)]
      w.tube('hide',strap,[.053,.049,.047,.043,.036],leather,null,9,{flat:.51})
    }
    const buckle=[p(.844,-.354,-.115),p(.891,-.417,-.121),p(.938,-.578,-.137),p(.768,-.59,-.163),p(.797,-.426,-.14),p(.844,-.354,-.115)]
    w.tube('gold',buckle,.021,trim,null,7)
    w.tube('hide',[p(.751,-.58,-.157),p(.955,-.58,-.138)],.033,leather,null,9)
    // Personal seal on the rear quarter of the saddle.
    const c=p(.982,-.85,.621),nx=V(0,0,-side),ny=V(-.42*side,.91,0).normalize()
    w.oval('hide',c,[.055,.246,.246],leather,null,null,15,11)
    orrel(w,c.clone().add(p(.056,.018,0)),nx,ny,.172)
    const fastening=p(.977,-1.23,.634)
    w.band('gold',fastening,V(0,0,.105),V(0,.095,0),.022,trim)
  }
  w.finish()
  return root
}
