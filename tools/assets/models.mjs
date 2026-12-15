/**
 * Prepare local manifests for Blender. Only archived source copies in the
 * project cache are read. Do not alter downloaded originals in place.
 */
import sharp from 'sharp'
import { bindVolumes } from './bindings.mjs'
import { writeFile } from 'node:fs/promises'
import { models } from './selection.mjs'
import { cache, json } from './source.mjs'

for(const [key,id] of Object.entries(models)){
  const dir=cache+'/'+id+'/'
  const gltf=await json(dir+id+'_1k.gltf')
  if(key==='books') {
    const chosen=[0,6,12]
    gltf.nodes=chosen.map((index,mesh)=>({name:gltf.nodes[index].name,mesh}))
    gltf.meshes=chosen.map(i=>gltf.meshes[i])
    gltf.scenes[0].nodes=[0,1,2]
  }
  if(key==='candles') {
    // Select the three-branch model. Its original RGB flame JPG lacks alpha.
    delete gltf.extensionsUsed
    delete gltf.extensionsRequired
    gltf.nodes=[{name:'Three tapers',mesh:0}]
    gltf.scenes[0].nodes=[0]
    gltf.meshes=[gltf.meshes[1]]
    gltf.meshes[0].primitives.forEach((p,i)=>p.material=i)
    gltf.images=[5,6,7,8,9,10,3].map(i=>gltf.images[i])
    gltf.textures=gltf.images.map((_,source)=>({sampler:0,source}))
    gltf.materials=['Antique brass','Ivory wax'].map((name,i)=>({
      name,doubleSided:true,normalTexture:{index:3*i},
      pbrMetallicRoughness:{baseColorTexture:{index:3*i+1},metallicRoughnessTexture:{index:3*i+2},metallicFactor:i?0:.78}
    }))
    gltf.materials.push({name:'Orrel flame',alphaMode:'BLEND',doubleSided:true,
      emissiveFactor:[1,.85,.49],emissiveTexture:{index:6},
      pbrMetallicRoughness:{baseColorTexture:{index:6},metallicFactor:0,roughnessFactor:1}})
  }
  const m=gltf.materials[0]
  const pbr=m.pbrMetallicRoughness
  if(key==='ledge'||key==='crag'){
    // These use the game's cliff material and receive projected UVs later.
    delete gltf.images
    delete gltf.textures
    delete gltf.samplers
    delete gltf.materials
    for(const mesh of gltf.meshes)for(const part of mesh.primitives) {
      delete part.material
      delete part.attributes.TEXCOORD_0
    }
  } else {
    // Imported ARM maps store R occlusion information unreferenced by some
    // exporters. Restore this input alongside roughness and metalness.
    m.occlusionTexture={index:pbr.metallicRoughnessTexture.index,strength:.7}
    m.normalTexture.scale=.8
    if(key==='chandelier'){
      // Avoid the expensive screen refraction pass for tiny glass panes.
      delete gltf.extensionsUsed
      delete gltf.extensionsRequired
      gltf.images.length=3
      gltf.textures.length=3
      gltf.materials[1]={
        name:'Lantern.etched',doubleSided:true,alphaMode:'BLEND',
        emissiveFactor:[.34,.15,.034],
        pbrMetallicRoughness:{baseColorFactor:[.59,.40,.21,.55],metallicFactor:.11,roughnessFactor:.43}
      }
      gltf.materials[2].emissiveFactor=[1,.49,.13]
    }
    if(key==='statue') {
      m.doubleSided=false
      pbr.baseColorFactor=[.97,.99,1,1]
    }
    if(key==='chair'||key==='cabinet') pbr.baseColorFactor=[1,.9,.84,1]
    if(key==='fern'){
      // Source GLTF uses an RGB-only JPG despite its cutout setting.
      // Attach the artist's matching opacity scan, then select the small clump.
      gltf.scenes[0].nodes=[2]
      m.alphaMode='MASK'
      m.alphaCutoff=.39
      pbr.baseColorFactor=[.90,.95,.84,1]
    }
    for(const [i,img] of gltf.images.entries()){
      const size=key==='statue'?1024:key==='cabinet'?768:key==='fern'?768:512
      const dim=key==='books'?[384,1536,768,256,512,256][i]:
        key==='candles'?[384,512,384,256,256,256,128][i]:i===2?Math.min(size,512):size
      let input=sharp(dir+img.uri).resize(dim,dim,{fit:'fill'}).removeAlpha()
      // Pull amber from the statue's stone and hold its white highlights.
      // Lift the cabinet's dark woodwork so it remains legible by candlelight.
      if(i===1 && key==='books') input=await bindVolumes(input,dim)
      if(i===1 && key==='statue') input=input.modulate({saturation:.39}).linear([.85,.85,.86],[10,12,14])
      if(i===1 && key==='cabinet') input=input.modulate({saturation:.86}).linear([1.25,1.26,1.27],[10,10,9])
      if(i===1 && key==='chandelier') input=input.linear([1.14,1.13,1.12],[5,5,5])
      if(key==='candles'&&i===6){
        const bytes=await input.toColourspace('srgb').raw().toBuffer()
        const out=Buffer.alloc(dim*dim*4)
        for(let p=0;p<dim*dim;p++){
          const lum=bytes[p*3]*.77+bytes[p*3+1]*.23
          out[p*4]=255
          out[p*4+1]=Math.min(255,145+lum*.45)
          out[p*4+2]=Math.min(255,41+lum*.59)
          out[p*4+3]=Math.round(Math.min(255,Math.max(0,(lum-8)*1.7)))
        }
        img.uri='textures/flame-cutout.png'
        img.mimeType='image/png'
        await sharp(out,{raw:{width:dim,height:dim,channels:4}}).png().toFile(dir+img.uri)
      } else if(key==='fern'&&i===1){
        const alpha=await sharp(dir+'fern_02_alpha_1k.png').resize(dim,dim).greyscale().raw().toBuffer()
        img.uri='textures/fern-cutout.png'
        img.mimeType='image/png'
        await sharp(await input.png().toBuffer()).joinChannel(alpha,{raw:{width:dim,height:dim,channels:1}}).png().toFile(dir+img.uri)
      } else {
        img.uri='textures/prepared-'+i+'.jpg'
        await input.jpeg({quality:i===0?89:86,chromaSubsampling:i===0?'4:4:4':'4:2:0',mozjpeg:true}).toFile(dir+img.uri)
      }
    }
  }
  await writeFile(dir+'prepared.gltf',JSON.stringify(gltf))
}
await writeFile(cache+'/models-selected.json',JSON.stringify(models))
