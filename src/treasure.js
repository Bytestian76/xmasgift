import * as T from "three";
import {RoundedBoxGeometry} from "three/addons/geometries/RoundedBoxGeometry.js";
import {shader,geom,additive,points,vec,hash,random,tau} from "./util.js";

const {sin,cos,PI}=Math;
const Y=vec(0,1,0);
const at=(a,x,y,z)=>vec(x,y,z).applyAxisAngle(Y,a);
const ease=(t,a,b)=>T.MathUtils.smoothstep(t,a,b);

// All coordinates remain in the box's local frame until projection. The same
// displacement functions drive the gold silk, dust emitted by it and foil.
const motion=`
uniform float t,sec,charge;
float rising(){return .28*(.34*smoothstep(.025,.41,sec)+.66*smoothstep(.24,1.2,sec));}
float lamp(){return smoothstep(.07,.26,sec)*(1.-smoothstep(1.58,2.07,sec));}
vec3 lightColor(){
  return mix(vec3(.30,.29,1.),vec3(1.0,.55,.085),smoothstep(.45,.56,sec));
}
vec3 loosen(vec3 p, float role,float d,float dir,float age){
  float k=smoothstep(.0,.57,age);
  if(role<.5)return p;
  if(role<1.5){
    // Pull the two loops apart, unroll their creases, curl up the ends.
    float s=d*3.14159;
    p.x+=dir*k*(.43+1.4*sin(s));
    p.y+=k*(.66+.62*cos(2.*s+age*11.));
    p.z+=k*(.25+dir*.83*cos(s));
  }else if(role<2.5){
    // The ribbon peels up from the lower edge before the clasp flies off.
    float a=smoothstep(.0,.44,age-.14*(1.-d));
    p.xz*=1.+.66*a;
    p.y+=a*(1.63+1.06*d);
    p.x+=a*dir*.49*sin(d*8.+age*9.);
  }else {
    p.z+=k*.94;
    p.y+=k*.42;
  }
  return p;
}
`;
const metalVertex=motion+`
attribute vec4 props; // finish, lightness, tear behavior, direction
varying vec3 loc,N,V;
varying vec4 attr;
varying vec2 st;
void main(){
  st=uv; attr=props;loc=position;
  vec3 p=loosen(position,props.z,uv.y,props.w,sec);
  vec4 eye=modelViewMatrix*vec4(p,1.);
  V=-eye.xyz;
  N=normalMatrix*normal;
  gl_Position=projectionMatrix*eye;
}`;
const metalFragment=motion+hash+`
uniform float section; // body, lid, silk
varying vec3 loc,N,V;
varying vec4 attr;
varying vec2 st;
float stripe(float x,float k){return exp(-x*x*k);}
float cutAway(){
  float age=section>1.5?smoothstep(.01,.50,sec):section>.5?smoothstep(1.224,1.48,sec):smoothstep(1.54,1.94,sec);
  if(age<.00001)return 0.;
  vec2 cell=(loc.xy+loc.z*vec2(.14,-.72))*23.;
  float j=.68*noise(cell)+.32*hash21(floor(cell*2.7));
  if(section>1.5)j=j*.72+.28*(1.-st.y);
  else if(section<.5)j=j*.52+.48*(.41-.51*loc.y);
  if(j<age)discard;
  return (1.-smoothstep(.0,.11,j-age))*smoothstep(.0,.08,age);
}
void main(){
  float split=cutAway();
  // The top trim is a lip, leaving an actual opening inside the rim.
  if(section<.5 && loc.y>.54 && max(abs(loc.x),abs(loc.z))<1.242)discard;
  vec3 n=normalize(N),v=normalize(V);
  if(dot(n,v)<0.)n=-n;
  vec3 r=reflect(-v,n);
  float rim=pow(1.-max(dot(n,v),0.),2.);
  float pulse=.5+.5*sin(t*1.7);
  float kind=attr.x;
  // A dark horizon, broad softboxes and narrow overhead sources produce
  // changing highlights on the curved folds without an environment image.
  float h=r.y+.082*r.x;
  float field=sin(loc.x*4.2+loc.y*2.2+loc.z*5.+t*.96);
  float level=.54+.22*n.y+.10*n.x+.075*field;
  level+=.48*stripe(h-.43,30.)+.44*stripe(h+.66,78.)-.23*stripe(h+.04,115.);
  level+=.39*stripe(r.x+.66+.24*r.y,33.)+.36*stripe(r.x-r.y*.27-.73,48.);
  float gleam=stripe(h-.48,540.)*.59+stripe(h+.606,910.)*.44;
  gleam+=.6*stripe(r.x+.72+r.y*.28,220.);
  gleam+=.74*stripe(dot(r,vec3(.86,.49,.10))-.18-.045*cos(t),280.);
  if(kind>1.5&&kind<2.5){
    // A metallic selvedge and pairs of decorative jacquard threads.
    float edge=abs(st.x*2.-1.);
    float hem=smoothstep(.90,.94,edge)+stripe(edge-.814,5600.);
    float thread=sin(st.x*360.)*.024+sin(st.y*680.)*.012;
    level+=thread+.14*cos(st.x*14.+st.y*4.)+.05*sin(st.y*18.)-.23*stripe(edge-.877,2400.);
    gleam+=.48*hem;
  }
  vec3 shade=mix(vec3(.112,.029,.008),vec3(.92,.496,.107),smoothstep(.04,.77,level));
  shade=mix(shade,vec3(1.,.878,.43),smoothstep(.67,1.22,level));
  shade+=vec3(.85,.73,.49)*gleam+rim*vec3(.38,.29,.16);
  shade*=attr.y;
  // Etch a concentric sun dial in the dark enamel between the raised
  // rims. In particular, keep the floor of the box well below the bloom
  // threshold so the dust has room to sparkle inside the glass.
  if(kind<1.5 && section<1.5 && abs(n.y)>.76) {
    float edge=max(abs(loc.x),abs(loc.z));
    float inset=1.-smoothstep(1.242,1.295,edge);
    float angle=atan(loc.z,loc.x);
    float rad=length(loc.xz);
    float border=stripe(edge-1.185,17700.);
    float dial=border+stripe(rad-.91,20080.)+stripe(rad-.93,23000.);
    dial+=stripe(rad-.84-.058*cos(angle*16.),26600.);
    dial+=stripe(rad-1.-.06*cos(angle*16.),30600.);
    dial+=stripe(rad-.989,2300.)*pow(abs(sin(24.*angle)),12.);
    vec3 enamel=mix(vec3(.115,.035,.006),vec3(.308,.115,.018),.5+.5*field);
    enamel+=.114*min(gleam,.95);
    enamel+=dial*vec3(.61,.42,.17);
    if(section<.5)enamel*=.38;
    shade=mix(shade,enamel,inset);
  }
  if(kind>2.5&&kind<3.5){
    shade=vec3(.98,.47,.089)*(.82+.19*field+.32*pulse)+.47*gleam;
  }else if(kind>3.5){
    float crystal=.30+.7*pow(abs(dot(r,normalize(vec3(.85,.36,.42)))),2.);
    vec3 core=mix(vec3(1.,.275,.028),vec3(1.,.732,.17),crystal);
    core=mix(core,vec3(.30,.20,1.),charge*.86);
    shade=core*(.58+.49*crystal+.18*field)+gleam*.69+rim*.23;
  }
  float flood=lamp()*exp(-4.5*abs(loc.y-.70));
  shade+=lightColor()*flood*(.54+gleam);
  shade+=vec3(.34,.21,.62)*charge*charge*(.24+rim);
  shade+=vec3(1.,.8,.35)*split;
  if(kind>1.5&&kind<2.5){
    // Compress bright folds in the material, before the 8-bit bloom input
    // clips their woven threads. The selvedge remains brighter than the satin.
    vec3 knee=vec3(.77,.61,.32);
    vec3 excess=max(shade-knee,vec3(0.));
    vec3 span=vec3(.23,.30,.41);
    shade=min(shade,knee)+span*(1.-exp(-excess/span));
    float weave=.5+.5*cos(st.x*276.+.65*sin(12.*st.y));
    shade*=.947+.053*weave;
  }
  gl_FragColor=vec4(shade,1.);
}`;

// Geometry of all gilding in one moving assembly is baked into a single
// indexed mesh. Each finish keeps its own UVs and thickenings at the edges.
function metalBatch(parent,u,section) {
  const xyz=[],ns=[],uv=[],props=[],faces=[];
  function put(p,n,kind=1,brightness=1,x=.5,y=.5,role=0,side=1){
    xyz.push(p.x,p.y,p.z); ns.push(n.x,n.y,n.z);
    uv.push(x,y);props.push(kind,brightness,role,side);
  }
  function solid(g,p,ang=0,bright=1,kind=1,role=0){
    const k=xyz.length/3;
    const {position,normal}=g.attributes;
    for(let i=0;i<position.count;i++){
      const v=vec().fromBufferAttribute(position,i).applyAxisAngle(Y,ang).add(p);
      const n=vec().fromBufferAttribute(normal,i).applyAxisAngle(Y,ang);
      put(v,n,kind,bright,.5,.5,role);
    }
    if(g.index)for(const v of g.index.array)faces.push(v+k);
    else for(let j=0;j<position.count;j++)faces.push(j+k);
    g.dispose();
  }
  function box(w,h,d,r,p,bright=1,ang=0,role=0){
    solid(new RoundedBoxGeometry(w,h,d,2,r),p,ang,bright,1,role);
  }
  function star(p,ang,r,count=4,ratio=.32,depth=.3,bright=1,kind=1,role=0,angle=0){
    const top=p.clone().add(at(ang,0,0,r*depth));
    const tip=i=>p.clone().add(at(ang,sin(angle+i*PI/count),cos(angle+i*PI/count),0)
      .multiplyScalar(i%2?r*ratio:r));
    for(let i=0;i<2*count;i++){
      const a=tip(i),b=tip(i+1),start=xyz.length/3;
      const norm=b.clone().sub(top).cross(a.clone().sub(top)).normalize();
      for(const q of [top,b,a])put(q,norm,kind,bright*(i%2?.88:1.13),.5,.5,role);
      faces.push(start,start+1,start+2);
    }
  }
  // Low relief filigree. Form a three-sided gold ridge along a Bezier
  // or a scallop, tapering the ends to points when requested.
  function line(ang,z,path,steps,width,level=1,kind=1,taper=true) {
    for(let i=0;i<=steps;i++){
      const f=i/steps;
      const q=path(f);
      const a=path(Math.max(0,f-.001)),b=path(Math.min(1,f+.001));
      const len=Math.hypot(a[0]-b[0],a[1]-b[1])||1;
      const dx=(a[1]-b[1])/len,dy=(b[0]-a[0])/len;
      const w=width*(taper?.25+.75*Math.pow(sin(f*PI),.55):1);
      for(let j=-1;j<=1;j++){
        const off=j*w,n=xyz.length/3;
        put(at(ang,q[0]+dx*off,q[1]+dy*off,z+(1-Math.abs(j))*w*.79),
          at(ang,j*.92*dx,j*.92*dy,1).normalize(),kind,level);
        if(i&&j>-1)faces.push(n-4,n-1,n,n,n-3,n-4);
      }
    }
  }
  function ribbon(fn,span,side,role,twist,steps=44,cut=false) {
    const track=[-1,-.92,-.74,-.44,-.18,0,.18,.44,.74,.92,1];
    const origin=xyz.length/3;
    const spline=new T.CatmullRomCurve3(fn);
    const across=vec(0,0,1);
    let last;
    for(let i=0;i<=steps;i++){
      const f=i/steps;
      const center=spline.getPoint(f),tan=spline.getTangent(f);
      if(!i){
        if(role===2)across.set(Math.abs(fn[0].z)>Math.abs(fn[0].x)?1:0,0,Math.abs(fn[0].z)>Math.abs(fn[0].x)?0:1);
        else if(cut)across.set(1,0,0);
      }
      // Parallel transport prevents twisting discontinuities around the lip.
      if(last)across.applyQuaternion(new T.Quaternion().setFromUnitVectors(last,tan));
      last=tan;
      across.addScaledVector(tan,-tan.dot(across)).normalize();
      const dir=across.clone().applyAxisAngle(tan,twist(f));
      const normal=tan.clone().cross(dir).normalize();
      const width=span(f);
      for(let j=0;j<track.length;j++){
        const s=track[j];
        const wave=.115*(1.-s*s)+.022*cos(s*7.+f*3.);
        const p=center.clone().addScaledVector(dir,s*width).addScaledVector(normal,wave*width);
        if(cut&&i===steps)p.addScaledVector(tan,Math.abs(s)*width*.85);
        const norm=normal.clone().addScaledVector(dir,.23*s+.153*sin(s*7.+f*3.)).normalize();
        const k=origin+i*track.length+j;
        put(p,norm,2,1,(s+1)/2,f,role,side);
        if(i&&j)faces.push(k-track.length-1,k-1,k,k,k-track.length,k-track.length-1);
      }
    }
  }
  function bake(){
    const geometry=geom({position:xyz,normal:ns,uv,props});
    geometry.setIndex(faces);
    const mat=shader({...u,section:{value:section}},metalVertex,metalFragment,{side:T.DoubleSide});
    const mesh=new T.Mesh(geometry,mat);
    mesh.frustumCulled=false;
    parent.add(mesh);
    return {xyz,props,uv};
  }
  return {star,solid,line,box,ribbon,bake};
}

function tracery(base,lid){
  // Wrought corner rails with a repeating star-and-scroll pattern.
  for(const [part,y,h,w,level] of [
    [base,-1.067,.081,2.70,.86],[base,-.977,.024,2.672,1.06],
    [base,.666,.048,2.692,.84],[base,.603,.012,2.67,1.26],
    [lid,.748,.091,2.755,.9],[lid,1.067,.082,2.738,1.14],
    [lid,.805,.012,2.727,1.18],[lid,1.011,.013,2.732,1.04]
  ])part.box(w,h,w,.023,vec(0,y,0),level);

  for(let side=0;side<4;side++){
    const a=side*PI/2,P=(x,y,z)=>at(a,x,y,z);
    for(const s of [-1,1]){
      const rail=(x,w,b=1)=>base.box(w,1.664,.045,.013,P(x,-.194,1.316),b,a);
      rail(s*1.286,.071,.93);rail(s*1.193,.015,1.25);
      lid.box(.112,.22,.024,.012,P(s*1.282,.906,1.361),1,a);
      base.star(P(s*1.259,-.20,1.359),a,.082,4,.31,.55,1.1);
      base.star(P(s*1.259,-.20,1.406),a,.031,5,.72,.58,1,4);
      for(const sy of [-1,1]){
        const x=1.19*s, y=-.191+.776*sy;
        const scroll=(fn,w,levels,kind=1,n=24)=>base.line(a,1.335,t=>{
          const p=fn(t);return [x-s*p[0],y-sy*p[1]];
        },n,w,levels,kind);
        scroll(t=>[.02+.55*t,.025+.48*(1.-Math.sqrt(t))**2],.012,1.17);
        scroll(t=>[.024+.48*(1.-Math.sqrt(t))**2,.02+.55*t],.012,1.17);
        scroll(t=>[.007+.31*t,.31*(1.-t)],.008,.88,1,2);
        for(const k of [0,1]){
          scroll(t=>{
            const r=.122*(1.-.92*t),f=PI*(.85+2.65*t);
            const b=.154+r*cos(f),c=.414+r*sin(f)*1.42;
            return k?[b,c]:[c,b];
          },.0095,1.31,1,25);
        }
        const star=(dx,dy,r,l=1)=>base.star(P(x-s*dx,y-sy*dy,1.351),a,r,4,.30,.43,l);
        star(.094,.094,.085,1.26);star(.302,.302,.069,1.18);
        star(.47,.322,.021,1.32);star(.319,.468,.022,1.24);
        star(.136,.618,.029,1.24);star(.618,.136,.025,1.24);
      }
      // Twin elliptical orbits, beadwork and solitary compass stars.
      for(let row=0;row<2;row++){
        const y=row?.554:-.92,f=row?-1:1;
        base.line(a,1.338,t=>[s*(.13+.98*t),y+f*.13*sin(t*PI)],26,.0069,1.33);
        for(let i=1;i<11;i++){
          const t=i/11;
          base.star(P(s*(.13+.98*t),y+f*(.13*sin(t*PI)+.052),1.344),a,i===6?.033:.011,4,.52,.54,1.29,3);
        }
      }
      base.star(P(s*.744,-.197,1.341),a,.169,4,.255,.31,1.32);
      base.star(P(s*.744,-.197,1.35),a,.106,4,.28,.44,1,1,0,PI/4);
      base.star(P(s*.744,-.197,1.412),a,.033,4,.35,.8,1.18,3);
      for(const j of [-1,1]){
        base.line(a,1.339,t=>[s*(.744+j*.105*sin(t*PI)),t*.486-.44],24,.0076,1.13);
        base.star(P(s*.744,j*.282-.197,1.34),a,.039,4,.33,.4,1.19,3);
      }
    }
    for(let j=-5;j<=5;j++){
      const b=j*.224;
      lid.star(P(b,.91,1.367),a,j%2?.03:.059,4,.29,.45,1.38);
      for(const s of [-1,1])lid.line(a,1.365,t=>[b-.113+.226*t,.909+s*.071*sin(t*PI)],10,.007,1.11);
    }
  }
}

function bow(silk) {
  const p=(x,y,z)=>at(.32,x,1.11+y,z);
  for(const s of [1,-1]){
    // Inner and outer arches, slightly counter-rotated and nested.
    for(let i=0;i<3;i++){
      const ang=[.17,-.45,.71][i]*s+.32;
      const height=[1,.68,.71][i]*(s<0?1.028:.954);
      const width=[1,.78,.80][i];
      const path=[
        [.03,.19,.013],[.24,.41,-.022],[.62,.651,-.052],[.89,.66,.021],
        [1.079,.53,.086],[1.085,.31,.076],[.928,.164,.029],
        [.635,.107,.015],[.308,.127,.06],[.038,.17,-.001]
      ].map(([x,y,z])=>at(ang,s*x*width,1.11+y*height,z));
      silk.ribbon(path,t=>(.081+.137*Math.pow(sin(PI*t),.62))*width,
        s,1,t=>s*(.67*cos(PI*t*2.)-.27*cos(t*PI*3.)+.11),50);
    }
    // A pair of short fishtail ends leans over the polished lid edge.
    silk.ribbon([
      p(.04*s,.192,.03),vec(.37*s,1.255,.49),vec(.675*s,1.223,.96),
      vec(.77*s,1.166,1.292),vec(.788*s,1.103,1.409),
      vec(.746*s,.929,1.456),vec(.642*s,.823,1.443)
    ],t=>.127+.061*t,s,1,t=>s*(.19+.35*sin(t*PI*2.1)),28,true);

    // Continuous silk, catching over the two small steps of the lid.
    for(const sideways of [false,true]){
      const track=[[0,1.152],[.53,1.148],[1.16,1.147],[1.348,1.14],[1.409,1.094],[1.412,.83],
        [1.409,.73],[1.375,.633],[1.374,.448],[1.369,-.93],[1.365,-1.06],[1.313,-1.12],[1.273,-1.121]];
      const c=track.map(([x,y])=>sideways?vec(s*x,y,0):vec(0,y+.006,s*x));
      // Place a tiny directional hint at the centre of the first span.
      if(sideways)c[0].x=.001*s;else c[0].z=.001*s;
      silk.ribbon(c,()=>.222,s,2,t=>.018*sin(t*13.),52);
    }
  }
  silk.box(.39,.335,.452,.113,p(0,.23,.03),1.10,.32,1);
  silk.star(p(0,.23,.286),.32,.186,8,.57,.46,1.26,1,1);
  silk.star(p(0,.23,.369),.32,.076,8,.89,.45,1.30,4,1);
}
function clasp(lock){
  const rose=vec(0,.252,1.47);
  const cent=z=>rose.clone().add(vec(0,0,z));
  const plate=new T.CylinderGeometry(.374,.374,.096,60).rotateX(PI/2);
  lock.solid(plate,cent(0),0,.44,1,3);
  for(const [r,w,z] of [[.376,.021,.052],[.323,.012,.057],[.207,.012,.07]])
    lock.solid(new T.TorusGeometry(r,w,7,64),cent(z),0,1.28,1,3);
  for(let i=0;i<32;i++){
    const a=i*PI/16;
    lock.star(vec(.349*sin(a),.252+.349*cos(a),1.532),0,i%4?.013:.026,4,.52,.76,1.13,3,3,a);
  }
  lock.star(cent(.068),0,.398,8,.37,.214,1.,1,3,PI/8);
  lock.star(cent(.085),0,.457,4,.27,.276,1.2,1,3);
  lock.star(cent(.147),0,.278,4,.27,.21,1.38,1,3,PI/4);
  lock.solid(new T.TorusGeometry(.129,.015,7,32),cent(.216),0,1.2,1,3);
  lock.star(cent(.208),0,.123,10,.82,.63,1.,4,3);
}

// The front shell is optically thin glass. Parallax cloud layers and
// moving points lie between a second dark backing and the polished wall.
function glass(group,u,lid){
  const h=lid?.36:1.75, w=lid?2.704:2.639;
  const geo=new RoundedBoxGeometry(w,h,w,3,.061);
  geo.translate(0,lid?.905:-.195,0);
  const vs=`
    varying vec3 local,view,n,localN;
    void main(){
      local=position; localN=normal;
      n=normalMatrix*normal;
      vec4 p=modelViewMatrix*vec4(position,1.);
      view=-p.xyz;
      gl_Position=projectionMatrix*p;
    }`;
  for(const inner of [true,false]){
    const mat=shader({...u,cap:{value:lid?1:0},inner:{value:inner?1:0}},vs,motion+hash+`
    uniform float cap,inner;
    varying vec3 local,view,n,localN;
    void main(){
      vec3 a=abs(localN);
      vec2 f=a.y>.6?local.xz:vec2(a.z>a.x?local.x:local.z,local.y);
      float vanish=cap>.5?smoothstep(1.224,1.48,sec):smoothstep(1.54,1.94,sec);
      vec2 b=vec2(f.x,cap>.5?.9:f.y*-.57+.38);
      if(vanish>0.&&.66*hash21(floor(f*35.))+.34*b.y<vanish)discard;
      if(cap<.5&&localN.y>.67&&local.y>.54)discard;
      if(inner>.5){
        float lum=lamp()*exp(-1.6*abs(local.y-.54));
        gl_FragColor=vec4(vec3(.055,.016,.022)+lightColor()*.58*lum,1.);
        return;
      }
      vec3 norm=normalize(n),v=normalize(view);
      vec3 r=reflect(-v,norm);
      float fres=pow(1.-clamp(dot(norm,v),0.,1.),3.);
      float flow=t*.16;
      vec2 drift=f*1.58+r.xy*.27;
      float gas=noise(drift+vec2(flow,0.))*.58+noise(drift*2.4+vec2(0.,flow))*.29+noise(drift*5.-vec2(flow,0.))*.13;
      float vein=pow(max(0.,1.-abs(gas-.54)*3.),6.);
      float edge=exp(-7.*(1.35-abs(f.x)));
      if(cap<.5)edge+=exp(-10.*(.89-abs(local.y+.20)));
      vec3 glass=mix(vec3(.12,.029,.014),vec3(.46,.164,.023),gas*gas+.19*vein);
      glass+=vec3(.47,.172,.027)*edge;
      float reflection=abs(r.x+r.y*.224-.67);
      glass+=vec3(.134,.101,.073)*exp(-reflection*8.);
      glass+=vec3(.26,.135,.045)*exp(-abs(r.x-r.y*.51+.88)*9.);
      glass+=vec3(.84,.58,.28)*fres;
      float seam=cap>.5?1.-smoothstep(.00,.38,abs(local.y-.72)):exp(-abs(local.y-.70)*5.2);
      glass+=lightColor()*lamp()*seam*.96;
      glass+=vec3(.21,.18,.68)*pow(charge,2.)*(.42+.81*seam);
      if(a.y>.5)glass+=lightColor()*lamp()*.54;
      gl_FragColor=vec4(glass,clamp(.525+.24*fres+.08*gas,.38,.88));
    }`,{
      transparent:!inner,depthWrite:inner,side:inner?T.BackSide:T.FrontSide
    });
    const wall=new T.Mesh(geo,mat);
    if(inner)wall.scale.setScalar(.945);
    wall.renderOrder=inner?0:4;
    group.add(wall);
  }
}

function lumens(parent,u){
  // Rectangular column of incandescent glass fills the growing gap.
  const space=new T.Mesh(new RoundedBoxGeometry(2.62,1,2.62,2,.045),shader(u,`
    varying vec3 p;
    void main(){
      p=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,motion+hash+`
    varying vec3 p;
    void main(){
      float heat=smoothstep(.47,.625,sec);
      float mid=abs(p.y);
      float valley=exp(-mid*mid*12.);
      float sun=smoothstep(.56,1.16,sec);
      float ray=noise(p.xz*19.+vec2(1.3*t))+noise(p.xz*52.);
      float d=exp(-.48*min(p.x*p.x,p.z*p.z));
      float shutter=smoothstep(.04,.20,sec)*(1.-smoothstep(1.28,1.74,sec));
      vec3 edge=mix(vec3(.21,.146,.89),vec3(1.,.45,.04),heat);
      vec3 core=mix(vec3(.69,.89,1.),vec3(1.,.902,.593),heat);
      float k=clamp((valley+.18*sun)*d+.096*ray,.0,1.);
      vec3 lit=mix(edge,core,k);
      lit+=vec3(.64,.52,.27)*d*sun*.28;
      if(sec>1.2){
        float edge=max(abs(p.x),abs(p.z));
        shutter*=1.-smoothstep(1.22,1.47,sec)*smoothstep(.0,1.17,edge);
      }
      gl_FragColor=vec4(lit*shutter,shutter);
    }`,{transparent:true,depthWrite:false}));
  space.renderOrder=5;
  parent.add(space);
  // Optical halation passes over the adjoining metal and the glass lip.
  const halo=new T.Mesh(new T.BoxGeometry(2.83,1.54,2.83),shader(u,`
     varying vec3 p;
     void main(){
       p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     }`,motion+`
     varying vec3 p;
     void main(){
       float d=abs(p.y);
       vec3 col=lightColor();
       float x=abs(min(abs(p.x),abs(p.z)));
       float phase=smoothstep(.1,1.2,sec);
       float beam=(1.-smoothstep(.0,.73,d))*exp(-d*(7.-phase*3.2));
       float core=beam*(.35+.90*phase)*(.64+.36*cos(x*2.11));
       gl_FragColor=vec4(col,core*lamp()*.71*(1.-smoothstep(1.19,1.5,sec)));
     }`,additive));
  halo.renderOrder=6;
  parent.add(halo);
  return (sec,lift)=>{
    halo.visible=space.visible=sec>.035&&sec<1.97;
    const gap=lift*(1.-ease(sec,1.21,1.40));
    space.scale.y=.045+gap;
    halo.position.y=space.position.y=.696+gap/2;
  };
}

// Three populations: suspended dust in real depth, sparks pinned along
// engraved borders and diffraction glints on the faceted clasp.
function gildedDust(parent,u,bodyData,lidData,silkData){
  const rnd=random(8659),position=[],props=[],meta=[];
  for(let i=0;i<3450;i++){
    const r=rnd();
    position.push(rnd(-1.255,1.255),rnd(-1.,.59),rnd(-1.255,1.255));
    props.push(rnd(0,tau),r*r*r*.057+.011,0,rnd());
    meta.push(0,0,0,0);
  }
  for(const [batch,kind,count] of [[bodyData,1,775],[lidData,2,321],[silkData,3,602]]){
    for(let i=0;i<count;i++){
      const k=Math.floor(rnd(0,batch.xyz.length/3));
      position.push(batch.xyz[k*3],batch.xyz[k*3+1],batch.xyz[k*3+2]);
      props.push(rnd(0,tau),i%19?rnd(.017,.066):rnd(.19,.52),kind,rnd());
      meta.push(batch.props[k*4+2],batch.uv[k*2+1],batch.props[k*4+3],0);
    }
  }
  position.push(0,.252,1.768);
  props.push(.24,.736,3,.71);
  meta.push(3,.5,1,1);
  const dust=points(parent,geom({position,props,meta}),shader(u,motion+`
    attribute vec4 props,meta;
    uniform float px;
    varying float spark,intensity,champagne;
    void main(){
      float phase=props.x,kind=props.z;
      vec3 pos=position;
      float wave=.5+.5*cos(phase+t*(1.6+props.w*2.));
      float strength=pow(wave,6.);
      spark=step(.12,props.y);
      intensity=mix(.25+strength*1.22,strength,spark);
      intensity*=1.-smoothstep(1.56,1.96,sec);
      champagne=props.w;
      if(kind<.5){
        pos.y=-1.+mod(pos.y+1.+t*(.068+.147*props.w)+charge*.27+max(sec,0.)*.59,1.61);
        pos.x+=.041*sin(t*.82+phase+pos.y*3.);
        pos.z+=.038*cos(t*1.03+pos.y*7.+phase);
        intensity*=.57+charge*.48;
      }else{
        pos.xz*=1.013;
        if(kind>1.5&&kind<2.5){
          pos.y+=rising()+max(0.,sec-1.2)*7.;
          intensity*=1.-smoothstep(1.2,1.33,sec);
        }
        if(kind>2.5){
          pos=loosen(pos,meta.x,meta.y,meta.z,sec);
          intensity*=1.-smoothstep(.04,.46,sec);
          if(meta.w>.5)intensity=(.67+strength*.61)*(1.-smoothstep(.02,.3,sec));
        }
      }
      vec4 eye=modelViewMatrix*vec4(pos,1.);
      gl_Position=projectionMatrix*eye;
      float width=props.y*px/max(.1,-eye.z);
      gl_PointSize=clamp(width*(.69+strength*.49),1.,144.);
    }`,`
    varying float spark,intensity,champagne;
    void main(){
      vec2 q=gl_PointCoord*2.-1.;
      float r=length(q);
      float point=exp(-r*5.2)+1.14*exp(-r*r*27.);
      float rays=max(0.,1.-r)*exp(-abs(q.x*q.y)*173.);
      vec3 color=mix(vec3(1.,.55,.094),vec3(1.,.964,.72),champagne);
      float shine=mix(point,point*.67+rays,spark);
      gl_FragColor=vec4(color,shine*intensity);
    }`,additive),7);
  return dust;
}

function confetti(parent,u,body,lid,silk){
  const rnd=random(6431);
  const position=[],props=[],meta=[],uv=[];
  for(const [set,source,count] of [[silk,0,960],[lid,1,2250],[body,2,1500]]){
    for(let j=0;j<count;j++){
      const k=Math.floor(rnd(0,set.xyz.length/3));
      const phase=rnd(0,tau),speed=rnd(),spin=rnd(),delay=rnd();
      for(const [x,y] of [[-.65,-.53],[.78,-.63],[.38,1.04]]){
        position.push(set.xyz[k*3],set.xyz[k*3+1],set.xyz[k*3+2]);
        props.push(source,phase,speed,spin);
        meta.push(set.props[k*4+2],set.uv[k*2+1],set.props[k*4+3],delay);
        uv.push(x,y);
      }
    }
  }
  const g=geom({position,props,meta,uv});
  const foil=new T.Mesh(g,shader(u,motion+`
    attribute vec4 props,meta;
    varying vec3 color;
    varying float opacity;
    void main(){
      float id=props.x,p=props.y,s=props.z,tumble=props.w;
      vec3 c=position;
      float delayed=.035+.36*(.52*meta.w+.48*(1.-meta.y));
      float start=id<.5?delayed:id<1.5?1.218+.176*meta.w:1.60+.36*(.6*meta.w+.4*(.37-.5*c.y));
      float age=max(0.,sec-start);
      float duration=(.52+.76*tumble)*(id<.5?.71:1.);
      float k=age/duration;
      float radius=.15+s*.94;
      vec3 velocity=vec3(sin(p),cos(p*2.)*.73+.78,cos(p))*radius;
      if(id<.5){
        c=loosen(c,meta.x,meta.y,meta.z,start);
        velocity*=2.1;
        velocity.x+=meta.z*.67;
      }else if(id<1.5){
        c.y+=.28+(start-1.2)*7.;
        velocity*=4.46;
        velocity.xz+=c.xz*(.29+1.15*tumble);
        velocity.y+=1.46;
      }else{
        c.y-=max(start-1.6,0.)*.5;
        velocity*=1.74;
        velocity.y-=1.9;
      }
      c+=velocity*age;
      c.y-=(id<.5?1.35:4.7)*age*age;
      c+=vec3(sin(age*9.+p),sin(p*6.+age*7.),cos(age*6.+p))*.29*age;
      float angle=(18.+tumble*15.)*age+p;
      float flip=sin(angle*1.235);
      float size=.012+.054*pow(s,5.);
      size*=id<.5?.65:1.;
      size*=1.-smoothstep(.28,.90,k);
      size*=step(start,sec);
      vec2 f=uv*vec2(.38+.72*abs(flip),1.);
      f=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*f;
      vec4 eye=modelViewMatrix*vec4(c,1.);
      // Give large flakes a soft near-plane and screen-edge falloff.
      vec4 centerClip=projectionMatrix*eye;
      float edge=1.-max(abs(centerClip.x),abs(centerClip.y))/max(.001,centerClip.w);
      float clear=smoothstep(.32,1.43,-eye.z)*smoothstep(.004,.086,edge);
      eye.xy+=size*f*sqrt(clear);
      gl_Position=projectionMatrix*eye;
      opacity=clear*(1.-smoothstep(.29,.9,k))*(1.-smoothstep(2.06,2.62,sec));
      color=mix(vec3(.76,.263,.026),vec3(1.,.97,.75),.5+.5*flip);
    }`,`
    varying vec3 color;
    varying float opacity;
    void main(){gl_FragColor=vec4(color,opacity);}
  `,{side:T.DoubleSide,transparent:true,depthWrite:false}));
  foil.frustumCulled=false;
  foil.renderOrder=8;
  foil.material.forceSinglePass=true;
  parent.add(foil);
  return foil;
}

export function makeTreasure(parent,u) {
  const base=new T.Group(), lid=new T.Group(), silk=new T.Group();
  base.name='Celestial reliquary';lid.name='Rising crown';silk.name='Clasp & ribbons';
  parent.add(base,lid,silk);
  const body=metalBatch(base,u,0),top=metalBatch(lid,u,1),knot=metalBatch(silk,u,2);
  tracery(body,top);
  bow(knot);
  clasp(knot);
  glass(base,u,false);
  glass(lid,u,true);
  const bodyData=body.bake(), lidData=top.bake(), silkData=knot.bake();
  const light=lumens(parent,u);
  const dust=gildedDust(parent,u,bodyData,lidData,silkData);
  const debris=confetti(parent,u,bodyData,lidData,silkData);
  function update(time,sec,charge){
    const lift=.28*(.34*ease(sec,.025,.41)+.66*ease(sec,.24,1.2));
    const kick=Math.max(sec-1.2,0);
    lid.position.y=lift+kick*7.+kick*kick*5.;
    lid.rotation.z=kick*.87;
    lid.rotation.x=-kick*.56;
    base.position.y=-Math.max(0,sec-1.60)*.51;
    base.visible=sec<2.16;
    lid.visible=sec<1.48;
    silk.visible=sec<.50;
    dust.visible=sec<2.05;
    debris.visible=sec>.035&&sec<2.62;
    light(sec,lift);
  }
  update(0,-1,0);
  return update;
}
