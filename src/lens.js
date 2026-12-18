import * as T from "three";
import {vec,tau} from "./util.js";
export const revealEnd=10.02;

const clamp=a=>Math.max(0,Math.min(1,a));
export const ease=(a,b,t)=>{const v=clamp((t-a)/(b-a)); return v*v*(3-2*v)};
const mix=(a,b,p)=>a+(b-a)*p;
// This one trajectory drives the camera, the emitter, the trail meshes,
// the lingering helix and the return cascade.
export function flight(p){
 const k=clamp(p);
 const bend=clamp((k-.071)/.088);
 const a=1.48+(.044*bend*bend+Math.max(0,k-.159))*tau*2.44;
 const r=3.05*(1-k)**.82*ease(-.012,.138,k);
 return vec(r*Math.sin(a),.82+7.755*(k+.087*Math.sin(Math.PI*k)),r*Math.cos(a));
}
export const progress=sec=>clamp((sec-1.2)/2.2);
export const pauseClock=sec=>sec<3.4?sec:sec<3.65?3.4+(sec-3.4)*.036:sec-.241;
export function stageLens(camera,pose,w,h,tilt){
 const {sec,time,cx,cy,scale,charge,weights}=pose;
 const t=sec,aspect=w/h,extra=Math.max(1,.76/aspect),q=Math.min(1,aspect*.95);
 let ax=.5,ay=.416,roll=0,fov=45;
 const eye=vec(0,0,0),focus=vec(0,0,0);
 const fly=progress(t);
 
 const force=ease(.28,1.2,t);
 const push=ease(0,1.2,t);
 const opening=t<0?charge:Math.max(force,charge*(1-push));
 const shock=ease(3.64,3.676,t)*(1-ease(3.68,3.97,t));
 const kick=ease(1.18,1.22,t)*(1-ease(1.22,1.42,t));
 const amp=pose.reduced?0:opening*.02*(1-ease(1.21,1.45,t))+.087*shock+.068*kick;
 if(t<=1.20){
   const squeeze=push+charge*(1-push)*.13;
   focus.y=.13+.54*squeeze;
   eye.set(.42*extra*squeeze,(2.23-1.06*squeeze)*extra, (7.92-3.11*squeeze)*extra);
   ay+=.082*squeeze;
   roll=-.082*squeeze;
 }else{
   const core=flight(fly);
   const chase=ease(.0,.32,fly),climb=ease(.1,1,fly);
   const yaw=.087+climb*5.24;
   const near=ease(.55,1,fly);
   let reach=(4.82-.36*chase-2.12*near)*extra;
   const timeAtTop=ease(3.4,3.65,t);
   reach*=1.-.099*timeAtTop;
   const pickup=1-ease(.015,.165,fly);
   eye.set(Math.sin(yaw)*reach,core.y+(.35*extra+.82*(extra-1))*(1-chase)-(.59+.84*near)*chase,Math.cos(yaw)*reach);
   eye.x+=core.x*.49*chase;eye.z+=core.z*.49*chase;
   focus.copy(core);
   focus.y-=.15*pickup;
   fov=45+23*ease(0,.172,fly);
   roll=-.082*(1-chase)+.225*Math.sin(fly*tau*1.23)*chase*(1-near)-.08*near;
   ax=.5+(.155*Math.sin(7.34*fly+.70)*ease(0,.153,fly))*q*(1-near);
   ay=.498-.223*ease(.003,.194,fly)+.203*near;
   if(t>=3.65){
     const snap=ease(3.65,3.98,t);
     // Follow the sparks to the ice. The point of interest stays slightly
     // above their collision so there is room for the crest of the wave.
     const down=ease(3.72,4.68,t), back=ease(3.7,4.77,t);
     const lift=ease(4.94,5.76,t), climb=ease(5.8,8.53,t);
     const pull=ease(8.42,9.22,t), sweep=ease(3.68,8.61,t);
     const angle=(5.327-tau)*(1.-sweep)+.49*Math.sin(sweep*Math.PI)
               +.22*climb-.22*pull;
     const target=8.575-8.27*down+4.085*lift+3.33*climb;
     focus.y=mix(target,4.45,pull);
     // Define the moving crop in world units. Portrait must keep both
     // leading stars in shot, even when their paths are at their widest.
     const breadth=9.38-.96*lift-4.43*climb;
     const span=Math.max(7.29+3.11*lift-5.72*climb,breadth/aspect);
     const distance=span*(1.08+.09*climb);
     const height=mix(-1.43,2.48,back)-2.58*lift-.69*climb;
     const open=ease(3.7,4.77-.31*(1.-q),t);
     const r=mix(mix(2.34*.901*extra,distance,open),18,pull);
     eye.set(Math.sin(angle)*r,focus.y+mix(height,1.85,pull),Math.cos(angle)*r);
     const framing=Math.atan(h/(2*scale*18))*360/Math.PI;
     fov=mix(mix(68.-18.5*snap,2*Math.atan(span/(2*distance))*180/Math.PI,back),framing,pull)+shock*4.2;
     ax=mix(.5,cx/w,pull);
     ay=mix(.478+.115*down-.08*lift-.018*climb,cy/h,pull);
     roll=-.08*(1.-down)+.043*Math.sin(sweep*tau)*(1.-pull);
   }
 }
 if(t>=revealEnd){
   // Interpolate the eye and its target separately, preserving a useful
   // framing at intermediate positions and when manual orbit resumes.
   const [base,low,high,close]=weights;
   const vector=low*-.53+high*.71+close*.255;
   const distance=base*18+low*13.7+high*12.8+close*6.88;
   // The jewel stays in the upper third across aspect ratios and zoom.
   // Vertical drag can track from the star down to the ornaments.
   const study=8.575-Math.min(1.43,.166*h/scale)-Math.max(0,tilt)*3.66;
   eye.set(Math.sin(vector)*distance,base*6.3+low*1.32+high*13.5+close*8.32+tilt*3.5,Math.cos(vector)*distance);
   focus.set(0,base*4.45+low*5.72+high*3.02+close*study,0);
   fov=Math.atan(h/(2*scale*distance))*360/Math.PI;
   ax=cx/w;ay=cy/h;roll=low*.04-close*.056;
 }
 eye.x+=Math.sin(time*124)*amp;
 eye.y+=Math.sin(time*158)*amp*.86;
 camera.position.copy(eye);
 camera.up.set(0,1,0);
 camera.lookAt(focus);
 camera.rotateZ(roll+Math.sin(time*97.6)*amp*.31);
 camera.fov=fov;
 camera.updateProjectionMatrix();
 camera.projectionMatrix.elements[8]=1-2*ax;
 camera.projectionMatrix.elements[9]=2*ay-1;
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
 camera.updateMatrixWorld(true);
 return {ax,ay,yaw:Math.atan2(eye.x,eye.z),focus};
}
