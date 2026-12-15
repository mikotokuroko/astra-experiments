import {crest} from './crest.js'
import {muteIcon,cogIcon,menuHTML,readingHTML} from './menu.js'
import {TAU,PI,angle,clamp,yawTo,smooth,hypot} from '../core/math.js'
const $=s=>document.getElementById(s)
const key=(k,label)=>`<span><kbd>${k}</kbd>${label}</span>`
const hint=(pairs)=>pairs.map(([k,v])=>key(k,v)).join('')
const scenes=new Set(['intro','ritual','ending','reunion'])
const captions={
  intro:[[2.8,6.4,'Eight bells welcomed each heir of House Orrel.'],[7.65,10.52,'There had once been nine.'],[13.6,16.75,'Sable was still waiting.']],
  ritual:[[.7,3.6,'Vesper Orrel.'],[4.4,8.4,'“I erased my name so they could leave.”'],[8.6,10.92,'The last bond breaks.']],
  reunion:[[.6,3.7,'For the first time in centuries, he owes us nothing.']],
  ending:[[1.4,5.1,'They used to ring for an heir.'],[7.1,11.5,'Tonight the bells rang for a guest.']]
}
const htmlCache=new Map()
function html(id,txt){
  if(htmlCache.get(id)===txt)return
  htmlCache.set(id,txt);$(id).innerHTML=txt
}
function show(id,v){const el=$(id);if(el.hidden===!!v)el.hidden=!v}
function toggle(el,cls,v){el.classList.toggle(cls,!!v)}
function opacity(id,n){$(id).style.opacity=String(clamp(n))}
function status(g){
  const s=g.mode,t=g.elapsed
  const v=g.canLand
  if(s==='walk')return g.prompt?key('E',g.prompt):''
  if(s==='perched')return key('Space','Take off')+'&emsp;'+key('E','Dismount')
  if(s==='flying'&&v)return key('F','Land at '+v.name)
  if(s==='landing'&&g.transition<.65)return key('F','Cancel landing')
  return ''
}
function hints(g){
  if(!g.prefs.hints)return ''
  if(g.mode==='walk'&&g.hintTime>0)return hint([['WASD','Move'],['Drag','Look'],['F','Call Sable'],['H','Controls']])
  if(g.mode==='flying'&&g.guided)return g.messageLife>0||g.canLand?'':'Following the river'
  if(g.mode==='flying'&&g.hintTime>0&&!g.canLand)return hint([['W S','Speed'],['A D','Bank'],['Space','Climb'],['Shift','Dive'],['G','Follow river']])
  if(g.mode==='walk'&&g.guideTime>0&&g.site==='crypt'&&!g.focus)return key('Shift','Run')
  return ''
}
function during(g){
  const s=g.mode,t=g.elapsed
  let travel='',line='',alpha=1
  const entry=captions[s]?.find(([a,b])=>t>=a&&t<=b)
  if(entry&&g.prefs.captions){
    line=entry[2];alpha=smooth(0,.42,t-entry[0])*smooth(0,.42,entry[1]-t)
  }
  if(s==='ending'&&t>11.84){travel='The Ninth Bell';alpha=smooth(11.84,12.62,t)}
  if(g.messageLife>0){
    alpha=smooth(0,.4,g.messageAge)*smooth(0,.62,g.messageLife)
    if(g.messageType==='location')travel=g.message
    else if(g.prefs.captions||g.messageType!=='line')line=g.message
  }
  html('travel',travel);html('caption',line);opacity('travel',alpha);opacity('caption',alpha)
}
function wayfinder(g){
  if(g.guideTime<=0||!['flying','walk'].includes(g.mode)||!g.waypoint){html('wayfinder','');return}
  const target=g.waypoint,pos=g.mounted?g.dragon:g.player
  const dist=hypot(pos.x-target[0],pos.z-target[2])
  if(dist<(g.onStair?.43:3)){html('wayfinder','');return}
  const yaw=g.mounted?g.yaw+g.freeYaw:g.walkYaw
  html('wayfinder',`<i class="bearing"></i>${g.objective}&ensp;·&ensp;${Math.round(dist)} m`)
  const bearing=angle(yaw-yawTo(pos,target[0],target[2]))
  $('wayfinder').firstElementChild.style.transform='rotate('+bearing+'rad)'
  opacity('wayfinder',smooth(0,.64,g.guideTime))
}
function puzzle(g){
  if(g.mode!=='puzzle'){html('engraving','');return}
  const label=g.progress.inserted?['Outer ring','Middle ring','Inner ring'][g.selected]:'The seal of House Orrel'
  const pairs=g.progress.inserted?[['↑ ↓','Choose ring'],['← →','Turn'],['E','Test seal'],['Esc','Leave']]:[['E','Set signet'],['Esc','Leave']]
  html('engraving',`${label}<em>${g.failureHint||''}</em><small>${pairs.map(a=>key(...a)).join('&emsp;')}</small>`)
}
export function createInterface(g,ctx){
  const canvas=$('world'),keys=new Set(),hub=new AbortController()
  const on=(target,action,cb,opt={})=>target.addEventListener(action,cb,{...opt,signal:hub.signal})
  let screen='',folio,drag=null,wasLocked=false,lockTrial=false
  const muted=()=>{document.querySelector('.mutebtn').innerHTML=muteIcon(g.prefs.muted)}
  document.querySelector('.cog').innerHTML=cogIcon;muted()
  function saveSettings(key){
    g.save();g.audio.settings(g.prefs);muted()
    if(key==='quality'){ctx.selectPreset(g.prefs.quality);ctx.invalidate?.()}
  }
  function lock(){
    if(lockTrial||!canvas.requestPointerLock||document.pointerLockElement===canvas||g.prefs.steering!=='locked'||['reading','puzzle'].includes(g.mode))return
    try{lockTrial=true;canvas.requestPointerLock()?.catch(()=>{lockTrial=false;g.notice('Drag to look around.',2)})}catch{lockTrial=false}
  }
  function release(){
    keys.clear();drag=null;wasLocked=false;lockTrial=false
    if(document.pointerLockElement===canvas)document.exitPointerLock()
  }
  on(document,'pointerlockchange',()=>{
    if(wasLocked&&!document.pointerLockElement&&g.playing)leave()
    wasLocked=document.pointerLockElement===canvas;lockTrial=false
  })
  on(document,'pointerlockerror',()=>{lockTrial=false;g.notice('Drag to look around.',2)})
  function command(c){
    if(c==='enter'&&g.mode==='title'){g.enter();canvas.focus();lock()}
    else if(c==='resume'){g.unpause();canvas.focus();lock()}
    else if(c==='back')g.escape()
    else if(c==='mute'){g.prefs.muted=!g.prefs.muted;saveSettings('muted')}
    else if(c==='recover')g.recover()
    else if(c==='confirm')g.restart()
    else if(c==='replay')g.replay()
    else if(c==='close')g.close()
    else if(c==='inspect'&&g.mode==='reading'&&!g.paused){
      g.showOriginal=!g.showOriginal
      canvas.focus({preventScroll:true})
    }
    else if(['options','controls','credits','restart'].includes(c))g.pause(c)
    if(g.paused)release()
    else if(['recover','confirm','replay','back','close'].includes(c)&&g.playing)lock()
    update()
  }
  on(document,'click',e=>{
    const button=e.target.closest('[data-command]')
    if(button)command(button.dataset.command)
    else if(e.target===$('book'))command('inspect')
  })
  on($('menu'),'input',e=>{
    const el=e.target,key=el.dataset.setting
    if(!key||!(key in g.prefs))return
    g.prefs[key]=el.type==='checkbox'?el.checked:el.type==='range'?Number(el.value):el.value
    saveSettings(key)
  })
  function keydown(e){
    if(!document.documentElement.dataset.ready||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return
    const k=e.code
    if(k==='Tab')return
    if(g.paused&&e.target.matches('input,select,button')&&!['Escape','KeyH','KeyM'].includes(k))return
    if(k==='Enter'&&e.target.matches('button'))return
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(k))e.preventDefault()
    if(e.repeat&&g.mode!=='puzzle')return
    if(k==='Escape'){g.escape();if(g.paused)release();update();return}
    if(k==='KeyM'){command('mute');return}
    if(k==='KeyH'){
      if(g.paused)g.unpause();else{g.pause('controls');release()}
      update();return
    }
    if(g.paused)return
    if(g.mode==='title'){if(k==='Enter'||k==='Space')command('enter');return}
    if(k==='KeyU'){
      if(g.mode==='reading')command('inspect')
      else {g.prefs.hud=!g.prefs.hud;saveSettings('hud')}
      return
    }
    if(g.cinematic){if(['Space','Enter','KeyE'].includes(k))g.skip();return}
    if(g.mode==='reading'){if(['Space','KeyE','Enter'].includes(k))g.close();return}
    if(g.mode==='puzzle'){
      if(['KeyW','ArrowUp'].includes(k))g.chooseRing(g.selected-1)
      if(['KeyS','ArrowDown'].includes(k))g.chooseRing(g.selected+1)
      if(['KeyA','ArrowLeft'].includes(k))g.turnRing(-1)
      if(['KeyD','ArrowRight'].includes(k))g.turnRing(1)
      if(['KeyE','Enter','Space'].includes(k)&&!e.repeat)g.confirmPuzzle()
      return
    }
    keys.add(k)
    if(k==='KeyE')g.interact()
    if(k==='KeyF')g.callOrLand()
    if(k==='Space')g.jumpOrLaunch()
    if(k==='KeyG')g.toggleGuideFlight()
    if(k==='KeyQ'&&g.mode==='flying'){g.glide=!g.glide;g.guided=false;g.notice(g.glide?'Gliding':'Powered flight',1.7)}
    if(k==='KeyC'){
      if(g.mode==='walk')g.firstPerson=!g.firstPerson
      else if(g.mounted)g.cameraMode=(g.cameraMode+1)%4
    }
    if(k==='KeyR')g.guide()
  }
  on(window,'keydown',keydown);on(window,'keyup',e=>keys.delete(e.code))
  on(canvas,'contextmenu',e=>e.preventDefault())
  function puzzlePoint(e){
    const base=g.location.points.seal, cam=ctx.camera
    const sc=innerHeight/(2*Math.tan(cam.fov*PI/360)*Math.max(.05,cam.position.z-base[2]-.18))
    const x=(e.clientX-innerWidth*.5)/sc+cam.position.x,y=(e.clientY-innerHeight*.5)/sc-(cam.position.y-base[1])
    return [hypot(x,y),Math.atan2(y,x)]
  }
  on(canvas,'pointerdown',e=>{
    if(g.paused)return
    if(g.mode==='title'){if(e.button===0)command('enter');return}
    if(g.mode==='puzzle'){
      const [r,a]=ctx.lock.pick(e.clientX,e.clientY)||puzzlePoint(e)
      if(r<.29)g.confirmPuzzle()
      else if(r<1.36){g.chooseRing(r>.89?0:r>.59?1:2);drag={ring:true,last:a,delta:0}}
    }else if(g.mode==='reading'){command('inspect');return}
    else{
      if(g.prefs.steering==='locked')lock()
      drag={free:e.button===2,x:e.clientX,y:e.clientY}
    }
    canvas.setPointerCapture(e.pointerId)
  })
  on(canvas,'pointermove',e=>{
    if(g.paused)return
    if(drag?.ring){
      const [,a]=puzzlePoint(e)
      drag.delta+=angle(a-drag.last);drag.last=a
      if(Math.abs(drag.delta)>TAU/18){const sign=Math.sign(drag.delta);g.turnRing(sign);drag.delta-=sign*TAU/9}
    }else if(drag||document.pointerLockElement===canvas){
      // WebKit's unlocked pointer events can report zero movement even
      // as the cursor moves. Captured pointers have fixed client coordinates.
      const locked=document.pointerLockElement===canvas
      const dx=locked?e.movementX:e.clientX-drag.x
      const dy=locked?e.movementY:e.clientY-drag.y
      if(drag){drag.x=e.clientX;drag.y=e.clientY}
      if(Math.abs(dx)<480&&Math.abs(dy)<480)g.look(dx,dy,drag?.free||!!(e.buttons&2))
    }
  })
  on(window,'pointerup',()=>drag=null);on(window,'pointercancel',()=>drag=null)
  let lastWheel=0
  on(canvas,'wheel',e=>{
    if(g.mode==='puzzle'&&!g.paused){e.preventDefault();if(performance.now()-lastWheel>105){g.turnRing(Math.sign(e.deltaY));lastWheel=performance.now()}}
  },{passive:false})
  function leave(){
    keys.clear();drag=null
    if(g.playing){g.pause();release();g.save();update()}
  }
  on(window,'blur',leave)
  on(document,'visibilitychange',()=>{if(document.hidden)leave()})
  const down=(...codes)=>codes.some(k=>keys.has(k))?1:0
  function sample(){
    const left=down('ArrowLeft')-down('ArrowRight'),up=down('ArrowUp')-down('ArrowDown')
    const shift=down('ShiftLeft','ShiftRight')
    return {x:down('KeyD')-down('KeyA'),z:down('KeyW')-down('KeyS'),run:!!shift,look:left,tilt:up,
      bank:down('KeyA','ArrowLeft')-down('KeyD','ArrowRight'),climb:down('Space','ArrowUp')-down('ShiftLeft','ShiftRight','ArrowDown'),throttle:down('KeyW')-down('KeyS')}
  }
  function update(){
    const s=g.mode
    show('arrival',s==='title'&&!g.paused)
    if(s==='title')html('begin',g.titleSave?'Continue':'Enter')
    show('menu',g.paused);show('book',s==='reading'&&!g.showOriginal&&!g.paused)
    if(screen!==g.screen){
      screen=g.screen
      $('menu').innerHTML=screen?menuHTML(g):''
      if(screen)$('menu').querySelector('button,input,select')?.focus({preventScroll:true})
      else canvas.focus({preventScroll:true})
    }
    if(folio!==g.folio){folio=g.folio;html('book',folio?readingHTML(folio):'')}
    if((s==='puzzle'||s==='reading')&&(wasLocked||keys.size))release()
    toggle(document.body,'restored',g.restored)
    toggle($('cinema'),'on',scenes.has(s))
    show('hud',!g.paused&&s!=='title'&&s!=='reading'&&(g.prefs.hud||s==='puzzle'))
    if(g.paused)return
    const before=['ending','ritual'].includes(s)?smooth(.963,1,g.transition):0
    const after=1-smooth(.035,g.prefs.reduced?.24:.48,g.time-g.cutAt)
    opacity('curtain',s==='intro'?1-smooth(.12,1.52,g.elapsed):Math.max(before,after))
    html('verb',status(g));html('hints',hints(g))
    html('skipper',scenes.has(s)?key('Space','Skip'):'')
    wayfinder(g);during(g);puzzle(g)
  }
  return {update,sample,command,dispose:()=>hub.abort()}
}
