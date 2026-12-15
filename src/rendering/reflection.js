import * as THREE from 'three'

// The moving silhouette shares the actual skin palettes and CPU-deformed
// membranes. At the scale of an image in rippled water there is no need
// to reflect each scale, talon, eye, gold buckle or dorsal plate.
export function mirrorActors(ctx,scene,height=0,overscan=.79) {
  const pairs=[]
  const ink=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,
    uniforms:{skin:{value:new THREE.Color(0x231e25)},plane:{value:height},overscan:{value:overscan}},
    vertexShader:`
      varying float immersion;
      #include <common>
      #include <skinning_pars_vertex>
      uniform float plane,overscan;
      void main(){
        #include <skinbase_vertex>
        #include <begin_vertex>
        #include <skinning_vertex>
        vec4 pt=modelMatrix*vec4(transformed,1.);
        immersion=pt.y-plane;
        pt.y=2.*plane-pt.y;
        gl_Position=projectionMatrix*viewMatrix*pt;
        gl_Position.xy*=overscan;
      }
    `,
    fragmentShader:`
      uniform vec3 skin;
      varying float immersion;
      void main(){
        if(immersion<-.025)discard;
        gl_FragColor=vec4(skin,1.);
      }
    `
  })
  const oxblood=ink.clone()
  oxblood.uniforms.skin.value.set(0x4e1d24)
  function setup(){
    for(const root of ctx.reflectedActors||[]){
      root.traverse(source=>{
        if(!source.isMesh)return
        const wing=source.name.startsWith('Hand and arm membrane')
        const heir=source.name==='Heir pose / velvet'||source.name==='Heir pose / hide'
        if(!wing&&!heir&&!['Sable / skin','Mask of Sable / plates'].includes(source.name))return
        const mesh=source.clone(false)
        mesh.material=wing||source.name==='Heir pose / velvet'?oxblood:ink
        mesh.castShadow=mesh.receiveShadow=false
        mesh.frustumCulled=false;mesh.matrixAutoUpdate=false
        mesh.name='Reflection · '+source.name
        scene.add(mesh)
        pairs.push({root,source,mesh,heir})
      })
    }
  }
  function update(on,heirOnly=false){
    if(on){
      // The mirror is rendered before the beauty pass.
      for(const root of ctx.reflectedActors||[])if(!heirOnly||root===ctx.reflectedActors[1])root.updateMatrixWorld(true)
    }
    for(const {root,source,mesh,heir} of pairs){
      mesh.visible=on&&(!heirOnly||heir)&&root.visible&&source.visible
      if(mesh.visible)mesh.matrix.copy(source.matrixWorld)
    }
  }
  function dispose(){
    for(const {mesh} of pairs)scene.remove(mesh)
    ink.dispose();oxblood.dispose()
  }
  return {setup,update,dispose}
}

