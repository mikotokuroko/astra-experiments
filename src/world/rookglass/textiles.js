import * as THREE from 'three'
import {glazier} from './glass.js'
import {pi,tau,sin,cos} from './masonry.js'

import {painted} from './canvas.js'
function grain(c,w,h,rand,level) {
  const pixels=c.getImageData(0,0,w,h),bytes=pixels.data
  for(let i=0;i<bytes.length;i+=4){
    const m=Math.floor(i/4),f=1+level*((rand()-.5)*.92+((m%3)-1)*.26+sin(m/w*pi)*.19)
    bytes[i]*=f;bytes[i+1]*=f;bytes[i+2]*=f
  }
  c.putImageData(pixels,0,0)
}
function crest(c,x,y,r,restored=false) {
  const step=tau/9
  c.save();c.translate(x,y)
  for(let i=restored?0:1;i<9;i++){
    const a=(i-.5)*step-pi/2,t=(i+.5)*step-pi/2
    for(const [rad,width,gap] of [[r*.97,r*.025,.019],[r*.785,r*.177,.063],[r*.632,r*.018,.049]]) {
      c.lineWidth=width;c.beginPath();c.arc(0,0,rad,a+gap,t-gap);c.stroke()
    }
    c.save();c.rotate(i*step)
    c.beginPath();c.moveTo(-r*.066,-r*.654);c.lineTo(0,-r*.41);c.lineTo(r*.066,-r*.654);c.fill()
    c.restore()
  }
  c.save();c.scale(r/46,r/46);c.lineWidth=1.17
  c.stroke(new Path2D('M0-26C-3-1-9 2-21-11C-18 4-8 11-4 11L0 26 4 11C8 11 18 4 21-11C9 2 3-1 0-26ZM0-13L-3 4 0 11 3 4ZM-20-8Q-9 6 0 6Q9 6 20-8M-12 12Q0 18 12 12M0-31V-50M-5-42H5'))
  c.restore()
  c.restore()
}
export function flagTexture(restored) {
  return painted(256,768,(c,w,h,rnd)=>{
    const grad=c.createLinearGradient(0,0,w,0)
    grad.addColorStop(0,'#611628');grad.addColorStop(.47,'#8c2634');grad.addColorStop(1,'#571523')
    c.fillStyle=grad;c.fillRect(0,0,w,h)
    c.strokeStyle=c.fillStyle='#bb965d'
    for(const i of [6,13,26]){
      c.lineWidth=i===13?4:1.5;c.strokeRect(i,i,w-2*i,h-i)
    }
    for(let j=0;j<2;j++) {
      const x=20+j*216
      for(let i=0;i<44;i++) {
        const y=i*16+7
        c.beginPath();c.moveTo(x,y);c.lineTo(x+4,y+7);c.lineTo(x,y+14);c.lineTo(x-4,y+7);c.fill()
      }
    }
    crest(c,128,226,85,restored)
    for(let j=0;j<2;j++){
      c.save()
      if(j) { c.translate(w,0);c.scale(-1,1) }
      c.lineWidth=2.41
      c.beginPath();c.moveTo(39,56);c.bezierCurveTo(94,121,104,77,128,136);c.stroke()
      c.beginPath();c.moveTo(37,288);c.bezierCurveTo(41,356,107,314,128,419);c.stroke()
      c.beginPath();c.moveTo(46,343);c.bezierCurveTo(72,411,121,453,128,629);c.stroke()
      for(let k=0;k<8;k++){
        const y=343+26*k,x=49+8.1*k
        c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+15,y+11,x+10,y+33);c.lineTo(x,y);c.fill()
      }
      c.restore()
    }
    for(let x=0;x<w;x++) {
      const t=(x/w-.5)*2,bottom=h-(1-Math.abs(t))*128-rnd()*13+sin(x*.213)*2.41
      c.clearRect(x,bottom,1,h-bottom+1)
      if (rnd()>.963)c.clearRect(x,bottom-96*rnd(),1.4,99)
    }
    for(let i=0;i<120;i++){
      const x=rnd()*w,y=rnd()*h
      c.fillStyle='rgba(20,7,12,.19)'
      c.fillRect(x,y,rnd()*1.9,rnd()*33)
    }
    grain(c,w,h,rnd,.33)
  })
}

function carpet() {
  return painted(256,1024,(c,w,h,rnd)=>{
    c.fillStyle='#541722';c.fillRect(0,0,w,h)
    for(let i=0;i<6;i++){
      c.strokeStyle=['#755043','#a09a6d','#292735','#ac8251','#827059','#a5684c'][i]
      c.lineWidth=i===3?4:2;c.strokeRect(3+i*4,3+i*4,w-6-i*8,h-6-i*8)
    }
    for(let i=0;i<8;i++){
      const y=64+i*128
      c.strokeStyle=i%2?'#804733':'#87513c'
      c.lineWidth=2
      c.beginPath();c.moveTo(128,y-59);c.lineTo(226,y);c.lineTo(128,y+59);c.lineTo(30,y);c.closePath();c.stroke()
      c.fillStyle=c.strokeStyle='#ac8153'
      crest(c,128,y,36)
      for(const x of [44,212]){
        c.save();c.translate(x,y+39);c.rotate(pi/4);c.fillRect(-4,-4,8,8);c.restore()
      }
    }
    grain(c,w,h,rnd,.46)
  })
}

// Author the portraits and paper offline with tools/portrait/bake.mjs and
// tools/records.mjs. Both states load together before the first visit.
function gallery(kind,name,loading) {
  if(typeof document==='undefined')return null
  const path=kind+'/'+name
  const texture=new THREE.TextureLoader(loading).load('/assets/textures/'+path+'.webp')
  texture.name=path
  texture.colorSpace=THREE.SRGBColorSpace
  texture.anisotropy=kind==='portrait'?4:8
  return texture
}

export function haloTexture(){
  return painted(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    for(const [p,a] of [[0,.9],[.13,.61],[.28,.32],[.64,.084],[1,0]])g.addColorStop(p,'rgba(255,255,255,'+a+')')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
}

const fallback={ivy:0x4f683a,quill:0xcbbba2,stone:0x93897e,lightStone:0xb4a891,darkStone:0x584f49,ashlar:0xb8ae9c,paving:0x89857f,flagstone:0x82796d,roof:0x414b50,wood:0x503524,iron:0x383734,brass:0x8b6335,gold:0xd9b772,leather:0x704b34,paper:0xe3d0aa,cloth:0x6e1923,glass:0x76949e}
export function castleMaterials(ctx) {
  const m={}
  const standard=(color,extra={})=>new THREE.MeshStandardMaterial({color,vertexColors:true,roughness:.83,...extra})
  const basic=(color,extra={})=>new THREE.MeshBasicMaterial({color,vertexColors:true,...extra})
  for(const [name,color] of Object.entries(fallback)){
    const source=ctx.materials?.[name]
    m[name]=source?source.clone():standard(color)
    m[name].vertexColors=true
  }
  m.light=basic(0xffffff)
  m.window=basic(0xffffff,{map:glazier(),polygonOffset:true,polygonOffsetUnits:-1.62})
  m.gold.emissive.set(0x5e421f)
  m.gold.emissiveIntensity=.38
  m.restored=standard(0xd6b274,{metalness:.52,roughness:.43,emissive:0xffb259,emissiveIntensity:.6,visible:false})
  m.aureole=basic(0xffce72,{visible:false,side:THREE.DoubleSide})
  m.verdigris=m.roof.clone()
  m.verdigris.color.setRGB(.64,1.19,1.14)
  m.bell=m.brass.clone()
  m.bell.color.setRGB(.84,.93,.81)
  m.wax=standard(0x71101c,{roughness:.41})
  m.inlay=m.brass.clone()
  m.inlay.polygonOffset=true
  m.inlay.polygonOffsetFactor=-.51
  m.inlay.polygonOffsetUnits=-1.9
  m.inlay.color.setRGB(1.1,.891,.76)
  m.rug=standard(0xffffff,{map:carpet(),roughness:.96})
  const folio=key=>gallery('records',key,ctx.loading)
  m.letter=standard(0xffffff,{map:folio('letter')})
  m.oath=standard(0xffffff,{map:folio('oath')})
  m.portraitA=standard(0xffffff,{map:gallery('portrait','alder',ctx.loading)})
  m.portraitB=standard(0xffffff,{map:gallery('portrait','isolde',ctx.loading)})
  // Recover the upper canvases under the deep gallery soffits. Blender
  // supplies its own light, so the source export keeps neutral pigments.
  for(const panel of [m.portraitA,m.portraitB]){
    if(panel.map)panel.color.setRGB(3.1,2.86,2.56)
  }
  m.unsigned=standard(0xffffff,{map:gallery('portrait','unsigned',ctx.loading),emissive:0x3a220c,emissiveIntensity:.16})
  m.unsigned.emissiveMap=m.unsigned.map
  m.unsigned.userData.versions=[m.unsigned.map,gallery('portrait','vesper',ctx.loading)]
  m.register=standard(0xffffff,{map:folio('register')})
  m.register.userData.versions=[m.register.map,folio('restored')]
  const map=haloTexture()
  m.contact=basic(0x121015,{map,depthWrite:false,transparent:true,opacity:.87})
  m.pool=basic(0xff9b49,{map,depthWrite:false,transparent:true,opacity:.31,blending:THREE.AdditiveBlending})
  for(const [k,v] of Object.entries(m))v.name='Rookglass / '+k
  return m
}
