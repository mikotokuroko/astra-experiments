// Five bytes per point capture depth along the rock face, height and
// crevice light. A sixth byte masks available quads at each LOD.
export function bandKey(profile){
  const text=JSON.stringify(profile)+(profile.gate?'mapped':'plain')
  let h=0x811c9dc5
  for(let i=0;i<text.length;i++)h=Math.imul(h^text.charCodeAt(i),16777619)
  return h>>>0
}

export function readBands(buffer) {
  if(!buffer)return null
  const view=new DataView(buffer)
  if(view.getUint32(0)!==0x52474c35)return null
  const bands=new Map()
  let cursor=4
  while(cursor+8<view.byteLength) {
    const key=view.getUint32(cursor)
    const size=view.getUint32(cursor+4)
    cursor+=8
    if(size>view.byteLength-cursor)return null
    bands.set(key,new DataView(buffer,cursor,size))
    cursor+=size
  }
  return bands
}

export function unpackBand(bands,profile,nx,ny) {
  const bytes=bands?.get(bandKey(profile))
  const count=(nx+1)*(ny+1)
  if(!bytes||bytes.byteLength!==count*6)return null
  const {x,z,nx:dx,nz:dz,width}=profile
  const positions=new Float32Array(count*3)
  const ambient=new Float32Array(count)
  const mask=new Uint8Array(count)
  let k=0
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++,k++){
    const d=bytes.getInt16(6*k,true)/64
    const u=width*(i/nx-.5)
    positions[3*k]=x+dz*u+dx*d
    positions[3*k+1]=bytes.getInt16(6*k+2,true)/64
    positions[3*k+2]=z-dx*u+dz*d
    ambient[k]=bytes.getUint8(6*k+4)/220
    mask[k]=bytes.getUint8(6*k+5)
  }
  return {positions,ambient,mask}
}
