import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {TAU,sin,cos,clamp,mix,smooth,randomSource} from '../core/math.js'

// The Blender scene and the on-screen mechanism use the same pivot centres.
// Each ring stays physical while the investigator steps toward or away from it.
export function createRegister(ctx,location){
  const base=location.points.seal
  const root=new T.Group()
  root.name='Vesper’s register';root.position.fromArray(base)
  const backing=new T.Group();root.add(backing)
  const dials=[],lamps=[],accents=[]
  const keyLight=new T.PointLight(0xffcd82,0,4.65,1.8)
  keyLight.position.set(-.9,1.21,1.41)
  root.add(keyLight)
  const socket=new T.PointLight(0xfbb75b,0,2.9,1.5)
  socket.position.set(0,.15,.72);root.add(socket)
  let seal
  const range=new T.Vector3()
  const gold=new T.Color(0xffb442),clear=new T.Color(0x000000)
  new GLTFLoader(ctx.loading).load('/assets/models/register.glb',({scene})=>{
    backing.add(scene)
    const wear=ctx.materials.brass
    scene.traverse(o=>{
      if(!o.isMesh)return
      const m=o.material=o.material.clone()
      if(['Bronze','Ormolu','Graphite','Malachite'].includes(m.name)){
        m.normalMap=wear.normalMap;m.normalScale.setScalar(m.name==='Ormolu'?.36:.66)
        m.roughnessMap=wear.roughnessMap;m.roughness=Math.min(.89,m.roughness+.27)
        m.envMapIntensity=1.55
      }
      o.castShadow=false;o.receiveShadow=true
    })
    for(let i=0;i<3;i++){
      const dial=scene.getObjectByName('Dial_'+i)
      dials.push(dial)
      const lit=[],raised=[]
      dial.traverse(o=>{
        if(!o.isMesh)return
        if(['Mother_of_pearl','Aureole'].includes(o.material.name))lit.push(o.material)
        else if(['Ormolu','Malachite','Bronze'].includes(o.material.name))raised.push(o.material)
      })
      lamps.push(lit);accents.push(raised)
    }
    seal=scene.getObjectByName('Signet')
  })
  const ray=new T.Raycaster(),pos=new T.Vector2()
  function pick(x,y){
    // The circular face is nearly axial, but casting against the decorated
    // surfaces lets the player start a turn from a jewel as well as a rim.
    pos.set(x/innerWidth*2-1,1-y/innerHeight*2)
    ray.setFromCamera(pos,ctx.camera)
    const hits=ray.intersectObject(backing,true)
    const hit=hits[0]
    if(!hit)return null
    const p=backing.worldToLocal(hit.point)
    return [Math.hypot(p.x,p.y),Math.atan2(-p.y,p.x)]
  }
  const count=136
  const geo=new T.BufferGeometry(),cloud=new Float32Array(count*3),random=randomSource(9294)
  const specs=Array.from({length:count},()=>[random(),random(),random(),random()])
  geo.setAttribute('position',new T.BufferAttribute(cloud,3).setUsage(T.DynamicDrawUsage))
  const motes=new T.Points(geo,new T.PointsMaterial({color:0xffce70,transparent:true,opacity:0,depthWrite:false,blending:T.AdditiveBlending,size:.019}))
  motes.frustumCulled=false;root.add(motes)
  function update(f){
    // The gate shares the crypt's visibility. Showing only its two small
    // lights through the closed lift doors forces an extra lighting variant
    // on every lit material. Fade their output as the brasswork rises,
    // then leave them dark until the entire room is out of view.
    root.visible=location.root.visible
    if(!root.visible||!seal)return
    if(f.gateOpen>=1){
      backing.visible=motes.visible=false
      keyLight.intensity=socket.intensity=0
      return
    }
    const time=f.time,inserting=f.ringDepth
    const active=f.mode==='puzzle', tests=f.mode==='opening'
    const surge=tests?sin(Math.PI*f.transition):0
    const distance=range.copy(ctx.camera.position).sub(root.position).length()
    backing.position.y=7.5*f.gateOpen
    backing.visible=distance<58
    keyLight.position.y=1.21+backing.position.y
    socket.position.y=.15+backing.position.y
    keyLight.intensity=(1-smooth(.55,.94,f.gateOpen))*(1-smooth(4,15,distance))*(2.84+(active?1.37:0)+.095*sin(14.27*time))
    socket.intensity=(.65*inserting+3.24*surge)*(1-f.gateOpen)
    seal.visible=inserting>.003
    seal.rotation.z=-(1-inserting)*1.72
    seal.rotation.x=(1-inserting)*.67
    seal.position.set(.34*(1-inserting),-(1-inserting)*.72,(1-inserting)*.83)
    for(let i=0;i<3;i++){
      const dial=dials[i],selected=active&&f.selected===i
      dial.rotation.z=-f.rings[i]*TAU/9
      const aligned=f.ringTarget[i]===0
      const brightness=inserting*(aligned?.52:.15)+surge*1.5
      for(const m of lamps[i])m.emissive.copy(gold).multiplyScalar(brightness)
      for(const m of accents[i])m.emissive.copy(selected?gold:clear).multiplyScalar(.077+.025*sin(time*2.6))
      dial.position.z=selected?.014:0
    }
    motes.visible=surge>.001
    if(motes.visible){
      const progress=f.transition
      for(let i=0;i<count;i++){
        const [a,b,c,d]=specs[i],phi=a*TAU+progress*2.6
        const r=.15+b*1.14+progress*c*.47
        cloud[i*3]=cos(phi)*r
        cloud[i*3+1]=sin(phi)*r+progress*progress*(1.24+d*3.4)
        cloud[i*3+2]=.28+progress*c*1.23
      }
      motes.material.opacity=surge*.9;geo.attributes.position.needsUpdate=true
    }
  }
  return {root,update,pick}
}
