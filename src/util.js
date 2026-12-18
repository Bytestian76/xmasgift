import * as T from "three";
export const tau=2*Math.PI;
export function random(seed=1237) {
  return (a=0,b=1)=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return a+(b-a)*seed/4294967296};
}
export const vec=(x,y,z)=>new T.Vector3(x,y,z);
export const polar=(a,r,y)=>vec(Math.sin(a)*r,y,Math.cos(a)*r);
export function geom(values){
  const g=new T.BufferGeometry();
  for(const [name,arr] of Object.entries(values)){
    const components=name==="props"||name==="meta"?4:name==="uv"?2:3;
    g.setAttribute(name,new T.Float32BufferAttribute(arr,components));
  }
  return g;
}
export function shader(uniforms,vs,fs,conf={}){
  return new T.ShaderMaterial({uniforms,vertexShader:vs,fragmentShader:fs,...conf});
}
export const hash=`
float hash21(vec2 v){
 vec3 p=fract(v.xyx*.1031);
 p+=dot(p,p.yzx+33.33);
 return fract((p.x+p.y)*p.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return mix(mix(hash21(i),hash21(i+vec2(1,0)),f.x),mix(hash21(i+vec2(0,1)),hash21(i+1.),f.x),f.y);
}
`;
export const radiusAt=y=>Math.max(.035,3.045*Math.pow(Math.max(.0001,(8.16-y)/7.1),.87));
// Preserve the enamel mask in alpha when an additive sprite crosses a
// hand-picked ornament. RGB still uses Three's SRC_ALPHA + ONE blend.
export const additive={transparent:true,depthWrite:false,blending:T.CustomBlending,
  blendSrc:T.SrcAlphaFactor,blendDst:T.OneFactor,
  blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor};
export function points(group,geometry,material,order=2){
 const p=new T.Points(geometry,material);
 p.frustumCulled=false;p.renderOrder=order;
 group.add(p);
 return p;
}
