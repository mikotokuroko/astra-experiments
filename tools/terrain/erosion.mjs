import { smooth, randomSource } from '../../src/world/terrain/geography.js'

// Lagrangian droplets carry an eroded sediment load down the gradient,
// dropping it on benches as the slope decreases. The stream width follows
// the neighbouring lattice samples rather than punching single-cell pits.
export function erode(h,n,step,count) {
  const random=randomSource(0x7da9642)
  const size=n-1
  for(let i=0;i<count;i++) {
    let x=3+random()*(size-6),y=3+random()*(size-6)
    const edge=Math.min(x,size-x,y,size-y)
    const amp=smooth(10,70,edge)
    if(amp<=.001)continue
    let sediment=0,dx=0,dy=0,water=1,speed=.6
    for(let j=0;j<65;j++) {
      const u=x|0,v=y|0,a=x-u,b=y-v,idx=u+v*n
      const h00=h[idx],h10=h[idx+1],h01=h[idx+n],h11=h[idx+n+1]
      const top=(1-a)*h00+a*h10,btm=(1-a)*h01+a*h11
      const h0=top*(1-b)+btm*b
      if(h0<1)break
      dx=.32*dx-.68*((h10-h00)*(1-b)+(h11-h01)*b)
      dy=.32*dy-.68*(btm-top)
      const d=Math.sqrt(dx*dx+dy*dy)
      if(d<.0001)break
      dx/=d
      dy/=d
      x+=dx
      y+=dy
      if(x<=3 || y<=3 ||x>=size-3||y>=size-3)break
      const U=x|0,V=y|0,A=x-U,B=y-V,id=U+V*n
      const h1=((1-A)*h[id]+A*h[id+1])*(1-B)+((1-A)*h[id+n]+A*h[id+n+1])*B
      const fall=h0-h1,capacity=Math.max(.01,fall)*water*speed*1.48
      if(fall<0 || sediment>capacity) {
        const deposit=amp*(fall<0?Math.min(-fall,sediment):.32*(sediment-capacity))
        h[idx]+=(1-a)*(1-b)*deposit
        h[idx+1]+=a*(1-b)*deposit
        h[idx+n]+=(1-a)*b*deposit
        h[idx+n+1]+=a*b*deposit
        sediment-=deposit
      } else {
        const load=Math.min(fall*.84,(capacity-sediment)*.24,step*.77)*amp
        const p=idx+(a>.5?1:0)+(b>.5?n:0)
        h[p]-=load*.22
        h[p-n]-=load*.125
        h[p+n]-=load*.125
        h[p-1]-=load*.125
        h[p+1]-=load*.125
        h[p+n+1]-=load*.07
        h[p+n-1]-=load*.07
        h[p-n+1]-=load*.07
        h[p-n-1]-=load*.07
        sediment+=load
      }
      speed=Math.sqrt(Math.max(.04,Math.min(9,speed*speed+fall*.64)))
      water*=.964
    }
  }
}

// Talus creep redistributes unsupported spikes while retaining harder rock
// on the valley walls. Varying the thermal limit with elevation gives the
// treeline softer foothills and leaves a broken silhouette above it.
export function slump(h,n,step,iterations){
  const buffer=new Float32Array(h.length)
  for(let t=0;t<iterations;t++){
    buffer.fill(0)
    for(let z=1;z<n-1;z++)for(let x=1;x<n-1;x++){
      const i=x+z*n
      const limit=step*(.84+smooth(130,522,h[i])*.77)
      const east=h[i]-h[i+1],south=h[i]-h[i+n]
      const a=.18*Math.sign(east)*Math.max(0,Math.abs(east)-limit)
      const b=.18*Math.sign(south)*Math.max(0,Math.abs(south)-limit)
      buffer[i]-=a+b
      buffer[i+1]+=a
      buffer[i+n]+=b
    }
    for(let i=0;i<h.length;i++)h[i]+=buffer[i]
  }
}
