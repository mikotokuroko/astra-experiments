# Sable and the last heir

Sable, the heir, their saddle, crest fittings, clothing, textures, deformation and performance were made for *The Ninth Bell*. The game builds both figures locally. No online model service or Blender installation is needed to play.

## Viewing the editable figures

Open [Sable.blend](../blender/scenes/Sable.blend) in Blender 5.2.3 or a compatible version. Press F12 for the lit inspection camera. The solid viewport uses vertex colour. For the detailed maps, use Material Preview or Rendered mode. Overlays are hidden by default. Turn them on and choose one of the two armatures in the Outliner to work in Pose Mode.

The 24-second study uses 24 fps. Scrub to these frames to compare poses.

| Frame | Action |
| ---: | --- |
| 0 | Sable watches the returning heir |
| 73–144 | Sable crouches and offers a forearm as a step |
| 144–288 | Launch, dive and first power stroke |
| 288–384 | Banking and gliding, with full extension near frame 354 |
| 384–489 | Flare, touchdown and folded wings |
| 489–576 | Dismount and rest |

The study holds the pair in a studio while the game carries them through the valley. The crest is whole throughout the study. In the game, the ninth piece appears at restoration. The two membranes use sampled shape keys in Blender. The browser solves their shape continuously and adds breath vapour, light transmission and responses to the approaching player.

## Source and production assets

| Files | Contents |
| --- | --- |
| [src/dragon](../src/dragon/) | Runtime sculpture, rig, animation, shading and attachments |
| [sable_surfaces.py](../blender/scripts/sable_surfaces.py) | Generates original tiled albedo, normal and roughness maps with Blender's Python and NumPy |
| [public/assets/textures](../public/assets/textures/) | Fifteen `sable-*.jpg` maps across scutes, patagium, guard plates, horn and hide. The `-n` and `-r` suffixes mark normal and roughness maps |
| [sable-sequence.mjs](../tools/sable-sequence.mjs) | Repeatable performance driven by the game's pose solver |
| [sable-export.mjs](../tools/sable-export.mjs) | Bakes bones, attachment transforms and membrane shape keys, and embeds the maps |
| [sable.glb](../blender/exports/sable.glb) | Standalone intermediate for editing |
| [sable_model.py](../blender/scripts/sable_model.py) | Imports and checks the sampled performance, builds the study lights, floor and camera, then packs the scene |
| [sable_verify.py](../blender/scripts/sable_verify.py) | Reopens the saved scene, verifies packed data and renders selected frames |

The shorter horn has a ragged break, a worn core and growth rings. A fine keratin pattern varies across individual scutes. Growth bands and fibres follow the horn and talon sweeps. Each frequency fades as its ridges become smaller than a screen pixel. The browser computes this detail in the skin shader. The studio retains the geometry, vertex colours and surface maps. A pair of shape keys on each upper lid carries the blink over the curved cornea.

There are 205 joints for Sable and 21 for the heir. Each wing has an upper arm, elbow and wrist chain plus five elongated digits. The downstroke travels from shoulder to fingertip. Banking, speed, load, flare, recovery and posture alter extension and camber. Sable's neck, jaw, eyes, lids, legs, tail and chest also move independently. The rider's pelvis follows the animated saddle anchor in world space, allowing either side of the animal to serve as the climbing side. Both hands close on the leather-wrapped bar after using Sable’s forearm as a step. The split riding skirts move with the thighs, the shoulder cape stays attached to the torso, and the lining and embroidery on the long mantle follow six moving joints. The separate ninth arc is hidden on the signet and embroidery until the name is restored.

The muzzle has separate overlapping scales on both sides of the lip line. The lower set follows the mandible, and a folded cheek covers the hinge. Each nostril sits in a recessed area of the skull surface. A denser grid near the opening keeps the edge of the nostril smooth at close range.

The geometry totals 273,921 triangles over 34 meshes before the separate breath effect. The live version uses one skin per character shared across surface batches. The large editing files are outside the web build. The textures and mesh source were created for this project and need no third-party model attribution.

## Rebuild and verification

Run the following in the project root after installing the locked Node dependencies. These commands replace the generated GLB and Blender study. Save any changes to the existing scene under another name first. The game takes its geometry from the JavaScript source, so editing the Blender study alone does not change the game.

```sh
node tools/sable-test.mjs
node tools/sable-export.mjs
BLENDER=/Applications/Blender.app/Contents/MacOS/Blender
"$BLENDER" --background --factory-startup --python-exit-code 1 --python blender/scripts/sable_model.py
"$BLENDER" --background --factory-startup --python-exit-code 1 --python blender/scripts/sable_verify.py -- 0 115 149 354
```

To rebuild the fifteen surface files as well, run the following **before** exporting the GLB.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python blender/scripts/sable_surfaces.py
```

On the final model the pose test passed 1,441 frames at 60 Hz, 289 membrane checks, 360 additional bank and dive poses and a mount from both sides at each pad orientation. The gliding span measured 21.92 m and the initial folded span measured 5.09 m. The saddle position and 2,946 contact checks against the handrail were accurate to within one micrometre in the sampled poses. The Node run averaged 0.65 ms over 1,380 timed character updates. This figure excludes rendering and other game systems. The Blender verification writes small inspection renders to `.cache/sable/`. The Blender study contains 12 timeline markers, 491 sampled animation channels in the source GLB and 266 sampled membrane poses per side. Both upper lids were checked open at frame 0 and closed at frame 85 after reopening the packed scene. The optional browser tools `sable-preview.mjs hero` and `sable-game.mjs` in `tools/` capture studio and in-world views for visual review. The game capture uses the project's local QA server and browser helper.

Run `node tools/scale-light.mjs` against the local build to compare a 181-position camera move across Sable’s cheek and nape with and without the growth lines. Each pair uses the same pose, light, map and camera. The test records luminance differences and sharp changes in a central 698 by 408 pixel crop inside `.cache/sable/light/`. The synchronous GPU readbacks make this unsuitable as a frame rate benchmark.

## Candidate evaluation

The following assets were evaluated for suitability. None supplied geometry, textures or animation to the delivered characters.

- [Animated Dragon Three Motion Loops by LasquetiSpice](https://sketchfab.com/3d-models/animated-dragon-three-motion-loops-eca98cf6cd084c1596cecf716e110c29) and [Dragon flying by NORBERTO-3D](https://sketchfab.com/3d-models/dragon-flying-78f809b98bbe426e94d4024dc894b206) were listed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The public Sketchfab metadata reported 19,544 and 7,452 faces respectively and one animation on each. I inspected the previews. Both download endpoints required authentication.
- [Ashwing Drake Lite by Literock Studios](https://literock-studios.itch.io/ashwing-drake-lite) was assessed from the published animation preview. Its proportions and expression did not fit Sable.
- I downloaded and rendered [Fire Dragon and Wyvern by Vinish.Dev](https://vinish.dev/free-3d-models/dragons), distributed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Their five clips and extended resting wings left the climb, wing folding and close facial performance unresolved.
- I downloaded the [Mint Black Dragon](https://mint.gg/free-3d-models/black-dragon) from its [CC0](https://creativecommons.org/publicdomain/zero/1.0/) collection. The mesh lacked a skeleton and animation.

## Limits

The game uses custom kinematic animation and cloth movement. Folded fingers, tack, coat edges and boots can intersect at extreme angles. Dragon ground strides are part of the scripted launch. There is no separate player-controlled dragon walking mode or fire attack. The studio bake is an editing aid and omits the full game environment and responsive camera.
