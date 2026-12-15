import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createAudio} from '../../src/audio/index.js'
import {clips} from '../../src/audio/clips.js'
import {createSoundscape} from '../../src/audio/soundscape.js'
import {createScore} from '../../src/audio/score.js'

function session() {
  const voices = []
  let time = 0
  return {
    voices,
    now:()=>time,
    set(t) { time = t },
    voice(id, opts) {
      assert.ok(Object.hasOwn(clips,id),id)
      assert.ok(Number.isFinite(opts.gain) && opts.gain>=0)
      const voice = {id,opts,at:opts.at ?? time,fade(){this.faded=true},level(v){this.volume=v}}
      voices.push(voice)
      return voice
    },
    bedLevel(){},
  }
}

const camera={position:{x:0,y:223,z:619}}
const home = {
  site:'home', mode:'walk', player:{x:-1,y:220,z:621}, dragon:{x:0,y:220,z:613},
  flight:0, indoors:0, walk:0, mounted:false, restored:false, camera, dt:1/60, weather:.5,
}

test('The WAV atlas and generated cue map agree and every clip contains sound',async()=>{
  const data=await readFile(new URL('../../public/assets/audio/orrel.wav',import.meta.url))
  assert.equal(data.toString('ascii',0,4),'RIFF')
  assert.equal(data.toString('ascii',8,12),'WAVE')
  assert.equal(data.readUInt16LE(22),1)
  const sr=data.readUInt32LE(24)
  assert.equal(sr,24000)
  assert.equal(data.readUInt16LE(34),16)
  assert.equal(data.readUInt32LE(40)+44,data.length)
  let end=0
  for(const [name,[offset,duration]] of Object.entries(clips)){
    const a=Math.round(sr*offset), b=a+Math.round(sr*duration)
    assert.ok(a>=end && b>a && b*2+44<=data.length,name)
    let peak=0, power=0
    for(let i=a;i<b;i++){
      const sample=data.readInt16LE(44+2*i)
      peak=Math.max(peak,Math.abs(sample))
      power+=sample*sample
    }
    assert.ok(peak>20000 && peak<32760 && Math.sqrt(power/(b-a))>600,name)
    end=b
  }
  assert.equal(Object.keys(clips).length,38)
})

test('Audio API absence leaves play, updates and disposal safe',async()=>{
  const a=createAudio()
  assert.equal(await a.start(),false)
  a.update(home)
  a.event('turn')
  a.pause(true)
  a.pause(false)
  assert.equal(a.stream(),null)
  a.dispose()
  a.dispose()
  assert.equal(a.stats().state,'closed')
})

test('The first musical phrase withholds the ninth note',()=>{
  const m=session(), score=createScore(m)
  for(let i=0;i<60*6;i++){
    m.set(i/60)
    score.update(home)
  }
  const plucked=m.voices.filter(v=>v.id.startsWith('pluck'))
  assert.equal(plucked.length,8)
  assert.deepEqual(plucked.map(v=>Math.round(Number(v.id.slice(5))+12*Math.log2(v.opts.rate))),[62,69,65,64,60,55,57,64])
})

test('The ending plays nine separate strikes and skipped cues release all voices',()=>{
  const m=session(), score=createScore(m)
  score.event('ending',[35,350,673])
  const bells=m.voices.filter(v=>v.id==='bell')
  assert.equal(bells.length,9)
  assert.equal(bells.at(-1).opts.rate,1)
  assert.ok(bells.every((v,i)=>i===0 || v.at-bells[i-1].at>1))
  score.update({...home,mode:'ending'})
  m.set(1)
  score.update(home)
  assert.ok(m.voices.every(v=>v.faded))
  score.event('release')
  m.set(1.25)
  score.update(home)
  assert.ok(m.voices.every(v=>v.faded))
})

test('A walk emits a footstep at each half stride, then a jump suppresses mid-air footfalls',()=>{
  const m=session(), s=createSoundscape(m)
  for(let i=0;i<=120;i++){
    const t=i/60
    m.set(t)
    s.update({...home, time:t, gait:t, walk:1, jump:t>1 ? .51 : 0})
  }
  assert.deepEqual(m.voices.filter(v=>v.id.startsWith('step')).map(v=>v.at),[.5,1])
})

test('Powered wings follow the animation and stop when the dragon glides',()=>{
  const m=session(), s=createSoundscape(m)
  for(let i=0;i<=180;i++){
    const t=i/60
    m.set(t)
    s.update({...home, time:t, mode:'flying', mounted:true, flight:1, speed:30, beat:t%1, flap:t<2 ? .76 : 0})
  }
  const primaries=m.voices.filter(v=>v.id.startsWith('wing') && v.opts.pos==='dragon')
  assert.equal(primaries.length,2)
  assert.ok(primaries.every((v,i)=>Math.abs((v.at-i)-.056)<1/60))
})

test('Sable breathes from the moving head and stays inaudible underground',()=>{
  const m=session(), s=createSoundscape(m)
  for(let i=0;i<=60*19;i++){
    const t=i/60
    m.set(t)
    s.update({...home,time:t,dragonHead:{x:0,y:224,z:607},indoors:t>9?1:0})
  }
  const head=m.voices.filter(v=>v.opts.pos==='dragonHead')
  assert.equal(head.length,2)
  assert.ok(Math.abs(head[1].at-head[0].at-6.2)<.03)
})

test('Puzzle pitch follows the target ring before visual interpolation completes',()=>{
  const m=session(), s=createSoundscape(m)
  s.update({...home, mode:'puzzle', selected:2, rings:[0,0,7.4], ringTarget:[4,3,0]})
  s.event('turn')
  const chime=m.voices.find(v=>v.id==='glass')
  assert.equal(chime.opts.rate,.5)
})

test('An hour of score scheduling stays in time through changing regions',()=>{
  const m=session(), score=createScore(m)
  let count=0, last=0, maxGap=0
  const route=[home,{...home,flight:1},{...home,site:'priory'},{...home,site:'crypt',indoors:1},
    {...home,restored:true,flight:1},{...home,restored:true}]
  for(let i=0;i<3600*24;i++){
    m.set(i/24)
    score.update(route[Math.floor(i/(24*94))%route.length])
    for(const v of m.voices){
      count++
      maxGap=Math.max(maxGap,v.at-last)
      last=v.at
      assert.ok(v.at>=m.now()-.041 && v.at<=m.now()+.201)
    }
    m.voices.length=0
  }
  assert.ok(count>1400 && count<5600)
  assert.ok(maxGap<32)
})


test('The crypt toll waits for physical clapper contact even on a slow frame',()=>{
  const m=session(), score=createScore(m)
  score.event('release')
  score.update({...home,mode:'ritual',phase:0})
  m.set(10.4)
  score.update({...home,mode:'ritual',phase:.682})
  assert.equal(m.voices.filter(v=>v.id==='bell').length,0)
  m.set(10.5)
  score.update({...home,mode:'ritual',phase:.693})
  m.set(10.6)
  score.update({...home,mode:'ritual',phase:.699})
  const bells=m.voices.filter(v=>v.id==='bell')
  assert.equal(bells.length,1)
  assert.equal(bells[0].at,10.5)
})
