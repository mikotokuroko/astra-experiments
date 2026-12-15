import { canGrow, patch, randomSource, smooth } from './geography.js'

// One placement function for the offline shadow bake and runtime rendering.
// Each tree is anchored to the same triangle that the pilot collides with.
export function plantForest(height, visit) {
  const random=randomSource(0x63ee83)
  const spacing=5.7
  let count=0
  for(let iz=-268;iz<=268;iz++) {
    for(let ix=-268;ix<=268;ix++) {
      const x=spacing*(ix+random()*.93),z=spacing*(iz+random()*.93)
      const y=height(x,z)
      if(y<1.3 || y>516 || !canGrow(x,z)) continue
      const dx=height(x+2,z)-height(x-2,z),dz=height(x,z+2)-height(x,z-2)
      const slope=(dx*dx+dz*dz)*.0625
      if(slope>1.79)continue
      const patchiness=.51*patch(x/113,z/113)+.32*patch(x/34,z/34)+.17*patch(x/11,z/11)
      const high=smooth(293,512,y)
      const density=smooth(.28,.65,patchiness)*(1-smooth(.34,1.8,slope))*(1-high)*smooth(1,6,y)
      if(random()>.58*density) continue
      const size=(9+12*random()+4*random())*(1-.43*high)*(.71+.35*patchiness)*(.87+.2*density)
      const form=random()
      visit(x,y,z,size,form,random(),random())
      count++
    }
  }
  return count
}
