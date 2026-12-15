// The player can inspect these surfaces from less than a metre away.
// Bake the ink and fibres together. No canvas painting during startup.
import {chromium} from 'playwright'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {letter,testimony,lineage,recoveredName} from '../src/core/house.js'
import {illuminate} from './copyist.mjs'

const project=fileURLToPath(new URL('..',import.meta.url))
const write=process.argv.includes('--write'),check=process.argv.includes('--check')
const target=resolve(project,write||check?'public/assets/textures/records':'.cache/records')
await mkdir(target,{recursive:true})
const types=[
  ['Scribe','italianno','400-normal'],
  ['Keeper','cormorant-garamond','500-italic'],
  ['Seal','cinzel','500-normal']
]
const faces=await Promise.all(types.map(async([name,p,face])=>[
  name,(await readFile(resolve(project,'node_modules/@fontsource/'+p+'/files/'+p+'-latin-'+face+'.woff2'))).toString('base64')
]))
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio']})
try{
  const page=await browser.newPage()
  await page.route('**/*',r=>r.abort())
  await page.evaluate(async fonts=>{
    for(const [face,data] of fonts) {
      const f=new FontFace(face,'url(data:font/woff2;base64,'+data+')')
      await f.load()
      document.fonts.add(f)
    }
  },faces)
  for(const name of ['letter','oath','register','restored','ledger']){
    const data=await page.evaluate(illuminate,{name,letter,testimony,lineage,recoveredName})
    const bytes=Buffer.from(data.image,'base64')
    const file=resolve(target,name+'.webp')
    const sha=buf=>createHash('sha256').update(buf).digest('hex')
    if(check)assert.equal(sha(bytes),sha(await readFile(file)),name)
    else await writeFile(file,bytes)
    console.log(name,data.width+' × '+data.height,bytes.length+' bytes',sha(bytes).slice(0,12))
  }
}finally{await browser.close()}
