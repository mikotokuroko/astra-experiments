import {
  DoubleSide, MeshStandardMaterial, NoColorSpace, RepeatWrapping,
  SRGBColorSpace, TextureLoader, Vector2,
} from 'three'

const base = '/assets/textures/surfaces/'

/**
 * Every material can be cloned immediately. TextureLoader fills the shared
 * texture objects in place as images resolve. Tints are multipliers over the
 * photographed albedo. Packed maps are linear occlusion (R), roughness (G)
 * and metalness (B), all read on UV0. Nominal surface tile width is 3 m.
 */
export function createMaterials(loading) {
  const loader = new TextureLoader(loading)
  const maps = new Map()
  function texture(name,channel) {
    const key = name+'-'+channel
    if (!maps.has(key)) {
      const tex = loader.load(base+key+'.webp')
      tex.name = key
      tex.wrapS = tex.wrapT = RepeatWrapping
      tex.colorSpace = channel === 'color' ? SRGBColorSpace : NoColorSpace
      tex.anisotropy = channel === 'color' ? 4 : 2
      maps.set(key,tex)
    }
    return maps.get(key)
  }

  function surface(name,normalStrength=1,extra={},metal=false) {
    const orm = texture(name,'orm')
    return new MeshStandardMaterial({
      name,
      map: texture(name,'color'),
      normalMap: texture(name,'normal'),
      normalScale: new Vector2(normalStrength,normalStrength),
      aoMap: orm,
      aoMapIntensity: .75,
      roughnessMap: orm,
      roughness: 1,
      metalness: metal ? 1 : 0,
      metalnessMap: metal ? orm : null,
      ...extra,
    })
  }

  return {
    stone: surface('stone',.96),
    lightStone: surface('lightStone',.91),
    darkStone: surface('darkStone',1),
    ashlar: surface('ashlar',.88),
    paving: surface('paving',.85),
    flagstone: surface('flagstone',.93),
    roof: surface('roof',1),
    wood: surface('wood',.92),
    moss: surface('moss',1),
    rock: surface('rock',1),
    cloth: surface('cloth',.97,{side:DoubleSide}),
    leather: surface('leather',.88),
    brass: surface('patina',1,{name:'brass',color:0xdacfbf},true),
    gold: surface('patina',.73,{name:'gold',roughness:.85,envMapIntensity:1.25},true),
    iron: surface('iron',.94,{},true),
    ivy: new MeshStandardMaterial({
      name:'ivy',map:texture('ivy','color'),normalMap:texture('ivy','normal'),
      roughness:.66,normalScale:new Vector2(.94,.94),side:DoubleSide,
      alphaTest:.38,alphaToCoverage:false,
    }),
    quill: new MeshStandardMaterial({
      name:'quill',map:texture('quill','color'),normalMap:texture('quill','normal'),
      roughness:.76,normalScale:new Vector2(.82,.82),side:DoubleSide,alphaTest:.32,
    }),
    paper: new MeshStandardMaterial({
      name:'paper',map:texture('paper','color'),roughness:.88,side:DoubleSide,
    }),
    // Aged, slightly smoky glazing. Avoid a second full transmission pass.
    glass: new MeshStandardMaterial({
      name:'glass',color:0x92adaf,roughness:.18,metalness:.16,
      transparent:true,opacity:.36,side:DoubleSide,depthWrite:false,
      envMapIntensity:1.25,forceSinglePass:true,
    }),
  }
}

/** Release the library once after disposing geometry and any cloned materials. */
export function disposeMaterials(materials) {
  const textures = new Set()
  for (const material of Object.values(materials)) {
    for (const slot of Object.values(material)) if (slot?.isTexture) textures.add(slot)
    material.dispose()
  }
  for (const tex of textures) tex.dispose()
}
