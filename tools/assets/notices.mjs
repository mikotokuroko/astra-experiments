import { mkdir, copyFile, readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const destination='public/assets/licences/'
await mkdir(destination,{recursive:true})
for (const pkg of ['three','@fontsource/cinzel','@fontsource/cormorant-garamond','@fontsource/source-sans-3']){
  const src='node_modules/'+pkg+'/LICENSE'
  const dst=destination+pkg.split('/').pop()+'.txt'
  await copyFile(src,dst)
  assert.deepEqual(await readFile(dst),await readFile(src))
  console.log(dst)
}
