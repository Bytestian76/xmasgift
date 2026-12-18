import * as T from "three";
import {geom,shader,random,points,additive,polar,tau,vec} from "./util.js";

import {treeRadius} from './profiles.js';
import {lampGLSL} from './lamps.js';

export function magic(group,u,tips,model='classic'){
 const radiusAt=y=>treeRadius(y,model);
 const galaxy=model==='starlight';
 const rng=random(20390);
 const position=[],props=[],meta=[],color=[],cloud=[],heart=[];
 const gold=[1,.536,.10],cream=[1,.784,.35],pearl=[.91,.96,1],ruby=[1,.085,.05],teal=[.075,.72,.57];
 function emit(p,r,c,intensity,kind=0,rate=0,offset=0){
   position.push(p.x,p.y,p.z);
   color.push(...c);
   props.push(r,intensity,rng(0,100),kind);
   meta.push(rate,offset,rng(),rng());
   const a=rng(0,tau),h=rng(-1,1),radius=rng(1.,5.7);
   const v=Math.sqrt(1-h*h)*radius;
   cloud.push(Math.cos(a)*v,h*radius*.82,Math.sin(a)*v);
   // Use an analytic curve for the edge, smaller nested contours for the interior.
   const k=rng(0,tau),inner=rng()<.6?rng(.93,1.05):Math.sqrt(rng(.04,1.));
   const rad=inner*3.02/16;
   const y=13*Math.cos(k)-5*Math.cos(2*k)-2*Math.cos(3*k)-Math.cos(4*k);
   heart.push(16*Math.sin(k)**3*rad+rng(-.063,.063),y*rad+.21+rng(-.063,.063),rng(-.57,.57)*(1.4-inner));
 }
 // The garlands are continuous in 3D. Small bright cores have a second,
 // much wider ray sprite on the same vertex for the soft halation.
 for(let j=0;j<3;j++){
   const count=328;
   for(let i=0;i<count;i++){
     let k=i/count,angle=k*tau*2.072+j*tau/3;
     const y=1.13+6.88*k+.114*Math.sin(angle*5.+.3);
     const r=radiusAt(y)+.24;
     const c=rng()>.7?cream:gold;
     const first=meta.length;
     if(i%2===0)emit(polar(angle,r,y),rng(.19,.32),c,rng(.67,.99),1);
     emit(polar(angle,r,y),rng(.047,.095),c,.66);
     for(let f=0;f<2;f++)emit(polar(angle+rng(-.021,.021),r+rng(-.04,.04),y+rng(-.045,.045)),rng(.018,.061),c,.9);
     if(i%6===0)meta[first+1]=-2;
   }
 }
 // Mark the static cords separately from tree lights. A regular subset
 // becomes individual pearls without rebuilding the point cloud.
 for(let i=0;i<meta.length;i+=4)if(meta[i+1]===0)meta[i+1]=-1;
 for(let i=0;i<tips.length;i++){
   const p=tips[i],r=rng();
   if(r<.24)emit(p,rng(.18,.40),r<.016?pearl:r<.049?ruby:r<.18?gold:cream,rng(.65,1.1),1);
   else emit(p,rng(.033,.12),rng()>.4?cream:pearl,rng(.47,.95));
 }
 // Suspended embers trace the cone between sprays, then burst out from it.
 for(let i=0;i<(galaxy?16200:9000);i++){
   const k=1-Math.sqrt(rng()),a=rng(0,tau),y=1.08+k*7.04;
   const r=radiusAt(y)*(galaxy?rng(.89,1.045):rng(.68,1.061))+rng(0,.175);
   const f=rng(),col=f<.27?teal:f<.38?pearl:f<.78?gold:cream;
   if(galaxy){
     // Without opaque needles both faces contribute to the exposure.
     // Concentrate the dust in two filaments with dark space between.
     const b=i%4===0?a:tau*(3.13*k+(i%2)*.5)+rng(-.42,.42)*rng();
     emit(polar(b,r,y),rng(.019,.066),f<.19?pearl:f<.41?[.13,.55,1]:gold,rng(.32,1.08));
   }else emit(polar(a,r,y),rng(.022,.096),col,rng(.32,1.13));
 }
 // Suspended dust, following a slow, expanding helix with multiple filaments.
 for(let i=0;i<5200;i++){
   const k=rng(),a=k*2.36*tau+.27+(i%2)*Math.PI;
   const d=rng()<.37?.35:.068;
   const y=.92+k*7.51+(rng()+rng()-1)*d;
   emit(vec(a,y,radiusAt(y)+.39+.36*Math.sin(k*4.13)+rng(-d,d)),rng(.016,.067),rng()<.38?cream:i%2?gold:[1,.75,.375],rng(.49,1.1),2,k,d);
 }
 for(let i=0;i<850;i++){
   const y=rng(.5,8.84),ang=rng(0,tau);
   emit(polar(ang,radiusAt(y)+rng(.22,1.73),y),rng(.026,.078),rng()<.55?cream:gold,rng(.22,.99),3);
 }
 const gleam=points(group,geom({position,props,meta,color,cloud,heart}),shader(u,`
  attribute vec4 props,meta;
  attribute vec3 color,cloud,heart;
  uniform float t,px,burst,shape,sec,garlandMode,lightMode;
  ${lampGLSL}
  varying vec3 tint;varying vec4 data;
  void main(){
    vec3 p=position;
    float f=props.z;
    float mode=props.w;
    float amp=.72+.27*sin(t*(1.5+meta.z*2.1)+f);
    if(lightMode==1.)amp=.84;
    if(lightMode==2.)amp=.19+1.12*pow(.5+.5*cos(p.y*4.2-t*4.6),3.);
    float light=amp*props.y;
    float r=props.x;
    if(mode==2.){
      float a=p.x-t*.265;
      float rad=p.z+.12*cos(a*2.-t*.4);
      p=vec3(rad*sin(a),p.y+.14*sin(a*1.8+t*.45)+.036*cos(33.*meta.x+t*1.2),rad*cos(a));
      float filament=pow(.5+.5*sin(meta.x*31.-t*2.),6.);
      light*=.74+.68*filament;
      r+=.009*filament;
    }
    if(mode==3.){
      p.x+=.19*sin(.53*t+f);
      p.z+=.19*cos(.71*t+f);
      p.y+=.29*sin(.77*t+f*5.);
    }
    if(mode==1.)light*=.44+amp*.85;
    float factor=1.;
    if(mode==2.||meta.y<0.){
      if(garlandMode==1.){
        factor=meta.y<-1.5?1.85:.0;
        if(meta.y<-1.5)r=mix(.41,r,burst);
      }
      if(garlandMode==2.)factor=0.;
    }
    #ifdef SILK
     factor*=mode==1.?.81:.42;
    #endif
    #ifdef STARDUST
     factor*=mode==1.?.52:mode==0.?.73:.58;
    #endif
    if(lightMode==3.){
      #ifdef STARDUST
       factor*=mode==0.?.77:.12;
      #else
       factor*=mode==0.?.05:.0;
      #endif
    }
    light*=mix(factor,1.,burst);
    float tier=clamp((8.04-p.y)/7.06,0.,1.);
    float age=sec-5.47-tier*1.97-.085*meta.z;
    if(mode==2.)age-=.21;
    float grow=smoothstep(.0,.48,age);
    float turn=.86*(1.-grow);
    p.xz=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p.xz;
    if(grow<=0.){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
    p.xz*=grow+.11*sin(3.14159*grow);
    p.y+=.65*(1.-grow);
    light*=grow+sin(grow*3.14159)*1.25;
    vec4 world=modelMatrix*vec4(p,1.);
    if(burst>.0){
      vec3 trail=cloud;
      float a=burst*(2.+meta.z*1.2)+t*.143;
      trail.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*trail.xz;
      vec3 target=heart;
      float heartAngle=.25*sin(t*.8)+atan(cameraPosition.x,cameraPosition.z);
      target.xz=mat2(cos(heartAngle),-sin(heartAngle),sin(heartAngle),cos(heartAngle))*target.xz;
      target*=1.+.04*pow(.5+.5*sin(t*4.5),4.);
      target.y+=.18*sin(t*1.35+target.x*.63);
      vec3 dest=mix(trail,target,shape*(meta.z>.17?1.:.0));
      // The heart faces the viewer in world space, outside the rotating
      // tree. Carry the sign of the mirror into this second coordinate space.
      dest.y=(5.23+dest.y)*sign(modelMatrix[1][1]);
      world.xyz=mix(world.xyz,dest,burst);
      r=mix(r,max(.043,r*.83),burst);
      light*=1.+burst*.52-shape*.65;
    }
    vec4 eye=viewMatrix*world;
    gl_Position=projectionMatrix*eye;
    // Preserve the projection of the faceted star even as a moving
    // strand crosses the very top of the tree in the close-up.
    if(p.y>7.65&&burst<.5){
      vec3 jewel=(modelViewMatrix*vec4(0.,8.575,0.,1.)).xyz;
      float gap=length(eye.xy*(jewel.z/eye.z)-jewel.xy);
      light*=mix(.11+.89*smoothstep(.35,.65,gap),1.,burst*2.);
    }
    tint=mix(color,mix(vec3(1.,.096,.126),vec3(1.,.78,.24),pow(meta.w,2.)),shape*.88);
    if(customLight.w>0.){
      vec3 bulb=lampRGB();
      // Keep a few pearl points and cooler filaments amid the main hue.
      float pearl=meta.y<0.?.035:color.b>.9?.39:.15*meta.w*meta.w;
      float pale=min(min(bulb.r,bulb.g),bulb.b);
      vec3 filament=mix(bulb,vec3(1.),pearl)*(1.-.16*pale);
      tint=mix(tint,filament,customLight.w);
    }
    float diameter=px*r/max(.2,-eye.z);
    gl_PointSize=clamp(diameter,1.,136.);
    data=vec4(mode,light*min(diameter,1.),meta.z,amp);
  }`,`
   varying vec3 tint;
   varying vec4 data;
   ${lampGLSL}
   void main(){
     vec2 q=gl_PointCoord*2.-1.;
     float rr=dot(q,q);
     if(rr>1.)discard;
     vec3 col;
     if(abs(data.x-1.)<.5){
       float rays=0.;
       if(data.z>.84)rays=.83*exp(-abs(q.x*q.y)*167.)*(1.-sqrt(rr))*pow(data.w,4.);
       vec3 core=mix(vec3(1.,.94,.68),mix(tint,vec3(1.),.65),customLight.w);
       col=tint*(.18*exp(-rr*3.)+.91*exp(-rr*18.))+core*(1.5*exp(-rr*121.)+rays);
     }else{
       col=tint*exp(-rr*4.4)+tint*.19*(1.-rr);
     }
     gl_FragColor=vec4(col*data.y,1.);
   }`,{...additive,defines:galaxy?{STARDUST:1}:model==="ribbon"?{SILK:1}:{}}),5);

 // The star's lens flare is computed from the projected 3D position.
 const starshine=points(group,geom({position:[0,8.575,.03]}),shader(u,`
   uniform float t,px,burst;
   void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*p;
    gl_PointSize=px*(3.4+.31*sin(t*1.6))*(1.-.41*burst)/(-p.z);
   }`,`
    uniform float t;
    ${lampGLSL}
    void main(){
     vec2 q=gl_PointCoord*2.-1.;
     float r=length(q);
     float a=atan(q.y,q.x);
     float rays=pow(abs(cos(a*2.)),48.)*.17+pow(abs(cos(a*8.+.2*sin(t))),16.)*.064;
     float flare=.40*exp(-r*3.7)+rays*exp(-r*1.9);
     flare*=smoothstep(.045,.28,r);
     vec3 light=mix(vec3(1.,.57,.13),lampRGB(),customLight.w);
     gl_FragColor=vec4(light*flare*(1.-smoothstep(.62,1.,r)),1.);
    }`,{...additive,depthTest:true}),6);
}
