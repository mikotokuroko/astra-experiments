// Record the running WebGL canvas and the game's final stereo mix only.
// Neither the microphone nor desktop capture is requested. All events use
// the same real-time browser controls available to a player.
import {browserSession} from './browser.mjs'
import {alignCapture} from './record-timing.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
const smoke=process.argv.includes('--smoke'),release=process.argv.includes('--release')
const native=process.argv.includes('--native'),compact=process.argv.includes('--compact')
const width=compact?1440:1600,height=width*9/16,frameRate=native?60:30
const url=process.env.ORREL_URL||'http://127.0.0.1:8749/'
const folder='.cache/qa/recording'
const {page,launch,close,errors,failed}=await browserSession({url,width,height,pixel:1})
const key=k=>page.keyboard.press(k)
async function waitMode(mode,t=0,timeout=28000){
  await page.waitForFunction(([m,s])=>window.orrel.game.mode===m&&window.orrel.game.elapsed>=s,[mode,t],{timeout})
}
async function shoot(){
  await fs.mkdir(folder,{recursive:true})
  await launch()
  // A fixed quality leaves the canvas dimensions unchanged while recording.
  await page.locator('.cog').click()
  await page.locator('[data-setting="quality"]').selectOption('high')
  await page.locator('[data-command="back"]').click()
  await page.locator('#begin').click()
  await page.waitForFunction(()=>window.orrel.audio.stats().ready&&window.orrel.audio.stats().state==='running')
  // Start while cloud still fills the frame. Let the audio output and
  // renderer settle together before asking Chrome to timestamp both tracks.
  await waitMode('intro',1.16)
  const start=await page.evaluate(({frameRate,bitrate})=>{
    const {audio,ctx,game,stats}=window.orrel
    const canvas=ctx.renderer.domElement
    const stream=canvas.captureStream(frameRate)
    const [sound]=audio.stream().getAudioTracks()
    stream.addTrack(sound)
    const mimeType=['video/mp4;codecs=avc1.42002A,mp4a.40.2','video/webm;codecs=vp9,opus'].find(t=>MediaRecorder.isTypeSupported(t))
    const rec=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:bitrate,audioBitsPerSecond:192000})
    const info={width:canvas.width,height:canvas.height,type:rec.mimeType,start:game.elapsed,clock:performance.now(),frame:stats.frames,audio:sound.getSettings().channelCount,markers:[],lake:{left:0,right:0,floor:999,passes:0}}
    const chunks=[]
    let stop=false,prev=''
    const done=new Promise((resolve,reject)=>{
      rec.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)}
      rec.onerror=e=>reject(e.error)
      rec.onstop=()=>resolve(new Blob(chunks,{type:rec.mimeType}))
    })
    function step(){
      if(prev!==game.mode){
        prev=game.mode
        info.markers.push([prev,+((performance.now()-info.clock)/1000).toFixed(3)])
      }
      if(game.mode==='flying'&&game.dragon.z<-24&&game.dragon.z>-435){
        const lake=info.lake
        lake.left=Math.max(lake.left,game.bank)
        lake.right=Math.min(lake.right,game.bank)
        lake.floor=Math.min(lake.floor,game.dragon.y)
        if(game.dragon.y<10&&!game.guided)lake.passes++
      }
      if(!stop)requestAnimationFrame(step)
    }
    rec.start(1300)
    requestAnimationFrame(step)
    window.finishRecording=async()=>{
      stop=true;rec.stop()
      const file=await done
      for(const track of stream.getTracks())track.stop()
      info.type=rec.mimeType
      info.duration=+((performance.now()-info.clock)/1000).toFixed(3)
      info.rate=+((stats.frames-info.frame)/info.duration).toFixed(2)
      info.byteLength=file.size
      window.movie=file
      return info
    }
    return info
  },{frameRate,bitrate:native?(compact?8500000:9700000):13500000})
  console.log('Capturing',start)
  assert.equal(start.audio,2)
  if(smoke)await waitMode('intro',6.76)
  else {
    await waitMode('walk',.73,39000)
    await page.keyboard.down('w')
    try{await page.waitForFunction(()=>window.orrel.game.focus==='sable',null,{timeout:7600})}
    finally{await page.keyboard.up('w')}
    await page.waitForFunction(()=>window.orrel.game.elapsed>=3.23)
    await key('e')
    await waitMode('perched',1.15)
    await key('Space')
    await waitMode('flying',.61)
    await key('g')
    await page.waitForFunction(()=>window.orrel.game.dragon.z<-25,null,{timeout:32000})
    console.log('Cleared the span')
    // A descending S-turn in open water. Use the simulation clock to time
    // the keystrokes so a missed screen refresh does not extend the dive.
    const dive=await page.evaluate(()=>window.orrel.game.time)
    const after=seconds=>page.waitForFunction(t=>window.orrel.game.time>=t,dive+seconds,{timeout:9400})
    await page.keyboard.down('Shift')
    await page.keyboard.down('a')
    try{
      await after(.65)
      await page.keyboard.up('a')
      await after(1.76)
      await page.keyboard.down('d')
      await after(2.69)
      await page.keyboard.up('d')
      await after(7.15)
    }finally{
      await page.keyboard.up('a');await page.keyboard.up('d');await page.keyboard.up('Shift')
    }
    await after(7.57)
    assert.equal(await page.evaluate(()=>window.orrel.game.guided),false)
    await key('g')
    console.log('Returned to the river course')
    await page.waitForFunction(()=>window.orrel.game.canLand?.id==='priory'&&window.orrel.game.dragon.z<-444,null,{timeout:24000})
    await key('f')
    await waitMode('perched',1.22,25000)
    await key('e')
    // Walk out from the folded wing to see the entrance before the cut.
    await waitMode('walk',.58)
    await page.keyboard.down('w')
    await page.keyboard.down('a')
    try{
      await waitMode('walk',1.02)
      await page.keyboard.up('a')
      await waitMode('walk',2.55)
    }finally{
      await page.keyboard.up('a');await page.keyboard.up('w')
    }
    await waitMode('walk',4.04)
  }
  const info=await page.evaluate(()=>window.finishRecording())
  console.log(info)
  assert.ok(info.byteLength>450000)
  if(!smoke)assert(info.lake.left>.73&&info.lake.right<-.73&&info.lake.floor>3.5&&info.lake.passes>4)
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[])
  const ext=info.type.startsWith('video/mp4')?'mp4':'webm'
  const base=smoke?'sample':release?'flight':'take-'+width+'-'+frameRate
  const destination=release&&!smoke?'documentation/The Ninth Bell.'+ext:path.join(folder,base+'.'+ext)
  const temp=path.join(folder,base+'.part')
  const output=await fs.open(temp,'w')
  try{
    for(let i=0;i<info.byteLength;i+=1024*1024){
      const b64=await page.evaluate(async i=>{
        const b=await window.movie.slice(i,i+1024*1024).arrayBuffer()
        return new Uint8Array(b).toBase64()
      },i)
      await output.writeFile(Buffer.from(b64,'base64'))
    }
  }finally{await output.close()}
  assert.equal((await fs.stat(temp)).size,info.byteLength)
  if(ext==='mp4'&&frameRate===60){
    const data=await fs.readFile(temp)
    try{
      info.timing=alignCapture(data)
    }catch(err){
      console.warn('Leaving the browser timestamps in place for this recorder format.',err.message)
    }
    if(info.timing)await fs.writeFile(temp,data)
  }
  await fs.rename(temp,destination)
  await fs.writeFile(path.join(folder,base+'.json'),JSON.stringify(info,null,2))
  console.log('Saved',destination)
}
try{await shoot()}finally{await close()}
