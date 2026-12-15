// Publish compact measurements only after the browser and installation
// checks. Drop local profile paths, transient process IDs and raw timelines.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const read=name=>JSON.parse(fs.readFileSync('.cache/qa/'+name+'.json','utf8'))
const sha256=data=>createHash('sha256').update(data).digest('hex')
function tree(root='dist/'){
  const files=fs.readdirSync(root,{withFileTypes:true,recursive:true}).filter(entry=>entry.isFile())
  const list=files.map(f=>{
    const name=(f.parentPath.replace(/\/$/,'')+'/'+f.name).slice(root.length)
    const data=fs.readFileSync(root+name)
    return {name,size:data.length,sha256:sha256(data)}
  }).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)
  return {files:list.length,bytes:list.reduce((a,b)=>a+b.size,0),sha256:sha256(JSON.stringify(list))}
}
// An independent check of the delivered files needs only Node. Do not
// consult or refresh temporary browser logs when verifying a handoff.
const reportPath='documentation/measurements.json'
const moviePath='documentation/The Ninth Bell.mp4'
const galleryRoot='documentation/screenshots/'
if(process.argv.includes('--verify')){
  const saved=JSON.parse(fs.readFileSync(reportPath,'utf8'))
  assert.deepEqual(tree(),saved.build,'The production folder differs from the measured build.')
  assert.deepEqual(tree(galleryRoot),saved.gallery,'The gallery differs from the measured gallery.')
  if(process.argv.includes('--skip-movie')){
    console.log('Matched',saved.build.files,'production files and',saved.gallery.files,'gallery files. Local movie check skipped.')
    process.exit(0)
  }
  const movie=fs.readFileSync(moviePath)
  assert.equal(movie.length,saved.movie.byteLength)
  assert.equal(sha256(movie),saved.movie.sha256,'The movie differs from the measured recording.')
  console.log('Matched',saved.build.files,'production files,',saved.gallery.files,'gallery files and the gameplay movie.')
  process.exit(0)
}
function automated(name){
  const {checks,viewport,loadedMs,requests,errors,failed,offline,frames}=read(name)
  assert.equal(errors.length+failed.length+offline.length,0)
  assert.equal(frames.length,74)
  assert.equal(checks.length,13)
  return {viewport,loadedMs,requests,errors,failed,offline,frames:frames.length,checks}
}
function measured(name){
  const {width,height,pixel,quality,sec,loadMs,samples}=read('profile-'+name+'-1440-2')
  assert.ok(samples.length>=13&&sec>=4)
  return {width,height,pixel,quality,sec,loadMs,samples}
}
function summary(records){
  const sorted=records.map(r=>r.ms).sort((a,b)=>a-b)
  const n=sorted.length
  const elapsed=sorted.reduce((a,b)=>a+b,0)
  const frames=records.reduce((a,b)=>a+b.frames,0)
  return {frames,seconds:+(elapsed/1000).toFixed(3),fps:+(frames*1000/elapsed).toFixed(2),
    medianMs:sorted[n>>1],p95Ms:sorted[Math.floor(n*.95)],maxMs:sorted.at(-1),over80ms:sorted.filter(t=>t>80).length}
}
function real(name,viewport,dpr){
  const ticks=read(name).times.filter(r=>r.t>150&&r.mode!=='title')
  const groups=[...new Set(ticks.map(r=>r.mode))]
  const modes=Object.fromEntries(groups.map(k=>[k,summary(ticks.filter(r=>r.mode===k))]))
  const bySite={}
  for(const site of new Set(ticks.map(r=>r.site))){
    const visits=ticks.filter(t=>t.site===site)
    const entries={}
    for(const mode of new Set(visits.map(r=>r.mode)))entries[mode]=summary(visits.filter(r=>r.mode===mode))
    bySite[site]=entries
  }
  const pressure=ticks.filter(r=>r.ms>80).map(({t,ms,mode,sim,site,quality,w,h})=>({t,ms,mode,sim,site,quality,w,h}))
  const resolutions=[...new Set(ticks.map(r=>[r.quality,r.w+' × '+r.h].join(' ')))]
  const presetChanges=[]
  for(let i=1;i<ticks.length;i++){
    const {quality,t,mode}=ticks[i],from=ticks[i-1].quality
    if(from!==quality)presetChanges.push({t,mode,from,quality,peakInFirstSixFramesMs:Math.max(...ticks.slice(i,i+6).map(r=>r.ms))})
  }
  return {viewport,dpr,resolutions,presetChanges,overall:summary(ticks),modes,bySite,pressure}
}
const {browser,checks,sizes,errors,failed}=read('desktop/report')
assert.equal(errors.length+failed.length,0)
const {width,height,lake,markers,duration,timing,byteLength}=read('recording/flight')
const playback=read('recording/playback')
assert.equal(playback.decodedPictures,timing.frames)
assert.equal(playback.width,width)
assert.equal(playback.height,height)
function player(engine){
  const check=read('recording/player-'+engine)
  assert.equal(check.seeks.length,5)
  assert.equal(check.width,width)
  assert.equal(check.height,height)
  assert.equal(check.remote.length+check.failed.length+check.decodeError,0)
  assert.ok(check.played)
  return check
}
const players={chrome:player('chrome'),webkit:player('webkit')}
const gallery=tree(galleryRoot)
assert.equal(gallery.files,75)
assert.ok(timing?.frames>1000&&markers.some(m=>m[0]==='landing'))
assert.equal(byteLength,fs.statSync(moviePath).size)
const support=read('support-ivy')
const geometry={testedTriangles:support.reduce((sum,g)=>sum+g.faces,0),
  joinedTriangles:support[0].faces,separateGroups:support.length-1,
  aboveWater:support.slice(1).filter(g=>g.p[1]-g.size[1]/2>-8.96).length}
assert.equal(geometry.aboveWater,0)
const shaft=read('shaft/variants-8749')
const shaders={opening:read('opening-8749').length,underground:shaft.reduce((n,t)=>n+t.additions.length,0),
  undergroundSamples:shaft.length,lights:[...new Set(shaft.map(s=>s.lights))]}
assert.equal(shaders.opening+shaders.underground,0)
// Measure the automatic scaler separately from normal frame pacing.
function scales(engine){
  const rows=read('scale-'+engine+'-8749')
  assert.equal(rows.length,33)
  const canvasResizes=rows.reduce((total,r)=>total+r.calls,0)
  assert.equal(canvasResizes,0)
  const summarize=rows=>({samples:rows.length,maxResizeMs:Math.max(...rows.map(r=>r.resize)),
    peakInFirstSixFramesMs:Math.max(...rows.map(r=>r.peak))})
  return {canvasResizes,scale:summarize(rows.filter(r=>r.quality===r.from)),
    preset:summarize(rows.filter(r=>r.quality!==r.from))}
}
const hills=read('hills-8749')
assert.equal(hills.length,12)
const swaps={width:1280,height:800,pairs:hills.length,
  maximumChangedPixelsAbove16:Math.max(...hills.map(t=>t.swap.bright)),
  largestMeanOfMaxChannelDelta:Math.max(...hills.map(t=>t.swap.mean)),samples:hills}
assert.ok(swaps.maximumChangedPixelsAbove16<swaps.width*swaps.height*.01)
const home=read('homecoming-8749')
assert.equal(home.end,'ending')
const arrival={poses:home.profile.length,firstUse:home.newObjects.filter(x=>x.mode==='landing'),paintings:home.gallery}
assert.deepEqual(arrival.firstUse,[])
const transitions={automatic:{chrome:scales('chrome'),webkit:scales('webkit')},arrival,swaps}
const data={build:tree(),gallery,geometry,shaders,transitions,desktop:{browser,checks,sizes},chrome:automated('journey'),webkit:automated('journey-webkit'),
  movie:{width,height,lake,markers,duration,timing,playback,players,byteLength,sha256:sha256(fs.readFileSync(moviePath))},samples:['auto','balanced','high'].map(measured),
  route:real('pace-auto',[1600,900],1),story:real('pace-auto-story',[1440,900],2),
  webkitStory:real('pace-auto-story-webkit',[1440,900],2),residency:read('residency'),circuits:read('circuits')}
for(const run of [data.story,data.webkitStory])assert(run.modes.ending&&run.modes.ritual&&run.modes.reunion)
assert.equal(data.residency.length,36)
assert.equal(data.circuits.length,6)
for(const [i,row] of data.circuits.entries()){
  assert.equal(row.site,i%2?'home':'priory')
  assert.equal(row.story,1)
  assert.equal(row.mode,'walk')
  assert.equal(row.sound,'running')
}
const freshness=fs.statSync('dist/index.html').mtimeMs
for(const test of ['journey','journey-webkit','desktop/report','recording/flight','recording/playback','opening-8749','shaft/variants-8749',
  'recording/player-chrome','recording/player-webkit',
  'scale-chrome-8749','scale-webkit-8749','hills-8749','homecoming-8749',
  'profile-auto-1440-2','profile-balanced-1440-2','profile-high-1440-2','pace-auto','pace-auto-story','pace-auto-story-webkit','residency','circuits','support-ivy']) {
  assert.ok(fs.statSync('.cache/qa/'+test+'.json').mtimeMs>=freshness,test+' predates the last build. Repeat this check before publication.')
}
const movieStamp=fs.statSync(moviePath).mtimeMs
assert.ok(movieStamp>=freshness,'The recording predates the last build.')
for(const test of ['playback','player-chrome','player-webkit']){
  assert.ok(fs.statSync('.cache/qa/recording/'+test+'.json').mtimeMs>=movieStamp,test+' predates the last recording.')
}
console.log(data.build)
console.log(data.route.overall,data.story.overall)
console.table(data.story.modes)
fs.writeFileSync(reportPath,JSON.stringify(data,null,2)+'\n')
