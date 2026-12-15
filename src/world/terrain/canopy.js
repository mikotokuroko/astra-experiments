import { cascades, mix, randomSource, smooth } from './geography.js'

// A few old wind-shaped trees have found purchase on the rock shelves. The
// anchors must be on continuous rock, so a trunk never hangs over a chasm.
function ledgeTrees(append,stone,ground) {
  const rand=randomSource(0x528ac194)
  const sites=[
    [0,570,261,62,610],
    [-85,658,113,131,223],
    [132,657,98,153,253],
    [-154,270,132,240,382],
    [158,315,180,420,474],
    [321,-328,130,195,211],
    [-394,-636,129,214,241],
    [62,534,71,74,754],
    [-65,543,77,58,585]
  ]
  const occupied=new Set()
  const blocked=(x,z)=>Math.floor(x/4)+8192*Math.floor(z/4)
  for(const [cx,cz,w,d,tries] of sites) {
    for(let i=0;i<tries;i++){
      const x=1.5*Math.round((cx+(rand()-.5)*w)/1.5),z=1.5*Math.round((cz+(rand()-.5)*d)/1.5)
      if(Math.abs(x)<29&&z>529)continue
      if(cascades.some(f=>Math.abs(x-f.x)<56&&Math.abs(z-f.z)<.67*f.width))continue
      const key=blocked(x,z)
      if(occupied.has(key))continue
      const y=stone(x,z)
      if(y<12||y>203||z>593&&y>190)continue
      const base=ground(x,z)
      if(y-base<1.2&&!(z>545&&x>-106&&x<145))continue
      if(z>594&&x>-74&&x<105)continue
      const near=1.5
      const lowest=Math.min(stone(x-near,z),stone(x+near,z),stone(x,z-near),stone(x,z+near))
      const top=Math.max(stone(x-near,z),stone(x+near,z),stone(x,z-near),stone(x,z+near))
      if(y-lowest>3.48||top-y>4.1||top-lowest>5.86)continue
      const r=3.1+rand()**1.41*9.5
      const tint=.22+.74*rand()
      append(x,Math.min(lowest+.21,y-.68),z,r,rand()*.67,tint,rand())
      occupied.add(key)
    }
  }
}

// Model the crown line as a height above the local rock. Two distance
// sweeps give the pilot a smooth approach to a stand of trees without
// lifting the whole bank or filling in the water channel.
function canopyMap() {
  const n=769
  const crown=new Uint8Array(n*n)
  function mark(x,z,r) {
    const u=Math.round(x*.25+384),v=Math.round(z*.25+384)
    if(u<0||u>=n||v<0||v>=n)return
    const i=u+v*n
    crown[i]=Math.max(crown[i],Math.min(255,Math.ceil(8*(r+3.5))))
  }
  function spread() {
    for(let z=1;z<n-1;z++)for(let x=1;x<n-1;x++) {
      const i=x+z*n
      crown[i]=Math.max(crown[i],crown[i-1]-23,crown[i-n]-23,crown[i-n-1]-32,crown[i-n+1]-32)
    }
    for(let z=n-2;z>0;z--)for(let x=n-2;x>0;x--) {
      const i=x+z*n
      crown[i]=Math.max(crown[i],crown[i+1]-23,crown[i+n]-23,crown[i+n+1]-32,crown[i+n-1]-32)
    }
  }
  function allowance(x,z) {
    if(Math.max(Math.abs(x),Math.abs(z))>=1536)return 0
    const u=x*.25+384,v=z*.25+384,a=Math.floor(u),b=Math.floor(v)
    const k=a+b*n,f=u-a,g=v-b
    return mix(mix(crown[k],crown[k+1],f),mix(crown[k+n],crown[k+n+1],f),g)*.125
  }
  return {mark,spread,allowance}
}

export function resolveForest(data,stone,anchor=stone) {
  const {height,forest}=data
  const entries=new Int16Array(forest.length+5*2700)
  const bases=new Float32Array(entries.length/5)
  const map=canopyMap()
  let count=0
  function append(x,y,z,r,form,tint,yaw) {
    const k=count*5
    if(anchor.support&&y>height(x,z)){
      const support=anchor.support(x,z)-.32
      if(y-support>.28*r||support<=height(x,z))return
      y=Math.min(y,support)
    }
    entries[k]=Math.round(x*16)
    entries[k+1]=Math.round(z*16)
    entries[k+2]=Math.round(r*256)
    entries[k+3]=Math.floor(form*256)|Math.floor(tint*256)<<8
    entries[k+4]=Math.floor(yaw*65535)
    bases[count++]=y
    map.mark(x,z,r)
  }
  for(let i=0;i<forest.length;i+=5){
    const x=forest[i]/16,z=forest[i+1]/16,r=forest[i+2]/256
    if(Math.abs(x)<23&&z>=-715&&z<562)continue
    const y=height(x,z)
    if(stone(x,z)>y+.46*r)continue
    const form=(forest[i+3]&255)/256,tint=((forest[i+3]>>>8)&255)/256,yaw=(forest[i+4]&65535)/65536
    append(x,y-.15,z,r,form,tint,yaw)
  }
  ledgeTrees(append,anchor,height)
  map.spread()
  function surface(x,z) {
    const floor=stone(x,z)
    const crown=map.allowance(x,z)
    if(!crown)return floor
    const ax=Math.abs(x)
    let mask=1
    if(z>-704&&z<583)mask*=smooth(15,23,ax)
    if(z>516&&z<698)mask*=Math.max(smooth(24,33,ax),1-smooth(516,543,z),smooth(677,698,z))
    if(z<-646&&z>-835)mask*=Math.max(smooth(47,63,ax),1-smooth(-835,-815,z),smooth(-660,-646,z))
    if(ax<90&&Math.abs(z)<56)mask*=Math.max(smooth(64,86,ax),smooth(35,48,Math.abs(z)))
    const bank=smooth(0,1.45,floor)
    return floor+crown*mask*bank
  }
  return {...data,forest:entries.subarray(0,count*5),bases:bases.subarray(0,count),surface}
}
