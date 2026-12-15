import { transpose, finite } from './mixer.js'

// The Orrel cadence omits its ninth note until Vesper's name is restored.
// D minor gives way to D Dorian on the flight home.
const orrel = [62, 69, 65, 64, 60, 55, 57, 64, 62]
const themes = {
  tower: [
    [38, 57, 65], [36, 55, 64], [34, 53, 62], [38, 57, 60],
    [43, 58, 65], [41, 57, 64], [33, 52, 60], [38, 57, 64],
  ],
  sky: [
    [38, 57, 65], [41, 60, 69], [36, 55, 64], [43, 58, 69],
    [34, 53, 62], [41, 57, 67], [36, 55, 62], [33, 52, 67],
  ],
  lake: [[34, 57, 62], [41, 60, 67], [36, 55, 62], [38, 53, 64]],
  crypt: [[38, 45, 60], [34, 53, 64], [33, 52, 57], [38, 45, 64]],
  free: [
    [38, 57, 65], [43, 59, 69], [41, 60, 69], [36, 55, 64],
    [40, 59, 67], [43, 59, 62], [33, 55, 64], [38, 57, 62],
  ],
}
const bowed = [38,50,57,65,74], plucked = [50,67]
const nearest = (pitch, set) => set.reduce((a,b) => Math.abs(a-pitch) < Math.abs(b-pitch) ? a : b)

export function createScore(m) {
  let bar = 0, next = 0, area, quietUntil = 0, lastToll = -20
  const scheduled = [], cue = new Set()
  let strikePending = false, ritualTime = 0
  let cueMode = '', seenCue = false, expectBy = 0
  function clearCue() {
    for (const handle of cue) handle.fade(.48)
    cue.clear()
    cueMode = ''
    strikePending = false
    seenCue = false
  }
  function sound(id, options) {
    const handle = m.voice(id,options)
    if (cueMode && handle) cue.add(handle)
    return handle
  }
  function instrument(kind, midi, at, span, level, pan, bus = 'bed') {
    const base = kind === 'voice' ? 62 : nearest(midi,kind === 'bow' ? bowed : plucked)
    const harp = kind === 'pluck'
    sound(kind+base, {
      at, bus, pan, duration:span, gain:level, rate:transpose(midi-base),
      attack:harp ? .002 : .35, release:harp ? .36 : 1.14, wet:harp ? .47 : .41,
    })
  }

  function toll(midi, at, level, pos, pan = 0, duration) {
    sound('bell', {
      at, pos, radius:236, rate:transpose(midi-50), wet:.59, pan,
      gain:level, duration, release:1.46,
    })
  }

  function foreground(mode, until) {
    clearCue()
    cueMode = mode
    expectBy = m.now()+.18
    scheduled.length = 0
    quietUntil = until
    next = until
    bar = 0
    m.bedLevel(.12)
  }

  function event(name, pos) {
    const now = m.now()
    if (name === 'bell') {
      if (now - lastToll < .35) return true
      if (lastToll>-20 || cueMode) m.cancelOneShots?.()
      clearCue()
      scheduled.length = 0
      area = 'tower'
      bar = quietUntil = 0
      next = now + 2.7
      toll(50, now, .52, pos)
      lastToll = now
    } else if (name === 'release') {
      foreground('ritual', now + 10.3)
      sound('bloom', {at:now, gain:.18, pos, radius:38, wet:.68})
      sound('hoist', {gain:.18, pos, radius:36, wet:.56, rate:.76})
      sound('glass', {at:now+2.26, rate:.5, gain:.164, pos, radius:36, wet:.58})
      ritualTime = now
      strikePending = true
      for (let i=0; i<4; i++) {
        instrument('voice', [57,62,65,69][i], now+2.32+i*.69, 5.52, .106-i*.009, .41-i*.28, 'music')
      }
      instrument('bow', 38, now+2.25, 7.25, .20, -.23, 'music')
      instrument('pluck', 74, now+8.63, 3.24, .13, .26, 'music')
    } else if (name === 'return') {
      foreground('reunion', now + 11.5)
      sound('cry', {gain:.39, pos:'dragonHead', radius:206, wet:.49, rate:.87})
      sound('croon', {gain:.21, at:now+8.29, pos:'dragonHead', radius:102, wet:.38, rate:.81})
      for (let i=0; i<3; i++) {
        instrument('bow', [43,59,62][i], now+.35+i*.32, 5, .135-i*.018, i*.28-.36, 'music')
        instrument('bow', [38,57,65][i], now+4.02+i*.29, 6.1, .13-i*.019, i*.26-.21, 'music')
      }
      for (let i=0; i<orrel.length; i++) {
        instrument('pluck', orrel[i], now+.83+i*.91, 3.48, .123, .36*Math.cos(i*.7), 'music')
      }
    } else if (name === 'ending') {
      foreground('ending', now + 14.6)
      const onsets = [.12, 1.26, 2.38, 3.59, 4.93, 6.08, 7.24, 8.57, 10.61]
      for (let i=0; i<orrel.length; i++) {
        const last = i === 8
        toll(orrel[i]-12, now+onsets[i], last ? .55 : .296, pos, last ? 0 : .29*Math.sin(i*1.6), last ? 10 : 3.53)
      }
      for (let i=0; i<3; i++) {
        instrument('bow', [38,57,65][i], now+.2+i*.49, 6.05, .121-i*.018, .34-i*.27, 'music')
        instrument('voice', [57,62,69][i], now+5.1+i*.75, 6.79, .123-i*.017, -.45+i*.3, 'music')
      }
      instrument('bow', 38, now+9.06, 6.21, .157, -.21, 'music')
      instrument('pluck', 74, now+10.78, 4.2, .105, .33, 'music')
    } else return false
    return true
  }

  function compose(theme, when, restored) {
    const chords = themes[theme]
    const [bass, middle, top] = chords[bar % chords.length]
    const night = theme === 'crypt', air = theme === 'sky' || theme === 'free'
    const beat = night ? .847 : air ? .506 : .704
    const span = beat * 9
    const phrase = bar % 12
    const add = (kind, pitch, step, beats, gain, pan) => {
      scheduled.push([kind, pitch, when+step*beat, beats*beat, gain, pan])
    }
    // Two open measures every phrase let the terrain be heard on its own.
    if (phrase < 10 && !(night && phrase % 3 === 2)) {
      add('bow', bass, 0, 9.38, night ? .10 : air ? .17 : .126, -.24)
      if (phrase % 3 !== 2) add('bow', middle, .86, 7.81, night ? .054 : .098, .32)
      if (air && phrase % 4 < 3) {
        add('bow', top, .56, 8.3, .088, -.16)
        add('pluck', middle+12, 3.2, 5.4, .09, -.4)
        add('pluck', top, 5.1, 4.6, .076, .08)
        if (phrase % 2 === 0) add('voice', top, 3.4, 5.75, .06, .43)
      }
      if (!air && !night && phrase % 4 === 2) add('voice', top, 1, 7.3, .055, -.16)
      if (night && phrase % 4 === 0) add('pluck', middle, 4.64, 4.6, .059, -.32)
      if (!night && (phrase === 0 || phrase === 6)) {
        const n = restored ? 9 : 8
        for (let i=0; i<n; i++) {
          add('pluck', orrel[i] + (phrase === 6 ? -12 : 0), i + .17, 5.4, i%3 === 0 ? .14 : .092, .23*Math.sin(i))
        }
      } else if (!night && phrase % 2 === 1) {
        add('pluck', middle, .15, 5, .087, .25)
        add('pluck', top, 3.26, 4, .078, -.29)
      }
    }
    scheduled.sort((a,b) => a[2]-b[2])
    bar++
    next = when + span
  }

  function update(f) {
    const now = m.now()
    if (cueMode === 'ritual' && f.mode === 'ritual') {
      // The full swing in buriedBell() peaks during its third half-cycle.
      // Follow animation time, so the contact survives a slow graphics frame.
      const phase = finite(f.phase,(now-ritualTime)/11)
      if (phase<.92) next = quietUntil = Math.max(quietUntil,now+.2)
      if (strikePending && phase >= .347 + 2.5*Math.PI/23.156) {
        toll(50, now, .64, [0,-50.8,-807.5])
        strikePending = false
      }
    }
    if (cueMode) {
      if (cueMode === f.mode) seenCue = true
      else if ((seenCue || now>expectBy) && now < quietUntil-.82) {
        // A skipped scene must not keep emitting scheduled bells.
        clearCue()
        next = quietUntil = now+.34
      }
      if (now >= quietUntil) {
        cueMode = ''
        seenCue = false
        cue.clear()
      }
    }
    if (now < quietUntil || f.mode === 'title') return
    const inside = finite(f.indoors) > .46
    const theme = inside ? 'crypt' : f.flight>.5 ? f.restored ? 'free' : 'sky'
      : f.site==='priory' ? 'lake' : f.restored ? 'free' : 'tower'
    if (theme !== area) {
      scheduled.length = 0
      const first = area == null
      area = theme
      bar = 0
      next = now + (first ? (f.mode === 'intro' ? 2.7 : .06) : 1.53)
    }
    const close = f.mode === 'intro' && f.transition > .53 && f.transition < .88
    m.bedLevel(f.mode === 'puzzle' ? .31 : close ? .54 : 1)
    if (next <= now+.2) compose(theme, Math.max(next,now), !!f.restored)
    while (scheduled.length && scheduled[0][2] <= now+.2) {
      const event = scheduled.shift()
      if (event[2] > now-.4) instrument(...event)
    }
  }

  return {event, update}
}
