import * as T from "three";
import {geom,shader,random,vec,polar,tau,hash} from "./util.js";
import {treeRadius} from "./profiles.js";
import {sculpture} from "./sculpt.js";
import {tracerNeedles} from "./needles.js";

export function makeFir(group,u,small,model='classic'){
 if(model==='ribbon'||model==='starlight')return sculpture(group,u,small,model);
 const alpine=model==='alpine',rose=model==='rose',snowy=model==='frost';
 const rng=random(87621);
 const position=[],color=[],tips=[],levels=[],shoots=[];
 let tier=0;
 const up=vec(0,1,0), origin=vec(0,0,0);
 function tri(a,b,c,col,k=1){
   position.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z);
   levels.push(tier,tier,tier);
   for(const bright of [.42,.65,k])color.push(col[0]*bright,col[1]*bright,col[2]*bright);
 }
 const bark=[.25,.107,.038];
 function spine(a,b,n,w,col){
   const d=n.clone().multiplyScalar(w);
   tri(a.clone().sub(d),a.clone().add(d),b,col);
   const v=vec(0,w,0);
   tri(a.clone().sub(v),a.clone().add(v),b,col);
 }
 function spray(root,end,local,thick,snow,tint){
   shoots.push([root,end,tier]);
   const axis=end.clone().sub(root), len=axis.length();
   const f=axis.clone().normalize();
   const right=f.clone().cross(up).normalize(), normal=right.clone().cross(f).normalize();
   const count=small?6:10;
   const col=[.026*tint,.18*tint,.129*tint];
   spine(root,end,normal,thick*.7,col);
   // Triangular fans form secondary shoots, with needles leaning toward the tip.
   for(let i=0;i<count;i++){
     const fract=i/count;
     const side=i%2?1:-1;
     const start=root.clone().addScaledVector(axis,fract*.92);
     const target=start.clone().addScaledVector(f,len*(.28-.08*fract)).addScaledVector(right,side*thick*(1.35-.78*fract)).addScaledVector(normal,rng(.1,1.32)*thick);
     const c=rng(.66,1.77)*tint;
     const isFrost=snow>(snowy?.43:.7) && rng()<(snowy?.86:.58);
     const tone=isFrost?[.43*c,.575*c,.66*c]:[.055*c,.28*c,.202*c];
     tri(start.clone().addScaledVector(right,-side*.23*thick),start.clone().addScaledVector(f,.31*len),target,tone);
     let blades=small?3:5;
     for(let j=0;j<blades;j++){
       const k=(j+.2)/blades;
       const base=start.clone().lerp(target,k);
       const tip=base.clone().addScaledVector(f,rng(.36,1.26)*thick).addScaledVector(right,rng(.04,.75)*side*thick).addScaledVector(normal,thick*rng(-.17,.8));
       const width=thick*rng(.053,.12);
       tri(base.clone().addScaledVector(right,width),base.clone().addScaledVector(normal,-width),tip,tone,rng(.77,1.66));
     }
   }
   if(snow>.84){
     const shoulder=root.clone().lerp(end,.46).addScaledVector(normal,.71*thick);
     const c=[.63,.77,.86].map(k=>k*tint);
     for(const k of [-1,1])tri(root.clone().addScaledVector(up,thick*.32),shoulder.clone().addScaledVector(right,thick*k*.83),end.clone().addScaledVector(normal,.41*thick),c);
   }
 }
 for(let level=0;level<17;level++) {
   tier=16-level;
   const h=1.04+level*.413,rad=treeRadius(h,model);
   const arms=Math.round(9+rad*3.85);
   const offset=level*2.39996+rng(-.14,.12);
   for(let i=0;i<arms;i++){
     const angle=i*tau/arms+offset+rng(-.041,.041);
     const r=rad*rng(.88,1.043)*(alpine&&level%3===1?.82:1);
     const low=h+rng(-.11,.1);
     const f=polar(angle,1,0),n=polar(angle+Math.PI*.5,1,0);
     const bend=rng(-.18,.18), sag=r*.17+.21;
     const lift=alpine?.51:snowy?.08:rose?.30:.20;
     const at=a=>polar(angle+bend*a*a,r*a,low+sag*(1-a)**2+.15*Math.sin(a*4.68)+lift*a**(alpine?4:10));
     const count=Math.max(5,Math.floor(r*(small?3.25:3.75)));
     let last=at(0);
     const frost=rng()+(snowy?.49:0);
     for(let joint=1;joint<=count;joint++){
       const s=joint/count, middle=at(s);
       spine(last,middle,n,.046*(1.35-s),[.078,.126,.087]);
       const length=(.315+r*.215)*(1.22-.77*s);
       const thick=(.052+.069*(1-s)+rad*.006)*(snowy?1.33:rose?1.27:alpine?.88:1);
       const tint=rng(.76,1.16)*(.5+.65*s);
       for(const side of [-1,1]){
         const a=last.clone().lerp(middle,rng(.04,.4));
         const end=a.clone().addScaledVector(f,length*rng(.57,.95)).addScaledVector(n,side*length*rng(.43,.78)).addScaledVector(up,rng(-.14,.23)*length+.052*s);
         spray(a,end,n,thick,.6*frost+.4*rng(),tint);
         if(s>.6&&rng()<.62)tips.push(end);
       }
       if(s>.48){
         const b=middle.clone().addScaledVector(f,length*.7).addScaledVector(up,length*rng(.41,.89));
         spray(last,b,n,thick*.89,rng(),tint);
       }
       last=middle;
     }
     tips.push(last);
   }
 }
 tier=-1;
 for(let i=0;i<10;i++){
   const p=polar(i*tau/10,.19,0),q=polar((i+1)*tau/10,.19,0);
   tri(p,q,vec(0,8.6,0),bark);
 }
 tier=0;
 // Connect the stem and the star with a final upright spray.
 for(let i=0;i<16;i++){
   const y=7.19+i*.053;
   spray(vec(0,y,0),polar(i*2.39,(8-y)*.38,y+.31),up,.09,rng(),1);
 }
 const mesh=new T.Mesh(geom({position,color}),shader(u,`
 attribute float tier;
 attribute vec3 color;
 uniform float t,burst,sec;
 varying vec3 c;
 varying float dissolve;
 void main(){
   vec3 p=position;
   float r=length(p.xz);
   p.x+=.023*sin(p.y*2.23+t*1.61+p.z)*min(r,1.);
   float l=length(p.xz);
   float angle=atan(p.x,p.z);
   float sun=sin(angle+.31*p.y)*.14+.94;
   float halo=pow(max(cos(4.84*p.y-3.*angle),0.),9.);
   float warm=.46*halo*min(1.,r)*(.7+.3*sin(17.*p.y+8.*angle));
   c=color*vec3(.85,.94,1.1)*sun+vec3(.73,.34,.02)*warm;
   c+=vec3(.016,.037,.08)*clamp(r*.47,0.,1.);
   #if SPECIES == 1
    c=c.bgr*vec3(.39,.82,1.1)+vec3(.03,.16,.23)*color.g;
   #elif SPECIES == 2
    c=mix(c*vec3(.49,.83,1.15),vec3(.71,.85,1.03)*color.g*1.82,smoothstep(.06,.22,color.r));
   #elif SPECIES == 3
    float blush=.54+.46*sin(4.*angle+2.*p.y);
    c=mix(vec3(.97,.143,.275),vec3(1.37,.55,.79),blush)*(1.56*color.g+.35*color.b)*sun+
       vec3(.96,.75,.56)*warm+vec3(.026,.004,.035);
   #endif
   float wave=smoothstep(-.32,.92,burst*1.8-(p.y/8.)*.38);
   dissolve=smoothstep(.11,.86,wave);
   // Each bough is bound to its own tier, even where two sprays overlap.
   float start=5.45+.133*tier;
   float age=sec-start-.030*r-.049*sin(angle*2.+tier*.41);
   float grow=smoothstep(.0,.353,age);
   if(tier<0.){
     grow=clamp((sec-5.73)/2.26,0.,1.);
     p.y=8.13+(p.y-8.13)*grow;
   }else{
     float twist=-.92*(1.-grow);
     p.xz=mat2(cos(twist),sin(twist),-sin(twist),cos(twist))*p.xz;
     p.y+=min(r,1.)*.29*smoothstep(.0,4.,tier)*(1.-grow);
     float wavelet=sin(grow*3.14159);
     c+=mix(vec3(.12,.86,.59),vec3(.94,.74,.27),grow)*wavelet*.49;
   }
   p.xz*=(1.+burst*.13)*(grow+.13*sin(grow*3.14159));
   dissolve=max(dissolve,1.-smoothstep(.0,.19,grow));
   gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`,`
 varying vec3 c;varying float dissolve;
 ${hash}
 void main(){
  if(dissolve>0.&&hash21(gl_FragCoord.xy)<dissolve)discard;
  gl_FragColor=vec4(c,1.);
 }`,{side:T.DoubleSide,defines:{SPECIES:alpine?1:snowy?2:rose?3:0}}));
 // Branch tiers are exact integers in [-1,16]. Keep the shader's float input.
 mesh.geometry.setAttribute('tier',new T.Int8BufferAttribute(levels,1));
 group.add(mesh);
 return {tips,mesh,ether:tracerNeedles(group,u,shoots,small)};
}
