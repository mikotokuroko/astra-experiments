# The sound of Rookglass

The Orrel Cadence begins with eight notes. Its ninth note, D, resolves the melody after Vesper is named. Bowed gut strings, struck bronze, plucked wire and distant voices carry the idea from the terrace to the crypt. The flight home introduces a raised sixth. The ending rings the nine notes separately across the valley.

The score leaves two measures of space in each twelve-measure phrase. In the crypt, additional rests make room for water drops and machinery. The score changes with flight and location. The buried bell strikes at the clapper’s full swing, about 7.55 seconds into the ritual. Skipping a scene fades its music and cancels queued bells.

## Assets

All sounds and music were created for this game. No external recordings, commercial libraries, voice models or licensed compositions were used.

| Path | Purpose |
|---|---|
| `public/assets/audio/orrel.wav` | Local 24 kHz mono 16-bit PCM atlas. 38 sounds in 151.7 seconds, 6.94 MiB. |
| `tools/audio/bake.py` | Deterministic offline generation with NumPy. |
| `src/audio/clips.js` | Generated clip starts and durations, in seconds. |
| `src/audio/mixer.js` | Camera-relative stereo projection, air absorption, convolution, gain control, recording tap and limiting. |
| `src/audio/score.js` | Original harmony, melodic sequence, story cues and nine finale strikes. |
| `src/audio/soundscape.js` | Ambience, movement, spatial events, material response and timing. |
| `src/audio/index.js` | User gesture, loading, saved levels and playback lifecycle. |

The browser prepares the local bank and a silent audio graph while the valley loads. Playback starts on the player’s first gesture. If the browser defers the audio device until that gesture, decoding begins at entry. At 48 kHz its floating-point samples occupy about 28 MiB. Clips share this buffer, including the separately phased wind channels. Tone and tempo variations come from tuned playback rates and original note sequences.

To regenerate the bank and matching cue map from the project directory, use a Python interpreter with NumPy. On the production Mac, Blender already provides one.

```sh
/Applications/Blender.app/Contents/Resources/5.2/python/bin/python3.13 tools/audio/bake.py
```

## Playback

Press **M** to mute or restore the mix. **Esc → Settings** contains independent volume, music and effects controls. The master and bus gains ramp gently. Pausing suspends the audio clock after a short fade. Lost browser focus follows the same pause logic. An unavailable audio API or broken bank leaves the game playable.

The camera determines the stereo direction of each point source. The dragon's moving head, wing phase, speed, bank and braking all influence sound. Full-stride animation controls footfalls on the terrace, in the gallery, on wet paving and underground. The arch, cascade plumes, pine stands, braziers and moving lift have individual cues. A stereo stone impulse response and a separate, muffled cliff reflection fade between settings. Use headphones to hear a source change side as the camera circles it.

The mix uses stereo amplitude panning and filtering. It does not simulate individual head-related transfer functions, acoustic wave propagation or geometry-based occlusion.


## Verification on the production Mac

```sh
node --test tools/audio/events.test.mjs
node tools/audio/qa.mjs --chrome
node tools/audio/integration.mjs 8749
```

The last command expects a local game server on the specified port. Both browser tests launch a separate, muted Chrome session. The isolated test reads only this project's local audio files. The integrated test opens the game with the inspection switch and exercises its normal interface. Running the isolated test with `--listen` writes a temporary, mono sample montage to `tools/audio/listen.wav` for review.

- **Ten logic checks passed.** They include atlas timing, silent fallback, the eight-note phrase, nine ending strikes, cue cancellation, gait, gliding, breath timing, puzzle pitch, clapper alignment on slow frames and a simulated hour of score scheduling.
- **The 100-second mix test passed** in Chrome 158.0.8127.108 using a 48 kHz stereo OfflineAudioContext. A scripted sequence exercised the same audio modules as the game, including transitions through flight, the lift, ritual and ending. Default volumes were 0.72 master, 0.76 music and 0.85 effects. Peak sample level was −6.49 dBFS. RMS was −23.67 dBFS. The maximum number of playing and scheduled voices was 48. Left and right position tests produced opposite 17.12 dB level differences.
- **The 44.1 kHz tests passed.** Music and effect buses muted independently. Skipping the finale cancelled the remaining tolls. An artificial overlap of 24 loud impacts reached −1.08 dBFS. No non-finite output samples or clipping were found.
- **The integrated game test passed** on the local production server. Enter enabled audio, M silenced and restored it, Escape suspended and resumed it, and a changed music volume persisted after reload. Walking and calling Sable generated sound. The browser loaded the bank successfully on both visits and reported no console errors. The game-only stereo output encoded to WebM/Opus in memory.
- **Playback review** covered selected excerpts of the simulated journey. The low-frequency reverb, claw and boot strikes, breath and water drops were revised after listening. No separate Safari or hardware-speaker listening test was performed.

For an optional local recording, wait for `audio.stats().ready` and take the audio track from `audio.stream()`. It carries the final stereo game mix, including mute and volume changes. It never requests microphone access. If the browser lacks a suitable media destination, the method returns null.
