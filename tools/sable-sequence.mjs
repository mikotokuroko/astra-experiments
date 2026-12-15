// Sampling the live solver without WebGL keeps the edit and diagnostic
// paths reproducible. Translation through the valley is stripped for a
// stationary studio turntable. Wingbeats, load and gear are still solved.
import * as T from 'three'
import {takeoff} from '../src/game/flight.js'
import {HOME,BOARD_TIME,ALIGHT_TIME} from '../src/core/layout.js'
import {saddlePath,board} from '../src/game/saddle.js'
import {mix,smooth} from '../src/dragon/mesh.js'

export const duration=24
export const mounting=6-BOARD_TIME,dismounting=20.37
const approach={startPos:new T.Vector3(-3.48,0,-.33),endPos:new T.Vector3(-2.54,0,-.33),dragon:new T.Vector3(),seatSide:-1,pad:{y:0}}
const boarding=saddlePath(approach)
export const chapters=[
  [0,'Watch'], [1.04,'Approach'], [mounting,'Mount'], [6,'Launch'],
  [8.75,'Dive'], [9.23,'Catch'], [12,'Bank'], [14,'Glide'],
  [16,'Flare'], [18.25,'Touchdown'], [dismounting,'Dismount'], [dismounting+ALIGHT_TIME,'Rest']
]
export function cue(time,dt){
  const f={
    time,dt,mode:'walk',elapsed:time,restored:true,localPlayer:new T.Vector3(),
    mount:0,flight:0,flap:0,brake:0,beat:0,pitch:0,bank:0,stride:0,walk:0,crouch:0,
    yaw:0,actorYaw:-Math.PI/2,speed:0,transition:0
  }
  const position=f.localPlayer
  if(time<mounting){
    const u=smooth(1.04,mounting-.09,time)
    position.set(mix(-8.18,-3.48,u),0,-.33)
    f.gait=4.70*u/1.94
    f.walk=smooth(1.04,1.67,time)*smooth(mounting-.06,mounting-.69,time)
    f.focus='sable'
  }else if(time<6){
    f.mode='mounting'
    const u=(time-mounting)/BOARD_TIME
    // Rebuild one preceding sample to preserve the independent studio
    // timeline while using the same boarding footfall as actual play.
    const step=dt||1/60
    position.copy(approach.startPos)
    const g={...approach,player:position,boarding,gait:0,actorYaw:f.actorYaw,elapsed:Math.max(0,time-mounting-step)}
    board(g,step,g.elapsed/BOARD_TIME)
    g.gait=(position.x+8.18)/1.94
    g.elapsed=time-mounting
    board(g,step,u)
    f.elapsed=g.elapsed;f.transition=u;f.walk=g.walk;f.gait=g.gait
    f.mount=g.mount;f.crouch=g.crouch
  }else if(time<12){
    f.mode='takeoff';f.elapsed=time-6;f.transition=f.elapsed/6
    f.pad=HOME;f.dragon=new T.Vector3();f.mount=1
    takeoff(f,f.elapsed)
    position.set(-2.54,0,-.33)
  }else if(time<16){
    f.mode='flying';f.elapsed=time-12;f.mount=f.flight=1
    f.bank=.48*Math.sin(Math.PI*smooth(12,14.71,time))
    f.pitch=.117*(1-smooth(12,14,time))-.14*smooth(14,16,time)
    f.flap=.63*(1-smooth(12.75,13.9,time))+.19*smooth(15,16,time)
    f.beat=((time-9.23)*.84)%1
    f.speed=37
    position.set(-2.54,0,-.33)
  }else if(time<18.25){
    f.mode='landing';f.mount=1
    const u=(time-16)/2.25
    f.elapsed=time-16;f.transition=u
    f.speed=37*(1-u)
    f.brake=smooth(.02,.70,u)*(1-smooth(.84,1,u))
    f.pitch=-.14*(1-smooth(0,.42,u))+.24*Math.sin(Math.PI*u)
    f.beat=((time-9.23)*.84)%1
    f.flight=1-.30*smooth(.87,.99,u)
    f.flap=.19+.79*f.brake
    position.set(-2.54,0,-.33)
  }else if(time<dismounting){
    f.mode='settling';f.mount=1
    const u=(time-18.25)/2.12
    f.elapsed=time-18.25;f.transition=u
    f.beat=((18.25-9.23)*.84)%1
    f.flight=.70*(1-smooth(.09,.95,u))
    f.flap=.19*(1-u)
    f.crouch=.85*(smooth(0,.16,u)-smooth(.16,.81,u))
    const v=smooth(.34,.98,u)
    position.set(mix(-2.54,-2.85,v),0,mix(-.33,.28,v))
    f.actorYaw-=.34*Math.PI*v
  }else{
    position.set(-2.85,0,.28)
    f.actorYaw=-Math.PI*.84
    if(time<dismounting+ALIGHT_TIME){
      f.mode='dismounting'
      const u=(time-dismounting)/ALIGHT_TIME
      f.elapsed=time-dismounting;f.transition=u
      f.mount=1-smooth(.229,.793,u)
      f.crouch=smooth(0,.32,u)*(1-smooth(.67,1,u))
    }else f.focus='sable'
  }
  f.mounted=f.mount===1
  return f
}
export function direct(hero,f){
  hero.root.rotation.set(f.pitch,f.yaw,f.bank,'YXZ')
  hero.rider.position.copy(f.localPlayer)
  hero.rider.rotation.set(0,f.actorYaw,0)
  hero.update(f)
}
