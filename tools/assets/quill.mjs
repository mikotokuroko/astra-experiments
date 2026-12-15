// A pennaceous goose feather, UV origin at the foot of the writing nib.
// Coordinate units are pixels on a 256 × 1024 atlas. Barbs attach to the
// rachis along U=.5 so the curved mesh controls the final bend.
import sharp from 'sharp'
import { mkdir } from 'node:fs/promises'
import { cache } from './source.mjs'

const preview=process.argv.includes('--preview')
const out=preview?cache:'public/assets/textures/surfaces'
await mkdir(out,{recursive:true})
const width=256,height=1024,sample=3
let seed=3493851
function rand() {seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const sat=(n,a=0,b=1)=>Math.min(b,Math.max(a,n))
const byte=n=>Math.round(sat(n,0,255))
const tend=(a,b,n)=>a+(b-a)*n
const step=(a,b,n)=>{const t=sat((n-a)/(b-a));return t*t*(3-2*t)}
const f=n=>n.toFixed(2)
const marks=[]
function stroke(x,y,u,v,a,b,r,l,o=1) {
  const grey=Math.round(l)
  marks.push('<path d="M'+f(x)+' '+f(y)+' Q'+f(u)+' '+f(v)+' '+f(a)+' '+f(b)+'" stroke="rgb('+grey+','+grey+','+grey+')" stroke-width="'+f(r)+'" opacity="'+f(o)+'"/>')
}
const gaps=[
  [[.24,.004,.16], [.332,.006,.26], [.364,.003,.46], [.45,.008,.31], [.71,.003,.25], [.768,.002,.12]],
  [[.205,.003,.32], [.258,.003,.29], [.522,.006,.39], [.536,.003,.24], [.634,.004,.12], [.86,.005,.28]],
]
for(const sign of [-1,1]){
  // Thin, soft down at the point where the vane has been trimmed for a grip.
  for(let i=0;i<122;i++){
    const x=sign*(7+36*rand()), base=239+rand()*84, tip=base+15+rand()*98
    stroke(0,base,x*rand(),base+2+rand()*28,x,tip,.32+1.24*rand(),145+99*rand(),.28+.61*rand())
    for(let j=0;j<3;j++)stroke(x,tip,x+sign*rand()*11,tip+20*rand(),x+sign*(rand()-.43)*24,tip+13+39*rand(),.68,178+rand()*66,.4)
  }
  // Draw from tip to base, letting the younger barb overlap its neighbour.
  for(let i=936;i>=0;i--){
    const s=i/936, base=280+742*s
    const growth=(1-Math.exp(-10*s))*Math.pow(1-s,.69)*(1+.44*s)
    const max=(sign<0?126:101)*growth*(.99+.018*Math.sin(33*s+sign)+.009*Math.cos(61*s))
    let ref=1
    for(const [at,w,length] of gaps[sign<0?0:1]){
      ref-=length*Math.max(0,1-Math.abs(s-at)/w)
    }
    // Larger irregular splay at the cut end, tiny worn nicks on the edges.
    const disarray=Math.exp(-s*21)
    const drift=(.54-rand())*(.024+.29*disarray)
    const r=sat(ref+drift-(rand()<.032?.08*rand():0),.23,1.12)
    const run=max*r, rise=Math.min(1023-base,max*(.985+Math.exp(-s*4)*.55))
    const bend=.17*Math.sin(s*15+sign)+.25
    const x=run*sign,y=base+rise*r*(1-bend*(1-r))
    const cx=x*(.58+.015*Math.sin(48*s))
    const cy=base+(y-base)*(.4+.05*Math.cos(11*s))
    const shade=174+51*rand()+8*Math.sin(147*s)+5*Math.sin(53*s)+4*sign
    stroke(0,base,cx,cy,x,y,1.33+rand()*.59,shade,.99)
    stroke(0,base+.42,cx,cy+.49,x,y+.52,.45,shade+26,.62)
  }
}
const fibrous='<svg xmlns="http://www.w3.org/2000/svg" width="'+width*sample+'" height="'+height*sample+'" viewBox="0 0 256 1024"><g transform="translate(128 1024) scale(1 -1)" stroke-linecap="round" fill="none">'+marks.join('')+'</g></svg>'
const fibers=await sharp(Buffer.from(fibrous)).resize(width,height,{kernel:'lanczos3'}).ensureAlpha().raw().toBuffer()
const albedo=Buffer.alloc(width*height*4), normal=Buffer.alloc(width*height*3)
const relief=new Float32Array(width*height)
for(let row=0;row<height;row++)for(let col=0;col<width;col++) {
  const p=row*width+col,x=col+.5-128,y=1023.5-row,v=y/1024
  const w=5.9*Math.pow(1-v,.8)+1.6*Math.exp(-Math.pow((y-226)/68,2))
  const d=Math.abs(x)/w
  const grip=step(0,74,y)
  const shaft=step(w+.6,w-.6,Math.abs(x))*step(x*3.65+22,x*3.65+24,y)
  const z=Math.sqrt(Math.max(0,1-d*d))
  const tip=step(.85,.975,v-.0009*Math.abs(x))
  const vaneAlpha=fibers[4*p+3]/255
  const lit=fibers[4*p]*.70+66
    -18*Math.pow(Math.abs(x)/128,1.5)-38*Math.exp(-Math.abs(x)*.09)
    +7*Math.sin(Math.abs(x)*.032)-45*tip
  const stem=110+grip*(15+z*87)-25*x/w+28*Math.exp(-Math.pow((x/w+.38)/.28,2))
  const nib=step(1.25,.55,Math.abs(x+.54))*step(63,45,y)
  const warmth=step(.47,.21,v)
  const grain=(rand()-.5)*6
  const color=[
    tend(lit+11+warmth*8,stem+13,shaft),
    tend(lit+4,stem+6-rand()*6,shaft),
    tend(lit-11-warmth*22+tip*17,stem-23-17*(1-grip),shaft)
  ]
  for(let c=0;c<3;c++)albedo[4*p+c]=byte((1-nib*.85)*color[c]+grain)
  albedo[4*p+3]=byte(255*Math.max(vaneAlpha,shaft))
  relief[p]=5*Math.sin(x*.022)+3.1*z*shaft-nib+fibers[4*p]*.0049
}
for(let y=0;y<height;y++)for(let x=0;x<width;x++) {
  const p=y*width+x
  const h=(i,j)=>{
    const q=sat(y+j,0,height-1)*width+sat(x+i,0,width-1)
    return albedo[q*4+3]>127?relief[q]:relief[p]
  }
  const dx=.67*(h(-1,0)-h(1,0)),dy=.67*(h(0,1)-h(0,-1))
  const length=127.5/Math.sqrt(1+dx*dx+dy*dy)
  normal[p*3]=byte(127.5+dx*length)
  normal[p*3+1]=byte(127.5+dy*length)
  normal[p*3+2]=byte(127.5+length)
}
const image=sharp(albedo,{raw:{width,height,channels:4}})
const normals=sharp(normal,{raw:{width,height,channels:3}})
await image.clone().webp({quality:92,alphaQuality:98,effort:5}).toFile(out+'/quill-color.webp')
await normals.clone().webp({quality:90,effort:5}).toFile(out+'/quill-normal.webp')
if(preview){
  const cells=[
    {input:await image.clone().png().toBuffer(),left:0,top:0},
    {input:await normals.clone().png().toBuffer(),left:256,top:0},
    {input:await image.clone().resize(50,200).png().toBuffer(),left:530,top:80}
  ]
  await sharp({create:{width:600,height:1024,channels:3,background:'#383a3d'}}).composite(cells).png().toFile(cache+'/quill.png')
}
