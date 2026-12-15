/**
 * Build-time source acquisition. Runtime never accesses these hosts.
 * Run from the root with Node >=22. Do not publish the cache or preview media.
 */
import { mkdir, readFile, writeFile, rename, stat } from 'node:fs/promises'
import { dirname, basename } from 'node:path'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'

export const cache = '.cache/assets'
const UA = 'TheNinthBell-LocalAssetPrep/1.0 (private noncommercial)'
const allowed = ['api.polyhaven.com', 'cdn.polyhaven.com', 'dl.polyhaven.org', 'dl.polyhaven.com', 'api.sketchfab.com']
export async function source(url, file, md5) {
  const remote = new URL(url)
  if (remote.protocol !== 'https:' || !allowed.includes(remote.hostname)) throw new Error('Unexpected source ' + url)
  if (!file.startsWith(cache + '/') || file.includes('..')) throw new Error('Unsafe destination')
  if ((await stat(file).catch(()=>null))?.size > 0) {
    if (!md5 || createHash('md5').update(await readFile(file)).digest('hex') === md5) return file
  }
  await mkdir(dirname(file), {recursive:true})
  for(let attempt=0; attempt<3; ++attempt) {
    try {
      const res = await fetch(remote, {headers:{'User-Agent':UA}, signal:AbortSignal.timeout(120000)})
      if(!res.ok) throw new Error(res.status+' '+url)
      const data = Buffer.from(await res.arrayBuffer())
      if(md5 && createHash('md5').update(data).digest('hex') !== md5) throw new Error('Checksum mismatch ' + basename(file))
      await writeFile(file+'.part',data)
      await rename(file+'.part',file)
      return file
    } catch(e) {
      if(attempt === 2 || e.message.startsWith('40')) throw e
      await new Promise(r=>setTimeout(r, 1200 * (attempt+1)))
    }
  }
}
export async function pool(items, fn, n = 3) {
  const list = [...items]
  await Promise.all(Array.from({length:Math.min(n,list.length)}, async()=>{
    while(list.length) await fn(list.shift())
  }))
}
export const json = async file => JSON.parse(await readFile(file,'utf8'))
export const catalogue = async kind => json(await source('https://api.polyhaven.com/assets?t='+kind,cache+'/'+kind+'.json'))
export const files = async id => json(await source('https://api.polyhaven.com/files/'+id,cache+'/'+id+'/files.json'))
export const payload = async (id, ref, path) => source(ref.url,cache+'/'+id+'/'+(path||basename(new URL(ref.url).pathname)),ref.md5)
export const metadata = async id => json(await source('https://api.sketchfab.com/v3/models/'+id,cache+'/sketchfab/'+id+'.json'))
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const [, , operation, ...args] = process.argv
  if(operation==='previews'){
    const data = await catalogue(args.shift())
    await pool(args, async id=>{
      const obj = data[id]
      if(!obj) throw new Error('No such asset: '+id)
      await source(obj.thumbnail_url,cache+'/thumbs/'+id+'.webp')
    })
  } else if(operation==='metadata') {
    await pool(args, async id=>{ const m = await metadata(id); console.log(m.name,m.user.displayName,m.isDownloadable,m.license?.label,m.faceCount,m.vertexCount,m.description?.slice(0,280)) })
  } else if(operation==='files') {
    await pool(args, async id=>{ const data = await files(id); console.log(id,Object.keys(data).join(', ')) })
  } else throw new Error('Use previews, metadata or files followed by identifiers.')
}
