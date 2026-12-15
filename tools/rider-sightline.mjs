import {Raycaster,Vector3} from 'three'

// The near camera frames the rider. The outer wings intentionally leave
// the image. Test the sightline to the head and chest against the actual
// membrane triangles, and check the lens clearance in wing-local space.
export function riderSightline(hero){
  const joints=['Cowl','Ribcage'].map(n=>hero.rider.getObjectByName(n))
  const wings=hero.root.children.filter(m=>m.name.startsWith('Hand and arm membrane'))
  const point=new Vector3(),cameraPoint=new Vector3(),axis=new Vector3()
  const caster=new Raycaster()
  const report={frames:0,blocked:0,rays:0,peak:0,nearest:1e3}
  function sample(cam,g){
    let edge=0,hitAny=false
    report.frames++
    for(const joint of joints){
      joint.getWorldPosition(point)
      axis.subVectors(point,cam.position)
      caster.set(cam.position,axis.normalize())
      caster.far=cam.position.distanceTo(point)
      const hit=caster.intersectObjects(wings,false)
      if(hit.length>0){
        if(!report.blocked)report.hit=[g.mode,g.elapsed,g.transition,hit[0].distance]
        report.blocked++;hitAny=true
      }
      report.rays++
      point.project(cam)
      edge=Math.max(edge,Math.abs(point.x),Math.abs(point.y))
    }
    for(const wing of wings){
      wing.worldToLocal(cameraPoint.copy(cam.position))
      const attr=wing.geometry.attributes.position
      for(let i=0;i<attr.count;i++){
        point.fromBufferAttribute(attr,i)
        const dist=point.distanceTo(cameraPoint)
        if(dist<report.nearest){
          report.nearest=dist
          report.where=[g.mode,g.transition,g.elapsed,g.site]
        }
      }
    }
    if(hitAny&&process.argv.includes('--trace'))console.log('obstructed',g.mode,...[g.elapsed,g.pitch,g.bank,g.yaw,g.speed,g.flap,g.beat,edge,...hero.root.worldToLocal(point.copy(cam.position)).toArray()].map(n=>+n.toFixed(3)))
    if(edge>report.peak){report.peak=edge;report.worst=[g.mode,g.elapsed,g.site]}
    return edge
  }
  return {sample,report}
}
