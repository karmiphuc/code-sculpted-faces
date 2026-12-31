export const surface = /* glsl */ `

int kM=int(faceInfo.x+.5);
vec4 kA=kM==7?vec4(3.,.02500,.560,0.):
        kM==8?vec4(4.,.07692,.600,0.):
        kM==0?vec4(0.,.06667,.920,0.):
        kM==1?vec4(1.,.05882,.960,0.):vec4(2.,.05882,.600,0.);
vec4 kB=kM==7?vec4(.180,.050,.420,0.):
        kM==8?vec4(1.,.100,.340,0.):
        kM==0?vec4(.70,.10,.34,0.):
        kM==1?vec4(.80,.26,.38,0.):vec4(.32,.04,.20,0.);
float kSeed=faceInfo.y, kFine=1.-smoothstep(.35,.95,knPix), kOwn=fract(kSeed*17.3+float(kM)*.37+step(.5,vColor.a)*.5);
vec3 kDye=faceTint,kTint=vColor.rgb*vColor.rgb*1.6;
vec2 kQ=vKn.xy*kA.y,kO=fract(kSeed*vec2(7.31,3.77));
float studioScale=1.-smoothstep(.091,.29,knPix);
if(studioScale>.001){
  if(kM==2) kQ*=mix(1.,1.72,studioScale);
  else if(kM<2) kQ*=mix(1.,1.36,studioScale);
  else if(kM==8){
    vec2 wave=texture(knSquares,vec3(vKn.xy*.073,5.)).xy-.5;
    kQ=kQ*mix(vec2(1.),vec2(2.65,1.59),studioScale)+wave*.124*studioScale;
  }
}
vec4 kT=texture(knSquares,vec3(kQ+kO,kA.x));
if(kM<2){
 float k=1.-smoothstep(.09,.34,knPix);
 kT.xy=mix(vec2(.5),kT.xy,k);
 kT.b=mix(.79,kT.b,.25+.75*k);
}
        vec4 kW=texture(knSquares,vec3(vec2(vObj.x+vObj.z*.8,vObj.y+vObj.z*.35)*.0125+fract(kSeed*vec2(13.7,5.3)),5.));
        float kRough=kA.z,kMetal=kA.w,kShade=kT.b*1.26,kDyed=vColor.a;
        kDye*=.80+.42*fract(kSeed*31.7);
        kDye=mix(kDye,vec3(dot(kDye,vec3(.3,.59,.11)))*vec3(1.16,1.04,.84),.10+.20*fract(kSeed*29.7));
        vec3 kC=kTint*mix(vec3(1.),kDye,kDyed);
        if(kM==7){float s=fract(kSeed*23.7);kC*=mix(vec3(.70,.63,.57),vec3(1.10,1.08,1.05),s);}
        else if(kM==8){float s=fract(kSeed*47.9);kC*=.7+1.0*s*s;kC=mix(kC,vec3(.27,.25,.22),smoothstep(.86,.98,fract(kSeed*61.3))*.7);}
        else if(kM<3){
          // Undyed stuff: straw, ash, tan, walnut, chalk
          float e=kOwn*5.;
          vec3 k=e<1.?vec3(1.10,.99,.80):e<2.?vec3(.78,.77,.76):e<3.?vec3(.98,.87,.72):e<4.?vec3(.70,.63,.55):vec3(1.05,1.02,.97);
          kC*=mix(k,vec3(1.),max(kDyed,kM==2?.5:.12));
        }
if(kM!=7){
          kC*=(.78+.48*kW.b)*(1.+.26*(kOwn-.5));
          kC=mix(kC,vec3(dot(kC,vec3(.3,.59,.11)))*vec3(1.08,1.,.86),.10*(1.-kDyed)+.05);
        }
kC*=kShade;
if(!gl_FrontFacing)kC*=.42;
kC=max(vec3(0.),mix(vec3(dot(kC,vec3(.3,.59,.11))),kC,1.));
kC=max(kC,vec3(.020,.018,.016));
`
export const binding = /* glsl */ `
if(studioInk>.5 && kFine>.005 && !studioEye){
  float inspectDetail=1.-smoothstep(.055,.36,knPix);
  vec4 weave=texture(knSquares,vec3(vKn.xy*.086,5.));
  vec4 fleck=texture(knSquares,vec3(vKn.xy*.175,3.));
  if(kM==0 || kM==1 || kM==2){
    float fading=smoothstep(.21,.88,weave.a);
    kC*=1.+kFine*(.225*(fading-.52)+.117*(fleck.b-.76));
    kT.xy=mix(kT.xy,vec2(.5),(kM==2?.69:.38)*inspectDetail);
    kRough=mix(kRough,.74,kFine*.32);
  }
  if(kM==8){
    kRough=.91;
    kT.xy=mix(kT.xy,vec2(.5),.52*kFine);
    kC*=.79+weave.a*.23;
    kB.y*=mix(1.,.28,inspectDetail);
    kB.x*=mix(1.,.72,inspectDetail);
  }
}
`
export const normals = /* glsl */ `
        vec3 kN=kT.xyz*2.-1.,kG0x=dFdx(normal),kG0y=dFdy(normal);
        normal=normalize(knFrame(-vViewPosition,normal,kQ)*vec3(kN.xy*kB.x,max(kN.z,.35)));
        vec3 kDx=dFdx(normal),kDy=dFdy(normal);
        {
          // Expose lighter threads at the folded edge of the neck binding.
          vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
          float bend=(dot(kG0x,px)+dot(kG0y,py))/max(dot(px,px)+dot(py,py),1e-9),worn=smoothstep(45.,170.,bend)*(.35+.9*kW.a)*(1.-.75*knCalm);
          if(kM==2)kC=mix(kC,kC*1.9+vec3(.035,.026,.016),worn*.7);
          else if(kM!=7&&kM!=8)kC=mix(kC,kC*1.25+.012,worn*.6);
          float up=inverseTransformDirection(normal,viewMatrix).y;
          if(!(studioInk>.5 && kM==8 && vKn.x>75.)) kC=mix(kC,vec3(.25,.20,.13),.10*vKn.w*smoothstep(.35,1.,up)*kW.a);
        }
        kRough=sqrt(min(1.,kRough*kRough+min(.35,.55*(dot(kDx,kDx)+dot(kDy,kDy)))));
`
export const finish = /* glsl */ `
        BlinnPhongMaterial material;
        material.diffuseColor=kC;material.metal=kMetal;material.f0=mix(vec3(.038),kC,kMetal);material.rough=kRough;
        material.wrap=kB.z+.16*vCalm;material.sheen=kB.y;material.ao=mix(vKn.z,1.,.38*vCalm);
`
