// Drive the production game through public browser inputs. The diagnostic
// clock advances in exact 1/120 s steps so a long journey can be replayed
// quickly and consistently. No position, camera or milestone is assigned.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import {browserSession,state} from './browser.mjs'
const options=process.argv.slice(2)
const release=options.includes('--release')
const width=release?1680:1280,height=release?1050:800
const origin=process.env.ORREL_URL||'http://127.0.0.1:8749/'
const suffix=process.env.ORREL_BROWSER?'-'+process.env.ORREL_BROWSER:''
const folder=release?'documentation/screenshots':'.cache/journey'+suffix
const {page,context,launch,shot,close,errors,failed}=await browserSession({url:origin,width,height})
const offline=[],checks=[],frames=[],requests=new Set()
const successful=label=>{checks.push(label);console.log('✓',label)}
page.on('request',r=>{
  const url=new URL(r.url())
  if(url.protocol==='blob:'||url.protocol==='data:')return
  if(url.origin!==new URL(origin).origin)offline.push(url.href)
  requests.add(url.pathname)
})
async function pauseClock(){
  await page.evaluate(()=>window.orrel.freeze())
  await page.addStyleTag({content:'*{transition:none!important;animation:none!important}'})
}
async function tick(seconds=0,until=''){
  const result=await page.evaluate(({seconds,until})=>{
    const {game:g,ui,draw}=window.orrel
    const goal=until.startsWith('past ')?until.split(' ').slice(1).map(Number):null
    const match=()=>!until?false:goal?(g.player.x-goal[0])*goal[2]+(g.player.z-goal[1])*goal[3]>=0:until==='under'?Math.abs(g.dragon.z)<1:
      until==='arch'?g.dragon.z<95:
      until==='keystone'?g.dragon.z<59:
      until==='land'?g.canLand&&g.canLand.id===g.destId:
      until==='level'?g.canLand?.id===g.destId&&!g.guided:
      until.startsWith('find-')?g.focus===until.slice(5):g.mode===until
    const n=Math.round(120*seconds)
    const keys=ui.sample()
    let i=0
    while(i<n&&!match()){g.step(1/120,keys);i++}
    // Render the actual state, with a few updates for adaptive skin, lens
    // and reflection dampers that are normally driven by display refresh.
    const count=seconds>1?4:seconds>0?2:1
    for(let j=0;j<count;j++)draw(Math.max(.008,Math.min(.1,seconds/count)),true)
    return {t:g.time,matched:!!match(),focus:g.focus,mode:g.mode,story:g.story,site:g.site,p:g.player.toArray(),d:g.dragon.toArray(),speed:g.speed,
      yaw:g.yaw,walkYaw:g.walkYaw,walkPitch:g.walkPitch,pitch:g.pitch,bank:g.bank,glide:g.glide,guide:g.guided,paused:g.paused,ready:g.canLand?.id||'',rings:g.rings,inserted:g.progress.inserted,
      failures:g.failures,k:g.selected,first:g.firstPerson,camera:g.cameraMode,read:g.progress.read,screen:g.screen,keys,elapsed:g.elapsed,progress:g.progress}
  },{seconds,until})
  if(until)assert.ok(result.matched,'Expected '+until+', got '+JSON.stringify(result))
  return result
}
async function key(k,seconds=0){
  await page.keyboard.press(k)
  return tick(seconds)
}
async function hold(keys,seconds,until){
  if(!Array.isArray(keys))keys=[keys]
  for(const k of keys)await page.keyboard.down(k)
  try{return await tick(seconds,until)}finally{for(const k of keys)await page.keyboard.up(k)}
}
async function walk(target,back=false){return hold([back?'s':'w','Shift'],20,'find-'+target)}
async function capture(name){
  const info=await state(page)
  frames.push({name,mode:info.mode,site:info.site,stage:info.stage,frame:info.frames,camera:info.camera,graphics:info.graphics})
  await shot(path.join(folder,name+'.jpg'))
}
async function click(cmd){
  await page.locator('[data-command="'+cmd+'"]:visible').first().click({timeout:5000})
  return tick()
}
async function rotate(step){
  const {x,y,r}=await page.evaluate(()=>{
    const {ctx,game}=window.orrel
    const base=game.location.points.seal,cam=ctx.camera
    const px=innerHeight/(2*Math.tan(cam.fov*Math.PI/360)*(cam.position.z-base[2]-.18))
    return {x:innerWidth*.5,y:innerHeight*.5+px*(cam.position.y-base[1]),r:px*1.038}
  })
  await page.mouse.move(x+r,y)
  await page.mouse.down()
  for(let j=1;j<=16;j++){
    const phi=step*j/16*2*Math.PI/9
    await page.mouse.move(x+Math.cos(phi)*r,y+Math.sin(phi)*r)
  }
  await page.mouse.up()
  return tick(.45)
}
// Navigate with arrow turns quantised to one physical simulation tick.
// Pause at the tread ends to check player height, inscription and return.
async function waterStair(){
  const initial=await tick()
  async function turn(to){
    const delta=to-(await tick()).walkYaw
    const a=Math.atan2(Math.sin(delta),Math.cos(delta))
    return hold(a>0?'ArrowLeft':'ArrowRight',Math.abs(a)/2.03)
  }
  async function go(x,z,run=false){
    z-=740
    const {p}=await tick()
    const dx=x-p[0],dz=z-p[2]
    await turn(Math.atan2(-dx,-dz))
    const result=await hold(run?['w','Shift']:'w',20,'past '+[x,z,dx,dz].join(' '))
    assert.ok(Math.hypot(result.p[0]-x,result.p[2]-z)<.23,'Waypoint '+[x,z]+' from '+result.p)
    return result
  }
  await go(initial.p[0],-3.72)
  await go(10,-3.72,true)
  await go(10,-1.55)
  await go(18.21,-1.55,true);await tick(.5);await capture('15c-the-passage')
  await go(26.13,-1.55)
  await go(26.13,2.91)
  await capture('15d-the-water-stair')
  const landing=await go(26.13,8.79)
  assert.ok(Math.abs(landing.p[1]-4.44)<.01)
  await go(30.11,8.79);await turn(0)
  await go(30.11,.37)
  await capture('15e-the-flooded-chapel')
  const pool=await go(29.53,-3.44)
  assert.ok(Math.abs(pool.p[1]+.12)<.01)
  assert.ok(pool.progress.visited.includes('chapel'))
  assert.equal(pool.focus,'votive')
  await turn(.198)
  assert.ok((await key('c',.42)).first)
  await capture('15f-the-ferryman')
  await key('e',.46);await assertMode('reading')
  await capture('15g-the-account')
  await key('e',.3);assert.ok((await tick()).read.includes('votive'))
  await key('c',.24)
  await key('r',.72)
  assert.match(await page.locator('#wayfinder').textContent(),/Back to the cloister/)
  await key('r',.21)
  await go(30.114,-.631)
  await go(30.114,8.79,true)
  await go(26.128,8.79)
  await go(26.128,-1.57,true)
  assert.equal((await tick()).p[1],9)
  await go(10,-1.57,true);await go(10,-3.72)
  await go(initial.p[0],-3.72,true)
  await go(initial.p[0],initial.p[2]+740)
  await turn(initial.walkYaw)
  assert.equal((await tick()).story,initial.story)
  successful('Water stair, flooded chapel, first-person account, running ascent and return to the same story step')
}
async function assertMode(s){assert.equal((await tick()).mode,s)}
async function settings(){
  let s=await key('Escape')
  assert.ok(s.paused);await capture('26-pause')
  await click('options')
  await capture('27-settings')
  const setting=k=>page.locator('[data-setting="'+k+'"]')
  await setting('quality').selectOption('balanced')
  await setting('invert').check()
  await setting('reduced').check()
  await setting('sensitivity').focus()
  await page.keyboard.press('ArrowRight')
  await setting('music').focus()
  await page.keyboard.press('ArrowLeft')
  assert.equal(await page.evaluate(()=>window.orrel.ctx.quality),'balanced')
  const values=await page.evaluate(()=>window.orrel.game.prefs)
  assert.ok(values.reduced&&values.invert&&values.music<.76&&values.sensitivity>1)
  await page.setViewportSize({width:1024,height:660})
  await tick()
  const wide=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)
  assert.ok(wide)
  await page.setViewportSize({width,height})
  await setting('quality').selectOption(release?'high':'auto')
  await setting('invert').uncheck()
  await setting('reduced').uncheck()
  await key('Escape')
  await click('resume')
  await key('h')
  await capture('28-controls')
  assert.equal((await tick()).screen,'controls')
  await key('h')
  for(let i=0;i<3;i++){
    const before=await key('Escape')
    assert.ok(before.paused)
    const after=await tick(.23)
    assert.equal(before.t,after.t)
    await key('Escape')
  }
  let muted=await page.evaluate(()=>window.orrel.game.prefs.muted)
  await key('m')
  assert.notEqual(await page.evaluate(()=>window.orrel.game.prefs.muted),muted)
  await key('m')
  successful('Pause, resume, controls, settings, mute, resolution and resize')
}
async function freeFlight(){
  // Cross west over the forest, climb into the cloud bank and make a
  // right-hand turn above the ridge. Capture a separate lake run once
  // back at the terrace. All movement uses the regular input bindings.
  await key('u')
  await hold(['a','w'],.768)
  await hold('w',7)
  await tick(2);await capture('36-forest')
  await hold('Space',5.25);await capture('37-in-cloud')
  await hold('Space',2);await capture('37b-updraft')
  const high=await hold('Space',10.75)
  assert.ok(high.d[1]>630&&high.progress.visited.includes('peaks'))
  await hold('d',1.44);await capture('38-above-the-clouds')
  await hold('d',2.18);await tick(.87);await capture('38b-western-ridge')
  await hold('Shift',4.89);await capture('39-descent')
  await hold('Shift',4.06);await tick(1.29);await capture('40-rookglass')
  await key('u')
  await key('Escape');await click('recover')
  await walk('sable');await key('e');await tick(4,'perched')
  await key('Space');await tick(7,'flying');await tick(.45)
  await key('u')
  await hold(['w','Shift'],3);await hold('Shift',2)
  await tick(3.9);await capture('41-river')
  await tick(2)
  const lake=await hold('Shift',6.75)
  assert.ok(lake.d[1]<16&&lake.d[1]>3.5&&lake.d[2]<-40)
  await tick(1.2);await capture('42-hawking')
  await key('c',.5);await capture('43-lake')
  await key('c',.62);await capture('44-shore')
  await page.mouse.move(width*.62,height*.56)
  await page.mouse.down({button:'right'})
  await page.mouse.move(width*.62,height*.56+139,{steps:12})
  await hold('Shift',1.03);await capture('44b-reflection')
  await page.mouse.move(width*.62,height*.56,{steps:12})
  await page.mouse.up({button:'right'})
  await key('c',1.29);await capture('45-in-profile')
  await key('u')
  await key('Escape');await click('recover')
  successful('Climbed in and above cloud, banked over the mountains and skimmed the lake in free flight')
}
async function gallery(){
  await tick(.68)
  await hold('ArrowRight',.5);await walk('letter')
  await key('c');await hold(['ArrowRight','ArrowDown'],.247)
  await capture('46-letter');await key('e',.42)
  assert.equal((await tick()).mode,'reading')
  await capture('46b-message')
  await click('inspect');await tick(.59)
  assert.ok(await page.locator('#book').isHidden())
  await capture('46c-wax')
  await page.mouse.click(width*.59,height*.52);await tick(.56)
  assert.ok(await page.locator('#book').isVisible())
  await key('e',.38);await key('c')
  await hold(['ArrowLeft','ArrowUp'],.247)
  await hold(['Shift','a'],1.21);await hold(['Shift','w'],4.3)
  await capture('47-gallery')
  await walk('register');await capture('48-study')
  await key('e',.41);assert.equal((await tick()).mode,'reading')
  assert.match(await page.locator('#book').innerText(),/Let him choose/i)
  await key('u',.59);await capture('48b-oath')
  await key('e',.38)
  // Pass down the aisle between the register desk and the armchair.
  // The prior route around the curled tail changes the lateral offset.
  const margin=(await tick()).p[0]+2.67
  await hold(margin>0?'d':'a',Math.abs(margin)/3.58)
  await hold(['Shift','w'],(672.42-(await tick()).p[2])/(3.58*1.93))
  await hold('d',.60)
  await key('c');await hold('ArrowUp',.35)
  await capture('49-portrait')
  assert.equal((await tick()).focus,'portrait')
  await key('e',.39)
  assert.match(await page.locator('#book').innerText(),/Vesper Orrel/i)
  await capture('49b-vesper')
  const read=(await tick()).read
  assert.ok(['letter','register','portrait'].every(id=>read.includes(id)))
  await key('e',.11)
  await key('Escape');await click('recover')
  successful('Walked to the letter, crossed into the hall, read the register and inspected the portrait')
}
async function journey(){
  await launch()
  await pauseClock()
  const begin=await state(page)
  assert.equal(begin.mode,'title')
  console.log('Ready',Math.round(begin.ready)+' ms',begin.graphics)
  await capture('01-title')
  await page.locator('#begin').click()
  // Decoding the patch bank can finish before the audio device resumes.
  // WebKit briefly reports 'interrupted' while negotiating the output.
  await page.waitForFunction(()=>window.orrel.audio.stats().ready)
  const first=await page.evaluate(()=>window.orrel.audio.stats().state)
  if(first!=='running')console.log('Waiting for device',first)
  await page.waitForFunction(()=>window.orrel.audio.stats().state==='running',null,{timeout:6000})
  assert.equal(await page.evaluate(()=>window.orrel.audio.stats().state),'running')
  successful('Title resolves and a real button click starts Web Audio')
  await tick(1.36);await capture('01b-storm')
  await tick(2.16);await capture('02-rookglass')
  await tick(1.08)
  await tick(6.22);await capture('02b-the-terrace')
  await tick(1.73);await capture('03-amber-eye')
  await tick(1.85);await capture('04-sable')
  await tick(6,'walk');await tick(.68);await capture('05-terrace')
  await settings()
  const start=await tick()
  assert.equal((await key('c')).first,true)
  assert.equal((await key('c')).first,false)
  await key('Space',.33)
  assert.ok((await tick()).p[1]>220.25)
  await tick(.53)
  await page.mouse.move(width*.5,height*.53)
  await page.mouse.down()
  await page.mouse.move(width*.5+68,height*.53-24,{steps:6})
  await page.mouse.up()
  const changed=await page.evaluate(()=>window.orrel.game.walkYaw)
  assert.ok(Math.abs(changed+2.12)>.1)
  await page.mouse.down();await page.mouse.move(width*.5,height*.53,{steps:6});await page.mouse.up()
  await key('f',.4)
  assert.ok(await page.evaluate(()=>window.orrel.game.summon>0))
  await hold('w',5,'find-sable')
  await tick(.26);await tick(.26);await capture('06-recognition')
  await key('e',1.76);await capture('07-mount')
  await tick(3,'perched');await tick(.42);await capture('08-perched')
  successful('Jump, camera drag, first person, call, walk to the saddle and mount')
  await key('Space',2.06);await capture('09-takeoff')
  await tick(1.79);await capture('10-downstroke')
  await tick(4,'flying')
  const speed=(await tick()).speed
  assert.ok((await hold('w',1.4)).speed>speed)
  assert.ok((await hold('s',1.23)).speed<speed)
  assert.ok((await hold(['a','Space'],.67)).bank>.5)
  const dive=await hold(['d','Shift'],.79)
  assert.ok(dive.bank<-.5&&dive.pitch<-.3)
  assert.ok((await key('q',.6)).glide);await key('q')
  for(let i=1;i<=4;i++)assert.equal((await key('c',.12)).camera,i%4)
  await page.mouse.down({button:'right'})
  await page.mouse.move(width*.62,height*.56,{steps:6})
  await page.mouse.up({button:'right'})
  assert.ok(await page.evaluate(()=>Math.abs(window.orrel.game.freeYaw)>.1))
  await key('g',1.9);await capture('11-ravine')
  await tick(21,'arch');await capture('11b-the-arch')
  await tick(3,'keystone');await capture('11c-the-keystone')
  await tick(9,'under')
  const under=await tick()
  assert.ok(under.d[1]<83&&Math.abs(under.d[0])<50)
  await capture('12-beneath-the-span')
  await key('c');await key('c');await key('c');await capture('12b-crossing')
  await key('c')
  successful('Speed, braking, both banks, pitch, glide, camera modes, free look and under-bridge passage')
  await tick(28,'land');await capture('13-priory-approach')
  assert.equal((await key('f',.61)).mode,'landing')
  assert.equal((await key('f',.12)).mode,'flying')
  await tick(3,'land')
  await key('f')
  const duration=await page.evaluate(()=>window.orrel.game.approach.duration)
  await tick(duration*.63);await capture('13b-approach')
  await tick(duration*.15);await capture('14-flare')
  await tick(duration*.22+.41);await capture('14b-touchdown')
  await tick(14,'perched')
  await key('e');await tick(3,'walk');await tick(.65)
  assert.equal(await page.locator('#verb').textContent(),'')
  await capture('15-drowned-priory')
  successful('Landing cancellation, retry, touchdown and dismount')
  await hold('w',2.38)
  await capture('15b-the-court')
  await waterStair()
  await walk('lift')
  await capture('16-iron-lift')
  await key('e',3.45);await capture('17-descent')
  await tick(1.01);await capture('17b-lower-shaft')
  await tick(4,'walk')
  await tick(.94);assert.equal(await page.locator('#verb').textContent(),'');await capture('18-sepulchre')
  await hold('w',4.18);await hold('a',.59)
  const ledger=await tick()
  assert.equal(ledger.focus,'records')
  await key('e',.4);await capture('19-ledger')
  const hudBefore=await page.evaluate(()=>window.orrel.game.prefs.hud)
  await key('u',.54)
  assert.ok(await page.locator('#book').isHidden())
  await capture('19b-the-sketch')
  await key('u',.45)
  assert.equal(await page.evaluate(()=>window.orrel.game.prefs.hud),hudBefore)
  assert.ok(await page.locator('#book').isVisible())
  assert.ok((await tick()).read.includes('records'))
  await key('e',.4)
  await hold('d',.59)
  await walk('seal')
  await key('e',.81)
  await capture('20-register')
  assert.ok((await key('e',.69)).inserted)
  assert.equal((await key('e',.35)).failures,1)
  await capture('21-catches')
  await key('Escape',.44)
  await assertMode('walk')
  await key('e',.61)
  const dial=await rotate(-2)
  assert.deepEqual(dial.rings,[0,7,4])
  await key('ArrowDown');await key('ArrowRight');await key('ArrowRight')
  await key('ArrowDown')
  for(let i=0;i<4;i++)await key('ArrowLeft')
  assert.deepEqual((await tick(.72)).rings,[0,0,0])
  await capture('22-aligned')
  await key('e',1.82)
  await capture('23-gate')
  await tick(3,'walk')
  assert.equal((await tick()).story,3)
  successful('Physical lift, record inspection, wrong solution, cancel, mouse drag, keyboard detents and gate')
  await walk('tree');await capture('23b-the-branch')
  await key('e',2.24);await capture('23c-restoration')
  await tick(4.04)
  await capture('24-family-tree')
  await tick(1.22);await capture('25-the-bell')
  await tick(6,'walk')
  await walk('lift',true)
  await key('e',2.19);await capture('25b-ascent');await tick(7,'reunion')
  await tick(3.26);await capture('29-release')
  await tick(7.39);await capture('30-sable-returns')
  await tick(5,'walk');await tick(1.11);await capture('31-choice')
  assert.equal((await tick()).story,5)
  await walk('sable');await key('e');await tick(4,'perched')
  await key('Space');await tick(7,'flying')
  await key('g');await tick(23,'under')
  await tick(6.25);await capture('32-homeward')
  await tick(15,'level');await key('f')
  await tick(20,'ending')
  await tick(8.68);await capture('33-belfry')
  await tick(4.56);await capture('34-ending')
  await tick(3,'perched');await tick(.89)
  assert.equal((await tick()).story,6)
  successful('Name restored, voluntary return, remount, second crossing and completed homecoming')
  await key('Space');await tick(7,'flying');await tick(.45)
  await capture('35-free-flight')
  await freeFlight()
  await gallery()
  const safe=await tick()
  assert.ok(!safe.paused&&safe.mode==='walk'&&safe.site==='home'&&safe.story===6)
  await key('Escape');await click('replay');await tick(1)
  assert.equal((await key('Space',.56)).story,6)
  await assertMode('walk')
  const persisted=await page.evaluate(()=>JSON.parse(localStorage.getItem('house.orrel.v1')))
  assert.equal(persisted.progress.stage,6)
  assert.ok(persisted.progress.read.includes('records'))
  assert.ok(persisted.progress.read.includes('votive')&&persisted.progress.visited.includes('chapel'))
  assert.ok(persisted.prefs.music<.76)
  successful('Post-story flight, return to safety, intro replay and progress persistence')
  await page.reload()
  await page.waitForFunction(()=>window.orrel&&document.getElementById('loading').hidden,null,{timeout:60000})
  await pauseClock()
  assert.equal(await page.locator('#begin').textContent(),'Continue')
  await key('Enter',.81)
  assert.equal((await tick()).story,6)
  await key('Escape');await click('restart');await click('back')
  assert.equal((await tick()).story,6)
  await click('restart');await click('confirm')
  assert.equal((await tick()).story,0)
  await key('Space',.68)
  await assertMode('walk')
  successful('Reload, continued save, cancelled restart and confirmed new game')
  assert.deepEqual(errors,[]);assert.deepEqual(failed,[]);assert.deepEqual(offline,[])
  assert.ok(requests.size>35)
  successful('All local requests resolved with no page or console errors')
  const summary={checks,origin,viewport:[width,height],loadedMs:Math.round(begin.ready),requests:requests.size,errors,failed,offline,frames}
  await fs.mkdir('.cache/qa',{recursive:true})
  await fs.writeFile('.cache/qa/journey'+suffix+'.json',JSON.stringify(summary,null,2))
}
try{
  await journey()
}catch(err){
  console.error('FAILED after '+checks.length+' checks',err)
  console.error(await state(page).catch(()=>null))
  await shot('.cache/qa/failure.jpg').catch(()=>{})
  process.exitCode=1
}finally{await close()}
