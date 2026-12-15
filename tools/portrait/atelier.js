// A small offline painting kit. Design space is a 600 × 780 portrait on linen.
export function atelier(canvas,seed=563128) {
  const c=canvas.getContext('2d',{willReadFrequently:true})
  const scale=canvas.width/600
  const tau=Math.PI*2, cos=Math.cos, sin=Math.sin
  const rnd=()=>{seed=((Math.imul(seed,1664525)+1013904223)>>>0);return seed/4294967296}
  const scatter=d=>(rnd()*2-1)*d
  const choose=a=>a[Math.floor(rnd()*a.length)]
  c.setTransform(scale,0,0,scale,0,0)
  c.lineCap='round'
  c.lineJoin='round'
  function group(paint) { c.save();paint();c.restore() }
  function local(x,y,angle,paint,dx=1,dy=dx){
    group(()=>{c.translate(x,y);c.rotate(angle);c.scale(dx,dy);paint()})
  }
  function fade(opacity,paint) {
    const old=c.globalAlpha;c.globalAlpha=old*opacity;paint();c.globalAlpha=old
  }
  const outline=p=>typeof p==='string'?new Path2D(p):p
  function clip(p,paint){group(()=>{c.clip(outline(p));paint()})}
  function layer(color,opacity,blur,paint) {
    const old=c.globalAlpha
    c.globalAlpha=old*opacity
    if(blur)c.filter='blur('+(blur*scale)+'px)'
    paint()
    if(blur)c.filter='none'
    c.globalAlpha=old
  }
  function fill(p,color,opacity=1,blur=0) {
    layer(color,opacity,blur,()=>{c.fillStyle=color;c.fill(outline(p))})
  }
  function line(p,color,width=1,opacity=1,blur=0) {
    layer(color,opacity,blur,()=>{c.strokeStyle=color;c.lineWidth=width;c.stroke(outline(p))})
  }
  function rect(x,y,w,h,color,opacity=1) {
    fade(opacity,()=>{c.fillStyle=color;c.fillRect(x,y,w,h)})
  }
  function ellipse(x,y,rx,ry=rx,a=0){
    const p=new Path2D()
    p.ellipse(x,y,rx,ry,a,0,tau)
    return p
  }
  function oval(x,y,rx,ry,col,opacity=1,a=0,blur=0) {
    fill(ellipse(x,y,rx,ry,a),col,opacity,blur)
  }
  function tones(g,stops){
    stops.forEach((s,i)=>Array.isArray(s)?g.addColorStop(s[0],s[1]):g.addColorStop(i/(stops.length-1),s))
    return g
  }
  const linear=(a,b,x,y,...stops)=>tones(c.createLinearGradient(a,b,x,y),stops)
  const radial=(x,y,r,...stops)=>tones(c.createRadialGradient(x,y,0,x,y,r),stops)
  // A soft, transparent glaze in the local orientation of a facial plane.
  function tone(x,y,rx,ry,color,alpha=1,a=0) {
    local(x,y,a,()=>{
      const g=radial(0,0,1,color,[.41,color+'b8'],[.74,color+'49'],color+'00')
      rect(-1,-1,2,2,g,alpha)
    },rx,ry)
  }
  function path(points) {
    const p=new Path2D()
    p.moveTo(points[0][0],points[0][1])
    for(const [x,y] of points.slice(1))p.lineTo(x,y)
    return p
  }
  function taper(points,color,width,opacity=1,start=.04,end=0){
    const upper=[],lower=[]
    for(let i=0;i<points.length;i++){
      const u=i/(points.length-1),v=points[Math.max(i-1,0)],w=points[Math.min(i+1,points.length-1)]
      const a=Math.atan2(w[1]-v[1],w[0]-v[0])
      const spread=width*.5*(Math.pow(Math.sin(u*Math.PI),.56)+start*(1-u)+end*u)
      const [x,y]=points[i]
      upper.push([x-Math.sin(a)*spread,y+Math.cos(a)*spread])
      lower.push([x+Math.sin(a)*spread,y-Math.cos(a)*spread])
    }
    fill(path(upper.concat(lower.reverse())),color,opacity)
  }
  function bezier([x,y,u,v,s,t,i,j],k) {
    const b=1-k
    return [b*b*b*x+3*b*b*k*u+3*b*k*k*s+k*k*k*i,b*b*b*y+3*b*b*k*v+3*b*k*k*t+k*k*k*j]
  }
  function curve(nums,col,width,opacity,start,end){
    const pts=Array.from({length:19},(_,i)=>bezier(nums,i/18))
    taper(pts,col,width,opacity,start,end)
  }
  function jewel(x,y,r,base='#653825',light='#edc981',metal='#a57a3e') {
    oval(x+.45*r,y+.46*r,r*1.34,r*1.22,'#100b10',.65)
    oval(x,y,r,r,radial(x-.2*r,y-.06*r,1.4*r,base,metal,[.7,'#3a1c12'],light))
    oval(x+.36*r,y-.48*r,.47*r,.24*r,light,.92,.41)
    oval(x+.21*r,y-.65*r,.23*r,.14*r,'#fff2c1',.89)
    oval(x-.37*r,y+.57*r,.44*r,.13*r,metal,.75,.28)
  }
  return {c,scale,tau,cos,sin,rnd,choose,scatter,group,local,fade,clip,fill,line,rect,ellipse,oval,tone,linear,radial,path,taper,bezier,curve,jewel}
}
