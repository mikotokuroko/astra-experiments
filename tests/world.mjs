import {readFileSync} from 'node:fs'
import {Journey} from '../src/game/journey.js'
import {createCastle} from '../src/world/rookglass.js'
import {createPriory,createCrypt,createBridge} from '../src/world/priory.js'
import {readField} from '../src/world/terrain/geography.js'
import {TICK} from '../src/core/layout.js'
import {sanitise} from '../src/core/save.js'

// Build collision volumes from the same authored architecture and elevation
// atlas that ship, avoiding a second map that can silently diverge.
const raw=readFileSync(new URL('../public/assets/textures/terrain/relief.bin',import.meta.url))
const terrain=readField(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength))
const config={quality:'balanced',terrain}
export const world={terrain,home:createCastle(config),bridge:createBridge(config),priory:createPriory(config),crypt:createCrypt(config)}
export const input={x:0,z:0,look:0,tilt:0,run:false,bank:0,throttle:0,climb:0}
export function setup(progress={},prefs={}){
  const events=[]
  const game=new Journey(world,sanitise({progress,prefs}),{event(k){events.push(k)},start(){},pause(){}})
  game.events=events
  return game
}
export function step(g,s,keys={}){
  const command={...input,...keys}
  const n=Math.round(s/TICK)
  for(let k=0;k<n;k++)g.step(TICK,command)
}
export function until(g,fn,seconds=10,keys={}){
  const command={...input,...keys}
  let n=0
  while(!fn(g)){
    if(n++*TICK>seconds)throw Error('Timed out in '+g.mode+' at '+g.player.toArray()+' with focus '+g.focus+' looking for '+String(fn))
    g.step(TICK,command)
  }
  return n*TICK
}
