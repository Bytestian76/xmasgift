import * as T from "three";
import {geom,shader,points,random,additive} from "./util.js";

// A village built in local gable coordinates, so the lit windows remain
// attached to the walls even when the viewer changes elevation.
export function village(scene,u) {
 const vertices=[],tints=[],lamps=[],sizes=[],delays=[];
 const roll=random(292),timing=random(455);
 function house(x,z,w,h,angle,steeple){
   // The pane geometry and its surrounding point lights share one cue.
   // Stagger the rows outward from the tree without changing the layout.
   const delay=.49*T.MathUtils.smoothstep(Math.abs(x),5,22)+timing(0,.13);
   function face(a,b,c,d,tone){
     for(const p of (d?[a,b,c,a,c,d]:[a,b,c])){
       vertices.push(...p);
       tints.push(...tone);
       delays.push(delay);
     }
   }
   const y=(z+4)*.286+.08;
   w*=.63;h*=.60;
   const s=Math.sin(angle),c=Math.cos(angle);
   const pt=(a,b,d=0)=>[x+w*(a*c+d*s),y+h*b,z+w*(d*c-a*s)];
   const gable=steeple?1.79:1.66;
   const wall=steeple?[.21,.24,.32]:[.114,.144,.216];
   const snow=[.31,.425,.59];
   const dark=[.09,.12,.174];
   const warm=[1,.72,.27];
   const light=(p,rad,amp)=>{lamps.push(...p);sizes.push(rad,amp,roll(0,30),delay)};
   for(let j of [-1,1]){
     const ridge=steeple?pt(0,gable,-.63):pt(0,gable,.085);
     const end=steeple?ridge:pt(0,gable,-1.31);
     const eave=pt(j*.64,.98,.085),back=pt(j*.64,.98,-1.31);
     face(ridge,eave,back,end,j===1?[.34,.43,.58]:snow);
     face(pt(j*.5,0),pt(j*.5,1),pt(j*.5,1,-1.24),pt(j*.5,0,-1.24),dark);
     face(eave,ridge,pt(0,gable-.075,.085),pt(j*.64,.91,.085),[.23,.251,.31]);
     face(eave,back,pt(j*.64,.91,-1.31),pt(j*.64,.91,.085),[.29,.33,.40]);
     if(!steeple){
       for(const i of [1,2,3]){
         const u=i*.32;
         face(pt(j*.502,.52,-u-.061),pt(j*.502,.78,-u-.061),pt(j*.502,.78,-u+.061),pt(j*.502,.52,-u+.061),warm);
         light(pt(j*.51,.65,-u),.49,.32);
       }
     }
   }
   face(pt(-.5,0),pt(.5,0),pt(.5,1),pt(-.5,1),wall);
   if(steeple) {
    face(pt(-.64,.98,.085),pt(.64,.98,.085),pt(0,gable,-.63),null,dark);
    face(pt(-.35,.16),pt(.35,.16),pt(.35,.76),pt(-.35,.76),dark);
    face(pt(-.031,gable,-.63),pt(.031,gable,-.63),pt(.031,gable+.105,-.63),pt(-.031,gable+.105,-.63),warm);
    light(pt(0,gable+.075,-.63),.4,.72);
   }else{
    face(pt(-.5,1),pt(.5,1),pt(0,gable),null,wall);
    face(pt(-.115,0,.01),pt(.115,0,.01),pt(.115,.7,.01),pt(-.115,.7,.01),dark);
   }
   for(const a of (steeple?[-.2,0,.2]:[-.307,.307,0])){
     const ht=steeple?.83:a===0?1.18:.59;
     const r=steeple?.046:.076;
     face(pt(a-r,ht-r*1.28,.015),pt(a+r,ht-r*1.28,.015),pt(a+r,ht+r*1.28,.015),pt(a-r,ht+r*1.28,.015),warm);
     light(pt(a,ht,.048),w*.98,roll(.87,1.14));
   }
   light(pt(0,.56,.15),3.06*w,.21);
 }
 for(const [x,z,num] of [[-16.1,-6.3,12],[8.88,-7.1,10],[-24,-7,7],[17,-8,6]]){
   for(let i=0;i<num;i++){
     const a=x+(i-num*.5)*.56;
     const near=(i%2)===1;
     house(a,z-(near?.1:2.6)-roll(0,1.6),roll(.74,1.14),roll(.72,1.17),roll(-.59,.59),false);
   }
 }
 house(-17.04,-7.34,.65,2.02,.355,true);
 house(9.84,-7.55,.62,1.95,-.18,true);
 for(const x of [-7.06,-6.2,-5.82,4.22,5.41]){
   house(x,roll(-9.1,-6.55),roll(.71,.96),roll(.77,1.05),roll(-.46,.39),false);
 }
 // Lanterns along the winding lane span the gaps between roofs. They
 // use the same lens and depth buffer as all the actual windows.
 for(let i=0;i<128;i++){
   const x=roll(-31,24),z=roll(-11,-7.2);
   const y=(z+4)*.286+.67+.51*Math.sin(x*.81)+roll(-.25,.32);
   lamps.push(x,y,z);
   sizes.push(roll(.16,.68),roll(.37,.91),roll(0,30),roll(.16,.57));
 }
 const cue=`
   uniform float sec;
   float lantern(float delay){
     float on=smoothstep(8.04,8.49,sec-delay);
     return on+.12*sin(3.14159265*on);
   }`;
 const mat=shader(u,`
   ${cue}
   attribute vec3 color;attribute float waitTime;
   varying vec3 c;varying float visibility;
   void main(){
     c=color;
     if(color.r>.99)c=mix(vec3(.044,.067,.092),color,lantern(waitTime));
     visibility=smoothstep(7.70,8.45,sec-waitTime*.29);
     gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
   }`,`
   varying vec3 c;varying float visibility;
   void main(){
     if(visibility<=0.)discard;
     gl_FragColor=vec4(c*.56+vec3(.033,.075,.125),visibility);
   }`,{side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor});
 const architecture=geom({position:vertices,color:tints});
 architecture.setAttribute("waitTime",new T.Float32BufferAttribute(delays,1));
 const roofs=new T.Mesh(architecture,mat);
 roofs.renderOrder=-48;
 scene.add(roofs);
 points(scene,geom({position:lamps,props:sizes}),shader(u,`
    ${cue}
    attribute vec4 props;
    uniform float t,farHeight;
    varying vec3 lamp;
    void main(){
      vec4 p=viewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(.5*projectionMatrix[1][1]*farHeight*props.x/(-p.z),1.,96.);
      float phase=t*(.68+.02*props.z)+props.z;
      float flicker=.94+.044*sin(phase)+.016*sin(phase*2.9);
      lamp=vec3(lantern(props.w)*props.y*flicker,.388+.064*cos(props.z),.432+.068*sin(props.z));
    }`,`
    varying vec3 lamp;
    void main(){
      float falloff=length(gl_PointCoord-.5)*2.;
      float iris=1.-smoothstep(lamp.y*.54,lamp.y,falloff);
      float a=lamp.x*(.54*iris+.41*exp(-falloff*falloff*5.2));
      gl_FragColor=vec4(1.,lamp.z+.098*iris,.073+.104*iris,a);
    }`,additive),2);
}
