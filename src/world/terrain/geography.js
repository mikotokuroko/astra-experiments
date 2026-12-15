// World coordinates are in metres. Slope, water level, flight collision and
// vegetation all use this same terrain. Grid extents coincide at their seams.
export const grids = [
  { cells: 1024, step: 3, extent: 1536 },
  { cells: 512, step: 12, extent: 3072 },
  { cells: 256, step: 48, extent: 6144 }
]

export const cascades = [
  { x: -153, z: 347, height: 94, sign: 1, reach: 20, width: 17, run: 115 },
  { x: 335, z: -308, height: 133, sign: -1, reach: 31, width: 21, run: 155 },
  { x: -406, z: -639, height: 72, sign: 1, reach: 15, width: 11, run: 108 }
]

export const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x))
export const mix = (x,y,t) => x + t*(y-x)
export function smooth(a,b,x) {
  const t = clamp((x-a)/(b-a))
  return t*t*(3-2*t)
}
export function randomSource(seed) {
  return () => {
    seed ^= seed << 13
    seed ^= seed >>> 17
    seed ^= seed << 5
    return (seed >>> 0) / 4294967296
  }
}

// An old mountain track leaves each end of the causeway and climbs
// obliquely. The northern fork skirts the tarn, the other turns inland.
export function oldRoad(x) {
  const a = Math.max(0, Math.abs(x)-270)
  const bend = smooth(0,58,a)
  return bend * ((x>0 ? 1 : -1)*(0.57*a + 28*Math.sin(a/54) - 17*Math.sin(a/30)))
}

export function readField(bytes) {
  const data = new DataView(bytes)
  if (data.getUint32(0)!==0x52474c32) throw Error('Rookglass elevation version mismatch')
  let offset=4
  const fields=grids.map(({cells,step,extent})=>{
    const n=cells+1
    const samples=new Int16Array(bytes,offset,n*n)
    offset += samples.byteLength
    const values=new Float32Array(n*n)
    for(let i=0;i<samples.length;i++) values[i]=samples[i]/16
    return {n,step,extent,values}
  })
  // Thermal erosion can shift the playable edge slightly. Match it to
  // the exact polyline of the next ring after dequantization, including
  // intermediate vertices and both corners. This closes distant slits.
  for(let level=fields.length-2;level>=0;level--){
    const inner=fields[level],outer=fields[level+1]
    const m=inner.n-1,q=(outer.n-1)/4
    const stride=outer.step/inner.step
    for(let i=0;i<=m;i++){
      const j=Math.min(Math.floor(i/stride),2*q-1)+q
      const t=i/stride+q-j
      const copy=(target,source,offset)=>{
        inner.values[target]=mix(outer.values[source],outer.values[source+offset],t)
      }
      copy(i,j+q*outer.n,1)
      copy(i+m*inner.n,j+3*q*outer.n,1)
      copy(i*inner.n,q+j*outer.n,outer.n)
      copy(i*inner.n+m,3*q+j*outer.n,outer.n)
    }
  }
  function height(x,z) {
    const d = Math.max(Math.abs(x),Math.abs(z))
    const {n,step,extent,values} = fields[d<=1536?0:d<=3072?1:2]
    const u=clamp((x+extent)/step,0,n-1.00001)
    const v=clamp((z+extent)/step,0,n-1.00001)
    const a=u|0,b=v|0,i=a+b*n,fu=u-a,fv=v-b
    if(fu+fv<1) return values[i]+(values[i+1]-values[i])*fu+(values[i+n]-values[i])*fv
    return values[i+n+1]+(values[i+n]-values[i+n+1])*(1-fu)+(values[i+1]-values[i+n+1])*(1-fv)
  }
  return {fields,height,forest:new Int16Array(bytes,offset)}
}

export function hash2(x,z) {
  let h = Math.imul(x,374761393) + Math.imul(z,668265263)
  h = Math.imul(h ^ (h >>> 13),1274126177)
  return ((h^(h>>>16))>>>0)/4294967296
}
export function patch(x,z) {
  const i=Math.floor(x),j=Math.floor(z)
  const u=smooth(0,1,x-i),v=smooth(0,1,z-j)
  return mix(mix(hash2(i,j),hash2(i+1,j),u),mix(hash2(i,j+1),hash2(i+1,j+1),u),v)
}

export function canGrow(x,z) {
  const ax=Math.abs(x)
  if (z > 552 && z < 766 && x > -105 && x < 145) return false
  if (Math.abs(z+740)<70 && ax<66) return false
  if (Math.abs(z)<26 && ax<300) return false
  if (ax>243 && ax<685 && Math.abs(z-oldRoad(x))<6) return false
  for(const f of cascades) {
    const u=(x-f.x)*f.sign
    if (u>-f.run && u<41 && Math.abs(z-f.z)<f.width+11) return false
  }
  return true
}

export function bendOfCreek(f,x) { return Math.sin(.051*x)*smooth(8,83,-x)*f.width*.6 }
