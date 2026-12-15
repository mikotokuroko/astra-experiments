/**
 * Inspect the integrated world with a local lab camera and check game asset
 * requests. Uses the main game's diagnostic interface in a temporary profile.
 * Use --production for a local, read-only dist/ replay, or supply ORREL_URL
 * for a live development or preview server.
 */
import { browserSession } from '../browser.mjs'
import { strict as assert } from 'node:assert'
import { readdirSync } from 'node:fs'
const production=process.argv.includes('--production')
const base=production?'dist':'public'
const url=production?'http://build.invalid/':(process.env.ORREL_URL || 'http://127.0.0.1:5189/')
if (!production && !/^(localhost|127\.0\.0\.1)$/.test(new URL(url).hostname)) throw Error('Use local game server')
const {page,launch,shot,close,errors,failed}=await browserSession({width:1280,height:800,url})
const req=new Set()
page.on('response',r=>{if(r.ok()) req.add(new URL(r.url()).pathname)})
const shots={
  hall:['home',[1.85,222.30,649.5],[0,223.77,666],64],
  books:['home',[-8.78,221.70,622.68],[-10,221.04,622.99],49],
  garden:['home',[-17.30,221.68,625.50],[-19.45,221.36,627.26],49],
  register:['home',[-1.35,221.87,664.42],[.43,221.26,667],44],
  shrine:['priory',[4.11,11.64,-748.6],[8.15,11.33,-750.82],54],
  cloister:['priory',[18.7,10.44,-728],[16.5,9.77,-743],64],
  cliff:['home',[58,180,506],[4,160,621],52],
}
try {
  if(production){
    // Serve the actual minified build directly to this temporary context.
    // No listener, no public exposure and no requests to remote hosts.
    await page.route('**/*',async route=>{
      const target=new URL(route.request().url())
      if(['blob:','data:'].includes(target.protocol))return route.continue()
      const path=target.pathname==='/'?'/index.html':target.pathname
      if(target.origin!==new URL(url).origin||!/^\/(index\.html|crest\.svg|assets\/[a-zA-Z0-9_./-]+)$/.test(path)||path.includes('..')){
        failed.push(target.href)
        return route.abort()
      }
      try {return await route.fulfill({path:base+path})}
      catch {return route.fulfill({status:404,body:'Missing file'})}
    })
  }
  // Pin this one Playwright page to the version it opens. Developers can
  // continue saving files while the local capture pass is running.
  if(!production)await page.routeWebSocket(/ws:\/\/(127\.0\.0\.1|localhost):[0-9]+\//, client=>{
    const server=client.connectToServer()
    server.onMessage(msg=>{
      const event=JSON.parse(msg)
      if(!['update','full-reload'].includes(event.type))client.send(msg)
    })
  })
  await launch()
  const inventory=await page.evaluate(()=>{
    const o=window.orrel
    o.freeze()
    const rows=[]
    for(const [id,piece] of Object.entries(o.world)) {
      piece.root.traverse(node=>{
        if(!node.isMesh)return
        const m=node.material
        if(!m?.name)return
        if(/gothic_statue|fern_02|chandelier|Armchair|GothicCabinet|book_encyclopedia|Ivory wax|Orrel flame|Antique brass|[Cc]rag|[Ll]edge|[Ii]vy|[Qq]uill/.test(m.name+' '+node.name)) rows.push([id,node.name,m.name,node.count||1])
      })
    }
    return {rows,missing:o.stats.problems,loadMs:o.stats.load}
  })
  // A successful fetch alone could be a model sitting unused in memory.
  // Match a single material per imported model, counting instances only once.
  const signatures={
    books:['home',/book_encyclopedia_set_01_cover/],
    candles:['home',/Antique brass/],
    chair:['home',/Armchair_01/],
    cabinet:['home',/GothicCabinet_01/],
    chandelier:['home',/lantern_chandelier_01$/],
    statue:['priory',/gothic_statue/],
    fern:['priory',/fern_02/],
    planter:['home',/fern_02/],
    ivy:['priory',/ivy$/i],
    quill:['home',/quill$/i],
    crag:['terrain',/\bCrag\b/],
    ledge:['terrain',/\bLedge\b/],
  }
  const counts={}
  for(const [name,[site,pattern]] of Object.entries(signatures)){
    counts[name]=inventory.rows.reduce((n,[area,node,mat,count])=>
      n+(site===area && pattern.test(node+' '+mat) ? count : 0),0)
  }
  console.log('Scene instances',counts, 'Load (ms)',Math.round(inventory.loadMs))
  if(process.argv.includes('--verbose'))console.log('Scene meshes',JSON.stringify(inventory))
  const missing=[]
  for(const dir of ['textures/surfaces','models/scans','environments']) {
    for(const name of readdirSync(base+'/assets/'+dir).filter(n=>!n.startsWith('.'))) {
      const path='/assets/'+dir+'/'+name
      if(!req.has(path))missing.push(name)
    }
  }
  console.log('Unrequested',missing)
  const names=process.argv.slice(2).filter(name=>name in shots)
  for(const id of names.length?names:Object.keys(shots)){
    // The shared development server may have just hot-reloaded.
    await page.waitForFunction(()=>window.orrel && document.getElementById('loading').hidden)
    await page.evaluate(([site,p,at,fov])=>{
      const {game:g,ctx,draw,freeze,fix}=window.orrel
      freeze()
      g._checkpoint(site)
      g.go('walk')
      g.firstPerson=true
      g.player.fromArray(p)
      g.player.y=site==='home'?220:9
      g.elapsed=1.8
      g.time=24.08
      if(ctx.quality!=='high')ctx.preset('high')
      fix({p,at,fov})
      for(let n=0;n<4;n++)draw(.08,true)
    },shots[id])
    await shot('.cache/assets/'+(production?'build-':'in-game-')+id+'.jpg')
  }
  assert.deepEqual(errors,[])
  assert.deepEqual(failed,[])
  assert.deepEqual(inventory.missing,[])
  if(process.argv.includes('--strict')){
    assert.deepEqual(missing,[])
    for(const [name,n] of Object.entries(counts))assert(n>0,'No placed mesh for '+name)
  }
} finally { await close() }

