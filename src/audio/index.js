import { createMixer } from './mixer.js'
import { createScore } from './score.js'
import { createSoundscape } from './soundscape.js'

// The rendering engine also runs in an OfflineAudioContext for repeatable tests.
export function audioScene(ctx, bank, initialSettings) {
  const mixer = createMixer(ctx, bank)
  const score = createScore(mixer)
  const soundscape = createSoundscape(mixer)
  mixer.settings(initialSettings)
  return {
    update(frame) {
      mixer.update(frame)
      soundscape.update(frame)
      score.update(frame)
    },
    event(name, position) {
      if (!score.event(name, position)) soundscape.event(name, position)
    },
    pause: mixer.pause,
    settings: mixer.settings,
    stats: mixer.stats,
    stream: mixer.stream,
    dispose: mixer.dispose,
  }
}

export function createAudio() {
  let ctx, scene, bytes, prepared, primed, loading, latest, suspended, dead = false, paused = false
  const pending = [], prefs = {}, controller = new AbortController()
  const makeContext = () => {
    const Audio = globalThis.AudioContext || globalThis.webkitAudioContext
    return Audio ? new Audio({latencyHint:'interactive'}) : null
  }

  // Device negotiation can block the first click on macOS. Prepare a
  // suspended, silent graph under the loading screen. No sources are queued
  // until the player enters. Browsers that require a gesture retry in start.
  const preload = () => {
    if (dead || scene) return Promise.resolve(null)
    bytes ??= fetch('/assets/audio/orrel.wav', {signal:controller.signal})
      .then(res => res.ok ? res.arrayBuffer() : Promise.reject(new Error('Audio bank unavailable')))
      .catch(() => null)
    if (!ctx && !primed) {
      try {
        primed = makeContext()
        if (primed) {
          // A newly created context can report 'suspended' while WebKit
          // still has a pending automatic start. Explicitly park it.
          void primed.suspend().catch(() => {})
          const context = primed
          prepared = bytes.then(async wave => {
            if (!wave || dead) return null
            const bank = await context.decodeAudioData(wave.slice(0))
            return dead ? null : audioScene(context, bank, prefs)
          }).catch(() => null)
        }
      } catch { primed = null }
    }
    return bytes
  }

  async function load() {
    try {
      const graph = prepared ? await prepared : null
      if (dead) return false
      if (graph) {
        scene = graph
        scene.settings(prefs)
      } else {
        const wave = await preload()
        if (dead || !wave) return false
        const bank = await ctx.decodeAudioData(wave)
        if (dead) return false
        scene = audioScene(ctx, bank, prefs)
      }
      if (paused) scene.pause(true)
      if (latest) scene.update(latest)
      for (const [name, position] of pending.splice(0)) scene.event(name, position)
      return true
    } catch {
      return false
    } finally {
      prepared = bytes = null
    }
  }

  // Resume during the gesture, with creation here if silent preparation failed.
  // A rejected resume, missing API or invalid bank must not block movement.
  function start() {
    if (dead) return Promise.resolve(false)
    try {
      if (primed?.state === 'closed') primed = prepared = null
      ctx ??= primed || makeContext()
      primed = null
      if (!ctx) return Promise.resolve(false)
      if (!paused) void ctx.resume().catch(() => {})
      if (scene) return Promise.resolve(true)
      loading ??= load().finally(() => { loading = null })
      return loading
    } catch {
      return Promise.resolve(false)
    }
  }

  function update(frame) {
    if (dead) return
    latest = frame
    if (!paused) scene?.update(frame)
  }

  function event(name, pos) {
    if (dead || paused) return
    if (scene) scene.event(name, pos)
    else if (loading && pending.length < 12) pending.push([name, pos])
  }

  function settings(next) {
    Object.assign(prefs, next)
    scene?.settings(next)
  }

  function pause(state) {
    if (dead) return
    paused = !!state
    clearTimeout(suspended)
    if (!ctx || ctx.state === 'closed') return
    scene?.pause(paused)
    if (paused) {
      suspended = setTimeout(() => {
        if (!dead && paused && ctx.state === 'running') void ctx.suspend().catch(() => {})
      }, 105)
    } else if (ctx.state !== 'running') {
      void ctx.resume().catch(() => {})
    }
  }

  function dispose() {
    if (dead) return
    dead = true
    clearTimeout(suspended)
    controller.abort()
    pending.length = 0
    scene?.dispose()
    const device = ctx || primed
    if (device && device.state !== 'closed') void device.close().catch(() => {})
    primed = prepared = ctx = scene = latest = bytes = null
  }

  function stats() {
    return {state:ctx?.state ?? (dead ? 'closed' : 'idle'), ready:!!scene, ...scene?.stats()}
  }

  function stream() {
    return scene?.stream() ?? null
  }

  return {start, preload, settings, pause, event, update, stats, stream, dispose}
}
