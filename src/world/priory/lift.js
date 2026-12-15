import * as T from 'three'
import {Mason,clamp,ease,circle} from './masonry.js'
import {lantern,lanternGlow,seal} from './motifs.js'

const top=9,bottom=-55,origin=-761

// One shaft connects both levels. The open ends of the lift fold shut when
// the guide shoes are between floors; the grille never crosses the camera.
export function makeLift(ctx,root) {
  const lift=new T.Group(),shaft=new T.Group()
  lift.name='The Orrel winding cage'
  shaft.name='Sixty-four metre bell shaft'
  lift.position.set(0,top,origin)
  shaft.position.set(0,top,origin)
  root.add(lift,shaft)
  const b=new Mason(ctx,59),lamps=[]
  b.cut('iron',0,-.21,0,5.88,.38,5.88,.12,.84)
  for(let j=0;j<14;j++){
    b.block('wood',0,-.039,j*.395-2.568,5.63,.078,.386,.75+b.rand()*.21)
  }
  for(const s of [-1,1]) {
    b.block('brass',s*2.674,.009,0,.075,.024,5.66,.78)
    b.block('brass',0,.009,s*2.674,5.66,.024,.075,.78)
    for(const i of [-1,1]){
      const x=2.736*s,z=2.736*i
      b.turn('iron',x,z,[[0,.182],[.27,.182],[.36,.113],[4.33,.113],[4.44,.19],[4.66,.19]],8,.84)
      b.turn('brass',x,z,[[.36,.132],[.495,.132]],8,.74)
      b.turn('brass',x,z,[[4.22,.136],[4.33,.136]],8,.75)
      b.block('iron',x,2.73,z,.137,4.9,.13,.89)
      b.turn('iron',x,z,[[4.82,.27],[5.16,.23],[5.51,.11]],8,.72)
    }
    b.at(2.736*s,0,0,s*Math.PI/2,()=>{
      for(const [yy,w] of [[.116,.23],[1.06,.12],[4.45,.31]])b.block('iron',0,yy,0,5.6,w,.14,.78)
      for(let j=-6;j<=6;j++){
        const xx=j*.39
        b.pole('iron',[xx,.22,0],[xx,4.34,0],.029,.82,5)
        if(j%2===0)b.turn('brass',xx,0,[[.96,.065],[1.07,.053],[1.28,0]],5,.77)
      }
      for(const i of [-1,1]) b.pole('iron',[-2.61*i,1.09,0],[2.61*i,4.36,0],.043,.82,4)
    })
    b.block('iron',0,4.51,2.76*s,5.68,.29,.186,.78)
    b.block('brass',0,4.365,2.76*s,5.51,.052,.109,.8)
    const arc=circle(0,3.48,2.631,14,Math.PI,0,.94)
    b.band('iron',arc,2.76*s,.114,.189,.71)
    for(const x of [-1.91,1.91])b.pole('iron',[x,3.9,2.76*s],[x,4.46,2.76*s],.038,.8,4)
  }
  // Upper anti-debris cap, crossed gantry and moving counterweight lines.
  b.cut('wood',0,4.726,0,5.7,.176,5.7,.17,.41)
  for(const s of [-1,1]){
    b.pole('iron',[-2.74*s,4.588,2.73],[2.74*s,4.588,-2.73],.114,.81,4)
    lantern(b,lamps,s*2.389,2.75,-2.29,.793,1.36,.93)
  }
  b.finish(lift,'Bolted timber car',false)
  const glow=lanternGlow(lift,lamps,135)
  const shutters=[]
  for(const s of [-1,1]){
    const gate=new T.Group()
    gate.name=s>0?'Western grille':'Eastern grille'
    for(const k of [-1,1]){
      const z=k*2.806
      for(let j=0;j<6;j++){
        const x=j*.417
        b.pole('iron',[x,.21,z],[x+.39,2.98,z],.028,.91,4)
        b.pole('iron',[x+.39,.21,z],[x,2.98,z],.028,.93,4)
        b.block('brass',x+.195,1.595,z,.069,.068,.087,.79)
      }
      b.block('iron',2.52,1.615,z,.095,3.08,.091,.86)
      for(const yy of [.187,2.967])b.block('iron',1.24,yy,z,2.58,.105,.113,.84)
      for(const yy of [.297,2.86])b.block('brass',1.24,yy,z,2.58,.038,.065,.94)
    }
    b.finish(gate,'Folding grille',false)
    gate.position.x=-s*2.58
    gate.userData.side=s
    lift.add(gate)
    shutters.push(gate)
  }
  const fixedLights=[]
  for(const sign of [-1,1]){
    const deck=sign>0?-.16:5.36
    b.block('darkStone',0,(deck-58.47)*.5,sign*3.52,7.07,58.47+deck,.84,.58)
    b.block('darkStone',sign*3.48,-26.6,0,.74,63.63,7.02,.56)
    for(const k of [-1,1]){
      b.block('iron',sign*2.968,-26.6,2.737*k,.13,63.63,.157,.68)
      b.pole('iron',[sign*2.738,-58.79,2.737*k],[sign*2.738,5.6,2.737*k],.059,.81,6)
    }
    for(let i=0;i<10;i++){
      const y=-i*5.77-1.28
      b.block('stone',sign*3.099,y,0,.156,.442,6.2,.72)
      b.block('stone',0,y,sign*3.099,6.2,.442,.156,.74)
      for(const x of [-1.52,1.52]){
        b.block('iron',x,y,sign*2.997,.124,.535,.105,.76)
      }
      if(i%2===1) {
        const x=(i%4===1?1:-1)*1.348
        b.block('iron',x,y-1.6,sign*3.103,.39,1.29,.214,.8)
        lantern(b,fixedLights,x,y-1.5,sign*2.948,.579,0,.95)
      }
    }
  }
  seal(b,0,2.17,-3.054,1.08)
  b.finish(shaft,'Shaft masonry and guide rails',false)
  seal(b,0,2.17,-3.054,1.08,true)
  const key=b.finish(shaft,'The final division',false)
  const shaftGlow=lanternGlow(shaft,fixedLights,95)
  // Lower two flights are lit by the crypt. The lower landing stays open to
  // the camera at rest. The illuminated car can always be found from the nave.
  const amber=new T.PointLight(0xffab54,5.9,7.15,1.86)
  amber.position.set(1.85,2.72,-1.87)
  // Through the enclosed section the car replaces the exterior's distant
  // lamp with a soft reflection from the brass uprights. Its range is
  // local to the cage. Keep the point-light layout stable during transit.
  const bounce=new T.PointLight(0xffc68a,0,4.88,1.85)
  bounce.position.set(-1.896,1.62,-.52)
  bounce.visible=false
  lift.add(amber,bounce)
  function update(frame) {
    const f=clamp(frame.indoors||0)
    const travel=Math.min(ease(f/.028),ease((1-f)/.028))
    lift.position.y=top+(bottom-top)*f
    for(const gate of shutters)gate.scale.x=gate.userData.side*(.045+.966*travel)
    // At lake level the lift is entirely out of range. Reuse its light
    // for the pair of votive lamps without altering scene shader variants.
    const chapel=frame.site==='priory'&&frame.player?.x>24&&frame.player.y<4.3
    if(chapel)amber.position.set(29.05,2.64-top,-745.34-origin)
    else amber.position.set(1.85,2.72,-1.87)
    const intensity=chapel?6.9*ease((4.3-frame.player.y)/2.3):5.26+3*travel
    amber.intensity=intensity*(1+.037*Math.sin(frame.time*6.89)+.023*Math.sin(frame.time*4.41))
    bounce.visible=!!frame.shaftOnly
    bounce.intensity=.852*ease((f-.034)/.13)*(1-ease((f-.532)/.133))
    key.visible=!!frame.restored
    glow(frame.time);shaftGlow(frame.time)
  }
  return {lift,shaft,update}
}
