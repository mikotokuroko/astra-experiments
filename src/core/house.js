// The paper register is read from oldest to youngest. The apse is approached
// from below, with the scraped ninth plate at the foot of the tree.
export const lineage=Object.freeze(['Enna','Thane','Silas','Adela','Isolde','Alder','Celian','Mara','Vesper'])
export const recoveredName=lineage[8]+' Orrel'
// The scribe lays out lines for the vellum. Joining them reproduces the
// page transcription including any future changes to Vesper’s instructions.
export const letter=Object.freeze([
  'He still waits where you left him.',
  'If he knows the ring, let him take',
  'you across the water. The priory',
  'keeps what the tower lost.'
])
export const testimony=Object.freeze([
  'I cut my name from the bond.',
  'Eight flew free. The youngest',
  'still waits for the hand that',
  'bears the seal. Set all three',
  'breaks beneath the crown.'
])
export const ferryman=Object.freeze([
  'I rowed her out before the bells.',
  'He followed on foot as far as he could.'
])
export const ancestralPairs=Array.from({length:4},(_,i)=>
  lineage.slice(6-i*2,8-i*2).map(name=>name.toUpperCase()))

