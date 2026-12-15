import * as THREE from 'three'
import {random} from './masonry.js'

export function painted(w,h,draw) {
  if (typeof document==='undefined')return null
  const canvas=document.createElement('canvas')
  canvas.width=w
  canvas.height=h
  draw(canvas.getContext('2d'),w,h,random(8681))
  const texture=new THREE.CanvasTexture(canvas)
  texture.colorSpace=THREE.SRGBColorSpace
  texture.anisotropy=4
  return texture
}
