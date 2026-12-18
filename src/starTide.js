import * as T from "three";
import {geom,shader,additive,points,random,tau} from "./util.js";
import {spectral,motes,glints,flare} from "./stellar.js";

// A radial wave, not a scaled disc. Each particle has a radius on the ice,
// a phase and an amplitude. The ripples pass through the particles, then the
// gold, pink and ice-blue bands settle to the same radii as the ice shader.
const wave=`
 uniform float sec,px;
 ${spectral}
 vec3 surface(float a,float radius,float seed,float spray,out float crest){
   float age=max(0.,sec-4.595);
   float born=max(0.,age-radius*.012);
   float arrival=1.-exp(-born*6.22);
   float r=radius*arrival;
   float ripple=born-.045*r;
   float bounce=smoothstep(.0,.16,age)*(1.-smoothstep(.19,1.33,age));
   float lobe=.68*sin(5.*a-7.6*ripple-.78*r)+.24*sin(9.*a+5.*ripple)+.08*sin(13.*a+2.1*r);
   float height=.83+.57*lobe+.34*sin(2.96*r-10.8*age);
   float jet=smoothstep(.01,.22,age)*(1.-smoothstep(.24,1.12,age));
   float lift=bounce*(height*(.7+.085*r)+.12)+jet*spray*(.27+1.4*seed);
   float y=.095+.052*seed+.038*sin(3.*a-2.*age+r)+lift;
   float k=sin(a*3.-age*2.2+r*.23);
   r+=k*(.11*bounce+.037)+spray*(.21+.51*bounce);
   crest=.39+.45*height+.21*k;
   return vec3(sin(a)*r,y,cos(a)*r);
 }
 float powerAt(float seed,float depth){
   float appears=smoothstep(4.59,4.78,sec);
   float tail=(1.-.39*smoothstep(5.09,6.32,sec))*(1.-.44*smoothstep(7.76,8.54,sec));
   tail+=.23*smoothstep(8.71,9.1,sec);
   return appears*tail*(1.-smoothstep(9.18,10.65,sec))*smoothstep(.5,2.7,depth);
 }
`;
export function starTide(parent,u,small){
 const disc=new T.Group();
 parent.add(disc);
 const rnd=random(71172);
 const flash=flare(disc,u,.16,4.61,1.04,[".74",".855","1."]);
 const rings=[3.27,6.58,4.91];
 function dust(flares){
   const position=[],props=[],qty=flares?(small?136:278):(small?32000:71400);
   for(let i=0;i<qty;i++){
     const a=rnd(0,tau),lane=i%3,j=rnd(),v=rnd();
     const radial=rnd()<.35?Math.sqrt(rnd())*7.70:rings[lane]+(rnd()+rnd()+rnd()-1.5)*1.26;
     const r=Math.max(.06,radial);
     const spread=.07+rnd()**5;
     position.push(a,r,lane);
     props.push(j,v,spread,flares?rnd(.13,.59):rnd(.011,.042));
   }
   points(disc,geom({position,props}),shader(u,wave+`
    attribute vec4 props;
    varying vec4 light; varying float rays;
    void main(){
      float age=sec-4.61,seed=props.x;
      float a=position.x+age*(.13+.36/position.y)*mix(-.64,1.,step(1.5,position.z));
      float ridge;
      vec3 p=surface(a,position.y,seed,props.z,ridge);
      float spin=sin(43.*seed+age*(4.+props.y*14.));
      p.y+=props.z*(.115+.061*spin+.13*sin(a*6.+age));
      vec4 eye=viewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*eye;
      float size=px*props.w*(1.+.36*smoothstep(.24,.59,age))/max(.62,-eye.z);
      gl_PointSize=clamp(size,1.,${flares?"86.":"12."});
      float lightness=powerAt(seed,-eye.z)*min(size,1.)*ridge;
      float hot=1.-smoothstep(.13,.85,age);
      vec3 col=mix(tintOf(position.z),vec3(1.,.95,.88),.23*props.y+.3*hot);
      rays=.86;
      ${flares?`lightness*=1.28*pow(.5+.5*spin,12.);`:
      `lightness*=(.58+.38*spin)*(.99+.42*hot+.43*smoothstep(.28,.6,age));`}
      light=vec4(col, lightness);
    }`,flares?glints:motes,additive),flares?9:7);
 }
 dust(false);dust(true);

 // A soft filament is drawn flush with each crest. Offset the edges in
 // screen space for a consistent line even at glancing angles.
 const position=[],props=[];
 const segments=384;
 for(let lane=0;lane<3;lane++)for(let j=0;j<3;j++){
   for(let i=0;i<segments;i++)for(const [next,side] of [[0,-1],[0,1],[1,-1],[1,-1],[0,1],[1,1]]){
     const a=(i+next)*tau/segments;
     position.push(a,rings[lane]+j*.112,lane);
     props.push(j,side,0,0);
   }
 }
 const silk=new T.Mesh(geom({position,props}),shader(u,wave+`
  attribute vec4 props;
  varying vec4 tint;varying float s;
  void main(){
    float ridge,unused;
    float a=position.x,age=sec-4.61;
    vec3 p=surface(a,position.y,.5,.016,ridge);
    vec3 n=surface(a+.003,position.y,.5,.016,unused);
    vec4 eye=viewMatrix*vec4(p,1.);
    vec2 tanDir=(mat3(viewMatrix)*(n-p)).xy;
    s=props.y;
    float w=props.x<.5?.076:.026;
    eye.xy+=normalize(vec2(tanDir.y,-tanDir.x)+vec2(.000001))*s*w;
    gl_Position=projectionMatrix*eye;
    float run=pow(.5+.5*sin(2.*a+position.z*2.+age*3.7+.33*props.x),4.);
    float power=powerAt(.5,-eye.z)*(.34+1.46*run)*(props.x<.5?1.:.62);
    tint=vec4(mix(tintOf(position.z),vec3(1.,1.,.86),.34*run),power);
  }`,`
    varying vec4 tint; varying float s;
    void main(){gl_FragColor=vec4(tint.rgb,tint.a*(.34*exp(-3.*s*s)+.9*exp(-39.*s*s)));}
  `,{...additive,side:T.DoubleSide}));
 silk.renderOrder=8;silk.frustumCulled=false;silk.material.forceSinglePass=true;disc.add(silk);
 return sec=>{disc.visible=sec>4.54&&sec<10.65;flash(sec)};
}
