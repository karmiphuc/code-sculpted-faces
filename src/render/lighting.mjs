export const frame = /* glsl */ `
      mat3 knFrame(vec3 p,vec3 n,vec2 q){
        vec3 a=dFdx(p),b=dFdy(p);vec2 s=dFdx(q),t=dFdy(q);
        vec3 u=cross(b,n),v=cross(n,a),T=u*s.x+v*t.x,B=u*s.y+v*t.y;
        float m=max(max(dot(T,T),dot(B,B)),1e-12);
        return mat3(T*inversesqrt(m),B*inversesqrt(m),n);
}
`
export const light = /* glsl */ `
        varying vec3 vViewPosition;
        struct BlinnPhongMaterial{vec3 diffuseColor;vec3 f0;float rough;float metal;float wrap;float sheen;float ao;};
        void RE_Direct_BlinnPhong(const in IncidentLight L,const in vec3 P,const in vec3 N,const in vec3 V,const in vec3 C,const in BlinnPhongMaterial m,inout ReflectedLight o){
          float raw=dot(N,L.direction),nl=saturate(raw),soft=saturate((raw+m.wrap)/(1.+m.wrap));
          vec3 H=normalize(L.direction+V);
          float nh=saturate(dot(N,H)),nv=saturate(dot(N,V))+1e-4,vh=saturate(dot(V,H));
          float a=m.rough*m.rough,a2=max(a*a,.0016),d=nh*nh*(a2-1.)+1.,D=a2/(PI*d*d);
          float G=.5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2)+1e-4);
          vec3 F=m.f0+(1.-m.f0)*pow(1.-vh,5.);
          float open=mix(1.,m.ao,.6);
          o.directDiffuse+=L.color*soft*soft*open*(1.-m.metal)*BRDF_Lambert(m.diffuseColor);
          o.directSpecular+=L.color*nl*open*min(D*G,mix(1.9,1.05,knCalm))*F;
          o.directDiffuse+=L.color*m.diffuseColor*m.sheen*pow(1.-nv,3.)*(.15+.5*soft)*open;
        }
        void RE_IndirectDiffuse_BlinnPhong(const in vec3 I,const in vec3 P,const in vec3 N,const in vec3 V,const in vec3 C,const in BlinnPhongMaterial m,inout ReflectedLight o){
          float side=dot(N,vec3(-.62,.42,.66));
          o.indirectDiffuse+=I*(1.-m.metal)*m.ao*(.84+.60*smoothstep(-.7,1.,side)+.14*max(side,0.))*BRDF_Lambert(m.diffuseColor);
        }
        #define RE_Direct RE_Direct_BlinnPhong
        #define RE_IndirectDiffuse RE_IndirectDiffuse_BlinnPhong
        // An approximate studio environment with a bright horizon and a warm floor.
        vec3 knSky(vec3 r,float rough,vec3 sky,vec3 land,float side){
          float w=.04+rough*.6;
          vec3 up=mix(sky*1.22+vec3(.10,.075,.03),sky*vec3(.50,.62,.84),smoothstep(.02,.72,r.y));
          float belt=exp(-pow((r.y+.02)/(.15+rough*.34),2.))*(.74-.40*rough);
          vec3 low=mix(land,vec3(dot(land,vec3(.3,.6,.1)))*vec3(.96,.98,1.04),.80)*mix(1.25,.30,smoothstep(-.20,-.98,r.y));
          return mix(low,up,smoothstep(-w,w,r.y-.01))*(1.-belt)*mix(.46,1.40,smoothstep(-.75,.85,side));
}
`
export const softbox = /* glsl */ `
// On a portrait the shadow camera is orthographic and the subject is
// measured in cm. Use depth comparisons at increasing distances towards
// the key to distinguish a nearby lid from a chin well above the throat.
#if defined(USE_SHADOWMAP) && defined(SHADOWMAP_TYPE_PCF)
float studioWindow(sampler2DShadow sheet,vec2 size,float intensity,float bias,float density,vec4 projected){
  if(density<8.) return getShadow(sheet,size,intensity,bias,density,projected);
  vec3 q=projected.xyz/projected.w;
  if(q.z>=1. || any(lessThan(q.xy,vec2(.0))) || any(greaterThan(q.xy,vec2(1.)))) return 1.;
  q.z+=bias;
  float orientation=interleavedGradientNoise(gl_FragCoord.xy)*PI2;
  vec2 perCm=vec2(density)/size;
  float close=0.,middle=0.,farther=0.;
  // The slab is 10 to 640 cm from the key. Occlusion further up the
  // ray spreads over more of the receiving surface.
  for(int j=0;j<11;j++){
    vec2 stepUV=vogelDiskSample(j,11,orientation)*perCm;
    close+=1.-texture(sheet,vec3(q.xy+.247*stepUV,q.z-.4/630.));
    middle+=1.-texture(sheet,vec3(q.xy+.818*stepUV,q.z-1.54/630.));
    farther+=1.-texture(sheet,vec3(q.xy+2.401*stepUV,q.z-4.63/630.));
  }
  float spread=.119+.033*close+.109*middle+.218*farther;
  float light=0.;
  for(int j=0;j<52;j++){
    vec2 delta=vogelDiskSample(j,52,orientation);
    float distance=spread*dot(delta,delta);
    light+=texture(sheet,vec3(q.xy+spread*delta*perCm,q.z-.337*distance/630.));
  }
  return mix(1.,light/52.,intensity);
}
#define getShadow studioWindow
#endif

`
export const glint = /* glsl */ `
        {
          float nv=saturate(dot(normal,geometryViewDir));
          vec3 kV=reflect(-geometryViewDir,normal),kR=inverseTransformDirection(kV,viewMatrix),kSky=vec3(.6),kLand=vec3(.25);
          #if NUM_HEMI_LIGHTS > 0
            kSky=hemisphereLights[0].skyColor*RECIPROCAL_PI;kLand=hemisphereLights[0].groundColor*RECIPROCAL_PI*vec3(.75,.8,.55);
          #endif
          vec3 kF=material.f0+(max(vec3(1.-kRough),material.f0)-material.f0)*pow(1.-nv,5.);
          float kCalmS=smoothstep(1.3,2.8,knPix),kOcc=saturate(pow(nv+vKn.z,1.6)-1.+vKn.z);
          vec3 kSee=knSky(kR,kRough,kSky,kLand,dot(kV,vec3(-.80,.35,.48)));
          outgoingLight+=kSee*kF*mix(kOcc*.75,mix(.25,1.,kOcc)*1.18,kMetal);
          outgoingLight+=kSky*kC*kB.y*pow(1.-nv,3.)*vKn.z;
        }
if(studioEye&&studioCast<.5){
  vec2 e=vec2(vKn.x+100.,mod(vKn.y+2.,4.)-2.);
  float groupId=floor((vKn.y+2.)*.25);
  float t=clamp((kTint.r-.108)/.881,0.,1.);
  float w=clamp(fwidth(e.y)*.59,.005,.088);
  float canthus=smoothstep(.849,1.523,abs(e.x));
  // A soft window reflected across the wet cornea. Break the reflection
  // at the upper edge where the lashes cross it. A second fleck follows
  // the tear line even in a narrowed eye.
  float tint=mod(groupId,8.);
  float index=max(0.,floor(groupId/16.)-1.);
  float variation=cos(.86*tint+3.74*index);
  bool closeEye=groupId>=15.5&&studioUseRelief>.5;
  vec2 q=e+vec2(.128+.064*variation,-.138-.043*sin(.715+tint+index));
  if(closeEye)q=e+vec2(-.04-.094*variation,-.153-.054*sin(.71+tint+index));
  #if NUM_DIR_LIGHTS > 0
    // View and key direction are both in camera space. Move the
    // reflection round the cornea when the portrait lamp changes sides.
    float keySide=directionalLights[0].direction.x;
    q.x+=-.189*keySide-.073-.353*viewMatrix[2].x;
    q.y+=.214*viewMatrix[2].y;
  #endif
  if(closeEye)q.y+=.044*variation*q.x+.198*e.x*e.x;
  else q.y+=.189*q.x+.178*e.x*e.x+.018*cos(22.*q.x+.314*variation);
  float windowRadius=length(q*vec2(.387+.09*variation,1.486-.236*variation));
  float sky=.045*exp(-pow(windowRadius*5.694,2.));
  float bar=.174+.818*smoothstep(.016,.044+w,abs(q.x-.026-.019*variation));
  float gleam=(1.-smoothstep(.061-w*.58,.082+w,windowRadius))*bar;
  float fleck=(1.-smoothstep(.014,.035+w,length(q-vec2(.207,-.086))))*(.438+.341*cos(tint));
  if(closeEye){
    // A diffuse strip of reflected sky and two small panes clipped
    // by the arch of the lid. Vary the width, height and exposure.
    vec2 pane=q/(studioCorneaLight.yz*vec2(.893,1.219));
    pane.x+=.137*sin(.739*index+2.587*tint)+.231*pane.y*variation;
    float focus=clamp(w/studioCorneaLight.z,.05,1.);
    float slump=.093*pane.x*pane.x+.063*sin(7.862*pane.x+.744*index);
    pane.y+=slump+.095*pane.x*variation;
    float aperture=length(pane*vec2(.863,1.134));
    float body=length(max(abs(pane)-vec2(.571,.35),vec2(0.)));
    float arch=1.-smoothstep(.137-.059*focus,.736+.84*focus,body);
    float rib=abs(fract((.98+.295*variation)*pane.x-.071*pane.y+.49*index)-.5);
    float post=mix(.238+.099*variation,1.,smoothstep(.023,.088+.16*focus,rib));
    float lintel=mix(.717,1.,smoothstep(.017,.094+.177*focus,abs(pane.y-.17*variation)));
    post*=lintel;
    float cloud=.526+.287*cos(pane.x*5.4+.931*index)+.173*sin(14.*pane.x-1.6*pane.y);
    float bright=pow(studioCorneaLight.w,2.16);
    float glintPhase=.29*tint+1.23*index;
    float mottled=.794+.143*cos(14.*pane.x+6.*pane.y+glintPhase)+.329*sin(13.8*pane.y-glintPhase)*cos(5.8*pane.x+.96*index);
    float lattice=mix(mottled,.90,focus);
    gleam=bright*arch*post*(.32+.886*cloud)*lattice*(1.-.325*focus);
    sky=bright*(.061*exp(-.971*aperture*aperture)+.014*exp(-.279*aperture*aperture));
    vec2 spark=q-vec2(-.113+.109*variation,.018+.051*cos(glintPhase));
    fleck=bright*(1.283-.469*cloud)*(1.-smoothstep(.022,.046+1.46*w,length(spark)));
    fleck+=bright*.416*(1.-smoothstep(.011,.026+w,length(q-vec2(.167,.027))));
  }
  // As the gaze becomes oblique, the aqueous layer displaces the
  // apparent iris relative to the corneal surface. Keep the highlight
  // on the outer film and the iris tied to its own optical centre.
  if(groupId>=15.5){
    float incident=viewMatrix[2].x;
    float sideways=smoothstep(.29,1.,abs(incident));
    e.x=e.x*(1.-.137*sideways)+.073*incident*sideways;
  }
  float edge=1.-smoothstep(.0,.049+fwidth(t)*.339,abs(t-.073));
  float seal=(1.-smoothstep(.789,.997,t))*mix(.26,1.,smoothstep(-.126,.496,viewMatrix[2].z));
  float film=(.049*edge+.0021)*(1.-smoothstep(.46,1.4,abs(e.x)));
  float inner=1.-smoothstep(.412,.634,length(e));
  float opacity=1.-smoothstep(.009,.061,kTint.g+kTint.b);
  outgoingLight*=1.-(.445+.339*opacity)*inner-.146*canthus;
  if(groupId>=15.5) {
    // The warm return from the lower lid sits below the corneal dome.
    float bottom=1.-smoothstep(.025,.172,t);
    float lid=1.-smoothstep(0.,.23,vKn.w);
    float outer=smoothstep(.683,.914,vKn.w);
    float rim=1.-smoothstep(.023,.119,abs(length(e)-.597));
    float irisShadow=(1.-smoothstep(.104,.358,e.y))*inner;
    float well=1.-smoothstep(.093,.262,length(e));
    outgoingLight*=1.-.413*outer-.194*lid-.268*rim-.236*bottom;
    outgoingLight*=1.-.583*well-.297*inner*(1.-irisShadow);
    outgoingLight+=vec3(.014,.007,.005)*bottom*(1.-inner);
  }
  float amber=smoothstep(.003,.032,kTint.g-kTint.b);
  outgoingLight*=mix(vec3(1.),mix(vec3(1.071,.968,.833),vec3(1.289,1.164,.799),amber),inner);
  outgoingLight*=1.+(.116+.232*opacity)*(1.-inner);
  if(closeEye){
    float distance=length(e);
    float pupil=1.-smoothstep(studioCorneaLight.x-.028-w,studioCorneaLight.x+.024+w,distance);
    // The wet surface borrows some light from the surrounding lids.
    // Keep the outer corner recessed and let the thinner nasal side
    // of the white pick up a little more illumination.
    float iris=1.-smoothstep(.546-w,.66+w,distance);
    float lateral=smoothstep(.461,.731,vKn.w);
    float clearness=mix(studioWhite.y,studioWhite.x,lateral);
    float reach=smoothstep(.1,.196,vKn.w)*(1.-smoothstep(.746,.946,vKn.w));
    float slope=mix(1.006,.803,lateral);
    float local=pow(clamp(clearness/slope,.43,1.894),1.31);
    float honey=smoothstep(.004,.027,kTint.g-kTint.b);
    vec3 shell=mix(vec3(.948,.941,.962),vec3(1.089,1.003,.847),honey);
    float ambient=1.-.731*smoothstep(.459,.941,t);
    float scatter=ambient*clearness*clearness*reach;
    vec3 reflected=outgoingLight*mix(.781,1.173,local-.50)+.052*shell*scatter;
    float corner=smoothstep(.585,.911,vKn.w);
    float side=smoothstep(.31,.764,abs(viewMatrix[2].z));
    float stain=smoothstep(.928,1.31,distance);
    float shade=.086+.311*(1.-smoothstep(.611,1.13,clearness));
    reflected*=1.-shade*side*corner;
    float crescent=exp(-pow(abs(t-.378)*2.875,2.));
    reflected+=(.029+.071*crescent)*shell*scatter*lateral;
    // The white turns away under the temporal lid. Leave a soft
    // crescent beside the iris and a warm recess at the canthus.
    float turn=smoothstep(.673,.9,vKn.w);
    float lidReturn=turn*(1.-smoothstep(.727,.948,t));
    reflected*=1.-turn*vec3(.313,.377,.311);
    reflected+=vec3(.028,.007,.006)*lidReturn;
    float warm=1.-smoothstep(1.067,1.811,studioWhite.y);
    reflected*=1.-.148*warm*(1.-lateral);
    reflected*=1.-.171*smoothstep(.613,1.09,abs(e.x))*warm;
    reflected*=vec3(1.031,.952-.082*stain,.889-.095*stain);
    reflected*=1.-.368*smoothstep(.473,.791,t)*side;
    float lacuna=sin(6.729*e.x+.723*sin(5.*e.y))+.626*cos(13.41*e.y+9.73*e.x);
    reflected*=1.+.047*lacuna+.026*sin(31.51*e.x+26.54*e.y+lacuna);
    reflected+=vec3(.009,.003,.002)*(1.-reach);
    // Lacrimal papilla and a narrow warm border at the inner corner.
    float cleft=1.-smoothstep(.074,.201,vKn.w);
    float pouch=cleft*(1.-iris);
    reflected=mix(reflected,reflected*vec3(.98,.579,.613)+vec3(.012,.003,.002),.816*pouch);
    float edgeRed=exp(-pow(abs(t-.07)*9.728,2.));
    reflected*=1.-edgeRed*vec3(.246,.371,.339);
    // Pink tissue, a sharp tear line and the thin film immediately
    // outside the iris. Avoid a hard colour break over the pupil.
    float damp=smoothstep(.388,.77,distance);
    float prism=exp(-pow(abs(t-.046)*28.016,2.));
    reflected+=vec3(.088,.065,.069)*prism*damp*(.72+.29*sin(31.87*e.x+.119*t))*(1.-.902*turn);
    float vein=.018*abs(cos(6.43*e.x+1.475*sin(19.*e.y)));
    float capillary=exp(-pow(abs(e.y+.163-.061*sin(e.x*8.14)-vein)*74.31,2.));
    reflected*=1.-damp*capillary*vec3(.079,.161,.159)*smoothstep(.82,1.463,distance);
    vec3 filament=outgoingLight*mix(vec3(.829,.824,.919),vec3(.774,.701,.622),honey);
    filament+=vec3(.0029,.0019,.0011)*smoothstep(-.16,.413,-e.y);
    float halo=smoothstep(.264,.378,distance)*(1.-smoothstep(.509,.613,distance));
    filament*=1.+halo*vec3(.21,.16,.086)*smoothstep(-.041,.439,-e.y);
    float mote=sin(45.*atan(e.y,e.x)+7.1*distance);
    float foil=(1.-smoothstep(.011,.068,w))*smoothstep(.174,.357,distance);
    filament*=1.+foil*(.096*mote+.113*cos(e.y*107.+e.x*144.)+.071*sin(distance*82.714));
    outgoingLight=mix(reflected,filament,iris);
    outgoingLight=mix(outgoingLight,vec3(.002,.0016,.002)+.203*outgoingLight,pupil);
  }
  // The lid breaks up a single, broad catchlight. A fine crescent runs
  // alongside the lower waterline and the spherical edge of the cornea.
  float hazy=exp(-pow(abs(e.y-.198)*11.3,2.))*(1.-smoothstep(.324,.701,abs(e.x)));
  float arc=(1.-smoothstep(.011,.084+w,abs(length(e)-.622)))*smoothstep(.042,.391,-e.y);
  outgoingLight+=vec3(.848,.917,1.)*(.69*sky+.407*gleam+.186*fleck+.014*hazy+.006*arc)*seal;
  float bounce=exp(-pow(abs(e.y+.288)*5.23,2.))*(1.-smoothstep(.498,1.326,abs(e.x)));
  outgoingLight+=vec3(.003,.003,.004)*bounce*(.57+.342*cos(e.x*8.326));
  float meniscus=1.-smoothstep(.061,.164+w,abs(t-.033));
  float wetLower=(.052+.033*sin(e.x*8.31)+.029*cos(e.x*23.))*meniscus;
  float well=exp(-pow((abs(vKn.w-.094))*42.,2.)-pow(abs(t-.374)*7.,2.));
  float corner=exp(-pow((abs(vKn.w-.156+.043*t))*61.,2.)-pow(abs(t-.491)*6.571,2.));
  if(groupId>=15.5)outgoingLight+=vec3(.934,.819,.798)*(.449*well+.284*corner);
  float lacrimal=closeEye?1.-smoothstep(.617,.781,length(e)):0.;
  float border=closeEye?1.-smoothstep(.767,.955,vKn.w):1.;
  outgoingLight+=vec3(.907,.883,.857)*(film+wetLower)*(.715+.461*cos(e.x*9.)+.263*sin(e.y*17.))*(1.-.84*lacrimal)*border;
  float glimmer=exp(-pow(abs(e.x+.16)*6.72,2.)-pow(abs(e.y-.178)*42.,2.));
  outgoingLight+=vec3(.043,.061,.086)*glimmer*seal*(closeEye?.124:1.);
}
if(studioCast<.5 && studioUseRelief>.5 && studioInk>.5 && kM==7 && vKn.x < -260.){
  // Broad frontal sheen over the more exposed skin of the face.
  float y=mod(vKn.y,32.)+152.;
  float u=mod(vKn.x+332.,64.)-32.;
  float wet=exp(-pow(abs(y-161.8)*.852,2.)-pow(abs(u)*.613,2.));
  float skinFacing=clamp(dot(normal,normalize(geometryViewDir+vec3(-.143,.36,.74))),0.,1.);
  float darkSkin=1.-smoothstep(.093,.462,kTint.r);
  float lobe=pow(skinFacing,36.)*(.006+.013*wet+.023*darkSkin);
  // Short-range scattering softens the narrow folds. Keep the pores
  // and light catching the oily patches on the bridge and tip.
  float scatter=.097+.077*(1.-smoothstep(0.,.43,kC.b));
  outgoingLight=mix(outgoingLight,kC*vec3(.606,.527,.502),scatter*(1.-vColor.a));
  float dry=smoothstep(.039,.16,kC.r);
  float bead=exp(-pow(abs(y-161.61)*1.513,2.)-pow(abs(u)*1.21,2.));
  float shine=pow(skinFacing,47.)*bead*.039+.009*pow(skinFacing,18.)*darkSkin;
  outgoingLight+=vec3(.942,.966,.987)*(lobe+shine)*dry*(1.-vColor.a);
}
if(studioInk>.5 && (kM==8)){
  float edge=1.-saturate(dot(normal,geometryViewDir));
  outgoingLight*=1.-.36*studioScale*edge*edge;
  if(studioCast<.5 && kM==8 && vKn.x>75. && vKn.x<239.){
    vec3 guide=dFdx(vViewPosition)*dFdy(vKn.x)-dFdy(vViewPosition)*dFdx(vKn.x);
    vec3 tangent=guide/max(length(guide),.0000001);
    float across=dot(tangent,normalize(vec3(-.42,.84,1.)+geometryViewDir));
    float band=exp(-pow(abs(across-.099)*4.6,2.));
    bool scalp=vKn.x>133.&&vKn.x<189.&&vKn.y<97.;
    float melanin=1.-smoothstep(.014,.077,kTint.r);
    float diffuse=scalp?.589:vKn.x>199.?.727:.779;
    float sparkle=(.416+.85*band)*smoothstep(.08,.71,abs(normal.x)+.38*normal.y+.216);
    outgoingLight*=mix(.918,diffuse,melanin);
    outgoingLight+=((vec3(.005,.005,.006)+kC*.136)*band+vec3(.0032,.0033,.0037)*sparkle)*(.611+.261*edge);
  }
  if(studioUseRelief>.5&&studioCast<.5&&vKn.x>75.&&vKn.x<336.&&kM==8){
    float depth=1.-smoothstep(.016,.214,kTint.r);
    float sheen=max(0.,studioHairLight);
    if(vKn.x<78.){
      // The thinnest white bristles scatter the light of the sky.
      // Root shadow fades out towards the tip.
      float frost=vKn.x<76.5?1.:0.;
      outgoingLight+=kTint*vec3(.984,.953,.917)*(.153+frost*.219)*smoothstep(.063,4.29,vKn.y);
    }
    outgoingLight*=exp((.657+.271*depth)*studioHairLight-.143);
    outgoingLight+=vec3(.0043,.0041,.0042)*sheen*sheen*(.811+edge*.347);
  }
}
if(studioInk>.5 && kM==7 && vKn.x < -260.){
  float cavity=clamp(1.-vKn.w,0.,1.);
  if(mod(vKn.y,32.)>10.681){
    if(studioCast<.5){
      // Wet highlight at the lower rim, broken by individual lashes.
      float x=vObj.x;
      float beads=.611+.273*cos(x*12.143)+.283*sin(x*37.897+1.513*sin(x*7.36));
      float drop=smoothstep(.51,1.27,beads)*(.67+.23*sin(73.51*x));
      float mask=pow(cavity,1.61)*smoothstep(.128,.697,abs(viewMatrix[2].z));
      outgoingLight+=vec3(.142,.109,.094)*mask*(beads+1.123*drop);
    }
  }else if(mod(vKn.y,32.)<7.71){
    if(studioCast<.5 && cavity>.001){
      float soft=smoothstep(.036,.297,cavity);
      float lower=smoothstep(.18,.739,cavity);
      vec3 chroma=mix(vec3(1.167,1.173,1.229),vec3(.732,.689,.756),lower);
      vec3 scattered=kC*mix(vec3(.873,.801,.716),vec3(.652,.587,.558),lower);
      outgoingLight=mix(outgoingLight,mix(outgoingLight*chroma,scattered,.259),soft);
      // Fine vertical fissures split the broad reflection into flecks.
      // Guide them with the turn of the lip and fade at subpixel width.
      float px=vObj.x;
      float py=vObj.y-157.4;
      float smoothness=1.-smoothstep(.025,.079,knPix);
      float local=px+.058*sin(2.74*px+py*.581)+.016*cos(py*7.6+px*2.1);
      float slot=local*5.32;
      float seed=fract(sin(floor(slot)*63.72)*5248.41);
      float lean=sin(px*4.09+py*2.7);
      float narrow=fract(slot)-.522+.574*(seed-.5)+.071*lean;
      float fold=(1.-smoothstep(.019,.119,abs(narrow)))*(.619+.381*sin(px*2.59+4.62*py));
      float facing=clamp(dot(normal,normalize(geometryViewDir+vec3(-.273,.561,.892))),0.,1.);
      float glisten=pow(facing,13.)*(.429+.593*seed)*smoothstep(.127,.279,abs(narrow));
      float lines=soft*smoothness;
      outgoingLight*=1.-.203*fold*lines;
      outgoingLight+=vec3(1.,.989,.958)*lines*glisten*(.016+.012*lower);
    }
  }else{
    float response=studioCast>.5?.617:.779;
    response*=smoothstep(7.71,8.23,mod(vKn.y,32.));
    // Along a steep ala the light can run across several mm of skin
    // in one triangle. Taper the existing shadow at the curved edge
    // of the vestibule in bind space, including under a hooked tip.
    if(studioUseRelief>.5 && studioCast<.5){
      float z=studioTip.x-vObj.z;
      float down=studioTip.y-vObj.y;
      float q=z-studioAlar.y;
      float span=q<0.?studioAlar.y-studioAlar.x:studioAlar.z-studioAlar.y;
      float t=clamp(abs(q)/span,0.,1.);
      float fall=t*t*(1.79-.79*t);
      float arch=mix(studioRim.y,q<0.?studioRim.x:studioRim.z,fall);
      float across=abs(vObj.x-studioTip.w)/studioTip.z;
      float skin=smoothstep(.142,.356,across)*(1.-smoothstep(.887,1.171,across));
      float reach=smoothstep(studioAlar.x-.163,studioAlar.x+.141,z)*(1.-smoothstep(studioAlar.z-.133,studioAlar.z+.31,z));
      float height=down-arch;
      float depth=studioAlar.w*(1.-.593*t*t);
      float roll=smoothstep(-.122,.099,height)*(1.-smoothstep(depth*.657,depth*1.516,height));
      float blend=skin*reach*(.147+.719*smoothstep(.228,.751,studioSlope))*smoothstep(.077,.362,cavity);
      // Retain the nearer lip of the recess where the tip turns
      // forward. Only the deep part of the cut traps the full light.
      float taper=q<0.?1.-.694*smoothstep(.563,1.,t):1.-.394*smoothstep(.432,1.,t);
      cavity=mix(cavity,.127+.717*roll*taper,blend);
      vec3 bounced=kC*vec3(.556,.456,.419);
      float diffuse=blend*(.292+.411*(1.-roll));
      outgoingLight=mix(outgoingLight,bounced,diffuse);
    }
    outgoingLight*=1.-response*smoothstep(.116,.922,cavity);
  }
}

        { // Soft shoulder for highlights
          float top=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
          if(top>.50)outgoingLight*=(.50+(top-.50)/(1.+(top-.50)*1.9))/top;
        }
        #include <opaque_fragment>
`
