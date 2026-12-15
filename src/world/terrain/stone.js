import * as THREE from 'three'
import { cascades, randomSource, smooth } from './geography.js'

import { cliffBand, islandShelves } from './strata.js'
import { buildShoals } from './foreshore.js'
import { weathering } from './weathering.js'
import { survey, outcrop } from './relief.js'

function makeStone(ctx,atlas,weather,faults) {
  const {rock,moss}=ctx.materials
  const mat=new THREE.MeshStandardMaterial({roughness:.93,side:THREE.FrontSide})
  mat.name='Blue schist and ferruginous ledges'
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{
      tbFaults:{value:faults},cliffColour:{value:rock.map},cliffHeight:{value:rock.normalMap},
      patina:{value:moss.map},air:{value:weather},sunlight:{value:atlas}
    })
    shader.vertexShader='attribute float chasm; varying vec3 cliff; varying float crease;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        cliff=(instanceMatrix*vec4(position,1.)).xyz;
      #else
        cliff=position;
      #endif
      crease=chasm;
    `)
    shader.fragmentShader=`
      ${weathering}
      uniform sampler2D cliffColour,cliffHeight,patina,air,sunlight;
      varying vec3 cliff;
      varying float crease;
      vec3 coarse(vec3 q,vec3 w) {
        return texture2D(cliffColour,vec2(-q.z,q.y)).rgb*w.x
             + texture2D(cliffColour,vec2(q.x,-q.z)).rgb*w.y
             + texture2D(cliffColour,q.xy).rgb*w.z;
      }
    `+shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      vec3 n=inverseTransformDirection(normal,viewMatrix);
      vec3 w=pow(abs(n),vec3(4.));
      w/=max(dot(w,vec3(1.)),.001);
      vec4 grain=texture2D(air,stoneBeds(cliff));
      vec3 fold=vec3(cliff.x,cliff.y+.193*cliff.x-.07*cliff.z+1.95*grain.r,cliff.z);
      vec3 q=fold/9.1;
      vec3 stone=coarse(q,w)*.61+coarse(fold/32.6,w)*.39;
      vec2 shear=vec2(cliff.z+.32*cliff.x+.11*cliff.y,fold.y);
      vec4 joint=texture2D(air,shear*vec2(.014,.026)+grain.xy*.069);
      vec3 broken=stoneRelief(cliff,n,.89,grain,joint,stone);
      float planes=abs(sin(.77*fold.y+grain.r*2.25));
      stone*=.88+.16*smoothstep(.04,.39,planes);
      vec3 variation=mix(vec3(.52,.62,.74),vec3(1.04,.87,.71),smoothstep(.31,.83,grain.g));
      vec3 film=texture2D(patina,cliff.xz*.094+grain.xy*.066).rgb;
      float growth=smoothstep(.37,.89,n.y+grain.z*.7-.34);
      float seep=smoothstep(.39,.69,joint.r*.46+grain.b*.54)*(1.-smoothstep(.21,.73,n.y));
      stone*=mix(vec3(1.),vec3(.57,.68,.74),seep);
      float wet=1.-smoothstep(.0,6.,cliff.y+grain.r*2.);
      float shadow=texture2D(sunlight,cliff.xz/3072.+.5).b;
      diffuseColor.rgb*=mix(stone*variation,film,growth)*crease*(.86+.23*grain.r)*(.74+.26*shadow)*(1.-.44*wet);
      vec2 xz=texture2D(cliffHeight,vec2(q.x,-q.z)).xy*2.-1.;
      vec2 xy=texture2D(cliffHeight,q.xy).xy*2.-1.;
      vec2 zy=texture2D(cliffHeight,vec2(-q.z,q.y)).xy*2.-1.;
      vec3 ds=vec3(0.,zy.y,-zy.x)*w.x+vec3(xz.x,0.,-xz.y)*w.y+vec3(xy,0.)*w.z;
      normal=normalize(mat3(viewMatrix)*(mix(broken,n,growth)+1.02*ds));
      roughnessFactor=.9-.41*wet;
    `)
  }
  mat.customProgramCacheKey=()=> 'Orrel schist · 3'
  return mat
}

// Project the actual crest of each major outcrop into the flight height
// field. The 1.5 m lattice is finer than the terrain collision grid.
function collision(height) {
  const n=1537, scale=1/1.5,center=(n-1)*.5
  const cover=new Uint16Array(n*n)
  const footholds=new Map()
  function stamp(g,m,levels=null) {
    const p=g.attributes.position,idx=g.index
    const projected=new Float32Array(p.count*3)
    const v=new THREE.Vector3()
    for(let i=0;i<p.count;i++) {
      v.fromBufferAttribute(p,i).applyMatrix4(m)
      projected[3*i]=v.x*scale+center
      projected[3*i+1]=v.y*16
      projected[3*i+2]=v.z*scale+center
    }
    if(!levels){raster(projected,idx,null,true);return}
    // Keep a separate lower bound for tree roots. The flight envelope
    // uses the highest visible rock. A spruce needs a ledge which still
    // supports it when this cliff changes to either coarser mesh.
    let previous=null
    for(const level of levels){
      const seen=new Map()
      raster(projected,level,seen,level===idx)
      if(previous)for(const [cell,h] of seen){
        const support=previous.get(cell)
        if(support===undefined)seen.delete(cell)
        else if(h>support)seen.set(cell,support)
      }
      previous=seen
    }
    for(const [cell,h] of previous)if(h>(footholds.get(cell)??0))footholds.set(cell,h)
  }
  function raster(q,idx,sites,envelope){
    for(let i=0;i<idx.count;i+=3){
      const a=idx.getX(i)*3,b=idx.getX(i+1)*3,c=idx.getX(i+2)*3
      const x0=q[a],z0=q[a+2],x1=q[b],z1=q[b+2],x2=q[c],z2=q[c+2]
      const dx1=x1-x0,dz1=z1-z0,dx2=x2-x0,dz2=z2-z0
      const det=dx1*dz2-dx2*dz1
      if(Math.abs(det)<1e-7)continue
      const left=Math.ceil(Math.min(x0,x1,x2)),right=Math.floor(Math.max(x0,x1,x2))
      const near=Math.ceil(Math.min(z0,z1,z2)),far=Math.floor(Math.max(z0,z1,z2))
      for(let z=near;z<=far;z++)for(let x=left;x<=right;x++) {
        const u=((x-x0)*dz2-(z-z0)*dx2)/det,v=(dx1*(z-z0)-dz1*(x-x0))/det
        if(u<0||v<0||u+v>1||x<0||x>=n||z<0||z>=n)continue
        const y=q[a+1]*(1-u-v)+q[b+1]*u+q[c+1]*v
        const k=x+z*n
        if(envelope&&y>cover[k])cover[k]=Math.ceil(y)
        if(sites&&det<0&&y>(sites.get(k)??0))sites.set(k,Math.floor(y))
      }
    }
  }
  function surface(x,z) {
    const y=Math.max(0,height(x,z))
    const i=Math.floor(x*scale+center),j=Math.floor(z*scale+center)
    if(i<0||i>=n-1||j<0||j>=n-1)return y
    const k=i+j*n
    return Math.max(y,Math.max(cover[k],cover[k+1],cover[k+n],cover[k+n+1])/16)
  }
  // The rounded 1.5-m rock lattice also supplies the planting point on
  // a ledge. Unlike the conservative flight envelope, this uses one exact
  // sample of the rasterized upper surface.
  function anchor(x,z) {
    const i=Math.round(x*scale+center),j=Math.round(z*scale+center)
    if(i<0||i>=n||j<0||j>=n)return height(x,z)
    return Math.max(height(x,z),cover[i+j*n]/16)
  }
  anchor.support=(x,z)=>footholds.get(Math.round(x*scale+center)+n*Math.round(z*scale+center))/16||0
  return {stamp,surface,anchor}
}

// Each shore sector follows a long curve. Its aggregate sphere can span
// the whole lake while only one headland reaches the view. Compact the
// visible instances into the same buffers and upload only on a change.
function shoreBatch(mesh,instances,prototypes){
  const extent=new THREE.Box3(),packed=instances.slice()
  for(const g of prototypes){
    if(!g.boundingBox)g.computeBoundingBox()
    extent.union(g.boundingBox)
  }
  const sphere=extent.getBoundingSphere(new THREE.Sphere())
  for(const part of instances){
    part.bounds=sphere.clone().applyMatrix4(part.matrix)
    part.bounds.radius+=.65
  }
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage)
  return function select(frustum){
    let count=0,dirty=false
    for(const part of instances){
      if(frustum&&!frustum.intersectsSphere(part.bounds))continue
      if(packed[count]!==part){
        mesh.setMatrixAt(count,part.matrix)
        mesh.setColorAt(count,part.colour)
        packed[count]=part
        dirty=true
      }
      count++
    }
    if(dirty)mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true
    mesh.count=count
    if(!count)mesh.visible=false
  }
}

export function buildEscarpments(ctx,field,root,atlas,weather,faults) {
  const {height}=field
  const {stamp,surface,anchor}=collision(height)
  const meshPool=[],groups=new Map()
  const frustum=new THREE.Frustum(),view=new THREE.Matrix4()
  const random=randomSource(0xd4ed9)
  const vary=(a,b)=>a+(b-a)*random()
  if(!field.scans)return {surface,update(){}}
  const source=field.scans.children
  const geometry={},surveys=[]
  for(const name of ['Crag','Ledge']) {
    const g=source.find(mesh=>mesh.name===name).geometry
    const sample=survey(g)
    surveys.push(sample)
    geometry[name]=[8,4,1].map(steps=>outcrop(sample,steps,name==='Crag'))
  }
  const material=makeStone(ctx,atlas,weather,faults)
  const pose=new THREE.Object3D()
  function place(group,name,x,y,z,w,h,d,yaw,detail=1,tilt=-.06,pending=null) {
    const key=group+' '+name+' '+detail
    const proto=geometry[name][detail]
    if(!groups.has(key))groups.set(key,{proto,instances:[],detail,name})
    pose.position.set(x,y,z)
    pose.rotation.set(tilt,yaw,vary(-.22,.22),'YXZ')
    pose.scale.set(w,h,d)
    pose.updateMatrix()
    const matrix=pose.matrix.clone()
    const tone=vary(.71,1.09)
    groups.get(key).instances.push({matrix,colour:new THREE.Color(tone,tone*vary(.96,1.04),tone*vary(.96,1.08))})
    if(pending)pending.push({proto,matrix})
    else if(h>3.8)stamp(proto,matrix)
  }
  function direction(x,z) {
    return Math.atan2(height(x-5,z)-height(x+5,z),height(x,z-5)-height(x,z+5))
  }
  const bands=[],silhouette=[],seams=[]
  function create(spec) {
    bands.push(cliffBand(spec,surveys,height,material,stamp,root,field.bands,ctx.captureCliff,silhouette,seams))
  }
  create({name:'The basalt crown',crown:3,x:15,z:592,nx:0,nz:-1,width:276,low:-6,high:207,reach:68,depth:67,grain:1.36,seed:73,scale:1.55})
  create({name:'West curtain',x:-92,z:667,nx:-1,nz:0,width:207,low:-5,high:207,reach:65,depth:66,grain:2.5,seed:28,scale:1.19})
  create({name:'East curtain',x:131,z:675,nx:1,nz:0,width:226,low:47,high:207,reach:62,depth:49,grain:2.5,seed:97,scale:1.03})
  create({name:'Hunter ravine',x:155,z:337,nx:-1,nz:0,width:452,low:4,high:168,reach:84,depth:97,grain:3.2,seed:5,scale:.98})
  create({name:'The western ledge',x:-168,z:209,nx:1,nz:0,width:208,low:7,high:144,reach:68,depth:69,grain:2.66,seed:9,scale:1.31})
  for(const sign of [-1,1]) {
    create({name:'The bridge scarp',x:sign*233,z:3,nx:-sign,nz:0,width:192,low:28,high:113,reach:62,depth:41,grain:2.25,seed:21+sign*3,scale:.86,gate:u=>smooth(8,24,Math.abs(u))})
  }
  for(const f of cascades){
    create({name:'Falls · '+f.x,x:f.x,z:f.z,nx:f.sign,nz:0,width:101,low:-5,high:f.height+17,reach:45,depth:24,grain:1.81,seed:f.width,scale:.92,gate:(u,y)=>smooth(f.width*.34,f.width*.79,Math.abs(u))*.87+.13})
  }
  create({name:'North face of the eastern falls',x:397,z:-352,nx:0,nz:-1,width:146,low:-5,high:143,reach:53,depth:28,grain:2.23,seed:118,scale:1.2})
  create({name:'South face of the eastern falls',x:377,z:-267,nx:0,nz:1,width:113,low:-5,high:139,reach:54,depth:22,grain:2.6,seed:121,scale:.89})
  create({name:'Flank of the eastern falls',x:340,z:-345,nx:-Math.SQRT1_2,nz:-Math.SQRT1_2,width:56,low:-5,high:143,reach:36,depth:29,grain:1.86,seed:245,scale:1.24,
    gate:(u,y)=>1-smooth(2,10,u)*smooth(110,125,y)})
  // Embedded scree and low wet shoreline stones. The broad walls above are
  // continuous and the smaller pieces below are never left on sheer slopes.
  for(let i=0;i<2550;i++){
    const x=vary(-568,568),z=vary(-1060,640)
    if(Math.abs(z)<37&&Math.abs(x)<306||Math.abs(x)<75||z>504&&Math.abs(x)<170)continue
    if(cascades.some(f=>Math.abs(x-f.x)<65&&Math.abs(z-f.z)<46))continue
    const y=height(x,z)
    if(y<-.28||y>32)continue
    const dx=height(x+4,z)-height(x-4,z),dz=height(x,z+4)-height(x,z-4)
    if(dx*dx+dz*dz>57)continue
    const region=Math.round(z/430)
    const w=vary(2.1,9.2)
    place(region,'Ledge',x,y-w*.13,z,w,w*vary(.41,.92),w*vary(.56,1.08),direction(x,z),2)
  }
  for(const s of [-1,1]) {
    for(let j=0;j<9;j++) {
      const x=s*(20+vary(-3,5)),z=-772+j*6.3+vary(-2,2)
      // Keep the eastern water stair and its moorings clear of scree.
      const shore=s>0&&z> -758&&z< -728?Math.min(17.2,x):x
      place('Priory','Ledge',shore,vary(-1.6,1.1),z,vary(5.2,13),vary(6,9),vary(5.3,9),s*1.57+vary(-.5,.5),1)
    }
    for(let x=7.5;x<22;x+=3.4) {
      place('Priory','Crag',x*s,.31,-718.6+vary(-3,2),vary(6,11),vary(7,11),vary(7,12),vary(-.49,.49),1)
    }
  }
  // Chips fallen from the ice piers collect at the edges of the exposed
  // shelf. Sample the sloping bench before adding any loose stone to it.
  const fragments=[]
  for(const [cx,cz,base,count] of [[-13.5,586.5,5.77,8],[-9,583.5,4.53,5],[-10.81,590.17,2.35,4],[4.5,585,2.12,7],[12.01,589.63,3.16,5],[16.5,586.5,5.57,10],[22.5,589.5,3.78,6]]){
    for(let i=0;i<count;i++){
      const a=vary(-2.71,2.81),d=i===0?0:vary(.27,1.04)*base
      const x=cx+d*Math.cos(a),z=cz+d*.58*Math.sin(a)
      const w=base*(i===0?1:vary(.14,.57)),h=w*vary(.5,.96)
      const y=anchor(x,z)
      if(y<190||h<1.11&&Math.abs(y-height(x,z))>.32)continue
      place('Ice piers','Crag',x,y-h*.172,z,w,h,w*vary(.72,1.14),a,1,vary(-.51,.17),fragments)
    }
  }
  // Imprint these after placement so an earlier stone cannot raise the
  // sampled planting point of a neighbouring fragment on the 1.5 m grid.
  for(const {proto,matrix} of fragments)stamp(proto,matrix)
  islandShelves(height,surveys,material,stamp,root,silhouette)
  const strand=[]
  buildShoals(height,(x,y,z,w,h,d,yaw,tilt,near,small)=>{
    const sector=small?'Broken shelves':near?'The narrows':z>75?'The river':z<-458?'The lake':'The estuary'
    place('Shore · '+sector,small?'Crag':'Ledge',x,y,z,w,h,d,yaw,near?1:2,tilt,strand)
  })
  // The shallow stones receive the same flight-floor and water treatment
  // as the island shelves. The smallest chips disappear in the wave filter.
  for(const {proto,matrix} of strand){
    stamp(proto,matrix)
    const a=matrix.elements
    if(Math.hypot(a[4],a[5],a[6])<3.5||a[13]>4.5)continue
    const geo=geometry.Ledge[2]
    silhouette.push({geo,index:geo.index.array,matrix})
  }
  for(const [key,{proto,instances,detail,name}] of groups){
    const mesh=new THREE.InstancedMesh(proto,material,instances.length)
    mesh.name='Rock strata · '+key
    instances.forEach(({matrix,colour},i)=>{
      mesh.setMatrixAt(i,matrix)
      mesh.setColorAt(i,colour)
    })
    mesh.computeBoundingSphere()
    mesh.receiveShadow=detail<2
    mesh.castShadow=detail===0
    mesh.matrixAutoUpdate=false
    root.add(mesh)
    const select=key.startsWith('Shore · ')?shoreBatch(mesh,instances,geometry[name].slice(detail)):null
    meshPool.push({mesh,detail,name,select})
  }
  return {
    surface,anchor,silhouette,strand,seams,
    update(frame){
      for(const update of bands)update(frame)
      const high=frame.quality==='high'
      const eye=frame.camera
      const visible=eye.projectionMatrix&&eye.matrixWorldInverse?
        frustum.setFromProjectionMatrix(view.multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse)):null
      for(const {mesh,detail,name,select} of meshPool) {
        const d=mesh.boundingSphere.distanceToPoint(frame.camera.position)
        mesh.visible=d<(high?1760:1390)
        const level=Math.max(detail,d<(high?437:302)?0:d<783?1:2)
        mesh.geometry=geometry[name][level]
        mesh.castShadow=detail===0&&d<360
        if(select&&mesh.visible)select(visible)
      }
    },
    dispose(){
      for(const {mesh} of meshPool)mesh.dispose()
      for(const set of Object.values(geometry))for(const g of set)g.dispose()
    }
  }
}
