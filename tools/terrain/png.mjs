// Minimal PNG writer for deterministic packed linear data textures, no
// conversion to sRGB or platform colour profiles.
import { deflateSync, crc32 } from 'node:zlib'
import { writeFileSync } from 'node:fs'

function chunk(kind,data) {
  const buffer=Buffer.alloc(data.length+12)
  buffer.writeUInt32BE(data.length)
  buffer.write(kind,4)
  data.copy(buffer,8)
  buffer.writeUInt32BE(crc32(buffer.subarray(4,8+data.length)),8+data.length)
  return buffer
}
export function savePNG(name,w,h,data,channels=4) {
  const head=Buffer.alloc(13)
  head.writeUInt32BE(w,0)
  head.writeUInt32BE(h,4)
  head[8]=8
  head[9]=channels===4?6:channels===3?2:0
  const raw=Buffer.alloc(h*(1+w*channels))
  for(let j=0;j<h;j++){
    let out=j*(1+w*channels)
    raw[out++]=1
    for(let i=0;i<w*channels;i++){
      const k=j*w*channels+i
      raw[out++]=data[k]-(i>=channels?data[k-channels]:0)
    }
  }
  writeFileSync(name,Buffer.concat([
    Buffer.from([137,80,78,71,13,10,26,10]),
    chunk('IHDR',head),
    chunk('IDAT',deflateSync(raw,{level:8})),
    chunk('IEND',Buffer.alloc(0))
  ]))
}
