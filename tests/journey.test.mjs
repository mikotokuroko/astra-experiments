import test from 'node:test'
import assert from 'node:assert/strict'
import {setup,step,until} from './world.mjs'
import {TICK,ALIGHT_TIME} from '../src/core/layout.js'
import {load,sanitise,persist} from '../src/core/save.js'

const forward={z:1},backward={z:-1}
function near(a,b,eps=.002){assert.ok(Math.abs(a-b)<=eps,'Expected '+a+' within '+eps+' of '+b)}
function mode(g,id){assert.equal(g.mode,id,'at '+g.player.toArray().map(v=>v.toFixed(2))+' facing '+g.walkYaw+' focused on '+g.focus)}
function walkTo(g,id,keys=forward,seconds=20){
  mode(g,'walk')
  until(g,c=>c.focus===id,seconds,keys)
  assert.equal(g.target(),id)
}
function mount(g){
  walkTo(g,'sable')
  g.interact()
  mode(g,'mounting')
  step(g,.8)
  assert.ok(g.crouch>.7)
  until(g,c=>c.mode==='perched')
  near(g.player.distanceTo(g.dragon),0)
  assert.equal(g.mount,1)
}
function launch(g){
  const y=g.pad.y
  g.jumpOrLaunch()
  mode(g,'takeoff')
  step(g,.48)
  assert.ok(g.crouch>.6)
  step(g,3.5)
  if(g.site==='home')assert.ok(g.dragon.y<y-10)
  else assert.ok(g.dragon.y>=8.5)
  until(g,c=>c.mode==='flying')
  assert.ok(g.dragon.y>=y)
  assert.ok(g.speed>30)
}
function cross(g,id){
  g.toggleGuideFlight()
  assert.ok(g.guided)
  const before=g.dragon.clone(),dest=g.destination
  assert.equal(dest.id,id)
  until(g,c=>Math.abs(c.dragon.z)<.5,28)
  assert.ok(g.dragon.y<84&&g.dragon.y>14)
  assert.ok(Math.abs(g.dragon.x)<4)
  until(g,c=>!c.guided&&c.canLand,29)
  assert.equal(g.canLand.id,id)
  assert.ok(g.dragon.distanceTo(before)>880)
  g.callOrLand()
  mode(g,'landing')
  let last=g.dragon.clone()
  until(g,c=>{
    assert.ok(c.dragon.distanceTo(last)<.66,'Jump on approach')
    assert.ok(c.dragon.y>=dest.y-.002)
    last.copy(c.dragon)
    return c.mode==='settling'
  },18)
  near(g.dragon.x,0)
  near(g.dragon.y,dest.y)
  near(g.dragon.z,dest.dragonZ)
  assert.equal(g.site,id)
  step(g,2.2)
}
function dismount(g){
  g.interact()
  mode(g,'dismounting')
  step(g,ALIGHT_TIME-.1)
  mode(g,'dismounting')
  step(g,.2)
  mode(g,'walk')
  assert.ok(g.fits(g.player.x,g.player.z))
  assert.equal(g.mount,0)
}

test('The complete round trip with no position edits, from a new game into free flight',()=>{
  const g=setup()
  mode(g,'title')
  g.enter()
  mode(g,'intro')
  step(g,18.15)
  assert.ok(g.progress.intro)
  assert.ok(g.events.includes('thunder'))
  assert.ok(g.fits(g.player.x,g.player.z))
  mount(g);launch(g);cross(g,'priory')
  mode(g,'perched');assert.equal(g.story,1)
  dismount(g)
  walkTo(g,'lift')
  g.interact()
  mode(g,'descent')
  step(g,3.12)
  assert.ok(g.indoors>.25&&g.indoors<.75)
  until(g,c=>c.mode==='walk')
  assert.equal(g.story,2)
  assert.equal(g.site,'crypt')
  near(g.player.y,-55)
  walkTo(g,'seal')
  g.interact()
  mode(g,'puzzle')
  step(g,.4)
  g.turnRing(1)
  assert.deepEqual(g.rings,[2,7,4])
  g.interact();step(g,.6);g.interact()
  assert.equal(g.failures,1);assert.equal(g.gateOpen,0)
  g.escape();step(g,.3)
  mode(g,'walk')
  step(g,2,forward)
  assert.ok(g.player.z>=-797.08)
  assert.equal(g.focus,'seal')
  g.interact();step(g,.4)
  mode(g,'puzzle')
  assert.ok(g.progress.inserted)
  g.turnRing(-2);g.chooseRing(1);g.turnRing(2);g.chooseRing(2);g.turnRing(-4)
  step(g,.48)
  assert.deepEqual(g.rings,[0,0,0])
  assert.ok(g.dial.every(n=>Math.abs(Math.sin(n*Math.PI/9))<.002))
  g.interact()
  mode(g,'opening')
  step(g,1.7)
  assert.ok(g.gateOpen>.25&&g.gateOpen<.75)
  until(g,c=>c.mode==='walk')
  assert.ok(g.unlocked&&!g.restored)
  walkTo(g,'tree')
  g.interact();mode(g,'ritual')
  step(g,5.61)
  assert.ok(g.phase>.48&&g.phase<.54)
  until(g,c=>c.mode==='walk')
  assert.ok(g.restored)
  assert.equal(g.story,4)
  walkTo(g,'lift',backward)
  g.interact();mode(g,'ascent')
  until(g,c=>c.mode==='reunion')
  assert.equal(g.site,'priory')
  let last=g.dragon.clone(),maximum=0
  until(g,c=>{
    maximum=Math.max(maximum,c.dragon.distanceTo(last)/TICK)
    last.copy(c.dragon)
    assert.ok(c.fits(c.player.x,c.player.z,true),'Walked off the court at '+c.player.toArray())
    return c.mode==='walk'
  },14)
  assert.ok(maximum<65,'Return velocity '+maximum)
  assert.equal(g.story,5)
  mount(g);launch(g);cross(g,'home')
  mode(g,'ending')
  until(g,c=>c.mode==='perched',16)
  assert.ok(g.finished)
  assert.ok(g.progress.visited.includes('bridge'))
  assert.ok(g.events.includes('release')&&g.events.includes('ending'))
  dismount(g)
  step(g,.5)
  mount(g)
  launch(g)
  mode(g,'flying')
  assert.ok(g.finished)
})

test('Checkpoints replay interrupted release and finale without skipping milestones',()=>{
  for(const [site,stage,entry,settled] of [['priory',4,'reunion',5],['home',5,'ending',6],['crypt',3,'walk',3],['crypt',4,'walk',4],['home',6,'walk',6]]){
    const g=setup({site,stage,intro:true})
    g.enter()
    mode(g,entry);g.skip()
    assert.equal(g.story,settled);assert.equal(g.site,site)
    assert.ok(g.unlocked)
    g.pause();g.replay();g.skip()
    assert.equal(g.site,site)
    assert.equal(g.story,settled)
    g.pause();g.recover()
    assert.equal(g.site,site);mode(g,'walk')
    assert.ok(!g.replaying)
  }
})

test('Pause, jump, interaction timing, return to safe ground and deliberate restart',()=>{
  const g=setup({},{muted:true})
  g.enter(true)
  g.jumpOrLaunch();step(g,.35)
  assert.ok(g.jump>.65)
  const position=g.player.clone(),time=g.time
  g.pause()
  step(g,3,forward)
  near(position.distanceTo(g.player),0)
  assert.equal(g.time,time)
  g.unpause();step(g,.65)
  near(g.jump,0)
  mount(g);launch(g)
  g.pause();g.recover()
  mode(g,'walk')
  assert.ok(g.fits(g.player.x,g.player.z)&&!g.mounted)
  assert.equal(g.site,'home')
  g.progress.stage=6;g.pause();g.restart()
  mode(g,'intro')
  assert.ok(g.prefs.muted)
  assert.equal(g.progress.stage,0)
  assert.equal(g.progress.inserted,false)
  g.skip();mode(g,'walk')
})

test('Corrupt or blocked local storage recovers, preserving only valid preferences',()=>{
  const def=sanitise()
  const sample=sanitise({prefs:{music:2,master:-8,muted:'y',quality:'low',sensitivity:NaN},progress:{elapsed:Infinity,site:'lift',stage:-7,visited:[42,'home','hall','hall','/'],rings:[0,0,22],inserted:1}})
  assert.deepEqual(sample.progress,{...def.progress,visited:['home','hall']})
  assert.deepEqual(sample.prefs,{...def.prefs,music:1,master:0})
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
  try{
    for(const getItem of [()=>'{',()=>{throw Error('Blocked')}]){
      Object.defineProperty(globalThis,'localStorage',{value:{getItem,setItem(){throw Error('Blocked')}},configurable:true})
      assert.deepEqual(load(),def)
      assert.equal(persist(def),false)
    }
    const data=new Map()
    Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)},configurable:true})
    const save=sanitise({progress:{stage:2,site:'crypt',rings:[4,3,2],inserted:true},prefs:{sensitivity:1.19,quality:'balanced'}})
    assert.equal(persist(save),true)
    assert.deepEqual(load(),save)
  } finally {
    if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor)
    else delete globalThis.localStorage
  }
})

test('Reading targets have a clear approach, physical collision and a persistent read state',()=>{
  for(const [site,id,x,z] of [['home','letter',-10,620.9],['home','register',0,664.5],['home','portrait',-4.7,672.24],['priory','tablet',7,-749],['priory','grave',-19.5,-738.4],['crypt','records',-3.8,-773],['crypt','bell',0,-806],['crypt','tree',0,-811]]){
    const g=setup({intro:true,site,stage:6})
    g.enter()
    g.player.set(x,g.player.y,z)
    g.walkYaw=Math.atan2(x-g.location.points[id][0],z-g.location.points[id][2])
    assert.ok(g.fits(x,z),id+' blocked')
    step(g,.2)
    assert.equal(g.focus,id)
    g.interact();mode(g,'reading')
    assert.equal(g.page,id)
    assert.ok(g.progress.read.includes(id))
    g.escape()
    mode(g,'walk')
    assert.equal(g.page,'')
  }
})

test('Walk from the writing table past the curve of the tail and into the gallery',()=>{
  const g=setup()
  g.enter(true)
  step(g,.5,{look:-1})
  walkTo(g,'letter')
  step(g,1.21,{x:-1,run:true})
  step(g,4.3,{z:1,run:true})
  assert.ok(g.player.z>646,'A forward step snagged on the tail at '+g.player.toArray())
  walkTo(g,'register')
})
