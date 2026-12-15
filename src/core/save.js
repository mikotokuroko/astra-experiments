import { SETTINGS } from './layout.js'
import { clamp } from './math.js'
export const SLOT='house.orrel.v1'
export const fresh=()=>({stage:0, site:'home',visited:['home'],read:[],rings:[2,7,4],intro:false,inserted:false,elapsed:0})
const allowed=(a,keys)=>[...new Set((Array.isArray(a)?a:[]).filter(k=>keys.includes(k)))]
const number=(n,def,a,b)=>Number.isFinite(n)?clamp(n,a,b):def
export function sanitise(data){
  const prefs={...SETTINGS}
  const p=data?.prefs||{}
  for(const k in prefs) if(typeof prefs[k]==='boolean'&&typeof p[k]==='boolean')prefs[k]=p[k]
  for(const k of ['master','music','effects'])prefs[k]=number(p[k],prefs[k],0,1)
  prefs.sensitivity=number(p.sensitivity,1,.3,2.4)
  if(['auto','high','balanced'].includes(p.quality))prefs.quality=p.quality
  if(['drag','locked'].includes(p.steering))prefs.steering=p.steering
  const s=data?.progress, progress=fresh()
  if(s && typeof s==='object'){
    progress.stage=Math.floor(number(s.stage,0,0,6))
    if(['home','priory','crypt'].includes(s.site))progress.site=s.site
    progress.visited=allowed(['home',progress.site,...(Array.isArray(s.visited)?s.visited:[])],['home','priory','crypt','bridge','peaks','falls','lake','arch','hall','clouds','chapel'])
    progress.read=allowed(s.read,['register','letter','records','tree','bell','grave','portrait','tablet','votive'])
    progress.intro=s.intro===true
    progress.elapsed=number(s.elapsed,0,0,1e8)
    if(Array.isArray(s.rings)&&s.rings.length===3&&s.rings.every(n=>Number.isInteger(n)&&n>=0&&n<=8))progress.rings=[...s.rings]
    if(progress.stage>=3)progress.rings=[0,0,0]
    progress.inserted=progress.stage>=3||s.inserted===true
  }
  return {prefs,progress}
}
export function load(){
  try{return sanitise(JSON.parse(localStorage.getItem(SLOT)))}catch{return sanitise()}
}
export function persist(game){
  try{localStorage.setItem(SLOT,JSON.stringify({prefs:game.prefs,progress:game.progress}));return true}catch{return false}
}
