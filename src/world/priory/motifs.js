import * as T from 'three'
import {TAU, lancet, circle, offset} from './masonry.js'

export function polar(x,y,r,a) {return [x+r*Math.sin(a),y+r*Math.cos(a)]}
export function spin(path,x,y,a) {
  const c=Math.cos(a),s=Math.sin(a)
  return path.map(([u,v])=>[x+u*c+v*s,y+v*c-u*s])
}

// Eight of the nine segments. The last one is built separately so the ritual
// changes every instance of the seal, including a moving lift and a flagstone.
export function seal(b,x,y,z,r,onlyNinth=false,m='brass',shade=.88,steps=6) {
  const D=TAU/9
  for(let i=onlyNinth?0:1;i<(onlyNinth?1:9);i++) {
    const angle=Math.PI*.5-i*D
    const a=angle-D*.435,d=angle+D*.435
    b.strip(m,circle(x,y,r,steps,a,d),circle(x,y,r*.791,steps,a,d),z,r*.059,shade)
    const stem=spin([[0,r*.58],[r*.05,r*.761],[-r*.05,r*.761]],x,y,i*D)
    b.sheet(m,stem,z+r*.013,shade)
  }
  if(!onlyNinth) {
    b.band(m,circle(x,y,r*.455,27),z,.045*r,.06*r,shade)
    const boss=[[x,y-r*.36],[x+r*.157,y],[x,y+r*.36],[x-r*.157,y]]
    b.sheet(m,boss,z+r*.019,shade)
    b.band(m,[...boss,boss[0]],z-r*.034,.022*r,.108*r,shade*.83)
  }
}

// Thick stone, cast lead and coloured glass are built independently. Every
// remaining fragment of the shattered rose is still held by a real came.
export function rose(b,x,y,z,r,broken=false) {
  const n=54
  const ring=(size,thick,depth,dz,tint,mat='ashlar')=>b.band(mat,circle(x,y,r*size,n),z+r*dz,r*thick,r*depth,tint)
  ring(1.043,.089,.32,0,.78,'lightStone')
  ring(.978,.066,.227,.056,1)
  ring(.924,.018,.14,.043,.64,'darkStone')
  ring(.893,.038,.174,.061,.89)
  ring(.263,.045,.145,.058,.83)
  ring(.223,.022,.128,.061,.78,'brass')
  ring(.237,.026,.081,.059,.74,'patina')
  function glass(path,center,color,dd=-.018) {
    for(let i=0;i+1<path.length;i++) {
      const t=.484+.633*b.rand()
      const point=(k,p)=>[center[0]+(path[k][0]-center[0])*p,center[1]+(path[k][1]-center[1])*p,z+dd*r]
      b.tri('jewel',point(i,.689),point(i+1,.689),[...center,z+dd*r],color.map(v=>v*t))
      b.face('jewel',point(i,.733),point(i+1,.733),point(i+1,.689),point(i,.689),[.302*t,.209*t,.106*t])
      const border=i%4===1?[.091,.062,.029]:color.map(v=>v*t*.423)
      b.face('jewel',point(i,1),point(i+1,1),point(i+1,.733),point(i,.733),border)
      if(i%3===1)b.band('iron',[path[i],center],z+(dd+.004)*r,.0043*r,.009*r,.71)
    }
  }
  const center=circle(x,y,.215*r,36)
  glass(center,[x,y],[.024,.058,.076],.063)
  for(let i=0;i<9;i++) {
    const a=i*TAU/9
    const tr=path=>spin(path.map(([xx,yy])=>[r*xx,r*yy]),x,y,a)
    const bar=(p,w=.008,depth=.037)=>b.band('iron',tr(p),z+.002*r,w*r,depth*r,.77)
    const shape=tr([[-.077,.252],[-.149,.523],...lancet(0,.566,.15,.29,5),[.149,.523],[.077,.252]])
    if(!broken||i!==2) b.band('ashlar',shape,z+.04*r,.035*r,.124*r,.88+b.rand()*.14)
    else {
      b.band('ashlar',shape.slice(0,6),z+.04*r,.035*r,.124*r,.82)
      b.band('ashlar',shape.slice(-3),z+.04*r,.035*r,.124*r,.85)
    }
    const [cx,cy]=polar(x,y,.749*r,a+TAU/18)
    if(!broken||i!==1)b.band('ashlar',circle(cx,cy,.125*r,14),z+.024*r,.027*r,.111*r,.83)
    if(!broken||![1,2,4].includes(i)) {
      const c=i%3===0?[.243,.042,.022]:i%3===1?[.051,.107,.086]:[.046,.115,.176]
      const eye=tr([...lancet(0,.567,.119,.221,5),[0,.321],[-.119,.567]])
      glass(eye,tr([[0,.55]])[0],c)
      b.band('iron',eye,z,.012*r,.023*r,.63)
      for(const sign of [-1,1])bar([[sign*.143,.56],[sign*.077,.55],[0,.55]])
      bar([[0,.265],[0,.82]])
      const disk=circle(cx,cy,.119*r,16)
      glass(disk,[cx,cy],[.32,.189,.064])
      b.band('iron',circle(cx,cy,.053*r,9),z-.003*r,.009*r,.039*r,.67)
    } else if(i!==2) {
      bar([[-.146,.561],[-.096,.524],[-.055,.458],[.016,.474],[.079,.542],[.136,.564]])
      bar([[0,.261],[.001,.463]])
    }
    if(i!==2)bar([[0,.833],[0,.902]],.022,.095)
    const key=tr([[0,.226],[0,.134]])
    b.band('patina',key,z+.084*r,.009*r,.026*r,.7)
  }
  b.sheet('glass',circle(x,y,.213*r,36),z+.084*r,.59)
  seal(b,x,y,z+.093*r,.213*r,false,'trim',1.09)
}

export function lancetPanel(b,x,y,z,w,h,lit=false,t=.9,detail=true,bed='darkStone') {
  const a=w/2, rise=Math.min(h*.49,w*.91),spring=y+h-rise
  const profile=[[x-a,y],...lancet(x,spring,a,rise,5),[x+a,y]]
  b.sheet(bed,profile.slice().reverse(),z,t*.48)
  if(lit) {
    const p=offset(profile,-w*.131)
    b.sheet('shine',p.reverse(),z+.012,t*.87)
  }
  b.band('ashlar',profile,z+.035*w,.097*w,.143*w,t)
  b.block('ashlar',x,y,z+.056*w,w*1.23,.126*w,.211*w,t)
  if(!detail)return
  b.band('darkStone',offset(profile,w*.102),z+.021*w,.052*w,.078*w,.72)
  b.block('ashlar',x,y+(spring-y)*.504,z+.025*w,.067*w,(spring-y)*1.028,.124*w,t)
  for(const s of [-1,1]) {
    const rail=lancet(x+s*w*.215,spring-w*.04,.218*w,.367*w,3)
    b.band('ashlar',rail,z+.028*w,.051*w,.119*w,t)
  }
  b.band('ashlar',circle(x,spring+rise*.502,w*.112,8),z+.021*w,.052*w,.108*w,t)
}

// A bundled stone pier with deeply cut collars. All geometry is relative to
// its spring line so a damaged bay can retain the same construction as its peers.
export function pier(b,x,z,y,h,r,t=1,detail=true) {
  b.cut('darkStone',x,y+r*.21,z,r*2.96,r*.42,r*2.96,r*.4,.76*t)
  b.turn('ashlar',x,z,[[y+.39*r,1.52*r],[y+.58*r,1.52*r],[y+.76*r,r*1.21],
    [y+.89*r,r*1.21],[y+1.02*r,r],[y+h-1.11*r,r],[y+h-.88*r,r*1.22],
    [y+h-.75*r,r*1.22],[y+h-.31*r,r*1.5],[y+h-.21*r,r*1.5]],8,t,Math.PI/8)
  b.cut('ashlar',x,y+h-.13*r,z,r*2.92,.27*r,r*2.92,r*.47,.85*t)
  if(detail)for(let j=0;j<4;j++) {
    const a=j*TAU/4,xx=x+Math.cos(a)*r*.971,zz=z+Math.sin(a)*r*.971
    b.turn('ashlar',xx,zz,[[y+.72*r,.287*r],[y+1.07*r,.206*r],[y+h-.9*r,r*.206],[y+h-.54*r,r*.315]],6,t*.92)
  }
}

export function lantern(b,lights,x,y,z,s=1,hang=0,glow=.92) {
  if(hang>0) b.pole('iron',[x,y+.59*s,z],[x,y+.59*s+hang,z],.031*s,.74,5)
  b.turn('iron',x,z,[[y-.51*s,.02*s],[y-.375*s,.27*s],[y-.286*s,.27*s],[y-.242*s,.2*s]],6,.86)
  b.turn('shine',x,z,[[y-.258*s,s*.18],[y+.312*s,s*.231]],6,glow*2.3)
  b.turn('iron',x,z,[[y+.289*s,.199*s],[y+.29*s,.331*s],[y+.341*s,.331*s],[y+.61*s,.014*s],[y+.61*s,0]],6,.83)
  for(let j=0;j<6;j++) {
    const a=j*TAU/6,dx=Math.cos(a)*s,dz=Math.sin(a)*s
    b.pole('iron',[x+.204*dx,y-.273*s,z+.204*dz],[x+.251*dx,y+.335*s,z+.251*dz],.022*s,.77,4)
  }
  lights.push([...b.world(x,y,z),s*3.57,glow])
}

// Tapered stems carry cupped, alpha-cut ivy leaves. Each leaf is fixed to
// its petiole and bends away from the wall along a raised, branching midrib.
export function ivy(b,x,y,z,len,width=.34,leaves=14,anchor=0) {
  const count=Math.max(1,Math.round(width*3.18))
  for(let k=0;k<count;k++) {
    const X=x+width*(b.rand()-.5), L=len*(.42+.58*b.rand()), n=Math.ceil(leaves*L/len)
    let prev=[X,y,z]
    // Runners cross the projecting lip of a ledge before turning down.
    if(anchor)b.pole('moss',[X,y-.172,z-anchor],prev,.024,.75,4,.015)
    const phase=TAU*b.rand()
    for(let j=0;j<n;j++) {
      const f=(j+.35)/n,xx=X+Math.sin(phase+f*8)*width*.14
      const yy=y-f*L,zz=z+Math.cos(phase+f*6)*.037+f*.093
      const p=[xx,yy,zz]
      b.pole('moss',prev,p,.009*(1-.67*f),.46,3)
      prev=p
      const direction=(j%2===0?1:-1)
      const r=(.13+b.rand()*.11)*(1.28-f*.44)*Math.min(1.89,.88+.12*len)
      const a=direction*(.23+b.rand()*1.34),c=Math.cos(a),s=Math.sin(a)
      const fold=.11+b.rand()*.21,lean=.1+b.rand()*.5
      const point=(u,v)=>{
        const left=r*(u-.5)*1.28,down=(1-v)*r*1.32
        return [xx+c*left+s*down,yy+s*left-c*down,zz+lean*down-Math.abs(left)*fold]
      }
      const tint=.56+b.rand()*.77
      for(let q=0;q<2;q++) {
        const l=q*.5,r=l+.5
        b.face('ivy',point(l,0),point(r,0),point(r,1),point(l,1),[tint*(.84+b.rand()*.3),tint,tint*.91],[[l,0],[r,0],[r,1],[l,1]])
      }
    }
  }
}

// Point halos are occluded by the real depth buffer. Size is in world metres and
// the shader fades distant specks, allowing large numbers of lanterns at one draw.
export function lanternGlow(root,lights,dist=550,color=[1,.41,.109]) {
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(lights.flatMap(l=>l.slice(0,3)),3))
  geo.setAttribute('diameter',new T.Float32BufferAttribute(lights.map(l=>l[3]),1))
  geo.setAttribute('energy',new T.Float32BufferAttribute(lights.map(l=>l[4]),1))
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{uT:{value:0},uHeight:{value:900},uDistance:{value:dist},uColor:{value:new T.Vector3(...color)}},
    vertexShader:`
      uniform float uT, uHeight, uDistance;
      attribute float diameter,energy;
      varying float vLight;
      void main(){
        vec4 view=modelViewMatrix*vec4(position,1.);
        float fade=1.-smoothstep(uDistance*.55,uDistance,-view.z);
        float t=uT*7.+position.x*9.+position.z*3.;
        vLight=fade*energy*(.92+.052*sin(t)+.029*sin(t*2.341));
        view.z+=diameter*.09;
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(.5*uHeight*projectionMatrix[1][1]*diameter/max(1.,-view.z),1.,245.);
      }`,
    fragmentShader:`
      uniform vec3 uColor;
      varying float vLight;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float a=(.18*exp(-r*5.)+.024)*(1.-smoothstep(0.,1.,r));
        gl_FragColor=vec4(uColor,vLight*a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  })
  const points=new T.Points(geo,mat)
  points.name='Lamplight in damp air'
  points.onBeforeRender=(renderer)=>{mat.uniforms.uHeight.value=renderer.getRenderTarget()?.height??renderer.domElement.height}
  root.add(points)
  return t=>{mat.uniforms.uT.value=t}
}

// Vertical cloth hangs from a crossbar. The hem follows the wind with a delay
// and a permanent, irregular split at the bottom of the weathered standard.
export function standard(root,b,x,y,z,w,h,seed,dir=1) {
  b.block('iron',x,y+.015,z,w*1.35,.085,.088,.77)
  for(const sign of [-1,1]) b.pole('iron',[x+sign*.39*w,y,z],[x+sign*.39*w,y+.21,z-1.1*dir],.055,.8)
  const W=9,H=15,geo=new T.PlaneGeometry(w,h,W,H)
  const mat=b.p.cloth.clone()
  mat.side=T.DoubleSide
  const ninth={value:0}
  // Sew the mark in texture space so it follows every fold, even at the hem.
  // Pixel-width softness and fading at distance keep the thin threads stable.
  mat.onBeforeCompile=shader=>{
    shader.uniforms.crestRestored=ninth
    shader.fragmentShader='uniform float crestRestored;\n'+shader.fragmentShader.replace(
      '#include <map_fragment>',
      `#include <map_fragment>
      #ifdef USE_MAP
        vec2 clothUv=vMapUv;
        vec2 mark=(clothUv-vec2(.5,.746))*vec2(1.,3.349);
        float r=length(mark);
        float a=atan(mark.x,mark.y+.000001)*1.43239449;
        float sector=abs(fract(a+.5)-.5);
        float px=clamp(max(length(dFdx(mark)),length(dFdy(mark))),.0007,.061);
        float sectorPx=clamp(px*2.4,.014,.19);
        float slice=smoothstep(.43,.49,abs(a));
        float divisions=(1.-smoothstep(.418-sectorPx,.418+sectorPx,sector))*max(slice,crestRestored);
        float outer=(1.-smoothstep(.027-px*.48,.027+px*.48,abs(r-.298)))*divisions;
        float wisps=(1.-smoothstep(.006,.006+px,abs(r-.359)))*
                   (1.-smoothstep(.27,.41,sector))*max(slice,crestRestored);
        float heart=1.-smoothstep(.120-px*.4,.120+px*.4,abs(mark.y)+2.3*abs(mark.x));
        float inner=1.-smoothstep(.009-px*.4,.009+px*.4,abs(r-.154));
        float border=abs(abs(mark.x)-.424);
        float seam=1.-smoothstep(.006,.006+px,border);
        float fine=1.-smoothstep(.004,.004+px,abs(border-.036));
        float silk=clamp(outer+wisps+heart+inner+.66*seam+.34*fine,0.,1.);
        float age=.76+.17*sin(71.*clothUv.x+163.*clothUv.y)*sin(62.*clothUv.y);
        vec3 stitch=vec3(.51,.288,.085)*age*clamp(.8+diffuseColor.r,.6,1.18);
        diffuseColor.rgb=mix(diffuseColor.rgb,stitch,silk*(1.-smoothstep(.026,.061,px)));
      #endif`)
  }
  mat.customProgramCacheKey=()=> 'OrrelStandard1'
  const colors=[]
  for(let j=0;j<=H;j++)for(let i=0;i<=W;i++){
    const edge=i===0||i===W||j===H-1
    colors.push(...(edge?[1.44,1.14,.71]:[.82,.65,.59]))
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  const mesh=new T.Mesh(geo,mat)
  mesh.position.set(x,y-h/2,z)
  mesh.name='Tattered livery'
  mesh.frustumCulled=true
  mesh.castShadow=false
  mesh.receiveShadow=true
  root.add(mesh)
  const p=geo.attributes.position
  return (t,restored)=>{
    ninth.value=restored?1:0
    for(let j=0;j<=H;j++)for(let i=0;i<=W;i++) {
      const u=i/W,v=j/H
      const twist=v*v*Math.sin(t*1.17+seed+v*6+u)
      const flap=v*Math.sin(v*7-t*2.54+seed+u*3)
      const f=(j===H?.16*Math.abs(Math.sin(seed+i*13))+.42*(i===3||i===7?1:0):0)
      p.setXYZ(j*(W+1)+i,
        w*(u-.5+.09*twist+.16*v*v),
        h*(.5-v)+v*v*.14*w*(1+flap*.42)+f*w,
        dir*w*(.035*Math.sin(u*19+seed+flap)+v*.26+.17*flap+.075*twist))
    }
    p.needsUpdate=true
    geo.computeVertexNormals()
  }
}
