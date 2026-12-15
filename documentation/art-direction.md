# Looking across the Orrel valley

The benchmark was the [public flight experience](https://changfeng-guizang.op7418.chatgpt.site/). I observed its title and playable view in an isolated browser, then watched the camera settle, turn and descend under input. An offset subject, a gradual pullback as speed builds and readable layers of distant relief gave the flight room to breathe. Those are observations of the visible presentation. The production uses no source, meshes, imagery, music, motion files or text from that experience. No REA or Blender MCP connector was available. Blender work ran in separate background sessions.

## A return to a house

The first image during graphics preparation is a still life of the register on which the story turns. The raised leaves are laid into the leather. At the head of the circle there is bare metal between the garnets. This is a separate Blender render. All title, opening, flight and exploration views that follow are drawn live. The [Blender script](../blender/scripts/binding.py) accepts a short proof or a full render.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python blender/scripts/binding.py -- proof
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python blender/scripts/binding.py -- finish
```

The first camera moves from cold air toward an inhabited building. The western bell tower is the tallest vertical, with the house seal repeated on its face. Rookglass has occupied windows and smoke. The priory is pale, cut open and quiet. The journey begins on the weather side of the arch. A shift in the heir’s perspective from Sable’s eye to a saddle to the whole valley establishes scale without an explanatory panel.

The dynasty once spoke through bells. The family seal is a small physical rule a player learns by seeing the same missing section on a cloak, a dial, a door and a crown. One person restores a name, an instrument answers it and a second creature makes a choice. The two arrivals are deliberately different. An inherited dragon waits. A freed dragon has to come back from over the water.

## Material and camera choices

- Limestone, damp slate, old bronze and waxed leather share cool skylight. Warm light comes from practical lamps, windows and a break in the cloud.
- Sable’s damaged horn and irregular scales should survive a view at the eye as well as the flight silhouette. The camera crosses the offered forelimb as the rider steps up. A delayed wing fold leaves that motion readable.
- The camera follows the rider’s direction while keeping the horizon steadier than the dragon’s bank. The ordinary chase, near, far and side views share the same physical position and flight controller. Motion reduction damps roll, bob and speed-related lens changes.
- The game uses a single scene. The surface, lift and crypt share world coordinates. Underground lights use a baked local lighting volume and moving practicals. The airborne volume uses two flight layers beneath a higher ceiling of cloud and a tileable 3D density field. The renderer samples it at reduced resolution, then reconstructs it against the actual scene depth.
- ACES and AgX were compared on the same live title view. ACES retained more separation between the bell tower, roof slate and cloudy background. The linear scene stays in a floating-point render target until the final pass on supported hardware.
- All captures for the release must come from the running build. The settings and input test uses a stepped clock. Frame-rate measurements use the real display clock with no screenshot recording in the sample window.

