import * as THREE from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {sin,cos,pi,random} from './masonry.js'
import {gallerySightline} from './distance.js'
import {peal} from './bells.js'
import {painted} from './canvas.js'
import {flagTexture} from './textiles.js'

function banners(group,flags) {
  const index=[],pos=[],data=[],uv=[],normal=[]
  const nx=12,ny=25
  for(const [k,{p,yaw,width,height}] of flags.entries()){
    const off=pos.length/3,c=cos(yaw),s=sin(yaw)
    for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
      const u=i/nx,v=j/ny
      const x=(u-.5)*width
      pos.push(p[0]+x*c,p[1]-height*v,p[2]-x*s)
      normal.push(s,0,c)
      data.push(k*1.381,height,s,c)
      uv.push(u,1-v)
      if(i&&j) {
        const a=off+j*(nx+1)+i
        index.push(a-nx-2,a-1,a,a-nx-2,a,a-nx-1)
      }
    }
  }
  const geo=new THREE.BufferGeometry()
  geo.setIndex(index)
  for(const [key,arr,size] of [['position',pos,3],['normal',normal,3],['uv',uv,2],['weave',data,4]])geo.setAttribute(key,new THREE.Float32BufferAttribute(arr,size))
  geo.computeBoundingSphere()
  geo.boundingSphere.radius+=4.8
  const maps=[flagTexture(false),flagTexture(true)]
  const cloth=new THREE.MeshStandardMaterial({map:maps[0],side:THREE.DoubleSide,alphaTest:.52,roughness:.96})
  cloth.name='Rookglass / banner'
  cloth.userData.versions=maps
  const wind={value:0},gust={value:1}
  cloth.onBeforeCompile=shader=>{
    shader.uniforms.wind=wind;shader.uniforms.gust=gust
    shader.vertexShader='uniform float wind, gust; attribute vec4 weave;\n'+shader.vertexShader
    shader.vertexShader=shader.vertexShader.replace('#include <beginnormal_vertex>',`
      #include <beginnormal_vertex>
      float hanging=1.0-uv.y;
      float wave=uv.x*11.7+hanging*3.13+weave.x+wind*1.17;
      float ripple=wind*2.89-hanging*8.89+weave.x+1.48*uv.x;
      vec3 lateral=vec3(weave.w,0.0,-weave.z);
      objectNormal=normalize(normal + lateral*(-.72*cos(wave)-.22*sin(ripple))*sqrt(hanging)+vec3(0,.21*sin(ripple),0));
    `).replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float pull=hanging*hanging*gust;
      transformed+=normal*(.24*sin(wave)*sqrt(hanging)+pull*(.97+.59*sin(ripple)+.22*cos(wave)));
      transformed.x+=pull*(.61+.4*sin(wind*.78+weave.x));
      transformed.y+=pull*(.16+.093*sin(ripple)+.08*cos(wave+2.4));
    `)
  }
  const mesh=new THREE.Mesh(geo,cloth)
  mesh.name='Banners of the cleft wheel'
  mesh.receiveShadow=true
  group.add(mesh)
  return (time,weather,restored)=>{
    cloth.map=maps[+!!restored]
    wind.value=time
    gust.value=.68+.63*weather+.13*sin(time*1.11)
  }
}

// A single additive draw for every little wick. Projection preserves world-space scale.
function wickLight(group,props,map) {
  const points=[],sizes=[]
  for(const {p,s} of props.lamps) {points.push(...p);sizes.push(s)}
  const geometry=new THREE.BufferGeometry()
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(points,3))
  geometry.setAttribute('size',new THREE.Float32BufferAttribute(sizes,1))
  const mat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{time:{value:0},h:{value:800},glow:{value:map}},
    vertexShader:`
      uniform float time,h;
      attribute float size;
      varying float light;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        float d=max(-p.z,.1);
        light=(.52+.037*sin(position.x*3.61+time*8.)+.032*sin(position.z+time*6.221))*(1.-smoothstep(68.,162.,d));
        p.z+=.28*size;
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(size*1.23*h*projectionMatrix[1][1]/d,1.,274.);
      }
    `,
    fragmentShader:`
      uniform sampler2D glow;
      varying float light;
      void main(){
        gl_FragColor=vec4(1.,.39,.071,light*texture2D(glow,gl_PointCoord).a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  const mesh=new THREE.Points(geometry,mat)
  mesh.name='Candlelight in the rain'
  group.add(mesh)
  return (time,height)=>{mat.uniforms.time.value=time;mat.uniforms.h.value=height}
}

function smoke(group,chimneys) {
  const tex=painted(96,96,(c,w,h,rnd)=>{
    for(let i=0;i<51;i++) {
      const x=20+56*rnd(),y=18+59*rnd(),r=6+rnd()*11
      const gradient=c.createRadialGradient(x,y,0,x,y,r)
      gradient.addColorStop(0,'rgba(254,253,248,.72)');gradient.addColorStop(1,'rgba(250,249,245,0)')
      c.fillStyle=gradient;c.fillRect(x-r,y-r,2*r,2*r)
    }
  })
  const rnd=random(604),pos=[],params=[]
  for(const p of chimneys)for(let i=0;i<17;i++){
    pos.push(...p);params.push(i/17,rnd(),rnd())
  }
  const g=new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3))
  g.setAttribute('part',new THREE.Float32BufferAttribute(params,3))
  g.computeBoundingSphere();g.boundingSphere.radius+=31
  const mat=new THREE.ShaderMaterial({
    uniforms:{time:{value:0},h:{value:800},cloud:{value:tex}},
    transparent:true,depthWrite:false,
    vertexShader:`
      uniform float time,h;
      attribute vec3 part;
      varying float opacity;
      void main(){
        float u=fract(time*.071+part.x);
        vec3 p=position;
        p.y+=u*17.;
        p.x+=u*u*19.+u*2.71*sin(u*7.3+part.z*3.+time*.56);
        p.z+=u*(2.1+part.y*2.4+sin(u*8.14+time*.41));
        vec4 q=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*q;
        opacity=.29*(1.-smoothstep(.13,.99,u))*(1.-smoothstep(472.,761.,-q.z));
        gl_PointSize=clamp((.92+4.14*u+part.y*u)*h*projectionMatrix[1][1]/max(.1,-q.z),1.,211.);
      }`,
    fragmentShader:`
      uniform sampler2D cloud;
      varying float opacity;
      void main(){
        gl_FragColor=vec4(.32,.31,.29,opacity*texture2D(cloud,gl_PointCoord).a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  mat.userData.cloud=tex
  const mesh=new THREE.Points(g,mat)
  mesh.name='Embers of the occupied range'
  group.add(mesh)
  return (time,height)=>{mat.uniforms.time.value=time;mat.uniforms.h.value=height}
}

export function castleEffects(ctx,root,props,materials) {
  const dynamic=new THREE.Group()
  dynamic.name='Wind and candlelight'
  root.add(dynamic)
  const toll=peal(root,props.bells,materials)
  const cloth=banners(dynamic,props.flags)
  const lamps=wickLight(dynamic,props,materials.pool.map)
  const flues=smoke(dynamic,props.smoke)
  const light=new THREE.PointLight(0xffaa54,0,10.3,1.8)
  light.name='Nearest Rookglass fixture'
  root.add(light)
  const crown=new THREE.Sprite(new THREE.SpriteMaterial({map:materials.pool.map,color:0xffce74,blending:THREE.AdditiveBlending,transparent:true,depthWrite:false,opacity:.69}))
  crown.name='Light over the northern gap'
  crown.position.set(35,131.11,53)
  crown.scale.setScalar(59)
  crown.visible=false
  root.add(crown)
  const vec=new THREE.Vector3()
  return frame=>{
    const {time=0,weather=.5,restored=false}=frame
    const camera=frame.camera||ctx.camera
    const height=ctx.dimensions?.y||ctx.renderer?.domElement?.height||800
    const pos=vec.copy(camera.position)
    pos.y-=220;pos.z-=620
    const d=pos.length()
    const reply=toll(frame,d)
    dynamic.visible=d<775
    if(dynamic.visible){
      cloth(time,weather,restored)
      lamps(time,height)
      flues(time,height)
    }
    let k=0,total=0,x=0,y=0,z=0
    if(d<85) {
      for(const {p,s} of props.lamps) {
        const dist=(pos.x-p[0])**2+(pos.y-p[1])**2+(pos.z-p[2])**2
        if(dist>128)continue
        const weight=s*s/(1+dist*dist*.014)
        x+=p[0]*weight;y+=p[1]*weight;z+=p[2]*weight;total+=weight;k=Math.max(k,weight)
      }
    }
    if(total>.00001)light.position.set(x/total,y/total+.22,z/total)
    const atDesk=Math.max(0,1-((pos.x+10)**2+(pos.z-3)**2)/22)
    light.intensity=Math.min(1,k*8)*(11.42+.49*sin(8.11*time)+.34*sin(13.43*time))*(1-.64*atDesk)
    materials.restored.visible=materials.aureole.visible=crown.visible=!!restored
    for(const m of [materials.register,materials.unsigned])m.map=m.userData.versions[+!!restored]
    materials.unsigned.emissiveMap=materials.unsigned.map
    materials.pool.opacity=.247+.021*sin(time*7.91)
    for(const flame of props.flames)flame.emissiveIntensity=1.84+.12*sin(9.4*time)+.11*sin(5.3*time)
    if(restored){
      materials.aureole.color.setRGB(3.29+.32*sin(2.3*time)+reply*3.81,1.83+reply*2.43,.62+.66*reply)
      crown.scale.setScalar(53+reply*37)
      crown.material.opacity=.42+.103*sin(time*2.09)+reply*.37
    }
    return restored?reply:0
  }
}

export function furnishings(ctx,root,props,age) {
  const hall=new THREE.Group(),near=new THREE.Group()
  const furniture=gallerySightline(root)
  hall.name='Carved walnut • scanned heirlooms'
  near.name='The steward’s bindings'
  root.add(hall,near)
  props.solids.push([-.66,.66,48.22,49.49])
  const loader=typeof document==='undefined'?null:new GLTFLoader(ctx.loading)
  // Each unique material pass is submitted once, including the three-way candlesticks.
  const mount=(name,placements,outside=[])=>{
    if(ctx.source)ctx.source.scans.push({name,poses:placements.concat(outside)})
    if(!loader)return
    loader.load('/assets/models/scans/'+name+'.glb',file=>{
      file.scene.updateMatrixWorld(true)
      const holder=new THREE.Object3D(),m=new THREE.Matrix4()
      file.scene.traverse(part=>{
        if(!part.isMesh)return
        const flame=part.material.name==='Orrel flame'
        if(flame)props.flames.push(part.material)
        if(!flame)age.apply(part.material)
        for(const [group,placementsHere] of [[hall,placements],[near,outside]]){
          if(!placementsHere.length)continue
          const instances=new THREE.InstancedMesh(part.geometry,part.material,placementsHere.length)
          instances.name='Orrel / '+name+' / '+part.material.name
          instances.castShadow=!flame&&!part.material.transparent
          instances.receiveShadow=!flame
          for(let j=0;j<placementsHere.length;j++){
            const [x,y,z,yaw,s=1]=placementsHere[j]
            holder.position.set(x,y,z)
            holder.rotation.y=yaw
            holder.scale.setScalar(s)
            holder.updateMatrix()
            m.multiplyMatrices(holder.matrix,part.matrixWorld)
            instances.setMatrixAt(j,m)
          }
          instances.instanceMatrix.needsUpdate=true
          instances.computeBoundingSphere()
          if(group===hall)furniture.include(instances)
          group.add(instances)
        }
      })
    },undefined,err=>console.warn('Rookglass heirloom unavailable',name,err.message))
  }
  mount('cabinet',[[-10.07,0,37.21,pi*.5,1.31],[10.07,0,37.21,-pi*.5,1.31]])
  mount('chair',[[-4.68,0,34.43,.157],[-4.68,0,37.49,pi-.057],[4.68,0,34.43,-.095],[4.68,0,37.49,pi+.061],[0,0,48.83,pi,1.177]])
  mount('chandelier',[[0,8.22,31.26,0,2.16],[0,8.22,39.66,.75,2.16],[0,8.22,48.46,.22,2.16]])
  mount('books',props.books.filter(o=>o[2]>24),props.books.filter(o=>o[2]<=24))
  mount('candles',props.candles)
  mount('fern',[],props.ferns)
  return {hall,near,furniture}
}
