const button=(id,text)=>`<button data-command="${id}">${text}</button>`
const rule='<div class="rule" aria-hidden="true"><span></span></div>'
const guideRows=o=>Object.entries(o).map(([k,v])=>`<p>${v} <kbd>${k}</kbd></p>`).join('')
const title=(name,header='House Orrel')=>`<div class="caps">${header}</div><h2>${name}</h2>`
const label=(name,html)=>`<label class="setting">${name}${html}</label>`
const range=(key,name,value,low=0,high=1)=>label(name,`<input type="range" min="${low}" max="${high}" step=".01" data-setting="${key}" value="${value}">`)
const select=(key,name,value,items)=>label(name,`<select data-setting="${key}">${Object.entries(items).map(([k,text])=>`<option value="${k}" ${k===value?'selected':''}>${text}</option>`).join('')}</select>`)
const check=(key,name,value)=>label(name,`<input data-setting="${key}" type="checkbox" ${value?'checked':''}>`)
export const muteIcon=muted=>`<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.45"><path d="M3 11H8L14 6V22L8 17H3Z"/>${muted?'<path d="M18 11L24 17M24 11L18 17"/>':'<path d="M18 10Q22 14 18 18M21 6Q29 14 21 22"/>'}</svg>`
export const cogIcon=`<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.4"><circle cx="14" cy="14" r="4.1"/><path d="M12 2H16L17 5 20 6 23 5 25 9 23 11 23 16 25 19 23 22 20 21 17 23 16 26H12L11 23 8 21 5 22 3 19 5 16 5 11 3 9 5 5 8 6 11 5Z"/></svg>`
export function menuHTML(g){
  const p=g.prefs,screen=g.screen,back=`<button data-command="back" class="back">Esc &ensp; ${g.mode==='title'?'Close':'Back'}</button>`
  let html=''
  if(screen==='pause'){
    html=title('The Ninth Bell',g.site==='crypt'?'The Sepulchre':g.mode==='flying'?'The Orrel Valley':g.site==='home'?'Rookglass':'The Drowned Priory')
      +button('resume','Resume')+button('controls','Controls')+button('options','Settings')+button('recover','Return to last safe place')
      +button('replay','Replay introduction')+button('credits','Credits')+button('restart','Begin again')
      +(g.noSaving?'<p class="subdued">This browser has disabled local saves.</p>':'')
  }else if(screen==='options'){
    html=title('Settings')+select('quality','Graphics',p.quality,{auto:'Automatic',balanced:'Balanced',high:'High'})
      +range('master','Volume',p.master)+range('music','Music',p.music)+range('effects','Effects',p.effects)+check('muted','Mute all sound',p.muted)
      +range('sensitivity','Mouse sensitivity',p.sensitivity,.3,2.4)+select('steering','Mouse control',p.steering,{drag:'Click and drag',locked:'Capture pointer'})
      +check('invert','Invert vertical input',p.invert)+check('reduced','Reduced motion',p.reduced)
      +check('captions','Story captions',p.captions)+check('hints','Hints',p.hints)+check('hud','Show interface',p.hud)+back
  }else if(screen==='controls'){
    html=title('Controls')+`<div class="guide"><div><h3>On foot</h3>${guideRows({'W A S D':'Move',Shift:'Run',Space:'Jump',E:'Examine or mount',F:'Call Sable','Drag':'Look around','← ↑ ↓ →':'Turn camera',C:'Change view',R:'Show direction'})}</div>
    <div><h3>Riding</h3>${guideRows({Space:'Take off or climb',Shift:'Dive','W / S':'Speed up or brake','A / D':'Bank','Drag':'Steer and pitch','Right drag':'Free look',F:'Land or cancel',E:'Dismount',C:'Change view',G:'Follow the river',Q:'Glide'})}</div></div>
    <p class="subdued">H &nbsp; Controls &nbsp; · &nbsp; M &nbsp; Sound &nbsp; · &nbsp; U &nbsp; Hide interface &nbsp; · &nbsp; Esc &nbsp; Pause</p>`+back
  }else if(screen==='restart'){
    html=title('A new heir')+'<p>Begin the journey again? This replaces your saved story and keeps your preferences.</p>'+button('back','Keep my progress')+button('confirm','Start a new journey')
  }else if(screen==='credits'){
    html=title('Credits')+`<p>The Ninth Bell</p><p>An original story of House Orrel.</p>${rule}
    <p>Built with Three.js and Blender. Original character rigs, architecture, landscape, weather and score.</p>
    <p>Scanned objects and surfaces from Poly Haven. Belfast Sunset Pure Sky lights the valley.</p>
    <p class="subdued">Cinzel, Cormorant Garamond and Source Sans 3. Full credits and licences accompany the project in ASSETS.md.</p>`+back
  }
  return `<div class="folio ${screen==='controls'?'wide':''}">${html}</div>`
}
export function readingHTML([tag,heading,body,by]){
  return `<div class="folio">${title(heading,tag)}${rule}<p>${body}</p><p class="by">${by}</p><div class="pageActions"><button data-command="close" class="back">E &ensp; Put away</button><button data-command="inspect" class="back">U &ensp; View original</button></div></div>`
}
