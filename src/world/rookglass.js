import * as THREE from 'three'
import { courtyardRain } from './rookglass/rain.js'
import { ageSurfaces } from './rookglass/patina.js'
import { distanceModel } from './rookglass/distance.js'
import { Mason } from './rookglass/masonry.js'
import { estate } from './rookglass/estate.js'
import { winterGarden } from './rookglass/garden.js'
import { marches } from './rookglass/marches.js'
import { terrace } from './rookglass/terrace.js'
import { hall } from './rookglass/hall.js'
import { castleMaterials } from './rookglass/textiles.js'
import { castleEffects, furnishings } from './rookglass/effects.js'

const baseY=220,baseZ=620
const worldBox=([a,b,c,d])=>[a,b,c+baseZ,d+baseZ]

export function createCastle(ctx) {
  const root=new THREE.Group()
  root.name='Rookglass'
  root.userData.waterReflection=true
  root.position.set(0,baseY,baseZ)
  const materials=castleMaterials(ctx)
  const b=new Mason(root,materials,82159)
  b.preserveSections=!!ctx.source
  const props={
    flags:[],bells:[],ferns:[],smoke:[],lamps:[],solids:[],air:[],candles:[],books:[],flames:[],
    ground:(x,z)=>(ctx.terrain?.height(x,z+baseZ)??185)-baseY
  }
  estate(b,props)
  marches(b,props)
  terrace(b,props)
  hall(b,props)
  winterGarden(b,props)
  b.flush()
  if(ctx.source)Object.assign(ctx.source,{lamps:props.lamps,scans:[]})
  const visibility=distanceModel(root)
  const rain=courtyardRain(ctx,root,materials.window.map)
  const age=ageSurfaces(materials,rain,ctx.passes?.domeMat?.uniforms.horizon)
  const interior=furnishings(ctx,root,props,age)
  const effects=castleEffects(ctx,root,props,materials)
  // The restored portrait and register come into view through the door
  // before the dragon lands. Prepare both sets while the hall is covered.
  function prepareGallery(){
    for(const key of ['unsigned','register','oath','letter','portraitA','portraitB']){
      const material=materials[key]
      for(const map of material.userData.versions??[material.map])ctx.renderer.initTexture(map)
    }
  }
  const cameraLocal=new THREE.Vector3()
  const update=frame=>{
    const camera=frame.camera||ctx.camera
    cameraLocal.copy(camera.position).sub(root.position)
    visibility(cameraLocal,frame,interior,camera)
    age.update(frame,effects(frame))
    rain?.update(frame)
  }
  const bounds=[[-23,23,595,643.85],[-3.83,3.83,642,648],[-10.88,10.88,646.76,674.6]]
  const air=props.air.map(([a,b,c,d,e,f])=>[a,b,c+baseZ,d+baseZ,e+baseY,f+baseY])
  function dispose(){
    rain?.dispose()
    age.dispose()
    // Alternate narratives and the custom smoke sampler aren't reachable
    // by the scene's ordinary material-texture traversal.
    root.traverse(o=>{
      if(o.isInstancedMesh)o.dispose()
      const m=o.material
      if(!m)return
      m.userData.cloud?.dispose()
      for(const t of m.userData.versions||[])if(t!==m.map)t?.dispose()
    })
  }
  return {
    root,update,bounds,air,dispose,prepareGallery,solids:props.solids.map(worldBox),
    points:{portrait:[-4.79,222.61,674.16],letter:[-10,221,623],register:[0,221.16,667],crown:[35,351.11,673]}
  }
}
