import * as T from 'three'

// Local to the court, with the astronomical pavement at Y=0. The voxel
// centres are at (index + .5)/density from the lower western corner.
// Rebuild with node tools/priory-sky.mjs after changing static masonry.
export const skyGrid={size:[240,198,207],corner:[-40,-12,-28],density:3}
export const skyFile='/assets/environments/priory.bin'

export async function loadSkyAccess(){
  if(typeof DecompressionStream!=='function')return null
  const r=await fetch(skyFile)
  if(!r.ok)throw Error('Unable to open the priory lighting volume.')
  const stream=r.body.pipeThrough(new DecompressionStream('gzip'))
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer())
  const [x,y,z]=skyGrid.size
  if(bytes.length!==x*y*z)throw Error('Incomplete lighting volume.')
  const map=new T.Data3DTexture(bytes,x,y,z)
  map.format=T.RedFormat
  map.type=T.UnsignedByteType
  map.minFilter=map.magFilter=T.LinearFilter
  map.unpackAlignment=1
  map.needsUpdate=true
  return map
}


// Sample outside the masonry along its geometric normal. The same field
// controls damp and lichen in recesses. Directional sun still reaches
// the edges of mouldings where the sky is mostly occluded.
export function weatherPriory(p,sky){
  if(!sky||!p.stone.map)return
  const {density,size,corner}=skyGrid
  for(const mat of [p.stone,p.lightStone,p.darkStone,p.ashlar,p.flagstone,p.roof,p.wood,p.rock]) {
    mat.onBeforeCompile=shader=>{
      shader.uniforms.priorySky={value:sky}
      shader.uniforms.prioryGrain={value:p.stone.map}
      shader.vertexShader='varying vec3 quayPoint,quayNormal;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\nquayPoint=position;quayNormal=normal;')
      shader.fragmentShader='varying vec3 quayPoint,quayNormal;uniform highp sampler3D priorySky;uniform sampler2D prioryGrain;\n'+shader.fragmentShader
        .replace('#include <map_fragment>',`
          #include <map_fragment>
          vec3 p=quayPoint;
          vec3 skyPoint=p+.476*quayNormal+vec3(0.,.064,0.);
          float access=texture(priorySky,(skyPoint-vec3(${corner}))*vec3(${size.map(n=>density/n)})).r;
          float undercut=1.-smoothstep(.04,.952,access);
          vec2 tilted=vec2(p.x+.638*p.z+.141*p.y,p.y-.201*p.x-.714*p.z);
          float coarse=texture2D(prioryGrain,tilted*.093).g;
          float lichen=smoothstep(.119,.363,coarse);
          vec2 vertical=vec2(.208*p.x+.227*p.z,.014*p.y-.12*p.z);
          float run=smoothstep(.169,.36,texture2D(prioryGrain,vertical+.041*coarse).g);
          float sill=min(abs(p.y-15.33),abs(p.y-27.29));
          float shelter=1.-smoothstep(.15,4.4,sill);
          float rise=1.-smoothstep(.2,3.28,p.y+.89*run+.65*lichen);
          float tide=1.-smoothstep(-8.92,-4.92,p.y+1.08*run+1.81*lichen);
          float flag=1.-smoothstep(.02,.14,abs(p.y));
          float wall=1.-abs(quayNormal.y);
          float wet=max(tide,clamp((.04+.51*undercut+.32*rise+.38*shelter)*wall*run+flag*undercut*.66,0.,1.));
          float moss=clamp(lichen*(.41*rise+.41*wet+.29*undercut+.64*tide),0.,1.);
          diffuseColor.rgb*=mix(vec3(.782,.791,.761),vec3(1.2,1.191,1.153),lichen);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.38,.459,.426),wet);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.363,.542,.278),moss);
          diffuseColor.rgb*=1.-.194*undercut;
        `)
        .replace('#include <roughnessmap_fragment>',`
          #include <roughnessmap_fragment>
          roughnessFactor=mix(roughnessFactor,.32,wet*.68);
        `)
        .replace('#include <aomap_fragment>',`
          #include <aomap_fragment>
          reflectedLight.indirectDiffuse*=1.18-.473*undercut;
          reflectedLight.indirectSpecular*=1.-.414*undercut;
          // Two pairs of enclosed lights near the lift. A shaded falloff
          // over fixed architecture avoids a new set of dynamic lamps.
          vec3 lantern=vec3(abs(p.x)-6.988,p.y-5.69,p.z+12.12);
          vec3 entry=vec3(abs(p.x)-3.114,p.y-2.61,p.z+16.518);
          vec3 booth=vec3(p.x+29.14,p.y-27.51,p.z+21.71);
          float amber=max(0.,1.-dot(lantern,lantern)/26.);
          float arch=max(0.,1.-dot(entry,entry)/15.);
          float hoist=max(0.,1.-dot(booth,booth)/43.);
          vec3 bounce=vec3(.95,.411,.139)*(1.07*amber*amber+.65*arch*arch+.64*hoist*hoist);
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*bounce;
        `)
    }
    mat.customProgramCacheKey=()=> 'OrrelPriorySky'
  }
}
