import { between, clamp, finite, transpose } from './mixer.js'

const falls = [[-143,26,347], [322,29,-308], [-395,24,-639]]
const pines = [[-300,138,500],[400,128,100],[100,194,900],[-400,131,200],[200,15,-1000],[0,117,-1200]]
const flags = [[-16,230,600], [17,231,600], [-27,128,0], [21,19,-741]]
const hearths = [[-10,221.4,623], [8,221.3,651], [-3,11,-757], [2,-53,-761], [-3,-53,-781], [2,-53,-796], [-4,-53,-809]]
const distance = (p, v) => Math.hypot(p.x-v[0], p.y-v[1], p.z-v[2])
const nearest = (p, list) => list.reduce((a,b) => distance(p,a)<distance(p,b) ? a : b)
const crossed = (a,b,k) => b<a ? k>a || k<=b : k>a && k<=b

export function createSoundscape(m) {
  let f = {}, stride = 0, left = false, stepVariant = 0, wingVariant = 0, lastBeat = -1
  let lastJump = 0, lastGait = -1, lastStep = -4, oldMode = '', introVoice = false
  let priorBreath = -1, nextBreath = -1, lastWing = -1, lastAct = -1, lastCall = -10
  let dripAt = .48, flagAt = 3.2, birdAt = 6.3, nextCreak = 9.6, nextSpark = 1.8, nextClaw = 14
  let lastThunder = -12, distantThunder = 53, weatherAt = -1, lastTree = null, seed = 37113
  const random = (lo,hi) => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return lo + (hi-lo)*seed / 4294967296
  }
  const layer = (id, rate, pan, options) => m.voice(id, {
    loop:true, gain:0, wet:0, rate, pan, phase:random(.05,.94), ...options,
  })
  const breeze = [layer('valley',.909,-.77),layer('valley',1.081,.77)]
  const slip = [layer('rush',.855,-.94),layer('rush',1.134,.94)]
  const shore = layer('water',.79,.26)
  const draft = layer('stone',1,-.14,{wet:.38})
  const cascade = falls.map((pos,i) => layer('water',1+i*.073,0,{pos,radius:63,wet:.17}))
  const arch = layer('arch',1.012,0,{pos:[0,230,598],radius:22,wet:.47})
  const fireAt = [...hearths[0]]
  const fire = layer('embers',1,0,{pos:fireAt, radius:9, wet:.22})
  const grove = layer('pine',.97,.33,{wet:.11})
  const flare = layer('rush',1.9,-.2,{wet:.18,lowpass:6800})

  const play = (id, gain, rate, pos, delay=0, options) =>
    m.voice(id, {gain,rate,pos,at:m.now()+delay,...options})
  const head = () => f.dragonHead ? 'dragonHead' : 'dragon'

  function footstep(pos) {
    const crypt = f.site==='crypt', wet = f.site==='priory', shallow = wet && f.player?.y<.18, hall = f.site==='home' && f.player?.z > 644
    if (m.now()-lastStep<.115) return
    lastStep = m.now()
    const gain = (f.run ? .143 : .094) * (hall ? .65 : shallow ? .53 : 1) * (left ? .86 : 1)
    stepVariant = (stepVariant + 1 + Math.floor(random(0,3))) % 5
    left = !left
    const pace = random(.92,1.075) * (hall ? .78 : crypt ? .93 : 1)
    play('step'+stepVariant, gain, pace, pos||'player', 0, {
      wet:crypt ? .53 : .21, radius:10, lowpass:hall ? 1330 : 11500,
    })
    if (shallow) {
      const pitch=random(.81,1.17)
      play('water',.21,1.33*pitch,pos||'player',0,{duration:.315,phase:random(.08,.61),attack:.008,release:.241,wet:.31})
      play('drop',.079,.68*pitch,pos||'player',.052,{wet:.41})
      play('drop',.031,1.21*pitch,pos||'player',.174,{wet:.37})
    } else if (wet && random(0,1)<.48) play('drop',.029,random(.53,.87),pos||'player',.053,{wet:.24})
    if (left) play('vellum',.017,random(.64,.94),null,.017,{pan:.21,lowpass:2350})
  }

  function wing(pos) {
    const now = m.now(), strength = clamp(finite(f.flap,1))
    if (now-lastWing < .26 || strength < .053) return
    lastWing = now
    const gain = .43*Math.pow(strength,.71)
    const rate = random(.89,1.045) + .025*clamp(f.speed/40 || 0)
    wingVariant = 1-wingVariant
    play('wing'+wingVariant,gain,rate,pos||'dragon',0,{radius:43,wet:.19})
    if (!f.mounted) return
    const lean = Math.max(-1, Math.min(1, finite(f.bank)))
    play('wing'+(1-wingVariant),gain*(.37-.1*lean),rate*1.13,null,.017,{pan:-.84, wet:.06})
    play('wing'+wingVariant,gain*(.33+.1*lean),rate*.94,null,.051,{pan:.84, wet:.06})
    if (random(0,1)<.19) play('strap',.041*strength,random(.63,.93),null,.13,{pan:-.17})
  }

  function breath(pos) {
    const now = m.now()
    if (now < nextBreath || f.indoors > .5) return
    const voice = random(0,1)<.21 && f.flight<.1
    play(voice ? 'croon' : 'breath', (f.flight>.1 ? .115 : .25), random(.84,1.076),pos||head(),0,{radius:22,wet:.23})
    nextBreath = now + 3.02
  }

  function event(name, pos) {
    const t = m.now()
    switch (name) {
      case 'step': footstep(pos); break
      case 'wing': wing(pos); break
      case 'breath': breath(pos); break
      case 'thunder':
        if (t-lastThunder < 4.2) break
        lastThunder = t
        play('thunder',.51,random(.84,1.04),pos,0,{pan:-.25,radius:720,wet:.44})
        play('thunder',.205,random(.68,.865),null,.37,{pan:.64,wet:.22,lowpass:680})
        break
      case 'call':
        if (t-lastCall<1.3) break
        lastCall=t
        play('glass',.18,.5,pos,0,{wet:.58})
        play('glass',.145,.749,pos,.19,{wet:.53})
        play('croon',.29,.865,head(),.54,{radius:85,wet:.49})
        nextBreath=t+4
        break
      case 'mount':
      case 'dismount':
        play('strap',.152,random(.77,.97),pos||'dragon',name==='mount'?1.18:.71)
        play('chain',.096,.79,pos||'dragon',name==='mount'?1.66:.96)
        play('strap',.126,.667,pos||'dragon',name==='mount'?2.14:1.29)
        if (name==='mount') {
          nextBreath = t+3.96
          play('croon',.21,.935,head(),.28,{radius:24})
        } else {
          play('step1',.154,.87,'player',1.61)
          play('step0',.109,.91,'player',1.83)
        }
        break
      case 'takeoff':
        play('weight',.23,.81,pos||'dragon',.226,{radius:37,wet:.27})
        play('chain',.091,.76,pos||'dragon',.541,{radius:33})
        play('talons',.23,.82,pos||'dragon',.711,{radius:42})
        play('talons',.251,1.03,pos||'dragon',1.098,{radius:42})
        play('weight',.296,.96,pos||'dragon',1.347,{radius:42,wet:.29})
        play('wing0',.218,.739,pos||'dragon',1.494,{radius:46})
        play('cry',.253,.886,head(),1.15,{radius:38,wet:.44})
        nextBreath = t+5.8
        break
      case 'land':
        play('weight',.58,.86,pos||'dragon',0,{radius:39,wet:.43})
        play('talons',.29,.93,pos||'dragon',.132,{radius:32})
        play('strap',.16,.65,pos||'dragon',.169,{radius:27})
        play('chain',.12,.77,pos||'dragon',.212,{radius:27})
        play('breath',.31,.81,head(),.23,{radius:34})
        nextBreath = t+4.2
        break
      case 'lift':
        play('latch',.18,.83,pos)
        play('chain',.159,.81,pos,.825,{wet:.4})
        play('hoist',.241,.93,pos,1.07,{wet:.372,radius:25})
        play('chain',.114,.767,null,1.68,{wet:.48,pan:.35})
        play('hoist',.203,1.15,pos,3.34,{wet:.411,radius:25})
        play('chain',.089,.708,null,3.94,{wet:.43,pan:-.44})
        play('chain',.13,.68,null,5.15,{wet:.445,pan:.41})
        play('weight',.32,.81,null,5.42,{wet:.42})
        break
      case 'page':
        play('vellum',.162,random(.82,1.02),pos,0,{wet:.103})
        break
      case 'select':
        play('latch',.083,1.45,pos,0,{wet:.07})
        break
      case 'turn': {
        if (t-lastAct < .044) break
        lastAct = t
        play('latch',.176,random(.86,1.08),pos,0,{wet:.34})
        play('chain',.075,random(.53,.72),pos,.029,{wet:.44})
        const i = (Math.round(finite((f.ringTarget || f.rings)?.[f.selected ?? 0],1)) + 9) % 9
        play('glass',.124,transpose([0,2,3,5,7,8,10,12,14][i]-12),pos,.062,{wet:.49,duration:1.5,release:.69})
        break
      }
      case 'wrong':
        play('latch',.238,.66,pos)
        play('latch',.154,.71,pos,.17)
        play('bell',.116,.662,pos,.127,{wet:.36,duration:1.39,release:.73,lowpass:976})
        break
      case 'seal':
        play('latch',.218,.89,pos)
        play('chain',.141,.572,pos,.147,{wet:.44})
        play('hoist',.159,.867,pos,.31,{wet:.38})
        play('weight',.244,.771,pos,3.1,{wet:.39})
        for(let i=0;i<3;i++) play('glass',.136,[.5,.75,1][i],pos,.116+.121*i,{wet:.59})
        break
      case 'chime':
      case 'pulse':
        play('glass',.161,name==='pulse' ? .3746 : .75,pos,0,{wet:.61})
        if (name==='pulse') play('bloom',.1,1.48,pos,0,{wet:.52})
        break
    }
  }

  function rhythm() {
    const walk = clamp(finite(f.walk))
    const jump = finite(f.jump)
    if (!f.mounted && (f.mode === 'walk'||f.mode === 'reunion'||f.mode==='mounting') && Number.isFinite(f.gait)) {
      const gait = Math.floor(f.gait*2)
      if (walk>.07 && jump<.025 && lastGait>=0 && gait>lastGait) footstep()
      if (lastJump>.02 && jump<=.02) {
        footstep()
        play('step3',.091,.827,'player',.039)
      }
      lastGait = gait
    } else if (!f.mounted && walk>.045 && jump<.02) {
      stride += Math.min(.15,finite(f.dt)) * (f.run ? 3.1 : 1.85) * Math.min(walk*1.5,1)
      if (stride >= 1) {
        footstep()
        stride %= 1
      }
    }
    lastJump = jump
    const beat = finite(f.beat)
    if (f.flight>.09 && f.flap>.05 && lastBeat>=0 && crossed(lastBeat,beat,.056)) wing()
    lastBeat = beat
    if (f.mode==='intro' && oldMode!=='intro') introVoice = false
    if (f.mode==='intro' && !introVoice && f.transition>.52) {
      introVoice = true
      play('croon',.287,.937,head(),0,{radius:21,wet:.29})
      nextBreath = m.now()+3.6
    }
    oldMode = f.mode
    const phase = (finite(f.time)%6.2)/6.2
    if ((priorBreath>=0 && crossed(priorBreath,phase,.002)) || (priorBreath<0 && phase<.13)) {
      if (!['reunion','ending','ritual'].includes(f.mode)) breath()
    }
    priorBreath = phase
  }

  function landscape(now) {
    const p = f.mounted ? f.dragon : f.player
    if (!p) return
    const cave = clamp(finite(f.indoors))
    const hall = f.site==='home' && !f.mounted && p.z>644
    const open = (1-cave)*(hall ? .22 : 1)
    const storm = clamp(finite(f.weather))
    const air = clamp(finite(f.flight))
    const fast = between(finite(f.speed),6,55)*air
    const turn = Math.max(-1,Math.min(1,finite(f.bank)))
    const altitude = between(p.y,40,460)
    const gust = .88 + .104*Math.sin(now*.72) + .077*Math.cos(now*1.39) + .086*Math.sin(now*.199)
    const finale = f.mode==='ending' || f.mode==='ritual'
    const wind = (finale ? .65 : 1)*open*gust*(.096 + .055*altitude + .051*storm + .053*air)
    const low = between(finite(f.clearance,200),54,4)*fast
    const bridge = between(Math.abs(p.z),48,7)*between(p.y,142,84)*between(Math.abs(p.x),145,60)
    for (let i=0;i<2;i++) {
      const side = i===0 ? -1 : 1
      breeze[i].level(wind*(1+side*.093*Math.cos(now*.63)),.37)
      slip[i].level(open*(.014*storm+.195*fast+.054*low+.11*bridge*fast)*(1+side*.32*turn),.104)
    }
    const edge = between(p.y,39,4)
    shore.level((1-cave)*edge*(.126+.052*fast),.28)
    draft.level(.153*cave + (hall ? .058 : 0))
    arch.level(open*gust*.12)
    for (const fall of cascade) fall.level(.184*(1-cave))
    const wood = nearest(p,pines)
    const canopy = between(distance(p,wood),327,53)
    grove.level(.121*open*canopy*gust,.285)
    const hearth = nearest(p,hearths)
    for (let i=0;i<3;i++) fireAt[i] = hearth[i]
    const flame = between(distance(p,hearth),11,1)
    fire.level(.125*flame)
    flare.level(.074*fast*clamp(finite(f.brake)+Math.abs(turn)*.54+low*.63),.096)
    if (finale) return
    if (now>=distantThunder && storm>.615 && open>.5 && now-lastThunder>28) {
      const direction = random(-.78,.78)
      play('thunder',.167,random(.73,.93),null,0,{pan:direction,lowpass:730,wet:.41})
      lastThunder = now
      distantThunder = now+random(51,92)
    }
    if (now>=dripAt) {
      dripAt=now+random(1.36,5.6)
      if(cave>.35 || f.site==='priory' && !f.mounted) {
        play('drop',cave>.35 ? .089 : .051,random(.74,1.293),[p.x+random(-6,6),p.y,p.z+random(-9,9)],0,{wet:.57})
      }
    }
    if (now>=nextSpark) {
      nextSpark = now+random(1.28,4.16)
      if (flame>.2) play('vellum',.032,random(1.43,2.25),hearth,0,{duration:.117,release:.057})
    }
    if (now>=flagAt) {
      flagAt = now+random(2.41,8.76)
      const flag = nearest(p,flags)
      if (open>.4 && distance(p,flag)<46) {
        play('vellum',.101,random(.47,.684),flag,0,{radius:23,wet:.14})
        play('wing0',.081,random(1.16,1.63),flag,.087,{radius:23,lowpass:1883})
      }
    }
    if (now>=birdAt) {
      birdAt=now+random(21,58)
      if (open>.42 && p.y<352) {
        const rook = canopy>.25 ? wood : [p.x+random(-72,72), p.y+random(9,30), p.z+random(-65,26)]
        const rate=random(.78,1.036)
        play('rook',.109,rate,rook,0,{radius:48,wet:.42})
        play('rook',.08,rate*.938,rook,.79,{radius:48,wet:.52})
      }
    }
    if (wood!==lastTree && canopy>.5) {
      lastTree=wood
      play('vellum',.054,.61,wood,.04,{radius:132,wet:.22})
    }
    if (now>=nextCreak) {
      nextCreak = now+random(10,21)
      const flag = nearest(p,flags)
      if (cave>.6 || distance(p,flag)<42) {
        const at = cave>.6 ? [p.x+3,p.y+4,p.z-4] : flag
        play('strap',.071,.546,at,0,{wet:.48})
        play('chain',.047,.632,at,.214,{wet:.51})
      }
    }
    if (now>=nextClaw) {
      nextClaw=now+random(9,20)
      if (air<.05 && cave<.15 && !f.mounted) {
        play('talons',.15,.741,'dragon')
        play('latch',.045,.62,'dragon',.083,{lowpass:2600})
      }
    }
  }

  function update(frame) {
    f = frame
    if (f.mode === 'title') return
    const now = m.now()
    rhythm()
    if (now >= weatherAt) {
      weatherAt = now+.041
      landscape(now)
    }
  }
  return {update,event}
}
