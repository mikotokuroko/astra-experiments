// Run a faint comb of growth lines from the buried root towards the
// abraded edge. Vary its spacing for each scute. Fade each frequency at
// the pixel scale before it can sparkle during an orbit or a wing beat.
export function keratin(shader){
  shader.vertexShader='attribute vec3 growth; varying vec3 vScute;\n'
    +shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vScute=growth;
    `)
  shader.fragmentShader='varying vec3 vScute;\n'
    +shader.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec2 sc=vScute.xy;
      float seed=vScute.z;
      vec2 area=fwidth(sc);
      float detail=(1.-smoothstep(.041,.113,max(area.x,area.y)))*step(.002,seed);
      float xk=sc.x-.5;
      float yk=sc.y+.72*xk*xk;
      float curl=yk+(.023+.033*seed)*sin(11.*xk+3.6*yk+24.*seed)
        +.017*sin(18.*xk-8.*yk+seed*88.);
      float phase=curl*(5.2+4.1*seed)+seed*21.;
      float field=sin(phase*6.2831853);
      float period=1.-smoothstep(.12,.451,fwidth(phase));
      float depth=.69+.24*sin(12.*xk+12.*yk+seed*48.)+.14*cos(27.*xk+seed*51.);
      float bed=pow(.5+.5*field,5.4)*depth;
      float notch=bed*period;
      float streak=xk*(22.-13.*yk)+2.71*yk*seed+.29*sin(22.*xk+4.*yk);
      float shaft=sin(streak*6.2831853);
      float along=1.-smoothstep(.156,.49,fwidth(streak));
      float grain=shaft*along;
      float edge=smoothstep(.62,.96,curl);
      float wear=(.61+.31*grain+.08*field*period)*edge;
      float crest=exp(-240.*xk*xk)*(1.-edge);
      // Evaluate gradients before filtering. Differentiating a value that
      // already contains fwidth is undefined on some desktop GPUs.
      vec3 relief=vec3(.000609*bed,.000128*shaft*(.53+edge),-.00049*crest);
      vec3 gain=vec3(period,along,1.)*detail;
      vec3 gradX=dFdx(-vViewPosition),gradY=dFdy(-vViewPosition);
      vec3 tx=cross(gradY,normal),ty=cross(normal,gradX);
      float determinantK=dot(gradX,tx);
      vec3 contour=tx*dot(dFdx(relief),gain)+ty*dot(dFdy(relief),gain);
      contour*=sign(determinantK)/max(1.e-7,abs(determinantK));
      normal=normalize(normal+contour*min(1.,.234/max(length(contour),1.e-5)));
      roughnessFactor=clamp(roughnessFactor+(.108*notch-.158*wear-.117*crest)*detail,.306,1.);
      diffuseColor.rgb*=1.+detail*(.117*grain-.263*notch+.103*crest);
      diffuseColor.rgb+=detail*wear*vec3(.025,.016,.0072);
    `)
}

// Secondary horns and talons use the unrolled circumference and the arc
// length of the sweep. A narrow split, a raised lip and longitudinal fibres
// stay attached to the turning skull. Fine bands vanish below one pixel.
export function hornGrain(shader){
  shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_maps>',`
    #include <normal_fragment_maps>
    #ifdef USE_MAP
    {
      vec2 hb=vMapUv;
      float az=hb.x*6.28318531;
      float s=hb.y;
      float drift=.71*sin(az*3.+s*4.3)+.36*sin(az*5.-s*6.3)+.115*cos(az*11.+s*13.);
      float worn=.62+.22*sin(s*25.1+drift+az)+.13*sin(6.*az-4.*s)+.08*cos(3.*az-5.1*s);
      float r=s*12.68+.482*sin(13.72*s)+.244*cos(23.31*s)+drift*.292+.103*sin(11.*az+s*18.2);
      float row=6.28318531*r;
      float lateral=1.-smoothstep(.103,.435,fwidth(r));
      float welt=pow(.5+.5*sin(row),3.6)*worn;
      float seam=pow(.5+.5*sin(row+1.51),6.9)*worn;
      float rib=welt*lateral;
      float cleft=seam*lateral;
      float fibre=az*43.+drift*2.53+2.48*sin(3.5*s+az*2.)+1.74*sin(az*9.+s);
      float thread=sin(fibre)*(.65+.31*sin(23.*az+2.7*s));
      float weave=1.-smoothstep(.69,2.61,fwidth(fibre));
      float grain=thread*weave;
      float dry=sin(7.*az+2.*s+.57*drift)*.57+.29*sin(12.*az-5.*s);
      float crack=smoothstep(.428,.853,dry)*(.43+.57*seam);
      float fissure=crack*lateral;
      vec2 cut=vec2(.000547*welt-.000393*seam-.000539*crack,.000098*thread)*smoothstep(.014,.123,s);
      vec2 gain=vec2(lateral,weave);
      vec3 ex=dFdx(-vViewPosition),ey=dFdy(-vViewPosition);
      vec3 bx=cross(ey,normal),by=cross(normal,ex);
      float det=dot(bx,ex);
      vec3 slope=(bx*dot(dFdx(cut),gain)+by*dot(dFdy(cut),gain))*sign(det)/max(1.e-7,abs(det));
      normal=normalize(normal-slope*min(1.,.164/max(length(slope),1.e-6)));
      diffuseColor.rgb*=1.+.159*rib-.23*cleft-.33*fissure+.089*grain+.065*dry*(1.-smoothstep(.073,.25,fwidth(az)));
      diffuseColor.rgb+=vec3(.0095,.0068,.0038)*rib*(.65+.25*grain);
      roughnessFactor=clamp(roughnessFactor+.123*cleft-.124*rib+.045*grain,.306,.97);
    }
    #endif
  `)
}
