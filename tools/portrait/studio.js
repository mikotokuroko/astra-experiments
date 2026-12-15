import {varnish} from './varnish.js'
import {alder,isolde} from './heirs.js'
import {hand} from './signet.js'
import {dress} from './dress.js'
import {hair} from './hair.js'
import {atelier} from './atelier.js'
import {sitter} from './sitter.js'
import {background,damage,cartouche,trimming} from './background.js'
export function portrait(variant,raw){
  const art=document.createElement('canvas')
  art.width=1200
  art.height=1560
  const a=atelier(art,1452)
  background(a,variant)
  const paint=()=>{
    const locks=hair(a,variant)
    locks.back()
    sitter(a,variant)
    locks.front()
    dress(a,variant)()
    if(variant===0)alder(a)
    if(variant===1)isolde(a)
    if(variant>1)hand(a,variant===3)
    if(variant===2)damage(a)
  }
  if(variant===1)a.local(594,0,.04,paint,-.946,1.045)
  else if(variant===0)a.local(-63,38,-.076,paint,1.143,1.018)
  else paint()
  cartouche(a,variant)
  trimming(a)
  if(!raw)varnish(atelier(art,4887),variant)
  return art
}
