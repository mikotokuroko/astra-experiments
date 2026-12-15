// One repeatable, single-channel blue-noise tile. On a torus, move the most
// crowded point into the emptiest spot. Visit and rank all 16,384 cells so
// any threshold keeps dots evenly spaced, including across tile boundaries.
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {randomSource} from '../src/core/math.js'

const size=128, count=size*size, mask=size-1, rng=randomSource(24971389)
const occupied=new Uint8Array(count), rank=new Uint8Array(count)
const energy=new Float64Array(count)
const kernel=[]
for(let j=-6;j<=6;j++)for(let i=-6;i<=6;i++){
  kernel.push([i,j,Math.exp(-(i*i+j*j)/(2*1.52**2))])
}
function change(index,on){
  const x=index&mask,y=index>>7
  occupied[index]=on
  for(const [i,j,w] of kernel){
    energy[((y+j)&mask)*size+((x+i)&mask)]+=on?w:-w
  }
}
function choose(crowded){
  let best=-Infinity, cell=-1
  for(let n=0;n<count;n++){
    if(occupied[n]!==crowded)continue
    const value=crowded?energy[n]:-energy[n]
    if(value>best){cell=n;best=value}
  }
  return cell
}

const initial=count/8
for(let n=0;n<initial;){
  const cell=Math.floor(rng()*count)
  if(!occupied[cell]){change(cell,1);n++}
}
for(let n=0;n<count;n++){
  const from=choose(1)
  change(from,0)
  const to=choose(0)
  change(to,1)
  if(from===to)break
}
const seed=occupied.slice(), density=energy.slice()
for(let n=initial-1;n>=0;n--){
  const cell=choose(1)
  rank[cell]=n>>6
  change(cell,0)
}
occupied.set(seed);energy.set(density)
for(let n=initial;n<count;n++){
  const cell=choose(0)
  rank[cell]=n>>6
  change(cell,1)
}
const frequencies=new Uint16Array(256)
let neighbour=0
for(let n=0;n<count;n++){
  frequencies[rank[n]]++
  const right=(n&~mask)|((n+1)&mask)
  neighbour+=(rank[n]-127.5)*(rank[right]-127.5)
}
const correlation=neighbour/count/(65535/12)
assert.ok(frequencies.every(n=>n===64)&&correlation<-.1)
writeFileSync('public/assets/environments/grain.r8',rank)
console.log('128 x 128 tile, uniform histogram, neighbour correlation',correlation.toFixed(3))

