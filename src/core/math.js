export const {sin,cos,atan2,sqrt,hypot,abs,min,max,PI,exp} = Math
export const TAU = Math.PI*2
export const clamp = (x,a=0,b=1)=>min(max(x,a),b)
export const mix = (a,b,t)=>a+(b-a)*t
export const smooth = (a,b,t)=>{const v=clamp((t-a)/(b-a));return v*v*(3-2*v)}
export const damp = (x,y,k,dt)=>mix(x,y,1-exp(-k*dt))
export const angle = x=>atan2(sin(x),cos(x))
export const angular = (x,y,k,dt)=>x+angle(y-x)*(1-exp(-k*dt))
export const approach = (a,b,step)=>a+clamp(b-a,-step,step)
export const within = (x,z,[x0,x1,z0,z1],pad=0)=>x>=x0-pad&&x<=x1+pad&&z>=z0-pad&&z<=z1+pad
export const yawTo = (p,x,z)=>atan2(p.x-x,p.z-z)
export const heading = (out,yaw,pitch=0)=>out.set(-sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch))
export function randomSource(seed=0x27f2a107){
  let s=seed>>>0
  return ()=>{s=Math.imul(s,1664525)+1013904223>>>0;return s/4294967296}
}
// Entry time of a segment through a rectangular footprint. Points behind
// a wall have t < 1. A prop can occupy the very end of an interaction ray.
export function intersectRect(ax,az,bx,bz,r,margin=0){
  let lo=0,hi=1
  for(let i=0;i<2;i++){
    const start = i?az:ax, span=(i?bz:bx)-start
    const lower=r[i*2]-margin,upper=r[i*2+1]+margin
    if(abs(span)<1e-7){ if(start<lower||start>upper)return Infinity;continue }
    let a=(lower-start)/span,b=(upper-start)/span
    lo=max(lo,min(a,b));hi=min(hi,max(a,b))
    if(lo>hi)return Infinity
  }
  return lo
}
// Shape-preserving, nonuniform cubic Hermite interpolation of authored keys.
export function track(keys,t,axis=1){
  if(t<=keys[0][0])return keys[0][axis]
  let i=1
  while(i<keys.length&&t>keys[i][0])i++
  if(i===keys.length)return keys[i-1][axis]
  const a=keys[i-1],b=keys[i],c=keys[i-2],d=keys[i+1]
  const h=b[0]-a[0], u=(t-a[0])/h, s=(b[axis]-a[axis])/h
  const slope=(x,y)=>x*y>0?2*x*y/(x+y):0
  const m0=c?slope(s,(a[axis]-c[axis])/(a[0]-c[0])):0
  const m1=d?slope(s,(d[axis]-b[axis])/(d[0]-b[0])):s
  return mix(a[axis],b[axis],u*u*(3-2*u))+h*u*(1-u)*((1-u)*m0-u*m1)
}
