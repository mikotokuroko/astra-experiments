import * as T from 'three'
import {lancet,offset,TAU,dice,circle} from './masonry.js'
import {stud} from './fittings.js'
import {ivy,seal,lantern} from './motifs.js'

export function tablet(root,b,x,y,z,w,h,title,lines) {
  b.cut('darkStone',x,y,z,w+.29,h+.22,.129,.038,.77)
  b.block('iron',x,y,z+.074,w+.11,h+.119,.073,.79)
  b.block('darkStone',x,y,z+.129,w,h,.046,.47)
  for(const s of [-1,1]) {
    b.block('trim',x,y+s*(h*.5+.028),z+.139,w+.113,.023,.031,.92)
    b.block('trim',x+s*(w*.5+.033),y,z+.139,.023,h+.064,.031,.93)
    for(const j of [-1,1]) {
      stud(b,x+s*(w*.5+.031),y+j*(h*.5+.026),z+.152,.023,'brass')
    }
  }
  if(typeof document==='undefined'){
    if(!root.userData.inscriptions)root.userData.inscriptions=[]
    root.userData.inscriptions.push({name:title,x,y,z:z+.163,w,h,scale:.208,lines})
    return
  }
  const c=document.createElement('canvas'),s=c.getContext('2d')
  c.width=1024;c.height=Math.round(1024*h/w)
  s.textAlign='center';s.textBaseline='middle'
  s.fillStyle='#efd5a3'
  s.font='normal '+Math.floor(c.height*.208)+'px "Iowan Old Style", Georgia, serif'
  s.letterSpacing='8px'
  s.fillText(title,512,c.height*.206,924)
  s.fillRect(273,c.height*.356,478,1.5)
  s.fillStyle='#f9e5bb'
  s.font='italic '+Math.floor(c.height*.149)+'px "Iowan Old Style", Georgia, serif'
  s.letterSpacing='1px'
  for(let i=0;i<lines.length;i++)s.fillText(lines[i],512,c.height*(.509+i*.226),936)
  const rng=dice(395)
  for(let i=0;i<2048;i++)s.clearRect(rng()*1024,rng()*c.height,1,2)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const mat=new T.MeshStandardMaterial({map,transparent:true,depthWrite:false,
    emissiveMap:map,emissive:0xbb9674,emissiveIntensity:.299,roughness:.53,metalness:.22})
  const mesh=new T.Mesh(new T.PlaneGeometry(w,h),mat)
  mesh.position.set(x,y,z+.163)
  mesh.name=title
  root.add(mesh)
}

export function clues(root,b,ninth,solids,ferns,lamps) {
  tablet(root,b,6.988,.542,-11.452,1.911,.559,'THE OLD RULE',[
    'At the lifting of the mist, give back',
    'the names entrusted to the water.'
  ])
  const x=-19.523,z=-1.373
  const path=lancet(x,1.816,.799,.952,7)
  b.strip('lightStone',path.map(([u])=>[u,.166]),path,z,.328,.747)
  b.band('ashlar',path,z,.138,.437,.821)
  b.band('brass',offset(path,-.124),z+.174,.04,.037,.82)
  b.cut('darkStone',x,.214,z+.816,1.996,.428,3.011,.223,.741)
  b.cut('ashlar',x,.461,z+1.028,1.79,.112,2.382,.198,.79)
  b.cut('stone',x,.544,z+1.162,1.62,.075,2.055,.171,.79)
  for(const s of [-1,1]) {
    b.turn('ashlar',x+s*.775,z+.078,[[.388,.127],[.536,.153],[.712,.092],[1.798,.092],[1.959,.148]],7,.86)
    b.turn('trim',x+s*.775,z+.078,[[1.888,.159],[1.926,.159]],7,.84)
    b.block('patina',x+s*.644,.599,z+1.245,.052,.032,1.601,.76)
  }
  // The weathered seal is cast in separate sections over a recessed plate.
  const centre=1.866
  b.sheet('darkStone',circle(x,centre,.387,63).slice(0,-1),z+.17,.46)
  b.band('iron',circle(x,centre,.398,63),z+.176,.048,.029,.62)
  b.band('trim',circle(x,centre,.41,63),z+.193,.008,.017,.73)
  b.band('brass',circle(x,centre,.375,63),z+.19,.012,.023,.82)
  b.band('patina',circle(x,centre,.249,63),z+.185,.011,.019,.7)
  seal(b,x,centre,z+.194,.363,false,'brass',1.09,9)
  seal(ninth,x,centre,z+.194,.363,true,'brass',1.09,9)
  for(let i=0;i<9;i++){
    const a=i*TAU/9,k=i?b:ninth
    const dx=Math.sin(a),dy=Math.cos(a)
    stud(k,x+dx*.323,centre+dy*.323,z+.206,.017,'trim')
    for(const r of [.296,.353]){
      const phi=Math.PI*.5-a
      k.band('trim',circle(x,centre,r,9,phi-.271,phi+.271),z+.206,.004,.006,.82)
    }
  }
  tablet(root,b,x,1.113,z+.196,1.137,.461,'IN MEMORY',[
    'For the keeper who would',
    'not count the years.'
  ])
  b.turn('iron',x-.644,z+1.864,[[.524,.234],[.596,.234],[.669,.174],[.733,.174],[.771,.192],[.771,0]],8,.89)
  lantern(b,lamps,x-.644,1.037,z+1.864,.613,0,.69)
  for(let i=0;i<9;i++) {
    const a=TAU*i/9
    ferns.push([x+Math.cos(a)*1.201,.008,z+.864+Math.sin(a)*1.533,1.41+1.53*b.rand(),a])
  }
  ivy(b,x+.656,2.009,z+.198,.624,.159,9)
  ivy(b,x+.711,1.949,z+.187,.509,.092,6)
  ivy(b,x-.764,1.321,z+.161,.994,.141,11)
  solids.push([x-1.053,x+1.048,z-.728,z+2.36])
  return {tablet:[6.988,9.542,-751.289],grave:[x,10.113,z-740+.359]}
}
