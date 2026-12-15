import * as THREE from 'three'
import { elevation } from './morph.js'
import { randomSource, patch, smooth } from './geography.js'

// A single instanced material covers the trunk, live branches and distant
// crown. The atlas is linear data. The lake shares its upper silhouettes.
const vertex=/* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
#include <fog_pars_vertex>
${elevation}
attribute vec4 seed;
attribute vec3 habit;
attribute float kind;
attribute vec2 twig;
uniform sampler2D uAtlas;
uniform float uTime;
uniform float uRadius;
varying vec2 vUV;
varying vec4 vBotany;
varying vec4 vLight;
varying vec3 vCrown;
void main() {
  vec3 basePoint=seed.xyz;
  basePoint.y+=changeInLevel(basePoint);
  vec3 toEye=cameraPosition-basePoint;
  float d=max(.01,length(toEye));
  float species=floor(habit.x*6.);
  float deciduous=step(3.5,species);
  // Broad, open crowns reveal their depth from farther away. Match the
  // cache below so a few large birches can retain their branching shape.
  float radius=uRadius*(1.+.3*deciduous);
  float blend=smoothstep(radius-36.,radius-3.,d);
  float margin=1.-smoothstep(1360.,1535.,max(abs(seed.x),abs(seed.z)));
  float coverage=clamp((kind<-.5?blend:1.-blend)*1.48,0.,1.)*step(habit.y,margin);
  if(kind< -1.5)coverage*=1.-smoothstep(520.,680.,d);
  if(coverage<.001){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  vec2 view=normalize(toEye.xz+vec2(.001));
  vec2 right=vec2(view.y,-view.x);
  float height=seed.w;
  float bare=step(2.5,species)-deciduous;
  float yaw=habit.z*6.283185;
  float turn=yaw;
  vec2 arm=position.xz;
  float width=(1.09+.23*habit.z+.174*habit.y)*(1.+.112*deciduous);
  float h=position.y;
  float pivot=h;
  float taper=1.;
  vec3 light=normalize(vec3(-.55,.48,-.68));
  if(kind>.5) {
    // Vary the growth of whole shoots, rather than warping the individual
    // corners of a leaf. Attach the heel to the bending trunk at its height.
    float curl=sin(twig.y+turn*1.61);
    float shape=sin(twig.y*3.06+turn);
    turn+=curl*.25;
    pivot=twig.x;
    if(deciduous>.5){
      // The birches fork above a clear trunk. A rising limb, a lateral
      // fork and a hanging leaf cluster share each attachment point.
      float level=(twig.x-.18)*1.25;
      pivot=.268+.538*level+.038*shape;
      turn+=twig.y;
      float reach=(.042+.112*sin(3.14159*level))*(.96+.229*curl);
      float rise=.099+.037*shape+.035*level;
      float breadth=.071+.021*curl+.013*shape;
      float t=(uv.y-.007)/.985;
      float side=(fract(uv.x)-.5)/.492;
      vec3 stem=vec3(reach,rise,0.);
      vec3 base=vec3(0.);
      float angle=.39+1.27*curl;
      if(kind>2.5){
        base=.81*stem;
        stem=vec3(.033+.02*shape,-.087-.024*curl,.032*shape);
        angle=.68+1.79*shape;
        breadth*=.75;
      }else if(kind>1.5){
        base=.41*stem;
        stem=vec3(.53*reach,.045+.049*curl,shape<0.?-.095:.095);
        angle=.96*shape;
        breadth*=.84;
      }
      // Keep both leaf axes perpendicular to the branch. Projecting onto
      // the trunk plane instead would stretch an ascending shoot into a line.
      vec3 axis=normalize(vec3(-stem.y,stem.x,0.));
      vec3 leaf=axis*sin(angle)+cross(normalize(stem),axis)*cos(angle);
      vec3 shoot=base+stem*t+leaf*(side*breadth);
      arm=shoot.xz;
      h=pivot+shoot.y;
    }else{
      // Short, narrow skirts on the exposed trees and wider, lower
      // branches in sheltered stands. Dead limbs break short of the tips.
      float skirt=.058*(min(species,2.)-1.)+.061*(habit.y-.5);
      pivot=twig.x+skirt*(1.-twig.x);
      taper=(.94+.153*shape+.074*curl)*(1.-1.18*skirt-.22*bare);
      float tip=smoothstep(.73,.96,pivot);
      float pitch=(kind<1.5?.54:kind<2.5?.053:-.18)*tip;
      h=pivot+(h-twig.x)*(1.+.29*tip);
      h+=length(arm)*(.172*curl+.089*shape+.39*bare+pitch);
      if(bare>.5&&(kind>1.5||shape<-.52)){
        arm=vec2(0.);
        h=pivot;
      }
    }
    h+=.011*length(arm)*sin(twig.y+uTime*3.18+seed.x*.26);
    float tile=species>2.5?species:mod(species+floor(uv.x),3.);
    vUV=vec2((tile+fract(uv.x)*(1.-.5*bare))/6.,1.-uv.y*.2916667);
  } else if(kind>-.5){
    // A bark strip occupies the unused half of the dead limb cell.
    vUV=vec2((3.+(208.+160.*uv.x)/384.)/6.,(1106.+412.*uv.y)/1536.);
    h*=1.-.083*deciduous;
    pivot=h;
    taper=(1.-.15*deciduous)/width;
  }
  mat2 orient=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
  vec2 radial=orient*arm*taper;
  float exposure;
  float edge;
  if(kind<-.5) {
    // Keep both planes fixed when flying by. At long range the first turns
    // toward the eye as the other dissolves into the atmospheric haze.
    if(kind> -1.5) {
      vec2 along=orient[0];
      vec2 facing=dot(right,along)<0.?-right:right;
      radial=mix(radial,facing*position.x,smoothstep(450.,684.,d));
    }
    // A nearly edge-on profile can otherwise reduce to a dark seam at
    // the centre of its partner. The second profile faces the eye there.
    coverage*=smoothstep(.035,.217,abs(dot(right,radial))/.185);
    radial*=1.-.29*deciduous*smoothstep(.72,.991,h);
    edge=dot(right,radial)/.185;
    exposure=dot(view,light.xz);
    radial-=view*h*.22*smoothstep(.61,.99,abs(toEye.y/d));
    float tile=species;
    if(kind< -1.5&&species<2.5)tile=mod(tile+1.,3.);
    if(kind< -1.5&&deciduous>.5)tile=species>4.5?4.:5.;
    vUV=vec2((tile+uv.x)/6.,(1.-uv.y)*.7083333);
  } else {
    edge=kind<.5?.51:clamp(length(radial)/max(.021,.19-.168*pivot),0.,1.);
    exposure=dot(normalize(radial+.00002),light.xz);
  }
  vec2 wind=vec2(.81,.6)*sin(uTime*1.36+seed.x*.18+seed.z*.12);
  float phase=habit.z*7.54+uTime*2.66;
  vec2 lean=(.022*habit.y+.006)*vec2(.8,-.6);
  vec2 bend=pivot*pivot*(lean+.0074*wind);
  bend+=.028*sin(phase+pivot*5.)*radial;
  bend+=vec2(.004,.0021)*sin(9.*pivot+yaw)*pivot;
  vec3 p=basePoint+vec3(radial.x*width+bend.x,h,radial.y*width+bend.y)*height;
  vec4 ambient=texture2D(uAtlas,(seed.xz+height*light.xz*.27)/3072.+.5);
  float sun=ambient.b;
  float transmission=pow(max(0.,-dot(toEye/d,light)),3.);
  vLight=vec4(exposure,sun,h,species);
  vCrown=vec3(edge,dot(right,light.xz),transmission);
  vBotany=vec4(kind,coverage,habit.y,habit.z);
  vec4 mvPosition=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*mvPosition;
  #include <logdepthbuf_vertex>
  #include <fog_vertex>
}
`

const fragment=/* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
#include <fog_pars_fragment>
uniform sampler2D uNeedle;
varying vec2 vUV;
varying vec4 vBotany;
varying vec4 vLight;
varying vec3 vCrown;
void main() {
  #include <logdepthbuf_fragment>
  vec4 leaf=texture2D(uNeedle,vUV,-.49);
  bool distant=vBotany.x<-.5;
  float threshold=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005838))));
  if(distant)threshold=1.-threshold;
  float weight=vBotany.y;
  if(vBotany.x>.5){
    // Fade grazing leaf planes before their projected twigs collapse into
    // thin streaks. The facing sprays on the same limb retain their detail.
    vec2 dx=dFdx(vUV),dy=dFdy(vUV);
    float area=abs(dx.x*dy.y-dx.y*dy.x);
    float slope=area/max(1.e-10,dot(dx,dx)+dot(dy,dy));
    weight*=smoothstep(.021,.113,slope);
  }
  if(weight<=threshold||leaf.a<.174)discard;
  float cut=distant?.174:.287;
  if(smoothstep(cut,cut+.261,leaf.a)<threshold)discard;
  float h=clamp(vLight.z,0.,1.);
  float deciduous=step(3.5,vLight.w);
  float age=vBotany.z;
  float sun=vLight.y;
  float open=vCrown.x;
  float lit=vLight.x;
  if(distant) {
    // A rounded lighting lobe carries the shape of each crown down to its
    // distant silhouette. Opposite sides retain a shared twilight colour.
    float spread=mix(max(.142,1.-h),.726,deciduous);
    float across=clamp(open/spread,-1.,1.);
    open=.43+.52*abs(across);
    lit=lit*sqrt(max(0.,1.-across*across))+across*vCrown.y;
  }
  float direct=sun*smoothstep(-.28,.91,lit+.194*h);
  float rim=vCrown.z*sun;
  float gradient=(.42+.68*h)*(.78+.39*vBotany.w);
  vec3 c;
  if(abs(vBotany.x)<.1) {
    float flake=smoothstep(.48,.77,leaf.g);
    vec3 bark=mix(vec3(.099,.065,.043),vec3(.107,.107,.074),flake);
    if(abs(vLight.w-3.)<.1)bark=vec3(.138,.122,.094);
    vec3 paper=mix(vec3(.302,.28,.243),vec3(.044,.034,.03),smoothstep(.68,.89,leaf.b));
    c=mix(bark,paper,deciduous)*(.18+.43*leaf.r+leaf.r*leaf.r);
    c*=vec3(.49,.54,.66)+vec3(1.27,1.02,.72)*direct;
  } else {
    float cycle=clamp(.17+.64*age+.46*(leaf.g-.5),0.,1.);
    float gold=smoothstep(.38,.87,cycle+vBotany.w*.22);
    vec3 pine=mix(vec3(.029,.067,.061),vec3(.081,.096,.047),cycle);
    vec3 birch=mix(vec3(.071,.1,.039),vec3(.137,.077,.031),gold);
    vec3 pigment=mix(pine,birch,deciduous);
    float local=smoothstep(.157,.761,max(leaf.r,.29*(1.-leaf.a)));
    vec3 diffuse=vec3(.72,.79,.94)*(.46+.44*open+.18*sun);
    vec3 sunlight=vec3(1.42,1.14,.78)*direct*(.39+.81*open);
    c=pigment*(diffuse+sunlight)*(.39+1.34*local);
    c+=vec3(.107,.071,.032)*rim*(.29+open)*local*local;
    vec3 wood=mix(vec3(.062,.045,.035),vec3(.173,.156,.129),deciduous);
    c=mix(c,wood*(.47+.97*direct)*(.46+.95*leaf.r),leaf.b);
  }
  gl_FragColor=vec4(c*gradient,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`

function profile(detailed) {
  const positions=[],uvs=[],kinds=[],twigs=[],indices=[]
  const random=randomSource(3963)
  function put(x,y,z,u,v,k,root=0,phase=0) {
    positions.push(x,y,z)
    uvs.push(u,v)
    kinds.push(k)
    twigs.push(root,phase)
  }
  function rect(i=kinds.length-4,pitch=2) {
    indices.push(i,i+1,i+pitch,i+pitch,i+1,i+pitch+1)
  }
  if(!detailed) {
    for(let layer=0;layer<2;layer++){
      const r=.185
      for(const h of [-.051,1])for(const s of [-1,1]) {
        put(layer===0?s*r:0,h,layer===1?s*r:0,s<0?.006:.994,h<0?.006:.994,-1-layer)
      }
      rect()
    }
  } else {
    // A flared root, a tapering bole and a pliable leader. The three upper
    // bark strips meet at identical rows of the seamless bark atlas.
    const rings=[[-.068,.017],[.046,.0111],[.287,.0089],[.563,.0061],[.814,.0036],[.987,.00063]]
    for(let row=0;row<rings.length-1;row++){
      const first=kinds.length
      for(const j of [0,1])for(let i=0;i<=8;i++){
        const [h,r]=rings[row+j],a=i*Math.PI/4
        const radius=r*(1.+.054*Math.sin(3*a+row+j))
        put(radius*Math.cos(a),h,radius*Math.sin(a),i/8,j,0)
      }
      for(let i=0;i<8;i++)rect(first+i,9)
    }
    // Paired sprays grow around an irregular spiral. A drooping frond and
    // its nearly upright companion keep the bough opaque from every angle.
    const count=69
    for(let b=0;b<count;b++) {
      const root=.183+.796*(1-Math.pow(1-(b+random()*.61)/count,1.17))
      const angle=b*2.39996323+.49*random()
      const phase=random()*92
      const length=(.213-.19*root)*(.69+.47*random())
      const bend=length*(.52+.32*random()-.66*root)
      const width=length*(.397+.217*random())
      const dx=Math.cos(angle),dz=Math.sin(angle)
      const curl=length*(random()-.5)*.173
      const start=kinds.length
      for(const t of [0,1])for(const side of [-1,0,1]){
        const r=length*t
        const s=width*side+t*curl
        const h=root-bend*t-(.44-.1*side)*Math.abs(s)
        put(r*dx-s*dz,h,r*dz+s*dx,b%3+.5+.492*side,.007+.985*t,1,root,phase)
      }
      rect(start,3);rect(start+1,3)
      const slant=(random()-.5)*1.28
      for(const t of [0,1])for(const side of [-1,1]){
        const r=length*t
        const s=width*side*slant+t*curl
        const h=root-bend*t-width*(.286+side*.83)
        put(r*dx-s*dz,h,r*dz+s*dx,(b+1)%3+.5+.492*side,.007+.985*t,2,root,phase)
      }
      rect()
      if(b%2===0){
        const v=length*(.45+random()*.21)
        const offset=width*(random()-.5)
        for(const t of [0,1])for(const side of [-1,1]){
          const r=v*(.83+.36*t)
          const s=offset+width*.71*side
          const h=root-bend*v/length-width*(t*1.51-.38)
          put(r*dx-s*dz,h,r*dz+s*dx,(b+2)%3+.5+.492*side,.007+.985*t,3,root,phase)
        }
        rect()
      }
    }
  }
  return {
    position:new THREE.Float32BufferAttribute(positions,3),
    uv:new THREE.Float32BufferAttribute(uvs,2),
    kind:new THREE.Float32BufferAttribute(kinds,1),
    twig:new THREE.Float32BufferAttribute(twigs,2),
    index:new THREE.Uint16BufferAttribute(indices,1)
  }
}

function copse(model,seeds,habits,material,box) {
  const g=new THREE.InstancedBufferGeometry()
  g.setIndex(model.index)
  g.setAttribute('position',model.position)
  g.setAttribute('uv',model.uv)
  g.setAttribute('kind',model.kind)
  g.setAttribute('twig',model.twig)
  g.setAttribute('seed',new THREE.InstancedBufferAttribute(seeds,4))
  g.setAttribute('habit',new THREE.InstancedBufferAttribute(habits,3))
  g.instanceCount=seeds.length/4
  if(box)g.boundingSphere=box.getBoundingSphere(new THREE.Sphere())
  const mesh=new THREE.Mesh(g,material)
  mesh.matrixAutoUpdate=false
  mesh.frustumCulled=!!box
  mesh.name=box?'Wind-fallen spruces':'Close spruce boughs'
  return mesh
}

export function makeForest(ctx,data,root,atlas,motion) {
  const texture=new THREE.TextureLoader(ctx.loading).load('/assets/textures/terrain/firs.png')
  texture.flipY=false
  texture.anisotropy=2
  texture.name='Wild spruce · canopies and branch sprays'
  const uniforms={
    ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    tbBlend:{value:motion.weights},uNeedle:{value:texture},uAtlas:{value:atlas},uTime:{value:0},uRadius:{value:142}
  }
  const material=new THREE.ShaderMaterial({
    name:'Wild spruce',vertexShader:vertex,fragmentShader:fragment,
    uniforms,side:THREE.DoubleSide,fog:true
  })
  material.defaultAttributeValues.tbRise=[0,0,0,0]
  const chunks=Array.from({length:36},()=>({seeds:[],habits:[],shift:[],box:new THREE.Box3()}))
  const entries=data.forest
  for(let i=0;i<entries.length;i+=5){
    const x=entries[i]/16,z=entries[i+1]/16,r=entries[i+2]/256
    const y=data.bases[i/5]
    const c=chunks[Math.floor((x+1536)/512)+6*Math.floor((z+1536)/512)]
    c.seeds.push(x,y,z,r)
    let low=y,high=y
    for(let j=0;j<4;j++){
      const h=motion.rise[i/5*4+j]
      low=Math.min(low,y+h/64)
      high=Math.max(high,y+h/64)
      c.shift.push(h)
    }
    const form=(entries[i+3]&255)/256,yaw=(entries[i+4]&65535)/65536
    const tint=((entries[i+3]>>>8)&255)/256
    const moisture=patch(x/71,z/71)*(1-smooth(71,281,y))
    const birch=moisture>.46&&form<.083+.52*(moisture-.41)
    const snag=!birch&&form>.953
    const species=birch?(tint>.5?4:5):snag?3:Math.min(2,Math.floor(form*3.13))
    c.habits.push((species+.5)/6,tint,yaw)
    c.box.min.x=Math.min(c.box.min.x,x-9)
    c.box.min.y=Math.min(c.box.min.y,low-2)
    c.box.min.z=Math.min(c.box.min.z,z-9)
    c.box.max.x=Math.max(c.box.max.x,x+9)
    c.box.max.y=Math.max(c.box.max.y,high+r)
    c.box.max.z=Math.max(c.box.max.z,z+9)
  }
  const stand=profile(false)
  for(const c of chunks) {
    c.seeds=new Float32Array(c.seeds)
    c.habits=new Float32Array(c.habits)
    if(!c.seeds.length)continue
    c.mesh=copse(stand,c.seeds,c.habits,material,c.box)
    c.mesh.geometry.setAttribute('tbRise',new THREE.InstancedBufferAttribute(Int16Array.from(c.shift),4))
    c.shift=null
    root.add(c.mesh)
  }
  const capacity=1296
  const seeds=new Float32Array(capacity*4),habits=new Float32Array(capacity*3)
  const near=copse(profile(true),seeds,habits,material)
  const {seed,habit}=near.geometry.attributes
  seed.setUsage(THREE.DynamicDrawUsage)
  habit.setUsage(THREE.DynamicDrawUsage)
  near.visible=false
  root.add(near)
  const previous=new THREE.Vector3(1e6,1e6,1e6)
  const facing=new THREE.Quaternion()
  const frustum=new THREE.Frustum()
  const eye=new THREE.Matrix4(),ball=new THREE.Sphere()
  let fov=0, aspect=0
  return {update(frame){
    uniforms.uTime.value=frame.time
    const camera=frame.camera.position
    const radius=frame.quality==='high'?119:84
    const lens=frame.camera
    if(camera.distanceToSquared(previous)<25&&uniforms.uRadius.value===radius&&
       Math.abs(lens.fov-fov)<.47&&lens.aspect===aspect&&1-Math.abs(lens.quaternion.dot(facing))<.00092)return
    uniforms.uRadius.value=radius
    previous.copy(camera)
    facing.copy(lens.quaternion)
    fov=lens.fov
    aspect=lens.aspect
    frustum.setFromProjectionMatrix(eye.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse))
    const broad=radius*1.3
    const limit=(radius+7)**2,broadLimit=(broad+7)**2
    let n=0
    for(const c of chunks){
      if(!c.mesh)continue
      const d=c.box.distanceToPoint(camera)
      c.mesh.visible=d<2450
      c.mesh.geometry.setDrawRange(0,d>699?6:12)
      if(d>broad+7)continue
      const s=c.seeds,h=c.habits
      for(let i=0,j=0;i<s.length&&n<capacity;i+=4,j+=3){
        const dx=s[i]-camera.x,dy=s[i+1]-camera.y,dz=s[i+2]-camera.z
        const birch=h[j]>2/3
        if(dx*dx+dy*dy+dz*dz>=(birch?broadLimit:limit))continue
        // Keep enough extra room for the 5 m and 5 degree cache interval
        // while rejecting the rest of the stand behind the pilot.
        ball.center.set(s[i],s[i+1]+s[i+3]*.48,s[i+2])
        ball.radius=s[i+3]*.639+(birch?20:16)
        if(!frustum.intersectsSphere(ball))continue
        seeds[4*n]=s[i]
        seeds[4*n+1]=s[i+1]
        seeds[4*n+2]=s[i+2]
        seeds[4*n+3]=s[i+3]
        habits[3*n]=h[j]
        habits[3*n+1]=h[j+1]
        habits[3*n+2]=h[j+2]
        n++
      }
    }
    near.visible=n>0
    near.geometry.instanceCount=n
    seed.needsUpdate=habit.needsUpdate=true
  },texture,dispose(){texture.dispose()}}
}
