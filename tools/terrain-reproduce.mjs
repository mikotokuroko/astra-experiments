// Compare a complete, isolated bake with the local runtime. No files in
// public/ change, so this can run while the game is open. Requires Node 24.4+.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {copyFileSync,mkdirSync,mkdtempDisposableSync,readFileSync,readdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'

const scratch=mkdtempDisposableSync(join(tmpdir(),'orrel-valley-'))
const textures='public/assets/textures/terrain'
const scans='public/assets/models/scans'
const generated=join(scratch.path,textures)
const bytes=(folder,name)=>readFileSync(join(folder,name))
const files=['catchment.png','crests.bin','faults.png','firs.png','herbage.png','ledges.bin','relief.bin','ripples.png','squalls.png']
const digest=b=>createHash('sha256').update(b).digest('hex')
try {
  mkdirSync(join(scratch.path,scans),{recursive:true})
  const crags=join(scans,'crags.glb')
  copyFileSync(crags,join(scratch.path,crags))
  for(const name of ['bake','crests','foliage','understory','weather','faults','ripples']) {
    execFileSync(process.execPath,[resolve('tools/terrain-'+name+'.mjs')],{
      cwd:scratch.path,stdio:'inherit'
    })
  }
  assert.deepEqual(readdirSync(generated).sort(),files)
  let total=0
  for(const name of files) {
    const included=bytes(textures,name)
    const rebuilt=bytes(generated,name)
    console.log(digest(rebuilt),rebuilt.length,name)
    assert.ok(rebuilt.equals(included),'Rebuilt file differs from runtime asset '+name)
    total+=included.length
  }
  console.log(files.length,'matching terrain files,',total,'bytes with Node',process.version)
} finally {
  scratch.remove()
}
