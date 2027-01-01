<img align="right" src="public/crest.svg" alt="" width="66" height="66">

# The Ninth Bell

Eight bells hang above Rookglass. The ninth has been missing for centuries. Return as the last heir of House Orrel, take the saddle of an old mountain dragon and follow the river to the Drowned Priory.

**A single-player game for a desktop browser.** The finished build, sound, fonts and scenery live in this folder. The local game works offline.

## Play online

[Play The Ninth Bell](https://the-ninth-bell.rookglass.chatgpt.site/) and choose **Enter** to start. Anyone with the link can play. Use a desktop browser with WebGL 2, a keyboard and a mouse or trackpad. The hosted game and the Mac launcher keep separate saves, even in the same browser.

## Play on this Mac

1. In Finder, double-click **Play The Ninth Bell.command**. Leave its Terminal window open.
2. The launcher opens [the valley](http://127.0.0.1:8749/) in your default browser. For the widest view, expand the browser window. Allow the first load to finish and select **Enter** to start the story and sound.
3. From the first playable view, hold **W** to approach Sable. Press **E** when the prompt appears. Once seated, press **Space**. The first dive is part of the launch.
4. Steer with the mouse or keys, or press **G** once the wings catch the air. Follow the river through the large central arch. When **Land at The Drowned Priory** appears, press **F**, wait for Sable to settle, then press **E** to dismount.

Press **R** for a bearing, **H** for controls and **Esc** to pause. The [controls and travel guide](CONTROLS.md) includes a separate puzzle hint and directions for the optional flooded chapel. [Browse the gameplay frames](documentation/screenshots/) or open the [gallery](documentation/screenshots/index.html) locally. The gallery contains story spoilers. Its optional movie link works on the original Mac, where the recording is kept separately.

![The flight from Rookglass towards the bridge](documentation/screenshots/41-river.jpg)

## If the browser does not open

Open Terminal in the project folder, run the following command and visit [127.0.0.1 on port 8749](http://127.0.0.1:8749/).

```sh
python3 -B tools/serve.py
```

The launcher serves only `dist/` on the local loopback address. Opening `index.html` directly skips the server and prevents the asset requests from working. A second launch at the same address reuses the server. Press **Control-C** in its Terminal window when you finish playing.

Use a current desktop browser with hardware-accelerated WebGL 2 and a keyboard. Chrome is the most extensively tested browser. A trackpad works with the default click-and-drag controls. Leave **Automatic** on for the first flight. For the steadiest motion, try **Settings → Graphics → Balanced**. In the [local Chrome measurements](TESTS.md#measured-performance), Balanced averaged 54 to 60 FPS across 13 short views. High gives a sharper picture and can run slower above the ridges. On this Mac the first Safari launch took about two minutes to prepare the graphics. The next load took about twelve seconds. If the crest is visible and the progress bar is moving, leave the tab in front. For the fastest tested start, open [the same local address](http://127.0.0.1:8749/) in Chrome while the launcher is running. Saves are separate in each browser.

## Progress and recovery

The game saves story milestones, your last safe location, examined records, ring positions, visits and preferences in the current browser profile. Always return to the same browser and address. Private windows and disabled site storage can prevent progress from surviving a restart. After an interrupted flight, **Continue** starts on safe ground.

- **Esc → Return to last safe place** recovers a difficult approach or a lost position.
- **Esc → Replay introduction** revisits the opening and returns you to your current checkpoint.
- **Esc → Begin again** asks for confirmation before replacing the story. It keeps your settings.
- After the final scene, you can take off again and revisit both ends of the valley.

## Project files

| Path | Contents |
| --- | --- |
| [Controls](CONTROLS.md) · [Test report](TESTS.md) · [Status](STATUS.md) | Instructions, measured performance, verification and limits |
| [Asset register](ASSETS.md) | Credits, sources, permitted uses and processing |
| [Production notes](documentation/art-direction.md) · [Engine guide](documentation/CONTRACT.md) | Visual decisions, simulation and renderer |
| [Sable](documentation/sable.md) · [Rookglass](documentation/rookglass.md) · [Priory](documentation/priory.md) | Character, architecture and staging |
| [Valley](documentation/terrain.md) · [Materials](documentation/assets.md) · [Sound](documentation/audio.md) | Local asset creation and evaluation |
| [Blender scenes](blender/scenes/) · [Scripts](blender/scripts/) | Editable art, construction and verification scripts |
| [Source](src/) · [Runtime resources](public/assets/) | Game, shader programs, textures, models and sound |
| [Production build](dist/) | Ready to serve without a development install |

## Rebuild from source

The included build needs Python 3 and a browser. To work on the source, use Node.js 24 and npm in this directory. Initial package installation requires a network connection or a populated npm cache.

```sh
npm ci
npm test
npm run build
npm start
```

Use `npm run dev` for live edits. Its Vite address has a separate save. The local launcher always reads the last production build. Blender 5.2 was used for the editable scenes. It is optional for normal development and play. Changes to the editable studies only appear in the browser after updating the corresponding runtime assets or procedural source.

Keep this folder private. All essential content is local, including the scanned surfaces and props credited in [ASSETS.md](ASSETS.md).

