import * as THREE from 'three'
import { clamp, hash2, patch, smooth, oldRoad, cascades } from './geography.js'

const vertex=/* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
#include <fog_pars_vertex>
attribute vec4 anchor;
attribute vec4 form;
uniform sampler2D uLight;
uniform float uRadius;
uniform float uTime;
uniform float uGale;
varying vec2 vUV;
varying vec4 vField;
void main(){
  float h=position.y;
  float d=distance(cameraPosition,anchor.xyz);
  float growth=1.-smoothstep(uRadius*.66,uRadius,d);
  vec2 p=anchor.xz;
  float phase=form.x*6.283185;
  float gust=sin(dot(p,vec2(.18,.22))-uTime*2.71)+sin(p.y*.84+uTime*3.11+phase)*.28;
  mat2 spin=mat2(cos(phase),sin(phase),-sin(phase),cos(phase));
  vec2 q=spin*position.xz*anchor.w*(.91+.07*form.y);
  float bend=(.18+gust*.18)*h*h*anchor.w*(.67+.71*uGale);
  vec3 stem=vec3(q.x+1.1*bend,h*anchor.w-.104+dot(q,form.zw),q.y+.73*bend);
  vec3 point=anchor.xyz+growth*stem;
  vec4 mvPosition=viewMatrix*vec4(point,1.);
  gl_Position=projectionMatrix*mvPosition;
  float sun=texture2D(uLight,p/3072.+.5).b;
  vUV=vec2((floor(form.y)+uv.x)*.25,1.-uv.y);
  vField=vec4(h,sun,fract(form.y),floor(form.y));
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}
`
const fragment=/* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
#include <fog_pars_fragment>
uniform sampler2D uLeaves;
varying vec2 vUV;
varying vec4 vField;
void main(){
  #include <logdepthbuf_fragment>
  vec4 leaf=texture2D(uLeaves,vUV,-.37);
  if(leaf.a<.29)discard;
  float dry=clamp(.63*leaf.g+.42*vField.z,0.,1.);
  vec3 base=mix(vec3(.033,.059,.031),vec3(.086,.071,.035),dry);
  vec3 blade=mix(vec3(.121,.172,.071),vec3(.251,.194,.092),dry);
  vec3 colour=mix(base,blade,smoothstep(.17,.86,leaf.r));
  colour=mix(colour,vec3(.262,.202,.119),leaf.b*.72);
  colour*=(.30+.83*vField.x)*(.58+.58*vField.y)*(.85+.21*vField.z);
  gl_FragColor=vec4(colour,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`

// Ground cover is local to the camera. The integer seed grid is fixed in
// world space. A hidden fringe is reserved outside the fade radius to
// keep growth smooth when the active set changes.
const step=1.16
const capacity=11776
const cells=16
const tileWidth=cells*step
const recordSize=cells*cells*2*4
function plantTile(height,records) {
  const firstX=records.x*cells,firstZ=records.z*cells
  let n=0
  for(let i=firstX;i<firstX+cells;i++)
  for(let j=firstZ;j<firstZ+cells;j++){
    const seed=hash2(i,j),tone=hash2(i-17,j+433)
    const u=step*(i+2.33*seed-.61),v=step*(j+2.31*tone-.65)
    const h=height(u,v)
    if(h<-.16||h>427||Math.abs(u)<46&&Math.abs(v+738)<51)continue
    if(Math.abs(u)>244&&Math.abs(u)<697&&Math.abs(v-oldRoad(u))<3.47)continue
    if(cascades.some(f=>Math.abs(v-f.z)<.46*f.width&&Math.abs(u-f.x)<f.run))continue
    const dx=height(u+.5,v)-height(u-.5,v)
    const dz=height(u,v+.5)-height(u,v-.5)
    const slope=dx*dx+dz*dz
    if(slope>1.03)continue
    const damp=1.-smooth(1.7,7,h)
    const meadow=.54*patch(.067*u,.067*v)+.46*patch(.197*u,.197*v)
    const vigour=smooth(.36,.66,meadow+.13*damp)*(1.-smooth(.39,1.1,slope))
    if(hash2(j-159,i+71)>vigour*.96)continue
    const habit=hash2(j,i)
    const species=damp>.45&&habit<.81?2:habit>.824?3:meadow>.57?0:1
    const size=(species===2?.94:species===3?.72:.68)*(.38+.79*seed+.35*tone)*(.68+.55*vigour)
    const id=n*4
    records.roots[id]=u
    records.roots[id+1]=h-.04
    records.roots[id+2]=v
    records.roots[id+3]=size
    records.style[id]=seed
    records.style[id+1]=species+tone*.97
    records.style[id+2]=clamp(dx,-.68,.68)
    records.style[id+3]=clamp(dz,-.68,.68)
    n++
    if(damp>.31&&vigour>.5&&habit>.21) {
      const a=n*4
      const ox=(tone-.5)*1.08,oz=(habit-.5)*1.07
      records.roots[a]=u+ox
      records.roots[a+1]=height(u+ox,v+oz)-.04
      records.roots[a+2]=v+oz
      records.roots[a+3]=size*(.41+.55*habit)
      records.style[a]=tone
      records.style[a+1]=Math.floor(seed*2.)+seed*.97
      records.style[a+2]=clamp(dx,-.66,.66)
      records.style[a+3]=clamp(dz,-.66,.66)
      n++
    }
  }
  records.count=n
}

// Cache nearby 18.56 m plots. Only the leading edge of the cache needs
// new seeds during a low pass. Recycle the buffers of departed plots and
// bound the amount of terrain sampling a single frame can request.
function plantCache(height,records) {
  const cache=new Map(),pool=[],plots=[]
  let lastX=Infinity,lastZ=Infinity,lastRadius=0,next=0,dirty=true,total=0
  function plan(x,z,radius) {
    lastX=x
    lastZ=z
    lastRadius=radius
    const extent=radius+tileWidth*1.5
    for(const [key,p] of cache) {
      const d=(p.x+.5)*tileWidth-x,e=(p.z+.5)*tileWidth-z
      if(d*d+e*e>(extent+tileWidth)**2) {
        pool.push(p)
        cache.delete(key)
      }
    }
    plots.length=0
    for(let i=Math.floor((x-extent)/tileWidth);i<=(x+extent)/tileWidth;i++)
    for(let j=Math.floor((z-extent)/tileWidth);j<=(z+extent)/tileWidth;j++) {
      const d=((i+.5)*tileWidth-x)**2+((j+.5)*tileWidth-z)**2
      if(d>extent*extent)continue
      const key=i+8192*j
      let p=cache.get(key)
      if(!p){
        p=pool.pop()??{roots:new Float32Array(recordSize),style:new Float32Array(recordSize)}
        p.x=i
        p.z=j
        p.count=-1
        cache.set(key,p)
      }
      p.d=d
      plots.push(p)
    }
    plots.sort((a,b)=>a.d-b.d)
    next=0
    dirty=true
  }
  function update(x,z,radius,visible) {
    if(radius!==lastRadius||(x-lastX)**2+(z-lastZ)**2>81)plan(x,z,radius)
    let budget=visible?9:3
    while(next<plots.length&&budget>0) {
      const p=plots[next++]
      if(p.count>=0)continue
      plantTile(height,p)
      dirty=true
      budget--
    }
    if(!visible||!dirty)return -1
    total=0
    for(const p of plots){
      if(p.count<=0)continue
      const n=Math.min(capacity-total,p.count)
      records.roots.set(p.roots.subarray(0,n*4),total*4)
      records.style.set(p.style.subarray(0,n*4),total*4)
      total+=n
      if(total>=capacity)break
    }
    dirty=false
    return total
  }
  return update
}

export function groundCover(ctx,root,height,atlas) {
  const leaves=new THREE.TextureLoader(ctx.loading).load('/assets/textures/terrain/herbage.png')
  leaves.name='Fescue, sedge and fern'
  leaves.flipY=false
  const uniforms={
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    uLight:{value:atlas},uTime:{value:0},uRadius:{value:0},uGale:{value:.28},uLeaves:{value:leaves}
  }
  const mat=new THREE.ShaderMaterial({
    uniforms,vertexShader:vertex,fragmentShader:fragment,
    side:THREE.DoubleSide,fog:true,name:'Mountain understory'
  })
  const g=new THREE.InstancedBufferGeometry()
  const pos=[],uv=[],idx=[]
  for(let side=0;side<3;side++) {
    const a=side*Math.PI/3,x=Math.cos(a),z=Math.sin(a)
    for(const h of [-.125,1])for(const f of [-1,1]) {
      const s=f*(.42+.067*h)
      pos.push(x*s-z*h*.12,h,z*s+x*h*.12)
      uv.push(f<0?.006:.994,h<0?.006:.994)
    }
    const i=4*side
    idx.push(i,i+1,i+2,i+2,i+1,i+3)
  }
  const records={roots:new Float32Array(capacity*4),style:new Float32Array(capacity*4)}
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  g.setAttribute('anchor',new THREE.InstancedBufferAttribute(records.roots,4).setUsage(THREE.DynamicDrawUsage))
  g.setAttribute('form',new THREE.InstancedBufferAttribute(records.style,4).setUsage(THREE.DynamicDrawUsage))
  const mesh=new THREE.Mesh(g,mat)
  mesh.name='The mountain undergrowth'
  mesh.matrixAutoUpdate=false
  mesh.frustumCulled=false
  mesh.visible=false
  root.add(mesh)
  const refresh=plantCache(height,records)
  g.instanceCount=0
  return {
    update(frame) {
      const cam=frame.camera.position
      const high=frame.quality==='high',radius=high?82:55
      uniforms.uTime.value=frame.time
      uniforms.uGale.value=frame.weather??.28
      const y=height(cam.x,cam.z)
      const distance=cam.y-y
      if(distance>radius+149||cam.y>552) {
        mesh.visible=false
        return
      }
      const visible=distance<radius+58&&cam.y<490
      uniforms.uRadius.value=radius
      const count=refresh(cam.x,cam.z,radius,visible)
      if(count>=0)g.instanceCount=count
      mesh.visible=visible&&g.instanceCount>0
      if(count<=0)return
      g.setDrawRange(0,high?18:12)
      for(const attribute of [g.attributes.anchor,g.attributes.form]) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0,count*4)
        attribute.needsUpdate=true
      }
    },
    dispose(){leaves.dispose()}
  }
}
