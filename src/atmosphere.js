import * as T from 'three';
import {hash,shader} from './util.js';

const skyVertex=`
 varying vec2 q;
 varying vec3 skyRay;
 varying vec3 skyline;
 varying float shore;
 uniform vec2 view;
 void main(){
   q=position.xy*.5+.5;
   // The sky is infinitely distant. Use the physical view rotation and
   // focal length, independent of the tree's off-axis layout and orbit.
   vec2 focal=vec2(projectionMatrix[0][0],projectionMatrix[1][1]);
   skyRay=vec3(position.xy/focal,-1.)*mat3(viewMatrix);
   vec4 h=projectionMatrix*viewMatrix*vec4(0.,-5.7,-24.,1.);
   skyline=vec3(h.xy/max(.01,h.w)*.5+.5,36./projectionMatrix[1][1]);
   // In the crane shot the row of chalets spans a diagonal, not a
   // horizontal. Project the shore as a line in homogeneous screen space.
   vec4 bank=projectionMatrix*viewMatrix*vec4(0.,-.65,-7.7,1.);
   vec4 along=projectionMatrix*viewMatrix*vec4(1.,0.,0.,0.);
   vec3 line=cross(bank.xyw,along.xyw);
   shore=.5*dot(line,vec3(position.xy,1.))/max(.001,length(line.xy*vec2(view.y/view.x,1.)));
   gl_Position=vec4(position.xy,.99999,1.);
 }`;

// The first pass contains only the environment. Leave even a shallow
// depth of field free to cross the fir's *silhouette*, never its surface.
export function nightSky(scene,u){
 const sky=new T.Mesh(new T.PlaneGeometry(2,2),shader(u,skyVertex,`
 varying vec2 q;
 varying vec3 skyRay;
 uniform float t;
 ${hash}
 float rangeHeight(float x,float i){
   vec2 p=vec2(x,7.62*i);
   float mass=.43*noise(p*.39)+.31*noise(p*.72)+.16*noise(p*2.5)
     +.071*noise(p*5.5)+.033*noise(p*14.9)+.013*noise(p*50.);
   return mass*(i==1.?4.36:2.94);
 }
 vec3 curtain(vec2 sky,float shift,float k){
   float x=sky.x+.039*sin(sky.x*10.+t*.036+k)+.009*sin(30.*sky.x-t*.05);
   float edge=shift+.057*sin(x*8.6+k+.049*t)+.024*sin(x*17.5-.031*t+k)
         +.012*sin(x*33.+.066*t)+.01*noise(vec2(x*61.,1.+k+.065*t));
   float h=sky.y-edge;
   float sweep=x-.31*h+.01*sin(h*13.+x*4.+t*.04)+t*.0046;
   float broad=noise(vec2(14.*sweep,k+t*.022));
   float rib=noise(vec2(sweep*82.,k+h*2.));
   float silk=.32+.41*broad+.165*rib+.105*noise(vec2(312.*sweep,k+.4*h));
   float core=smoothstep(-.028,.011,h)*exp(-max(h,0.)*(11.6-5.*broad));
   vec3 hue=mix(vec3(.012,.305,.232),vec3(.172,.109,.338),smoothstep(0.,.154,h));
   float strength=.46+.54*noise(vec2(5.*x+k,t*.015));
   return strength*silk*(core*hue+vec3(.012,.083,.104)*exp(-abs(h)*14.));
 }
 void main(){
   vec3 dir=normalize(skyRay);
   vec2 p=vec2(atan(dir.x,-dir.z),asin(clamp(dir.y,-1.,1.)));
   vec2 s=p*vec2(1.36,2.27)-vec2(t*.003,0.);
   float m=.53*noise(s*3.)+.25*noise(s*7.1)+.14*noise(s*18.)+.08*noise(s*36.);
   float horizon=1.-smoothstep(-.22,.25,p.y);
   vec3 col=mix(vec3(.008,.019,.062),vec3(.047,.151,.277),horizon);
   float dust=exp(-abs(p.y+.42*p.x-.16+.18*(m-.5))*11.);
   col+=vec3(.073,.104,.232)*m*m*(.50+1.48*dust);
   // Only upward rays see the aurora. Looking down into the basin
   // cannot project it onto the lake even at the widest field of view.
   if(dir.y>0.){
     vec3 polar=curtain(p,.112,.7)+.48*curtain(p,.207,3.9)+.66*curtain(p,.447,1.37);
     col+=polar*smoothstep(.014,.076,dir.y);
   }
   vec2 wide=vec2(p.x*18.,(p.y+.262)*17.3);
   float e=wide.y;
   col+=vec3(.067,.146,.248)*exp(-abs(e-1.14)*.49)*(.46+m);
   if(e<4.8)for(int j=0;j<2;j++){
     float r=float(j+1);
     float x=wide.x+.32*noise(wide*.82)+.076*noise(wide*4.5);
     float mountain=rangeHeight(x,r);
     float depth=mountain-e;
     float face=mountain-rangeHeight(x+.093,r);
     vec3 shadow=j==0?vec3(.077,.161,.27):vec3(.032,.086,.163);
     vec2 crag=vec2(wide.x+e*.52,wide.y*.51);
     float rock=noise(crag*6.)*.59+noise(crag*18.)*.29+noise(crag*53.)*.12;
     float ridge=smoothstep(.39,.82,rock+face*.87-depth*.43);
     vec3 colour=shadow+vec3(.156,.239,.31)*ridge;
     colour+=vec3(.065,.111,.17)*(1.-smoothstep(-.5,1.61,e+.53*m));
     col=mix(col,colour,smoothstep(-.04,.065,depth));
   }
   col=mix(col,vec3(.08,.146,.238),1.-smoothstep(-.36,1.36,e));
   gl_FragColor=vec4(col*(1.-.34*dot(q-.5,q-.5)),1.);
 }`,{depthWrite:false,depthTest:false}));
 sky.frustumCulled=false;sky.renderOrder=-50;scene.add(sky);
}

// Deterministic aperture, with weights normalized in the generated shader.
// No temporal dither or per-frame noise in the defocus kernel.
function aperture(n){
 let samples='';
 for(let i=0;i<n;i++){
   const theta=i*2.39996323,r=Math.sqrt((i+.5)/n);
   samples+='light+=texture2D(valley,q+circle*vec2('+(r*Math.cos(theta)).toFixed(5)+','+(r*Math.sin(theta)).toFixed(5)+')).rgb;\n';
 }
 return samples+'light*='+(1/(n+1)).toFixed(7)+';';
}

export function farLens(scene,far,u,small){
 const target=new T.WebGLRenderTarget(8,8);
 target.depthTexture=new T.DepthTexture(8,8,T.UnsignedShortType);
 const params={...u,valley:{value:target.texture},depthMap:{value:target.depthTexture},
   clipRange:{value:new T.Vector2()}};
 const composite=new T.Mesh(new T.PlaneGeometry(2,2),shader(params,skyVertex,`
 varying vec2 q;
 varying vec3 skyline;
 varying float shore;
 uniform sampler2D valley,depthMap;
 uniform vec2 clipRange,view;
 uniform float t,sec;
 ${hash}
 float mist(vec2 p,float speed){
   p.x+=t*speed;
   p.y+=.53*noise(vec2(p.x,t*.028));
   return .57*noise(p)+.28*noise(p*2.7+vec2(t*.021,0.))+.15*noise(p*5.6);
 }
 void main(){
   float z=texture2D(depthMap,q).x;
   float d=clipRange.x*clipRange.y/mix(clipRange.y,clipRange.x,z);
   float focus=length(cameraPosition-vec3(0.,4.45,0.));
   float coc=smoothstep(.03,.62,abs(1.-focus/d));
   vec2 axis=vec2(view.y/view.x,1.);
   vec2 p=(q-skyline.xy)/axis;
   float crane=smoothstep(7.6,12.8,cameraPosition.y);
   p.y=mix(p.y,shore+.032,crane);
   // 35 mm-like defocus on the village. The much larger-scale hills
   // and high clouds need only a soft atmospheric diffusion.
   float low=1.-smoothstep(.086,.22,abs(p.y));
   vec2 circle=axis*mix(.00295+.0031*crane,.0036+.0048*coc+.0044*crane,low);
   vec3 light=texture2D(valley,q).rgb;
   ${aperture(small?8:14)}
   float fog=(.165*smoothstep(4.,25.,d-focus)+.14*crane)*low;
   light=mix(light,vec3(.115,.218,.358),fog);
   if(abs(p.y)<.32){
     float h=p.y-.042;
     float high=mist(p*vec2(5.9,25.)+2.2,-.042);
     float drift=mist(p*vec2(9.7,54.)-.8,.067);
     float volume=.26*exp(-pow(abs(h-.036+.049*(high-.5))*12.,2.))*(.28+high)
        +.40*exp(-pow(abs(h+.018+.022*(drift-.5))*20.,2.))*drift;
     float lamp=smoothstep(.04,.37,light.r-light.b);
     light=mix(light,vec3(.20,.344,.517),volume*(1.-.62*lamp)*(1.+.41*crane));
   }
   // The upper edge of a downward view is distant forest and snow.
   // Keep a little blue air over it even beyond the projected waterline.
   light=mix(light,vec3(.093,.18,.30),crane*.29*smoothstep(.039,.29,p.y));
   light+=(hash21(gl_FragCoord.xy)-.5)*.006;
   gl_FragColor=vec4(light,smoothstep(7.2,8.5,sec));
 }`,{blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
   depthTest:false,depthWrite:false}));
 composite.frustumCulled=false;composite.renderOrder=-50;scene.add(composite);
 return {
   releaseBuffers(){target.dispose();},
   resize(w,h){
     const ratio=small ? .5 : .625;
     target.setSize(Math.ceil(w*ratio),Math.ceil(h*ratio));
     u.farHeight.value=target.height;
   },
   draw(renderer,camera){
     params.clipRange.value.set(camera.near,camera.far);
     renderer.setRenderTarget(target);
     renderer.render(far,camera);
   }
 };
}
