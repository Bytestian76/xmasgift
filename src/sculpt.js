import * as T from 'three';
import {geom,shader,random,polar,tau,vec,hash} from './util.js';
import {treeRadius} from './profiles.js';
import {tracerNeedles} from './needles.js';
import {lampGLSL} from './lamps.js';

// Ruled, twisting double-faced silk, gold selvedges and a second, narrow
// inner reverse helix. Normals follow the actual curl of each strip.
export function sculpture(parent,u,small,model){
 const position=[],normal=[],uv=[],color=[],tips=[],shoots=[];
 const rng=random(4719),ribbon=model==='ribbon';
 const samples=small?512:880;
 function vertex(t,w,strip){
   const y=1.11+7.04*t;
   const angle=t*tau*(strip===2?-4.6:6.1)+(strip===1?Math.PI:0);
   const pitch=angle*2.5+t*3.;
   const radius=treeRadius(y,model);
   const halfWidth=(strip===2?.068:.254)*Math.min(1,radius*1.65+.08);
   const curl=w*halfWidth;
   const twist=.49*Math.sin(pitch)+.28;
   const edge=.052*(1-w*w)*Math.min(1,radius*2);
   const r=radius*(strip===2?.79:.96)+edge+curl*Math.sin(twist);
   return polar(angle,r,y+curl*Math.cos(twist)+.052*Math.sin(angle*3.)*(1-t));
 }
 if(ribbon)for(let strip=0;strip<3;strip++){
   for(let i=0;i<samples;i++){
     const lo=i/samples,hi=(i+1)/samples;
     for(let j=0;j<6;j++){
       const a=j/3-1,b=(j+1)/3-1;
       for(const [t,w] of [[lo,a],[hi,a],[lo,b],[lo,b],[hi,a],[hi,b]]){
         const p=vertex(t,w,strip);
         const n=vertex(t+.0004,w,strip).sub(p).cross(vertex(t,w+.001,strip).sub(p)).normalize();
         position.push(...p);normal.push(...n);uv.push(t,w);
         color.push(...(strip===0?[.86,.20,.16]:strip===1?[.99,.70,.32]:[.95,.75,.43]));
       }
     }
   }
 }
 // Both designs leave a trail of particles for the ascending reveal.
 for(let i=0;i<(small?1900:3800);i++){
   const t=Math.sqrt(rng()),y=8.10-6.98*t;
   const a=rng(0,tau);
   const r=treeRadius(y,model);
   const p=ribbon?vertex(1-t,rng(-.95,.95),i%2):polar(a,r*rng(.59,1.03),y);
   tips.push(p);
   const end=p.clone().add(vec(.055*Math.cos(a),.12,-.055*Math.sin(a)));
   shoots.push([p,end,Math.round(t*16)]);
 }
 let mesh=new T.Group();
 if(ribbon){
   mesh=new T.Mesh(geom({position,color,normal,uv}),shader(u,`
    uniform float t,sec,burst;
    attribute vec3 color;
    varying vec2 tex;
    varying vec3 n,shade;
    varying float fade;
    void main(){
      vec3 p=position;
      float age=sec-5.43-(1.-uv.x)*2.14;
      float k=smoothstep(0.,.45,age);
      float turn=(1.-k)*2.2;
      mat2 twist=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
      p.xz=twist*p.xz*k;
      p.y+=.28*(1.-k);
      n=normalMatrix*normal;tex=uv;
      shade=color+vec3(.56,.4,.21)*sin(k*3.14159);
      fade=k*(1.-smoothstep(.03,.6,burst));
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,`
    varying vec2 tex;
    varying vec3 n,shade;
    varying float fade;
    uniform float t;
    ${lampGLSL}
    ${hash}
    void main(){
      if(fade<.001||fade<hash21(gl_FragCoord.xy))discard;
      vec3 N=normalize(n);
      if(N.z<0.)N=-N;
      vec3 L=normalize(vec3(-.47,.82,.64));
      float selvedge=smoothstep(.915,.964,abs(tex.y));
      float grain=cos(tex.y*196.)*.025+.98;
      float rim=pow(1.-max(0.,N.z),2.);
      float shine=pow(max(0.,dot(N,normalize(L+vec3(0.,0.,1.)))),12.);
      float folds=pow(.5+.5*cos(tex.x*286.+.78*tex.y+t*.6),24.);
      vec3 c=mix(shade,vec3(1.,.84,.46),selvedge)*grain;
      c*=.45+.40*max(.0,dot(L,N))+.45*rim;
      c+=vec3(1.,.78,.51)*(.54*shine+.13*folds+.6*selvedge);
      if(customLight.w>0.){
        // Keep the two faces distinct even when the chosen light is neutral.
        vec3 dye=lampRGB();
        float satin=smoothstep(.26,.70,shade.g);
        vec3 cloth=mix(dye*.70,mix(dye,vec3(1.),.23),satin);
        vec3 trim=mix(dye,vec3(1.),.64);
        vec3 silk=mix(cloth,trim,selvedge)*grain;
        silk*=.48+.42*max(0.,dot(L,N))+.45*rim;
        silk+=trim*(.55*shine+.13*folds+.52*selvedge);
        c=mix(c,silk,customLight.w);
      }
      gl_FragColor=vec4(c,1.);
    }`,{side:T.DoubleSide}));
 }
 parent.add(mesh);
 return {tips,mesh,ether:tracerNeedles(parent,u,shoots,small)};
}
