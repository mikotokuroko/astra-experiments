// Build in a fresh system temporary directory, outside the project's Node
// module tree. Run after npm run build. Pass --online to allow npm downloads.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {cpSync,mkdtempDisposableSync,readFileSync,readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'

const base=fileURLToPath(new URL('..',import.meta.url))
const scratch=mkdtempDisposableSync(join(tmpdir(),'orrel-build-'))
const offline=!process.argv.includes('--online')
const tree=folder=>{
  const root=join(folder,'dist')
  const entries=readdirSync(root,{withFileTypes:true,recursive:true}).filter(f=>f.isFile())
  return entries.map(f=>{
    const path=join(f.parentPath,f.name)
    const data=readFileSync(path)
    return {name:path.slice(root.length+1),size:data.length,sha256:createHash('sha256').update(data).digest('hex')}
  }).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)
}
try {
  for(const source of ['index.html','package.json','package-lock.json','vite.config.js','src','tests','public']){
    cpSync(join(base,source),join(scratch.path,source),{recursive:true,errorOnExist:true,force:false})
  }
  const npm=(...args)=>execFileSync('npm',args,{cwd:scratch.path,stdio:'inherit'})
  npm('ci','--no-fund','--no-audit',...(offline?['--offline']:[]))
  npm('test')
  npm('run','build')
  const dist=tree(base),clean=tree(scratch.path)
  assert(dist.length>75,'Expected the complete production build')
  assert.equal(clean.length,dist.length,'Inconsistent distribution file count')
  for(const [index,file] of dist.entries())assert.deepEqual(clean[index],file,'Mismatch in '+file.name)
  console.log('Verified clean rebuild',{offline,files:dist.length,bytes:dist.reduce((s,v)=>s+v.size,0),
    treeSHA256:createHash('sha256').update(JSON.stringify(dist)).digest('hex')})
}finally{
  scratch.remove()
}
