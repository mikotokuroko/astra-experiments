// Reference the three chosen cover islands in the source atlas, whose grid is
// measured in 1024th parts. Draw the estate's own bookplates and spine titles.
import sharp from 'sharp'
const gold='#d8b77a',border='#8e6739',leather='#382328'
function device() {
  const spokes = Array.from({length:8},(_,i)=>{
    const degrees=(i+1)*40
    return '<g transform="rotate('+degrees+')"><path d="M -5 -15 Q -5 -21 0 -26 Q 5 -21 5 -15 L 0 -10 Z" fill="none" stroke-width=".7"/><path d="M 0 -23 L 0 -13" stroke-width=".6"/></g>'
  }).join('')
  return '<g stroke="'+gold+'" fill="none"><circle r="29" stroke-width=".8"/><circle r="26.5" stroke-width=".4"/>'+spokes+'<circle r="9" stroke-width="1"/><path d="M-4 0 L0 -7 L4 0 L0 7Z" stroke-width=".5" fill="'+border+'"/></g>'
}
function spine(x,y,w,title,n) {
  return '<g transform="translate('+x+' '+y+') rotate(90)"><rect x="-39" y="-'+w+'" width="78" height="'+2*w+'" fill="'+leather+'"/><rect x="-38.5" y="-'+(w-.55)+'" width="77" height="'+(2*w-1.1)+'" fill="none" stroke="'+border+'" stroke-width=".6"/><text text-anchor="middle" font-size="7.7" y="2.5" letter-spacing=".72" fill="'+gold+'">'+title+'</text><rect x="45" y="-'+(w-1)+'" width="13" height="'+(2*w-2)+'" fill="#2b1e17"/><text text-anchor="middle" x="51" y="2.6" font-size="7" fill="'+gold+'">'+n+'</text></g>'
}
export async function bindVolumes(input,size){
  const plate='<g transform="translate(696 483.5) rotate(-90)"><rect x="-69" y="-41" width="138" height="82" fill="none" stroke="'+border+'" stroke-width=".65"/><rect x="-66" y="-38" width="132" height="76" fill="none" stroke="'+gold+'" stroke-width=".5"/>'+device()+
    [-1,1].map(side=>'<g transform="scale('+side+' 1)"><path fill="none" stroke="'+gold+'" stroke-width=".85" d="M30 0 L44 0 L50 6 L56 0 L50 -6 L44 0 M34 0 Q51 -10 59 -28 L52 -28 L52 -19 M34 0 Q51 10 59 28 L52 28 L52 19"/></g>').join('')+'</g>'
  const ink='<svg xmlns="http://www.w3.org/2000/svg" width="'+size+'" height="'+size+'" viewBox="0 0 1024 1024"><g font-family="Times New Roman,serif">'+spine(615,64,11.3,'ROOKGLASS','I')+spine(733.4,64,7.5,'THE ROOST','II')+spine(849,64,11.2,'OATHS','III')+plate+'</g></svg>'
  return sharp(await input.png().toBuffer()).composite([{input:Buffer.from(ink)}])
}
