import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { readBands } from './terrain/walls.js'
import { buildEscarpments } from './terrain/stone.js'
import { readField, cascades } from './terrain/geography.js'
import { buildRanges } from './terrain/ranges.js'
import { rangeMotion } from './terrain/morph.js'
import { readCrests } from './terrain/crests.js'
import { landscapeMaterial, makeWeatherMap } from './terrain/surface.js'
import { buildFalls } from './terrain/falls.js'
import { groundCover } from './terrain/herbage.js'
import { resolveForest } from './terrain/canopy.js'
import { makeForest } from './terrain/forest.js'
import { makeLake } from './terrain/lake.js'

const path='/assets/textures/terrain/'
let terrainData, pending
export function preloadTerrain() {
  if(!pending)pending=Promise.all([fetch(path+'relief.bin').then(response=>{
    if(!response.ok)throw Error('Could not load Rookglass elevation ('+response.status+')')
    return response.arrayBuffer()
  }),new GLTFLoader().loadAsync('/assets/models/scans/crags.glb'),
  fetch(path+'ledges.bin')
    .then(response=>response.ok?response.arrayBuffer():null)
    .then(readBands).catch(()=>null),
  fetch(path+'crests.bin')
    .then(response=>response.ok?response.arrayBuffer():null)
    .then(bytes=>bytes&&readCrests(bytes)).catch(()=>null)
  ]).then(([bytes,gltf,bands,crests])=>{
    terrainData=readField(bytes)
    terrainData.scans=gltf.scene
    terrainData.bands=bands
    terrainData.crests=crests
  }).catch(error=>{
    pending=null
    throw error
  })
  return pending
}
export function createTerrain(ctx) {
  const data=ctx.survey??terrainData
  if(!data)throw Error('Await preloadTerrain() before building the Rookglass valley')
  const root=new THREE.Group()
  root.name='The Orrel valley'
  const atlas=new THREE.TextureLoader(ctx.loading).load(path+'catchment.png')
  atlas.flipY=false
  atlas.name='Catchment · slope, sunlight and occlusion'
  const gust=makeWeatherMap(ctx.loading)
  const faults=new THREE.TextureLoader(ctx.loading).load(path+'faults.png')
  faults.flipY=false;faults.wrapS=faults.wrapT=THREE.RepeatWrapping
  faults.name='Schist · fracture slopes, skylight and mineral seams'
  const updateFalls=buildFalls(root,gust)
  const springs=cascades.map(f=>new THREE.Vector3(f.x,f.height,f.z))
  const height=data.height
  const stones=buildEscarpments(ctx,data,root,atlas,gust,faults)
  const planted=resolveForest(data,stones.surface,stones.anchor)
  const motion=rangeMotion(planted)
  const land=landscapeMaterial(ctx,atlas,gust,faults,motion)
  const updateRanges=buildRanges(data.fields,land.material,root,data.crests,stones.seams,motion)
  const herbs=groundCover(ctx,root,height,atlas)
  const forest=makeForest(ctx,planted,root,atlas,motion)
  const lake=makeLake(ctx,planted,root,atlas,gust,forest.texture,stones.silhouette,stones.strand)
  // Render the heavy ground and forest shaders after opaque architecture.
  // The depth test can reject samples hidden behind the terrace and walls.
  root.traverse(o=>{
    if(o.isMesh&&!o.material.transparent&&o.renderOrder===0)o.renderOrder=12
  })
  const surface=planted.surface
  updateRanges({camera:ctx.camera,quality:ctx.quality})
  return {root,height,surface,springs,
    update(frame) {
      root.visible=frame.indoors<.995 || frame.indoors===undefined
      if(!root.visible)return
      land.update(frame)
      updateRanges(frame)
      forest.update(frame)
      herbs.update(frame)
      stones.update(frame)
      updateFalls(frame)
      lake.update(frame)
    },
    dispose(){
      stones.dispose?.()
      forest.dispose()
      herbs.dispose()
      lake.dispose()
      atlas.dispose()
      gust.dispose()
      faults.dispose()
      const materials=new Set()
      root.traverse(item=>{
        if(!item.isMesh&&!item.isPoints)return
        item.geometry.dispose()
        materials.add(item.material)
      })
      materials.forEach(m=>m.dispose())
    }
  }
}
