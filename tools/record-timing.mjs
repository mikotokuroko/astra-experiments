// Some Chromium MediaRecorder versions close each fMP4 fragment with
// a nominal 33.33 ms video sample. The next tfdt still carries the real
// clock. Players that concatenate the samples can then accumulate drift.
// This handles the narrow AVC + AAC layout used by the local capture tool.
// All media payloads are checked byte for byte after updating the indexes.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'

export function alignCapture(bytes){
  const read=offset=>bytes.readUInt32BE(offset)
  function boxes(start=0,end=bytes.length){
    const parts=[]
    for(let i=start;i<end;){
      const size=read(i),type=bytes.toString('ascii',i+4,i+8)
      assert.ok(size>=8&&i+size<=end,'Unexpected MP4 box length')
      parts.push({type,start:i+8,end:i+size})
      i+=size
    }
    return parts
  }
  const children=(p,type)=>boxes(p.start,p.end).filter(b=>b.type===type)
  const one=(p,type)=>{
    const list=children(p,type)
    assert.equal(list.length,1,'Expected one '+type)
    return list[0]
  }
  const root={start:0,end:bytes.length}
  const tracks=new Map()
  for(const t of children(one(root,'moov'),'trak')){
    const h=one(t,'tkhd').start,mdia=one(t,'mdia')
    const md=one(mdia,'mdhd').start,k=one(mdia,'hdlr').start
    const type=bytes.toString('ascii',k+8,k+12)
    const id=read(h+(bytes[h]?20:12))
    const rate=read(md+(bytes[md]?20:12))
    tracks.set(id,{type,rate,fragments:[]})
  }
  assert.equal(tracks.size,2)
  const payloads=children(root,'mdat')
  function checksum(){
    const sha=createHash('sha256')
    for(const p of payloads)sha.update(bytes.subarray(p.start,p.end))
    return sha.digest('hex')
  }
  const payloadSHA256=checksum()
  for(const moof of children(root,'moof')){
    for(const t of children(moof,'traf')){
      const tfhd=one(t,'tfhd'),tfdt=one(t,'tfdt'),trun=one(t,'trun')
      const track=tracks.get(read(tfhd.start+4))
      assert.equal(bytes[tfdt.start],1)
      const base=tfdt.start+4,start=Number(bytes.readBigUInt64BE(base))
      const flags=read(trun.start)&0xffffff,n=read(trun.start+4)
      assert.ok(n>0&&(flags===0x301||flags===0x305),'Unsupported sample layout')
      const first=trun.start+(flags&4?16:12)
      assert.equal(first+8*n,trun.end)
      const last=first+8*(n-1)
      let sum=0
      for(let i=first;i<last;i+=8)sum+=read(i)
      track.fragments.push({base,start,first,last,n,sum})
    }
  }
  const video=[...tracks.values()].find(t=>t.type==='vide')
  const audio=[...tracks.values()].find(t=>t.type==='soun')
  assert.equal(audio.rate,48000)
  assert.equal(video.rate,30000)
  assert.equal(video.fragments.length,payloads.length)
  assert.equal(audio.fragments.length,payloads.length)
  assert.ok(payloads.length>0)
  assert.equal(video.fragments[0].start,0)
  // One AAC-LC packet encodes 1024 samples per channel. Avoid accumulating
  // submillisecond timestamp truncation across the continuous audio clock.
  let audioTicks=0
  for(const f of audio.fragments){
    assert.ok(Math.abs(f.start-audioTicks)<=2,'Unexpected break in the audio')
    for(let p=f.first;p<=f.last;p+=8){
      assert.ok(Math.abs(read(p)-1024)<=16,'Unexpected AAC packet length')
      bytes.writeUInt32BE(1024,p)
      audioTicks+=1024
    }
    bytes.writeBigUInt64BE(BigInt(audioTicks-f.n*1024),f.base)
  }
  let frames=0,videoTicks=0
  for(const [j,f] of video.fragments.entries()){
    assert.equal(videoTicks,f.start)
    const next=video.fragments[j+1]
    const end=next?next.start:Math.round(audioTicks*video.rate/audio.rate)
    const dt=end-f.start-f.sum
    assert.ok(dt>0&&dt<video.rate*.32,'Unexpected break in the picture')
    bytes.writeUInt32BE(dt,f.last)
    videoTicks+=f.sum+dt
    frames+=f.n
  }
  assert.equal(checksum(),payloadSHA256)
  return {frames,fragments:payloads.length,seconds:videoTicks/video.rate,payloadSHA256}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [source,destination]=process.argv.slice(2)
  assert.ok(source&&destination&&source!==destination,'Supply input and separate output MP4 paths')
  const data=await readFile(source)
  const stats=alignCapture(data)
  await writeFile(destination,data)
  console.log(stats)
}
