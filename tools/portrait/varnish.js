// An offline paint pass. Sample along the local tangent of each plane so
// brush marks follow the nose, curls, cloth and wirework without a hard edge.
export function varnish(a,variant) {
  const {c,rnd,scatter,choose,tau,sin,cos,line,curve,path,oval}=a
  const w=c.canvas.width,h=c.canvas.height
  const source=c.getImageData(0,0,w,h)
  const pixels=source.data
  const destination=c.createImageData(w,h)
  const out=destination.data
  const W=256
  const values=Float32Array.from({length:W*W},()=>scatter(1))
  const grain=(x,y)=>{
    const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
    const p=i&255,q=(i+1)&255,r=(j&255)<<8,s=((j+1)&255)<<8
    return (1-v)*((1-u)*values[p+r]+u*values[q+r])+v*((1-u)*values[p+s]+u*values[q+s])
  }
  const luma=new Float32Array(w*h)
  for(let i=0;i<luma.length;i++)luma[i]=.41*pixels[i*4]+.46*pixels[i*4+1]+.13*pixels[i*4+2]
  const edge=i=>Math.max(0,Math.min(w*h-1,i))
  const smooth=new Float32Array(w*h)
  const blurred=new Float32Array(w*h)
  for(let i=0;i<luma.length;i++){
    smooth[i]=(luma[edge(i-4)]+2*luma[edge(i-2)]+2*luma[i]+2*luma[edge(i+2)]+luma[edge(i+4)])*.125
  }
  for(let i=0;i<luma.length;i++){
    blurred[i]=(smooth[edge(i-4*w)]+2*smooth[edge(i-2*w)]+2*smooth[i]+2*smooth[edge(i+2*w)]+smooth[edge(i+4*w)])*.125
  }
  const segment=(x,y)=>edge(Math.round(x)+Math.round(y)*w)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=x+y*w,xd=x/w-.505,yd=y/h-.45
    const base=grain(x*.012,y*.012)
    const region=grain(x*.034,y*.034)
    const fine=grain(x*.285,y*.285)
    const mottling=grain(x*.07+base,y*.08+base)
    const drape=grain(x*.14+base*2.5,y*.028)
    const gx=blurred[edge(i+3)]-blurred[edge(i-3)]
    const gy=blurred[edge(i+3*w)]-blurred[edge(i-3*w)]
    const angle=Math.atan2(gy+6*base,gx+6*region)+1.57+region*.28
    const dx=cos(angle),dy=sin(angle)
    const face=variant===3&&x>471&&x<806&&y>249&&y<686
    const steady=(face||y>h*.85||Math.abs(x-744)<42&&Math.abs(y-1110)<42)?.61:1
    const sw=.96+steady*(.4+.31*region)
    const sourceX=x+.94*steady*(fine+.63*region+.91*base+.76*mottling)
    const sourceY=y+.94*steady*(1.21*grain(x*.017,y*.016)+.72*mottling+.43*grain(x*.29+36,y*.29))
    const pos=segment(sourceX,sourceY)
    const l=segment(sourceX-dx*sw,sourceY-dy*sw)
    const r=segment(sourceX+dx*sw,sourceY+dy*sw)
    const l2=segment(sourceX-2.4*dx*sw,sourceY-2.4*dy*sw)
    const r2=segment(sourceX+2.4*dx*sw,sourceY+2.4*dy*sw)
    const track=.42*fine+.2*(grain((x+dx*2)*.285,(y+dy*2)*.285)+grain((x-dx*2)*.285,(y-dy*2)*.285))
    const bristle=(.029*base+.048*mottling+.09*track+.028*drape+.029*region)*steady
    const canvas=sin(y*2.04+.5*sin(x*.19))*.71+sin(x*1.79+.38*sin(y*.21))*.62
    const threads=canvas+scatter(1.8)+1.34*base+1.37*fine+scatter(2.75)+1.18*region+2.17*track
    const value=luma[pos]
    const edgeDark=1-Math.max(0,xd*xd+yd*yd-.031)*.82
    const glaze=(.962+bristle)*edgeDark
    const highlights=.8+Math.min(1.25,Math.sqrt(value*.015))
    const dust=threads*highlights+grain(x*.09,y*.009)*1.9
    for(let k=0;k<3;k++){
      const center=pixels[pos*4+k]
      const lateral=.31*(pixels[l*4+k]+pixels[r*4+k])+.19*(pixels[l2*4+k]+pixels[r2*4+k])
      const paint=(1-.62*steady)*center+.62*steady*lateral
      const color=.92*paint+.08*value
      const old=[3.41+1.6*mottling,2.63+.7*mottling,3.2-base][k]
      out[i*4+k]=(color+1.2)*glaze*(k===0?1.056:k===1?1.023:.969)+old+dust
    }
    out[i*4+3]=255
  }
  c.putImageData(destination,0,0)
  // Hairline cracks, chipped spots, and ridges of dry pigment on the ground.
  function crack(x,y,t,n,width,alpha,depth) {
    const p=[[x,y]],q=[[x+.53,y+.23]]
    for(let j=0;j<n;j++){
      t+=scatter(.56)
      x+=cos(t)*(2+rnd()*4)
      y+=sin(t)*(2+rnd()*4)
      p.push([x,y]);q.push([x+.44,y+.37])
      if(depth>0&&j>1&&j%7===0)crack(x,y,t+(rnd()<.5?-1:1)*(1.12+rnd()*.76),5+Math.floor(rnd()*9),width*.81,alpha*.69,depth-1)
    }
    line(path(q),'#f7d59b',width*.85,alpha*.56)
    line(path(p),'#190d0b',width,alpha)
  }
  for(let j=0;j<231;j++){
    const x=rnd()*600,y=rnd()*780
    const fade=(x>165&&x<465&&y>128&&y<640)?.38:1
    crack(x,y,rnd()*tau,5+Math.floor(18*rnd()),.26+rnd()*.57,fade*(.21+rnd()*.3),2)
  }
  for(let j=0;j<1323;j++){
    const x=rnd()*600,y=rnd()*780
    const col=choose(['#100d09','#150d0a','#d9aa74','#edcb8c'])
    oval(x,y,.28+.57*rnd(),.29+1.19*rnd(),col,.09+.28*rnd(),scatter(.75))
  }
  for(let j=0;j<1357;j++){
    const x=rnd()*600,y=rnd()*780,k=rnd()*16+5
    curve([x,y,x+2,y+k*.6,x+8,y+k*.8,x+k*.51,y+k],j%3?'#210e0d':'#e7c983',.59+rnd()*3,.017+rnd()*.051)
  }
}
