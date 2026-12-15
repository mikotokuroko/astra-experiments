import { clips } from './clips.js'

export const clamp = x => Math.max(0, Math.min(1, x))
export const finite = (x, fallback = 0) => Number.isFinite(x) ? x : fallback
export const between = (x, a, b) => clamp((x - a) / (b - a))
export const transpose = semitones => 2 ** (semitones / 12)

// Small changes in head position should not accumulate automation events.
const previous = new WeakMap()
function follow(param, value, now, time = .039, threshold = .0007) {
  if (Math.abs((previous.get(param) ?? Infinity) - value) < threshold) return
  previous.set(param, value)
  param.setTargetAtTime(value, now, time)
}

// The first reflections are discrete paths. The diffuse tail uses three bands
// with successively shorter decay times to approximate absorption by stone.
function chamber(ctx) {
  const sr = ctx.sampleRate, n = Math.floor(sr * 2.85)
  const ir = ctx.createBuffer(2, n, sr)
  let seed = 72393
  const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2147483648) - 1
  for (let side = 0; side < 2; side++) {
    const out = ir.getChannelData(side)
    let lf = 0, mid = 0, energy = 0
    const lowSlope = 1 - Math.exp(-2300 / sr), midSlope = 1 - Math.exp(-20100 / sr)
    for (let i = Math.floor(.023 * sr); i < n; i++) {
      const t = i / sr, v = random()
      lf += (v - lf) * lowSlope
      mid += (v - mid) * midSlope
      const swell = Math.min(1, (t - .023) * 27)
      out[i] = swell * (lf * .84 * Math.exp(-2.08*t) +
        (mid-lf) * .82 * Math.exp(-3.17*t) + .66 * (v-mid) * Math.exp(-6.6*t))
      energy += out[i] * out[i]
    }
    const scale = .68 / Math.sqrt(energy)
    for (let i = 0; i < n; i++) out[i] *= scale
    for (const [delay, level] of [[.019, .25], [.035, -.2], [.051, .16], [.082, .11], [.13, -.075]]) {
      out[Math.round(sr * (delay + random()*.003))] += level
    }
  }
  const convolver = ctx.createConvolver()
  convolver.normalize = false
  convolver.buffer = ir
  return convolver
}

function safetyCurve() {
  const curve = new Float32Array(4097)
  for (let i = 0; i < curve.length; i++) {
    const x = i / 2048 - 1, a = Math.abs(x)
    curve[i] = Math.sign(x) * (a < .68 ? a : .68 + .23 * Math.tanh((a - .68) / .23))
  }
  return curve
}

// Stereo projection in camera space. The rear hemisphere loses brilliance,
// while the distance law keeps Sable audible from a long chase camera.
function project(source, camera, radius) {
  if (!source || !camera?.position) return [0, 1, 16500]
  const origin = camera.position
  const dx = (source.x ?? source[0]) - origin.x
  const dy = (source.y ?? source[1]) - origin.y
  const dz = (source.z ?? source[2]) - origin.z
  const d = Math.hypot(dx, dy, dz)
  if (!Number.isFinite(d) || d < .001) return [0, 1, 16500]
  const {x=0, y=0, z=0, w=1} = camera.quaternion || {}
  const right = (dx*(1-2*(y*y+z*z)) + 2*dy*(x*y+w*z) + 2*dz*(x*z-w*y)) / d
  const rear = clamp((2*dx*(x*z+w*y) + 2*dy*(y*z-w*x) + dz*(1-2*(x*x+y*y))) / d)
  const r = Math.max(0, d - Math.min(9, radius*.62)) / radius
  const level = (1 - .18*rear) * (1 - between(r, 5, 10)) / Math.sqrt(1+r*r)
  return [right * .84, level, 1200 + 15000 / (1 + 2.4*rear + .28*r*r)]
}

export function createMixer(ctx, bank) {
  const voices = new Set(), spatial = new Set(), nodes = []
  let frame, paused = false, lastProjection = -1, peakVoices = 0
  let {master, music, effects, muted} = {master:.84, music:.68, effects:.86, muted:false}
  function link(source, destination) {
    nodes.push(source)
    source.connect(destination)
    return source
  }
  function gain(level, destination) {
    const node = link(ctx.createGain(), destination)
    node.gain.value = level
    return node
  }
  const output = gain(0, ctx.destination)
  const safety = link(ctx.createWaveShaper(), output)
  safety.curve = safetyCurve()
  const glue = link(ctx.createDynamicsCompressor(), safety)
  glue.threshold.value = -12
  glue.knee.value = 7
  glue.ratio.value = 3
  glue.attack.value = .005
  glue.release.value = .21
  const ir = link(chamber(ctx), glue)
  // A quiet second cliff reflection, audible when there is open sky.
  const echo = link(ctx.createDelay(1), glue)
  echo.delayTime.value = .483
  const muffled = link(ctx.createBiquadFilter(), echo)
  muffled.frequency.value = 1470
  muffled.Q.value = -.8
  const mountain = gain(.28, muffled)
  const room = gain(.72, ir)
  const fxDry = gain(effects, glue), fxWet = gain(effects, room)
  fxWet.connect(mountain)
  const scoreDry = gain(music, glue), scoreWet = gain(music, ir)
  const bedDry = gain(1, scoreDry), bedWet = gain(1, scoreWet)
  const groups = {fx:[fxDry,fxWet], music:[scoreDry,scoreWet], bed:[bedDry,bedWet]}

  function settings(change = {}) {
    master = clamp(finite(change.master, master))
    music = clamp(finite(change.music, music))
    effects = clamp(finite(change.effects, effects))
    if (typeof change.muted === 'boolean') muted = change.muted
    const t = ctx.currentTime
    follow(output.gain, muted || paused ? 0 : master, t, .015)
    for (const g of [fxDry, fxWet]) follow(g.gain, effects, t, .019)
    for (const g of [scoreDry, scoreWet]) follow(g.gain, music, t, .019)
  }

  function pause(state) {
    paused = !!state
    settings()
  }

  function update(f) {
    frame = f
    const t = ctx.currentTime
    if (t < lastProjection + .026) return
    lastProjection = t
    const inside = clamp(finite(f.indoors))
    const hall = f.site === 'home' && !f.mounted && f.player?.z > 644
    const bridge = f.flight > .1 && Math.abs(f.dragon?.z) < 30 && f.dragon?.y < 112
    const arch = f.site === 'home' && Math.abs(f.camera?.position?.z - 598) < 14 &&
      Math.abs(f.camera?.position?.x) < 18 && f.camera?.position?.y < 247
    follow(room.gain, .56 + .58*inside + (hall || bridge ? .42 : arch ? .31 : 0), t, .27)
    follow(mountain.gain, .32 * (1-inside) * (hall ? .23 : 1), t, .29)
    for (const v of spatial) if (t >= v.begins - .15) v.locate(t)
  }

  // Every source shares one decoded, immutable atlas. All scheduled and looping
  // sources have finite ownership here, including their filters and sends.
  function voice(id, options = {}) {
    if (!Object.hasOwn(clips, id) || voices.size >= 92) return
    const {
      gain: volume = .16, rate = 1, at = ctx.currentTime, pos, radius = 16, wet = .26, pan = 0,
      bus = 'fx', loop = false, phase = 0, duration, attack = .002, release = .025, lowpass = 17600,
    } = options
    const [offset, length] = clips[id]
    const [dry, wetBus] = groups[bus]
    const source = ctx.createBufferSource()
    source.buffer = bank
    const channel = ctx.createGain(), stereo = ctx.createStereoPanner()
    const chain = [source, channel, stereo]
    const now = ctx.currentTime, starts = Math.max(at, now)
    const pitch = Math.max(.15, rate)
    source.playbackRate.value = pitch
    source.connect(channel)
    let tail = channel, filter, vca
    if (pos || lowpass < 16000) {
      filter = ctx.createBiquadFilter()
      filter.frequency.value = Math.min(lowpass, ctx.sampleRate*.48)
      filter.Q.value = -1.3
      tail.connect(filter)
      tail = filter
      chain.push(filter)
    }
    if (pos) {
      vca = ctx.createGain()
      tail.connect(vca)
      tail = vca
      chain.push(vca)
    }
    tail.connect(stereo)
    stereo.pan.value = Math.max(-1, Math.min(1,pan))
    stereo.connect(dry)
    if (wet > 0) {
      const send = ctx.createGain()
      send.gain.value = wet
      stereo.connect(send)
      send.connect(wetBus)
      chain.push(send)
    }
    let ended = false, fading = false
    const handle = {
      begins: starts, loop,
      locate(time, first = false) {
        const sourcePos = typeof pos === 'string' ? frame?.[pos] : pos
        const [az, amount, cutoff] = project(sourcePos, frame?.camera, radius)
        const frequency = Math.min(cutoff, lowpass, ctx.sampleRate*.48)
        const level = sourcePos ? amount : 0
        if (first) {
          stereo.pan.value = az
          vca.gain.value = level
          filter.frequency.value = frequency
        } else {
          follow(stereo.pan, az, time, .031, .003)
          follow(vca.gain, level, time)
          follow(filter.frequency, frequency, time, .064, 72)
        }
      },
      level(value, smooth = .22) {
        if (!ended) follow(channel.gain, value, ctx.currentTime, smooth)
      },
      fade(seconds = .35) {
        if (ended || fading) return
        fading = true
        const t = ctx.currentTime
        if (t < starts) return this.stop()
        const g = channel.gain
        if (typeof g.cancelAndHoldAtTime === 'function') g.cancelAndHoldAtTime(t)
        else {
          g.cancelScheduledValues(t)
          g.setValueAtTime(g.value, t)
        }
        g.linearRampToValueAtTime(0, t+seconds)
        source.stop(t+seconds+.005)
      },
      stop() {
        if (ended) return
        source.stop()
        finish()
      },
    }
    function finish() {
      if (ended) return
      ended = true
      source.onended = null
      for (const n of chain) n.disconnect()
      spatial.delete(handle)
      voices.delete(handle)
    }
    if (pos) {
      handle.locate(now, true)
      spatial.add(handle)
    }
    voices.add(handle)
    peakVoices = Math.max(voices.size, peakVoices)
    source.onended = finish
    if (loop) {
      channel.gain.value = volume
      source.loop = true
      source.loopStart = offset
      source.loopEnd = offset + length
      source.start(starts, offset + phase*length)
    } else {
      const span = Math.min(duration ?? Infinity, length / pitch)
      const inTime = Math.min(attack, span*.31), outTime = Math.min(release,span*.49)
      const curve = channel.gain
      curve.setValueAtTime(0, starts)
      curve.linearRampToValueAtTime(volume, starts+inTime)
      curve.setValueAtTime(volume, starts+span-outTime)
      curve.linearRampToValueAtTime(0, starts+span)
      source.start(starts, offset, span*pitch)
      source.stop(starts+span)
    }
    return handle
  }

  function cancelOneShots() {
    for (const v of voices) if (!v.loop) v.fade(.31)
  }

  function bedLevel(value) {
    for (const bus of [bedDry, bedWet]) follow(bus.gain, value, ctx.currentTime, .52)
  }

  // Optional gameplay recording tap. It contains only this game's final mix.
  let recorder
  function stream() {
    if (!recorder && ctx.createMediaStreamDestination) {
      recorder = ctx.createMediaStreamDestination()
      output.connect(recorder)
    }
    return recorder?.stream ?? null
  }

  function dispose() {
    for (const track of recorder?.stream.getTracks() ?? []) track.stop()
    recorder = null
    for (const v of voices) v.stop()
    for (const node of nodes) node.disconnect()
    ir.buffer = null
  }

  return {
    now: () => ctx.currentTime,
    voice, settings, pause, update, bedLevel, cancelOneShots, stream, dispose,
    stats: () => ({voices:voices.size, peakVoices, reduction:glue.reduction}),
  }
}
