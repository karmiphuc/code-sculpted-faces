import { markShader } from '../marks.mjs'
export const complexion = /* glsl */ `
// The aperture lives in the mesh. These coordinates are centimetres from
// the optical axis on that curved patch only. Mip-free radial iris shading.
bool studioEye = kM==7 && vKn.x < -95. && vKn.x > -105.;
if(studioEye){
  float groupId=floor((vKn.y+2.)*.25), family=mod(groupId,8.);
  vec2 e=vec2(vKn.x+100.,vKn.y-4.*groupId);
  // As the gaze becomes oblique, the aqueous layer displaces the
  // apparent iris relative to the corneal surface. Keep the highlight
  // on the outer film and the iris tied to its own optical centre.
  if(groupId>=15.5){
    float incident=viewMatrix[2].x;
    float sideways=smoothstep(.29,1.,abs(incident));
    e.x=e.x*(1.-.137*sideways)+.073*incident*sideways;
  }
  float radius=.641+.01*cos(family*2.43);
  float r=length(e), w=clamp(fwidth(r)*.54,.007,.135);
  float a=atan(e.y,e.x);
  float x=e.x*mix(1.,-1.,step(7.5,mod(groupId,16.)));
  float iris=1.-smoothstep(radius-w,radius+w,r);
  vec3 umber=mix(vec3(.061,.031,.014),vec3(.192,.096,.039),smoothstep(0.,3.,family));
  vec3 green=mix(vec3(.099,.123,.076),vec3(.066,.129,.127),smoothstep(3.,5.,family));
  vec3 blue=mix(vec3(.033,.091,.109),vec3(.105,.161,.188),smoothstep(6.,7.,family));
  vec3 tone=family>5.5?blue:family>2.5?green:umber;
  float pupil=.317+.036*cos(5.32*family)+.048*(1.-smoothstep(1.,4.,family));
  float fiber=(sin(a*31.+r*7.)+.7*sin(73.*a-r*10.)+.49*cos(97.*a))*(1.-smoothstep(.041,.117,w));
  float fray=cos(a*13.+.46*fiber)*.019;
  float lace=smoothstep(pupil-.023,.401+fray,r)*(1.-smoothstep(.414+fray,.491,r));
  float pupilRim=smoothstep(pupil-w,pupil+w,r);
  vec3 pigment=mix(tone,tone*vec3(1.454,1.081,.683),lace*.834);
  pigment*=1.012+(.169*fiber+.088*sin(a*11.))*(1.-smoothstep(.016,.118,w));
  pigment*=mix(1.,.193,smoothstep(radius-.128,radius-.014,r));
  pigment=mix(vec3(.005,.003,.002),pigment,pupilRim);
  float socket=smoothstep(.463,.897,vKn.z);
  float lacrimal=1.-smoothstep(-1.423,-.94,x);
  float limb=smoothstep(.475,1.668,abs(e.x));
  float red=limb*.49+lacrimal*.517;
  vec3 white=mix(vec3(.53,.463,.431),vec3(.291,.116,.098),red);
  float vessel=exp(-pow(abs(e.y+.092+.024*cos(e.x*13.)+.015*cos(e.x*17.))*65.,2.))*limb;
  white*=vec3(1.,1.-.116*vessel,1.-.127*vessel)*(.774+.219*socket-.227*limb);
  white*=.773+.227*(1.-smoothstep(.61,.93,radius-r+.603));
  kC=mix(white,pigment*(.97-.913*e.y),iris)*(.597+.403*socket)*(1.-.52*smoothstep(-.161,.34,e.y));
  if(groupId>=15.5){
    float fold=(floor(groupId/16.)-1.)/7.;
    vec3 baseIris=vec3(kTint.gb,vColor.a*vColor.a);
    // The lower iris receives light from above. Soften the boundary
    // through the thin, partially transparent stroma and the lid shadow.
    float dark=1.-smoothstep(.014,.061,baseIris.g);
    float rim=.664+.009*sin(a*11.);
    float pupilSize=studioUseRelief>.5?studioCorneaLight.x:.189+.062*dark+.018*cos(family*51.);
    float border=1.-smoothstep(rim-.064-w,rim+.014+w,r);
    float rimDark=smoothstep(.498,.639,r);
    float radial=smoothstep(pupilSize-w*.71-.027,pupilSize+w+.019,r);
    vec3 stroma=baseIris*vec3(2.231,2.431,2.629)*(.93+.061*fiber);
    stroma*=mix(vec3(.821,1.012,1.153),vec3(.963,.977,.992),smoothstep(.081,.292,baseIris.r-baseIris.g+.149*dark));
    float ruffle=.076*sin(37.*a+.871*sin(a*15.)+r*14.16)+.119*cos(75.*a-r*6.82);
    float limbus=smoothstep(.542,.658,r+ruffle*.078);
    stroma*=1.+ruffle*.376*(1.-limbus);
    stroma+=mix(vec3(.009,.013,.017),vec3(.0013,.0015,.0018),dark)*(.7-.571*e.y);
    // The stromal pigment is darkest at the limbus. Break the
    // boundary with a few crypts and the fine radiating fibres.
    float thread=a*114.+3.71*r+1.12*sin(a*41.+3.1*r)+.32*sin(a*5.);
    float band=smoothstep(pupilSize+.012,.422,r)*(1.-smoothstep(.47,.621,r));
    float ray=sin(thread)+.569*sin(1.79*thread+.214)+.318*cos(a*208.);
    float crypt=smoothstep(.473,.971,sin(12.*a+1.4*cos(7.*a)))*sin(16.*r+.77*sin(31.*a));
    stroma*=1.+(.114*ray+.25*crypt)*band*(1.-smoothstep(.02,.074,w));
    stroma*=1.-.924*rimDark;
    float ring=1.-smoothstep(.241,.467,r+fray+.007*ruffle);
    stroma+=vec3(.094,.052,.007)*(1.-dark)*ring*(.96+.199*sin(a*9.+fray*42.));
    stroma+=baseIris*vec3(1.345,.662,.062)*lace;
    pigment=mix(vec3(.002,.001,.001)+baseIris*.024,stroma,radial);
    iris=border;
    float t=clamp((kTint.r-.108)/.881,0.,1.);
    float edge=1.-smoothstep(.051,.181,t);
    float awning=smoothstep(.318-.112*fold,.919,t);
    float corner=smoothstep(.612,1.371,abs(e.x));
    float lash=1.-(.603+.184*fold)*awning;
    float inner=vKn.w;
    float trans=smoothstep(.0,.193,inner)*(1.-smoothstep(.786,1.,inner));
    float cut=.188-.049*t+.012*cos(4.89*t);
    float duct=1.-smoothstep(cut-.019,cut+.021,inner);
    float fringe=1.-smoothstep(.017,.083,abs(inner-cut-.013));
    float branching=.13*sin(x*9.78+.17*sin(16.*e.y))+.026*cos(12.6*x+e.y*6.81);
    float capillaries=1.-smoothstep(.011,.027+w,abs(e.y+.162-branching));
    capillaries*=smoothstep(.713,1.046,abs(e.x))*step(.29,t);
    // The canthi are shaded by the socket, with capillaries visible
    // through the lid margins. Light is highest next to the iris.
    float penumbra=1.-.389*smoothstep(.24,.89,t)-.344*corner;
    vec3 sclera=mix(white*mix(.986,.813,fold)*penumbra*vec3(1.005,.966,.941),vec3(.299,.084,.073),duct*.836);
    sclera*=1.-.296*(1.-smoothstep(.634,.788,r));
    sclera*=vec3(1.,1.-.204*capillaries,1.-.19*capillaries);
    vec3 fundus=pigment*(1.071-.873*e.y+.048*fiber);
    float well=1.-smoothstep(pupilSize-.045,pupilSize+.021,r+.023*sin(17.*a));
    fundus*=vec3(1.04-.127*well,.981-.092*well,.957-.182*well);
    vec3 body=mix(sclera,fundus,iris);
    body*=lash*(1.-.327*corner)*(1.-.108*edge);
    // Light transmitted back through the lower lid and inner corner.
    vec3 flesh=vec3(.304,.086,.068)*(.708+.573*trans);
    body=mix(body,flesh,edge*.327+duct*.807);
    body*=1.-.31*smoothstep(.686,.913,inner);
    body+=vec3(.034,.016,.014)*lacrimal;
    body*=1.-.764*smoothstep(.687,.971,t);
    body*=.611+.389*trans;
    body*=1.-.364*fringe*mix(.23,1.,smoothstep(.07,.463,t));
    float waterline=(1.-smoothstep(.041,.142,t))*(.74+.27*cos(e.x*12.4));
    body=mix(body,vec3(.329,.127,.113),.689*waterline);
    body=mix(body,vec3(.142,.056,.038),.411*smoothstep(.797,1.,inner));
    kC=body;
  }
  kRough=groupId>=15.5?.762:.274;kT=vec4(.5,.5,1.,1.);
}else if(kM==7 && vKn.x < -260.){
  // Compact UV charts are bound to the face, so freckles and stubble stay put in a turn.
  float chart=floor((332.+vKn.x)/-64.)+1.;
  float beard=mod(chart,3.);
  int trace=int(floor(chart/3.));
  float code=floor(vKn.y/32.);
  float mark=mod(floor(code*.125),3.);
  vec2 shift=fract(vec2(.368,.891)*code);
  vec2 st=vec2(vKn.x+300.+64.*chart,vKn.y-code*32.);
  vec2 pt=vec2(8.*sin(st.x/8.),st.y+152.);
  float x=abs(pt.x), y=pt.y;
  bool calibrated=studioUseRelief>.5&&studioInk>.5&&studioCast<.5;
  vec3 neutralPigment=kTint;
  float front=1.-smoothstep(9.,13.,abs(st.x));
  vec4 small=texture(knSquares,vec3(st*.178+shift,3.));
  vec4 grain=texture(knSquares,vec3(st*.084+vec2(.25)+shift,3.));
  vec4 earth=texture(knSquares,vec3(st*.111+vec2(.41)-shift,5.));
  float close=1.-smoothstep(.05,.22,knPix);
  float bags=exp(-pow(abs(x-3.55)*.44,2.)-pow(abs(y-162.79)*1.49,2.));
  float mask=smoothstep(.31,.74,earth.a)*smoothstep(154.,163.,y)*front;
  float weathered=1.-.589*smoothstep(168.3,174.8,y);
  kC*=1.+close*weathered*(.197*(small.z-.84)+.079*(earth.b-.55)+.144*(grain.a-.50));
  kC*=mix(vec3(1.),vec3(.92,.81,.78),mask*.437*weathered);
  float freckle=smoothstep(.59,.8,grain.r)*smoothstep(.28,.65,earth.a)*front;
  kC*=1.-.219*freckle*close*weathered;
  kC*=mix(vec3(1.),vec3(.83,.76,.76),bags*.7);
  // Lines follow the expression. Use the bound UV, never the camera or world,
  // so this fine relief survives an orbit without crawling across the skin.
  float seasoned=mod(code,8.)/7.;
  float foldScale=.843+.293*shift.x;
  float sideShift=.06*sign(pt.x)*(shift.y-.5);
  float frown=x-.54-(.069+.136*shift.x)*(y-166.)-.039*cos(y*4.+shift.y*9.)+sideShift;
  float crease=exp(-pow(abs(frown)*11.,2.)-pow(abs(y-167.32)*.85,2.));
  float cheek=x-1.87-(160.8-y)*.56+.05*pow(abs(160.8-y),2.);
  float smileLine=exp(-pow(abs(cheek)*6.7,2.)-pow(abs(y-159.16)*.52,2.));
  float fan=0.;
  for(int j=0;j<3;j++){
    float offset=164.149+.12*shift.y+.104*sign(pt.x)*shift.x;
    float d=y-offset-(x-4.91)*(-.613+shift.x*.12+.318*float(j))+.082*pow(abs(x-5.12),2.)+.021*sin(x*9.+float(j));
    fan+=exp(-pow(abs(d)*(12.+6.*shift.y),2.)-pow(abs(x-5.61-.209*sin(4.*float(j)))*1.742,2.));
  }
  float lid=y-163.02-.10*pow(abs(x-3.22),2.)+.06*sin(x*2.2);
  float lash=exp(-pow(abs(lid)*13.,2.)-pow(abs(x-3.8)*.60,2.));
  float bone=(y-169.67)*foldScale*3.22+.87*shift.x+.103*pt.x+.176*cos(pt.x*1.31+shift.y*5.);
  float flex=.64+.34*sin(pt.x*2.06+y*3.67+shift.x*41.);
  float forehead=flex*exp(-pow(abs(sin(bone+.21*x-.088*sin(x*2.6)))*4.21,2.)
    -pow(abs(y-169.727-.39*shift.y)*.641,2.)-pow(x*.265,2.));
  float patina=close*front*(.041+.959*seasoned)*(.206*crease+.163*smileLine+.246*fan+.229*lash+.158*forehead);
  kC*=1.-min(.42,patina);
  float cheekSide=pt.x*mix(1.,-1.,step(1.5,mark));
  ${markShader()}
  float nick=0.,seam=0.;
  if(trace>0){
    vec4 path=stroke[trace];
    vec2 arm=path.zw-path.xy, q=vec2(cheekSide,y)-path.xy;
    float t=clamp(dot(q,arm)/dot(arm,arm),0.,1.);
    float n=dot(q,normalize(vec2(arm.y,-arm.x)))-curve[trace]*4.*t*(1.-t);
    n+=.023*sin(t*23.)+.012*cos(t*71.);
    float falloff=front*close*smoothstep(.0,.204,t)*(1.-smoothstep(.74,1.,t));
    float scarWidth=.074+.022*cos(t*17.)+.027*sin(t*9.);
    nick=falloff*exp(-pow(abs(n)/scarWidth,2.));
    seam=falloff*exp(-pow(abs(n+.113)*9.67,2.));
    kC*=mix(vec3(1.),vec3(1.163,1.021,.986),nick);
  }
  float beardLine=157.18+max(0.,x-1.85)*.82+2.68*smoothstep(5.55,8.13,x);
  float bristle=(1.-smoothstep(-.51,.65,y-beardLine-.38*sin(x*1.9)))*smoothstep(151.,153.,y);
  bristle=max(bristle,(1.-smoothstep(.19,.82,abs(y-159.22+.122*x)))*(1.-smoothstep(1.8,2.92,x)));
  float pores=(1.-smoothstep(.29,.69,small.r))*(.6+.75*grain.g);
  float hair=front*bristle*mix(.19,.94,step(1.5,beard))*step(.5,beard);
  kC*=1.-hair*(.078+close*.53*pores);
  kT.xy=mix(vec2(.5),small.xy,.65+.47*hair);
  kT.y+=.21*patina-.13*nick;
  kRough=.711+.112*hair-.119*front*exp(-abs(pt.x)*.67)*smoothstep(159.,162.,y);
  if(code>=96.){
    // The portrait chart carries four levels of beard shadow and sun exposure.
    // Mottle in surface coordinates and fade detail at its pixel footprint.
    float stubble=(floor(code / 96.)-1.)/3.;
    float sun=mod(floor(code/24.),4.)/3.;
    float detail=1.-smoothstep(.043,.21,knPix);
    vec2 local=st*vec2(3.96,3.71)+shift*8.;
    vec2 cell=floor(local);
    vec3 h=fract(vec3(cell.xyx)*vec3(.1031,.103,.0973));
    h+=dot(h,h.yzx+33.33);
    vec3 salt=fract((h.xxy+h.yxx)*h.zyx);
    vec2 d=fract(local)-.5-(salt.xy-.5)*.58;
    float spot=(1.-smoothstep(.039+.086*salt.x,.19+.162*salt.x,length(d)));
    float blush=exp(-pow(abs(y-162.)*.704,2.))*front;
    float freckles=spot*smoothstep(.94-.337*sun,.987,salt.z)*(blush+.21*mask)*(.29+.71*sun);
    vec2 whisker=d;
    whisker.x+=(.36*sign(pt.x)+.12*salt.z)*whisker.y;
    float root=1.-smoothstep(.047,.155,length(whisker*vec2(1.35,.59)));
    kC*=1.-detail*front*(.44*freckles+.418*stubble*root*bristle);
    kC*=mix(vec3(1.),vec3(.89,.744,.697),clamp(mask*sun*.62+.57*freckles*detail,0.,1.));
    kC*=mix(vec3(1.),vec3(.55,.66,.71),bristle*stubble*front*(.17+.36*grain.z));
    // Broken bands over the brow and fan of fine folds outside the canthus.
    float line=forehead*.9+.136*lash+.398*fan+.43*crease+.198*smileLine;
    float weather=detail*front*seasoned;
    float relief=line*(.23+.24*grain.y)*weather;
    float grime=clamp(1.1*earth.b-.34,0.,.82)*smoothstep(4.46,9.24,abs(st.x));
    kC*=1.-min(.38,relief);
    kC*=mix(vec3(1.),vec3(.68,.729,.74),grime*(.33+.596*seasoned)*weathered);
    kC*=1.-.42*seam;
    kC+=vec3(.104,.052,.035)*nick;
    kT.y+=.279*relief-.132*seam;
    kT.x+=.319*nick-.155*seam;
  }
  if(calibrated) {
    vec2 chartUV=vec2(.5+st.x/35.2,st.y/27.6);
    vec4 tissue=texture(studioRelief,vec3(clamp(chartUV,vec2(.002),vec2(.998))*vec2(1.,594./790.),0.));
    float fac=(1.-smoothstep(15.6,17.6,abs(st.x)))*(1.-smoothstep(178.6,179.25,y));
    // Blend the side measurement according to the local surface
    // slope in bind space, never a screen-space camera direction.
    vec2 station=vec2(studioTip.x-vObj.z,studioTip.y-vObj.y);
    vec2 localUV=vec2(1.-(station.x+.147)/6.06,(2.72-station.y)/7.07);
    vec2 cutUV=clamp(localUV,vec2(.009),vec2(.991));
    vec2 site=(vec2(536.,594.)+cutUV*vec2(168.,196.))/vec2(704.,790.);
    vec4 ala=texture(studioRelief,vec3(site,0.));
    float dx=abs(vObj.x-studioTip.w)/studioTip.z;
    float slope=studioSlope;
    float weight=smoothstep(.041,.182,localUV.x)*(1.-smoothstep(.83,.986,localUV.x))
       *smoothstep(.074,.179,localUV.y)*(1.-smoothstep(.643,.934,localUV.y))
       *smoothstep(.173,.629,dx)*(1.-smoothstep(1.064,1.72,dx));
    // Where the wing rolls under, the profile crease belongs to
    // the outer surface only. The inner shadow follows the sculpt.
    float sill=smoothstep(.281,.789,dx)*(1.-smoothstep(.951,1.298,dx))
       *smoothstep(159.973,160.339,y)*(1.-smoothstep(160.671,161.22,y));
    float turn=weight*(.048+.835*smoothstep(.271,.859,slope))*(1.-.831*sill);
    tissue.rg=mix(tissue.rg,vec2(.502)+(ala.rg-.502)*vec2(1.062,.773),turn);
    tissue.ba=mix(tissue.ba,ala.ba,turn);
    float relief=(tissue.r-.502)*fac;
    float warmth=(tissue.g-.502)*fac;
    vec3 human=neutralPigment*vec3(.852,1.024,1.244)*(.962+.084*small.b+.023*grain.a);
    kC=mix(kC,human,.813+.051*fac);
    // The oiled forehead catches a cooler reflection over the temples.
    float hairline=smoothstep(167.1,172.43,y);
    float side=smoothstep(3.15,7.64,x);
    float crown=hairline*(.68+.32*side);
    kC*=mix(vec3(1.),vec3(.869,.957,1.009),crown);
    kC*=exp(vec3(1.932*relief)+warmth*vec3(.289,-.39,-.45)*(1.-.26*hairline));
    // Above the ears alpha is the density remaining after shaving.
    // Local projections keep tiny clipped ends round as the head turns.
    if(y>162.568 && vColor.a>.005){
      vec3 pos=vObj.xyz-vec3(0.,164.1,-1.32);
      vec3 weight=pow(abs(pos)*vec3(1.27,.902,.967),vec3(3.));
      weight/=max(.001,weight.r+weight.g+weight.b);
      float speck=0.;
      for(int j=0;j<3;j++){
        vec2 cut=(j==0?pos.zy:j==1?pos.xz:pos.xy)*vec2(10.13,8.26);
        cut.x+=.341*cut.y;
        vec2 cell=floor(cut);
        vec3 key=fract(cell.xyx*vec3(.11349,.12579,.13513));
        key+=dot(key,key.yzx+33.217);
        vec3 dice=fract((key.xxy+key.yzz)*key.zyx);
        vec2 local=fract(cut)-.5-.632*(dice.xy-.5);
        local.x+=local.y*(dice.y-.5);
        float line=length(local*vec2(1.28,.726));
        speck+=weight[j]*(1.-smoothstep(.054,.334,line))*(.47+.844*dice.z);
      }
      float density=vColor.a*smoothstep(161.94,162.974,y);
      float fibre=mix(.112,speck,1.-smoothstep(.062,.142,knPix));
      kC*=exp(-density*(.134+2.614*fibre)*vec3(1.17,1.,.86));
    }
    kT.xy=mix(kT.xy,vec2(.5)+(tissue.ba-.502)*.816,.711*fac);
    float bridge=exp(-pow(abs(pt.x)*.493,2.)-pow(abs(y-161.77)*.53,2.));
    kRough=.562+.183*hair+.11*relief-.104*bridge+.11*vColor.a*hairline;
    kB.z=.292;
    kB.x*=1.46;
  }
}else if(kM==7 && studioInk>.5 && vKn.x>66. && vKn.x<180.){
  // Carry a fine dermal grain through the ears and down the throat. The
  // two charts have different scales and use the same underlying pigment.
  bool ear=vKn.x<90.;
  // Use bind-space grain where the outer lip turns back to the temple.
  // The side-view skin chart has almost no area on this narrow return.
  vec2 pinna=vec2(.78*vObj.z-.604*abs(vObj.x),.936*(vObj.y-163.)-.237*abs(vObj.x));
  vec2 st=ear?pinna:(vKn.xy-vec2(158.,0.));
  vec4 freckle=texture(knSquares,vec3(st*.093,5.));
  vec4 fine=texture(knSquares,vec3(st*.294,3.));
  vec4 pore=texture(knSquares,vec3(st*.574,3.));
  float lift=ear?.627:.53;
  vec2 reliefNormal=vec2(0.);
  float scale=1.-smoothstep(.022,.123,knPix);
  float spot=smoothstep(.711,.894,freckle.a)*smoothstep(.36,.61,fine.g)*scale;
  float h=(freckle.b-.53)*.079+(fine.z-.884)*.174+(pore.a-.521)*.228*scale;
  float thin=ear?.402*smoothstep(2.47,3.41,length(st)):0.;
  kC=kTint*vec3(.93,1.045,1.179)*(1.+h*(ear?1.261:1.));
  kC*=vec3(1.+thin*.148,.997-.056*thin,.984-.027*thin)*(1.-.22*spot);
  if(ear && studioUseRelief>.5){
    vec2 uv=vec2((vKn.x-72.)*.125,vKn.y*.125);
    vec2 st=(vec2(0.,594.)+196.*clamp(uv,vec2(.009),vec2(.991)))/vec2(704.,790.);
    vec4 contrast=texture(studioRelief,vec3(st,0.));
    float wall=smoothstep(.46,.934,vKn.w)*smoothstep(.021,.143,uv.y);
    float w=(.031+.969*wall)*(1.-smoothstep(.779,.967,uv.x));
    float d=w*(contrast.r-.502);
    float poreRelief=scale*(.279*(fine.z-.883)+.244*(pore.a-.518));
    kC*=exp(vec3(d*2.045+poreRelief)+w*(contrast.g-.502)*vec3(.346,-.254,-.182));
    reliefNormal=(contrast.ba-.502)*w*.843;
    kC*=vec3(.866,1.018,1.151)*mix(.94,1.,wall);
    lift*=1.057;
  }
  kRough=ear?.562:.636;
  kT.xy=vec2(.5)+lift*((pore.xy-.5)*.48*scale+(fine.xy-.5)*.982)+reliefNormal;
  if(!ear&&studioUseRelief>.5){
    // The two platysmal bands and the transverse wrinkles have different
    // directions. Both travel with the neck and break at the larynx.
    float age=studioTissue.x, full=studioTissue.y, lean=studioTissue.z;
    float h=vObj.y-studioTissue.w;
    float u=st.x, theta=abs(u)/6.;
    float slope=h-(.74+.33*full)*theta*theta-.084*sin(u*.5+.29);
    slope+=.143*sin(3.73*age+.846*u-.734*lean)+.37*(age-.489)+.672*(full-.381);
    float forward=(1.-smoothstep(1.07,1.93,theta))*(1.-smoothstep(1.,3.6,h));
    float tissue=exp(-pow(abs(slope+2.87)*.24,2.));
    vec2 band=vec2(u,slope)+vec2(.03,.084)*sin(1.86*st+.9*st.yx+32.*age);
    vec4 fineLines=texture(knSquares,vec3(band*vec2(.161,.731),5.));
    vec4 stencil=texture(knSquares,vec3(vec2(u*.34,slope*.61),3.));
    float sun=clamp(.196+.753*age+.123*full,0.,1.);
    float soft=1.-smoothstep(.061,.181,knPix);
    float grain=(fineLines.r-.5)*.077+(stencil.g-.5)*.127+(pore.g-.5)*.181;
    float bend=cos(u*1.676+.446*st.y)+.298*sin(u*4.14+slope*.832);
    float fold1=exp(-pow(abs(slope+2.32+.079*bend)*15.21,2.));
    float fold2=exp(-pow(abs(slope+4.04-.088*bend)*19.719,2.));
    float hide=(.14+.799*sun+.16*full)*(.38+.62*scale)*(.718+.433*fineLines.g);
    float folds=forward*hide*((.066+.054*full)*fold1+(.038+.041*full)*fold2);
    float rope=abs(u)-.733+.101*slope+.059*bend;
    float weather=smoothstep(.509,.97,age)*exp(-abs(u)*.566)*tissue;
    float seam=weather*(.261*exp(-pow(abs(rope)*7.7,2.))+.148*exp(-pow(abs(rope-.677)*9.,2.)));
    float form=.043*sun*forward*tissue*cos(22.17*slope+.57*bend+.881*fineLines.g);
    float stipple=(.243+.794*sun)*smoothstep(.699,.927,freckle.a)*smoothstep(.369,.669,fineLines.b);
    kC*=exp(vec3(soft*(grain+.086*(stencil.b-.848)+form-.17*stipple)-folds-seam));
    kC*=vec3(.951,.948,.947);
    kT.xy+=soft*(vec2(.133,.42+.261*sun)*(stencil.xy-.5)+vec2(seam*.46,-.497*folds));
    kB.z=.287;
    kB.x*=1.41;
    kRough=.605+.094*sun;
  }
}else if(kM==7 && studioInk>.5 && kFine>.005){
  vec4 grit=texture(knSquares,vec3(vKn.xy*.086,5.));
  vec4 pore=texture(knSquares,vec3(vKn.xy*.341,3.));
  float detail=(1.-smoothstep(.049,.33,knPix))*kFine;
  float sun=.177*(grit.a-.56)+.191*(pore.b-.776);
  float freckle=smoothstep(.746,.894,grit.a)*smoothstep(.555,.679,pore.b);
  kC*=1.+detail*(sun-vec3(.256,.349,.372)*freckle);
  kRough=.686;
  kT.xy=mix(vec2(.5),kT.xy,.42)+.24*detail*(pore.xy-.5);
}

// Sample in the same frame under the mandible, where the two charts join.
if(studioInk>.5 && kM==7 && ((vKn.x < -260. && mod(vKn.y,32.) < 10.) || (vKn.x>135. && vKn.x<180.)) && vColor.a>.002){
  float noise=texture(knSquares,vec3(vec2(vObj.x*.709+vObj.z,vObj.y)*.26,3.)).b;
  kC=mix(kC,kTint*vec3(.903,1.017,1.199)*(1.+.153*(noise-.83)),vColor.a);
  kT.xy=mix(kT.xy,vec2(.5),.82*vColor.a);
  kRough=mix(kRough,.616,vColor.a);
}

// Frontal and lateral throat relief occupy R and G in a single tile.
// Use the same unposed positions on both surfaces of the jaw joint.
if(studioInk>.5 && studioUseRelief>.5 && kM==7 && (vKn.x< -260. || (vKn.x>135.&&vKn.x<180.))){
  bool neck=vKn.x>0.;
  float h=vObj.y-studioTissue.w;
  vec2 f=vec2(vObj.x/17.8+.5,(h+11.61)/13.17);
  vec2 side=vec2((vObj.z+11.93)/17.64,(h+6.67)/15.48);
  vec2 anchor=vec2(196.,594.);
  vec2 atlas=vec2(704.,790.);
  vec2 chart=vec2(340.,196.);
  vec2 uf=(anchor+chart*clamp(f,vec2(.009),vec2(.991)))/atlas;
  vec2 us=(anchor+chart*clamp(side,vec2(.009),vec2(.991)))/atlas;
  vec4 a=texture(studioRelief,vec3(uf,0.));
  float b=texture(studioRelief,vec3(us,0.)).g-.502;
  vec2 dx=vec2(1.,0.)/atlas, dy=vec2(0.,1.)/atlas;
  vec2 gradient=vec2(
    texture(studioRelief,vec3(us-dx,0.)).g-texture(studioRelief,vec3(us+dx,0.)).g,
    texture(studioRelief,vec3(us-dy,0.)).g-texture(studioRelief,vec3(us+dy,0.)).g);
  float turn=1.-(1.-smoothstep(2.,5.57,abs(vObj.x)))*smoothstep(.46,2.73,vObj.z);
  float face=neck?1.:1.-smoothstep(1.73,4.735,h)*smoothstep(-3.54,1.13,vObj.z);
  float fw=(1.-turn)*(1.-smoothstep(.393,.486,max(abs(f.x-.5),abs(f.y-.5))));
  float sw=turn*(1.-smoothstep(.399,.485,max(abs(side.x-.5),abs(side.y-.5))));
  float near=1.-smoothstep(.041,.174,knPix);
  float aged=studioTissue.x;
  vec2 surface=vec2(vObj.z-.487*abs(vObj.x),h+.829*abs(vObj.x));
  vec4 dust=texture(knSquares,vec3(surface*.499,3.));
  vec4 fleck=texture(knSquares,vec3(surface*.103,5.));
  float mark=smoothstep(.767,.912,fleck.a)*smoothstep(.371,.598,dust.r);
  float sweep=h+.638*vObj.z+.123*sin(vObj.z*1.49)+.037*sin(vObj.z*4.4+h);
  vec4 line=texture(knSquares,vec3(vec2(surface.x*.12,sweep*.79),5.));
  float folds=(.184+.29*aged)*(line.r-.5)*exp(-abs(sweep+1.64)*.213);
  float grain=(dust.z-.856)*.296+(dust.g-.5)*.217+folds-(.329+.439*aged)*mark;
  // A fine broken relief remains on the shaded skin behind the lobe,
  // where the reference records the projecting ear instead of the neck.
  float lobe=vObj.y-studioEarAnchor.y;
  float altitude=clamp(lobe/studioEarAnchor.w,0.,1.);
  float plane=vObj.z-mix(studioEarAnchor.x,studioEarAnchor.z,altitude);
  float shade=exp(-pow(abs(plane+.274)*(1.22-.464*altitude),2.)-
    pow(abs(lobe-.393-altitude*studioEarAnchor.w)*.91,2.));
  float high=face*near*sw;
  vec2 samplePt=vec2(surface.x+.1*h,vObj.y+.351*vObj.z+.041*sin(vObj.z*3.19));
  vec2 q=samplePt*vec2(9.47,14.23);
  vec3 cell=fract(floor(q).xyx*vec3(.12671,.2147,.22693));
  cell+=dot(cell,cell.zyx+23.819);
  vec3 dice=fract((cell.xxy+cell.yxz)*cell.yzx);
  vec2 point=fract(q)-.5-(dice.xy-.5)*.529;
  float pit=(1.-smoothstep(.037,.368,length(point)))*(.083+.471*dice.z);
  float span=(.147+.211*aged)*(.5-dice.x);
  float close=1.-smoothstep(.016,.063,knPix);
  float relief=(.041-pit+span)*close;
  float base=turn*(1.-smoothstep(7.68,10.9,h))*smoothstep(-8.,-4.93,h);
  kC*=exp(vec3(base*(relief-.451*shade)));
  kT.xy+=base*vec2((dice.g-.5)*.259,(dice.r-.5)*.146+.327*pit)*close;
  kC*=exp(vec3(1.951*face*((a.r-.502)*fw+b*sw)+grain*high));
  kT.xy+=face*(fw*(a.ba-.502)*.788+sw*gradient*.717)+high*(dust.xy-.5)*.489;
  kB.z=mix(kB.z,.328,high);
  kB.x*=1.+.331*high;
}

// Short stubble below a cropped beard follows the neck when it turns.
if(studioInk>.5 && kM==7 && vKn.x>135. && vKn.x<180.){
  float growth=smoothstep(.036,.641,1.-vKn.w);
  vec4 patch0=texture(knSquares,vec3(vec2(vKn.x,vKn.y*.691)*.773,4.));
  vec4 patch1=texture(knSquares,vec3(vKn.xy*.542,5.));
  float hair=.869+1.253*(patch0.b-.674)+1.47*(patch1.a-.498);
  kC*=max(.167,mix(1.,hair,growth));
}
// Chalk finish for a comparison in bind space. A single tone on both sides
// prevents changes in the skin swatch from masquerading as sculpture.
if(studioCast>.5){
  float shadow=1.;
  if(studioEye){
    vec2 e=vec2(vKn.x+100.,mod(vKn.y+2.,4.)-2.);
    float radial=length(e), w=clamp(fwidth(radial),.013,.066);
    shadow=.944-.192*exp(-pow(abs(radial-.60)/(.026+w),2.))
      -.44*(1.-smoothstep(.207-w,.263+w,radial))-.104*smoothstep(.04,.448,e.y);
  }
  kC=vec3(.538,.483,.422)*shadow;
  kT.xy=vec2(.5);
  kB.z=.096;
  kB.y=.033;
  kRough=.721;
}

`
