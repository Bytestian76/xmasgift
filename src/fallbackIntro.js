import {fall,lifted,top,iceY} from "./fallbackWave.js";

// Project all of the opening sequence in CSS pixels. The clock is supplied by
// the main timeline. Any frame, including a replay, can be drawn independently.
const {sin,cos,max,min,sqrt,abs,pow,PI}=Math, tau=PI*2;
const clamp=t=>max(0,min(1,t));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{
  const u=clamp((x-a)/(b-a));
  return u*u*(3-2*u);
};

export function createIntro(c,brush){
  const {stamp,lamp,glint,dust,aura,flake,random,bloom}=brush;
  const ice=bloom([[0,"#ffffff"],[.07,"#d7f9ff"],[.24,"#699cffab"],[.56,"#7056ef47"],[1,"#6943ff00"]]);
  const pine=bloom([[0,"#eeffbf"],[.11,"#caff9a"],[.27,"#62ffc2ab"],[.56,"#18c68449"],[1,"#17c68200"]]);
  const rnd=random(460246);
  const motes=Array.from({length:1380},()=>({
    x:rnd(),y:rnd(),z:rnd(),r:rnd(),a:tau*rnd(),f:rnd(),v:rnd(),h:rnd()
  }));
  let W,H,M,px,py,unit,dpr,t,s,hold,lift,glass,slide,project;
  // Dim nearby, fast-moving flecks in the rim of the frame before the
  // viewport clips them. Keep the fine, distant points all the way to the edge.
  const rim=(x,y)=>smooth(.008,.102,min(x,W-x,y,H-y)/M);
  const grad=(x,y,X,Y,colors)=>{
    const g=c.createLinearGradient(x,y,X,Y);
    colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
    return g;
  };
  const gold=["#783506","#efb351","#fff4c0","#ffd986","#b36718","#ffd799","#ffefae"];
  const foil=["#fff5c1","#c67919","#9e5c08","#ffdc80","#fff6d4","#dea041"];

  function poly(points,fill,stroke,w=1){
    c.beginPath();
    for(let j=0;j<points.length;j++)c.lineTo(points[j][0],points[j][1]);
    if(fill){c.closePath();c.fillStyle=fill;c.fill()}
    if(stroke){c.lineWidth=w;c.strokeStyle=stroke;c.stroke()}
  }
  function ray(x,y,X,Y,r,fill){
    const dx=X-x,dy=Y-y,l=Math.hypot(dx,dy)||1;
    const ux=-dy*r/l,uy=dx*r/l;
    poly([[x-ux,y-uy],[x+ux,y+uy],[X+ux*.13,Y+uy*.13],[X-ux*.13,Y-uy*.13]],fill);
  }
  function flash(x,y,r,a,blue=false,custom){
    if(a<=0)return;
    const core=blue?ice:custom?.bulb??lamp;
    stamp(blue?ice:custom?.halo??aura,x,y,r*1.3,a*.74);
    stamp(core,x,y,r*.56,a);
    stamp(custom?.shine??glint,x,y,r*.68,a);
    c.save();c.translate(x,y);c.scale(1,.056);
    stamp(core,0,0,r,a*.7);c.restore();
  }
  function space(){
    c.globalAlpha=1;
    c.fillStyle="#010314";c.fillRect(0,0,W,H);
    const up=smooth(1.2,3.4,s),pressure=hold*.5+smooth(.12,1.15,s)*.55;
    const zoom=1+max(s,0)*.11;
    const g=c.createRadialGradient(px,H*.44,0,px,H*.44,max(W*.7,H*.82));
    g.addColorStop(0,"#142647");g.addColorStop(.42,"#0a1530");g.addColorStop(1,"#01030e");
    c.fillStyle=g;c.fillRect(0,0,W,H);
    c.globalCompositeOperation="lighter";
    stamp(ice,W*.58,H*.53,M*1.2,.18);
    stamp(aura,W*.48,H*.53,M*.66,.21+.13*pressure);
    const rush=sin(up*PI);
    for(let i=0;i<760;i++){
      const p=motes[i];
      const z=1+p.z*(zoom-1);
      const x=(p.x*2-1)*W*.72*z+px+M*.02*sin(t*.32+p.a);
      const y=((p.y+up*(.37+p.z*1.45)+t*(p.f-.5)*.012+2)%1)*H*1.14-H*.07;
      const tw=.64+.36*sin(p.a+t*p.f*2.4);
      const alpha=(.19+p.z*.58)*tw;
      if(i%6===0){
        stamp(i%3===0&&p.h>.3?lamp:ice,x,y,(.003+.039*p.r**3)*M,alpha*.59);
      }else{
        const r=.58+M*.0017*p.r;
        if(rush>.1&&p.z>.4){
          c.globalAlpha=alpha*rush*.54*rim(x,y);
          ray(x,y,x+sin(up*PI*2)*M*.015,y-M*(.008+.111*p.z**3)*rush,r*.32,"#cad4ff");
        }
        stamp(i%15===1?glint:(i%3?flake:dust),x,y,r*(i%15===1?4.4:1.22),alpha);
      }
    }
    // Golden specks in the focal plane, along two slow elliptic currents.
    for(let j=0;j<395;j++){
      const p=motes[j],a=p.a+t*(.083+p.r*.13);
      const k=(.32+p.z**2*.56)*M*(1-pressure*.22);
      const x=px+cos(a)*k, y=py+sin(a)*k*.57+M*((p.x-.5)*.24+cos(a)*.12);
      stamp(j%17===0?glint:dust,x,y,(.001+p.v*.0035)*M*(j%17===0?3:1),
        (.15+.55*p.r)*(.72+.28*sin(t+p.a))*glass);
    }
    c.globalCompositeOperation="source-over";
  }

  // One point in box-local coordinates to the camera's film plane.
  function camera(){
    const yaw=-.48+.093*sin(t*.6)+smooth(0,1.33,s)*.22;
    const pitch=.293-.13*smooth(.25,1.21,s);
    const a=cos(yaw),b=sin(yaw),v=cos(pitch),k=sin(pitch);
    const shake=hold*.009+smooth(.18,1.18,s)*glass*.032;
    const x0=px+unit*shake*(sin(t*112)+.35*sin(t*143));
    const y0=py+unit*(shake*cos(t*78)+sin(t*1.61)*.039);
    return (x,y,z)=>{
      const depth=a*z-b*x;
      const perspective=unit*9.6/(9.6-depth*v+y*k);
      return [x0+(x*a+z*b)*perspective,y0+(y*v+depth*k)*perspective];
    };
  }

  // The near panels are transparent, with a bevel, a second etched border,
  // diagonal light reflections and a stardust volume visible through the glass.
  function panel(p,dark,cap=false){
    const pts=[p(0,0),p(1,0),p(1,1),p(0,1)];
    const [x,y]=pts[0],[X,Y]=pts[2];
    const fill=grad(x,y,X,Y,dark?["#df9c463f","#1910298b","#b0764930","#4429479c"]:
      ["#ffd97c56","#b877271b","#fff3bd47","#22132c6d","#ec951b41"]);
    poly(pts,fill,"#ffde91",unit*.009);
    poly([p(.025,.032),p(.975,.032),p(.975,.967),p(.025,.967)],"#4514380d","#f8cf7acc",unit*.003);
    if(!cap){
      poly([p(.08,.0),p(.26,0),p(.79,1),p(.52,1)],"#fff3cf09");
      poly([p(.31,.0),p(.36,0),p(.87,1),p(.82,1)],"#ffffff10");
    }
    const before=c.globalAlpha;
    for(let i=0;i<(cap?98:276);i++){
      const f=motes[i+173];
      const [u,v]=p(f.x,f.y);
      const intensity=f.z*(.78+.21*sin(t*f.h*5+f.a));
      stamp(i%43===0?glint:dust,u,v,unit*(i%43===0?.062:.014)*(.22+f.r),before*intensity);
    }
    c.globalAlpha=before;
  }
  function band(p,flip,amount){
    const old=c.globalAlpha;
    c.globalAlpha*=1-amount;
    const u=flip?(s,t)=>p(t,s):p;
    const a=.422,b=.578,q=u(a,.5),g=u(b,.5);
    if(amount<1) {
      const shine=grad(...q,...g,gold);
      poly([u(a,0),u(b,0),u(b,1),u(a,1)],shine,"#ffeaaf",unit*.003);
      for(const n of [.44,.56])poly([u(n,0),u(n,1)],null,"#fff9ccbc",unit*.003);
    }
    if(amount>0&&amount<1){
      for(let i=0;i<84;i++){
        const d=motes[i+21],[x,y]=u(a+d.v*(b-a),d.z);
        stamp(d.r>.89?glint:dust,x+unit*amount*sin(d.a)*d.h,
          y-unit*amount*(.25+d.r*1.47),unit*(.011+.022*d.h),old*sin(amount*PI));
      }
    }
    c.globalAlpha=old;
  }
  // Loft a silk loop between cubic splines. Separate faces on each bend
  // catch different streaks of light, and the silk flakes away as it opens.
  function bow(fade){
    if(fade>=1)return;
    const old=c.globalAlpha;
    const step=(a,b,d,e,k)=>{
      const inv=1-k;
      return [0,1,2].map(i=>a[i]*inv**3+3*b[i]*k*inv*inv+3*d[i]*k*k*inv+e[i]*k**3);
    };
    for(const side of [1,-1]){
      function silk(path,way,id){
        const pts=[];
        for(let j=0;j<=38;j++){
          const k=j/38, [a,b,z]=step(...path,k);
          const off=way(k);
          const edge=(sign)=>project(side*(a+off[0]*sign),b+off[1]*sign-.69-lift,z+off[2]*sign);
          const L=edge(1),R=edge(-1);
          pts.push([L,R]);
          if(j===0)continue;
          const [A,B]=pts[j-1];
          const f=motes[j*3+id*123];
          const a0=clamp((fade-f.r*.43)/.57);
          c.globalAlpha=old*(1-a0);
          if(a0<1){
            const colors=id===0?foil:gold;
            const fill=grad(...L,...R,colors);
            poly([A,L,R,B],fill,fill,unit*.0055);
            c.globalAlpha=old*(1-a0)*(.14+.55*max(0,sin(k*tau+.78*id))**3);
            poly([A,L,R,B],"#fffadf");
            c.globalAlpha=old*(1-a0)*.83;
            poly([A,L],null,"#ffefa5",unit*.006);poly([B,R],null,"#e28f25",unit*.004);
          }
          if(a0>0&&a0<1) {
            for(let i=0;i<3;i++){
              const d=motes[30*j+i];
              stamp(i===0?glint:dust,lerp(L[0],R[0],d.z)+unit*a0*.8*cos(d.a),
                lerp(L[1],R[1],d.z)-unit*a0*(1+.8*sin(d.a)),unit*.03*(.74+d.h),sin(a0*PI)*old);
            }
          }
        }
      }
      silk([[.04,-.12,0],[.35,-.12,.66],[.96,-.23,1.12],[.81,.6,1.11]],k=>[.148*(1-.17*k),-.03,.025],0);
      silk([[0,-.07,0],[.88,.02,-.19],[1.28,-.51,-.15],[.95,-.61,-.05]],k=>[.09*sin(k*PI),-.095,-.099],1);
      silk([[.95,-.61,-.05],[.56,-.74,.19],[.41,-.09,.2],[.08,-.092,0]],k=>[.083*sin(PI*k),-.103,-.08],2);
      silk([[.08,-.08,.04],[.24,-.38,.42],[.65,-.48,.46],[.62,-.18,.5]],k=>[.029,-.042-.014*k,.058],3);
      silk([[.62,-.18,.5],[.6,.01,.48],[.34,-.06,.3],[.04,-.06,.08]],k=>[.02,-.049,.054],4);
    }
    c.globalAlpha=old*(1-fade);
    const [x,y]=project(0,-.8-lift,.22);
    c.fillStyle=grad(x-.15*unit,y,x+.15*unit,y,gold);
    c.beginPath();c.ellipse(x,y,.144*unit,.12*unit,-.12,0,tau);c.fill();
    c.globalAlpha=old;
  }
  function prism(){
    const ribbon=smooth(.02,.89,s);
    const pressure=clamp(.5*hold+smooth(0,1.18,s)*.91);
    const floor=project(0,1.13,0)[1];
    c.globalAlpha=glass*.63;
    c.drawImage(aura,px-unit*2.62,floor-.41*unit,unit*5.24,.83*unit);
    c.globalAlpha=glass;
    panel((u,v)=>project(2*u-1,-.39+v*1.36,-1),true);
    panel((u,v)=>project(-1,-.39+v*1.36,2*u-1),true);
    c.globalCompositeOperation="lighter";
    stamp(aura,px,py,unit*2.12,glass*(.64+pressure*.64));
    for(let i=0;i<850;i++){
      const p=motes[i];
      const [x,y]=project(1.96*p.x-.98,.99-((p.y+t*.048+p.z*.07)%1)*1.38,p.z*2-1);
      const intensity=.68+.29*sin(p.a+t*(1+p.f*3));
      stamp(i%14===0?lamp:dust,x,y,unit*(i%14===0?.104:.021)*(.32+p.r),glass*intensity);
    }
    c.globalCompositeOperation="source-over";c.globalAlpha=glass;
    const front=(u,v)=>project(2*u-1,-.39+1.36*v,1);
    const side=(u,v)=>project(1,-.39+1.36*v,1-2*u);
    panel(front,false);panel(side,true);band(front,false,ribbon);band(side,false,ribbon);
    for(const p of [side,front]){
      for(const v of [.001,.98]){
        const a=p(.5,v),b=p(.5,v+.018);
        poly([p(0,v),p(1,v),p(1,v+.018),p(0,v+.018)],grad(...a,...b,foil));
      }
    }
    const power=smooth(.12,1.1,s);
    if(power>0){
      c.globalCompositeOperation="lighter";
      for(let i=0;i<67;i++){
        const d=motes[i];
        const [x,y]=project(d.x*2-1,-.405-lift*.35,d.z*2-1);
        const X=x+unit*(d.x-.5)*2.6,Y=y-unit*(.98+2.85*d.v)*power;
        const color=s<.78?"#7ba3ff":"#ffcc56";
        c.globalAlpha=glass*power*(.04+d.h*.12)*(.6+.38*sin(t*6+d.a));
        ray(x,y,X,Y,unit*(.003+.08*d.r),grad(x,y,X,Y,[color,color+"49",color+"00"]));
      }
      c.globalCompositeOperation="source-over";
    }
    const face=(u,v)=>project(2.11*u-1.055,-.668+.276*v-lift,1.052);
    const right=(u,v)=>project(1.055,-.668+.276*v-lift,1.052-u*2.104);
    const top=(u,v)=>project(2.11*u-1.055,-.668-lift,-1.052+2.104*v);
    c.globalAlpha=glass;
    panel(top,false,true);band(top,true,ribbon);band(top,false,ribbon);
    for(const p of [right,face]){
      panel(p,p===right,true);
      poly([p(0,0),p(1,0),p(1,1),p(0,1)],grad(...p(.5,0),...p(.5,1),
        ["#ffdc869e","#6c2f0e90","#e39b4750","#ffe59eac"]),"#ffd180",unit*.007);
      band(p,false,ribbon);
    }
    bow(ribbon);
    c.globalCompositeOperation="lighter";
    for(const p of [face,right]){
      for(let i=0;i<56;i++){
        const f=i/55,[x,y]=p(f,1);
        const a=glass*(.17+.069*power+.067*hold)*(p===face?1:.42);
        quench(x,y,unit*(.04+.32*power)*(.84+.21*sin(i*.65+t*12)),a);
      }
    }
    for(const p of [front,side]){
      for(const [u,v] of [[.036,.036],[1,.97],[1,.45],[.09,.97]]){
        const [x,y]=p(u,v);
        stamp(glint,x,y,unit*(.147+.11*sin(t*2.5+u*5+v*8)+.15*hold),glass*.86);
      }
    }
    if(power>0){
      const [x,y]=project(0,-.4-lift*.5,1);
      flash(x,y,unit*power*1.08,glass*power*.71,s<.78);
    }
    // Dust spirals in before the box throws the first shower of sparks.
    for(let j=0;j<480&&pressure>.01;j++){
      const p=motes[j];
      const v=1-(p.x+t*.47)%1;
      const a=p.a+v*2+pressure*.62;
      const f=unit*(.18+v*3.5);
      const x=px+f*sin(a),y=py-unit*.36+f*cos(a)*.68;
      stamp(j%17===0?glint:dust,x,y,unit*(.005+p.z*.03),pressure*glass*sin(PI*v));
    }
    c.globalCompositeOperation="source-over";c.globalAlpha=1;
  }
  function quench(x,y,r,a){
    const k=smooth(.66,.96,s);
    stamp(ice,x,y,r,a*(1-k));
    stamp(lamp,x,y,r,a*k);
  }

  function debris(){
    const age=s-1.2;
    c.globalCompositeOperation="lighter";
    for(let j=0;j<456;j++){
      const p=motes[j];
      const v=clamp(age/(.61+.86*p.v)),power=sqrt(v);
      const u=M*(.02+.94*p.z);
      const x=px+u*sin(p.a)*power+(p.f-.5)*M*.31;
      const y=.409*H+M*(p.h-.5)*.09+u*cos(p.a)*power+M*(v*v*.67-.23*v);
      const opacity=(1-v)*rim(x,y);
      if(opacity<.003)continue;
      if(j%4===0){
        const k=M*.012*(1-v)*p.r;
        const dx=k*cos(p.a+18*age),dy=k*sin(p.a+18*age);
        c.globalAlpha=opacity;
        poly([[x-dx-dy*.6,y-dy+dx*.6],[x+dx-dy*.6,y+dy+dx*.6],[x+dx+dy*.6,y+dy-dx*.6],[x-dx+dy*.6,y-dy-dx*.6]],j%3?"#ffcd65":"#fff4c3");
      }else stamp(j%5===0?lamp:dust,x,y,M*.012*(.22+p.r),opacity);
    }
    flash(px,H*.41,M*1.5,1-smooth(1.2,1.52,s));
    c.globalCompositeOperation="source-over";c.globalAlpha=1;
  }
  function meteor(custom){
    const spark=custom?.shine??glint,grain=custom?.point??dust,core=custom?.bulb??lamp;
    const trail=custom?.trail??["#ffedac","#ffb031","#ff922042","#f79c2100"];
    const u=clamp((s-1.2)/2.2),collapse=smooth(3.4,3.65,s);
    const head=H*(.41-.079*sin(tau*u)-.029*u);
    const drift=min(.32*W,.45*H);
    const xAt=v=>px+drift*(sin(v*tau*1.86)*sin(PI*v)**.69);
    const x=xAt(u);
    function path(tail,channel){
      const n=clamp(u-tail);
      const z=sin(PI*tail/.54);
      const x=xAt(n)+M*z*.049*sin(tail*48+channel);
      return [x,head+tail*2.34*H+M*z*.027*cos(channel+tail*48)];
    }
    c.globalCompositeOperation="lighter";
    const lag=min(u,.5,(H-head-M*.03)/(2.34*H))*(1-collapse);
    if(lag>.001){
      for(let i=0;i<11;i++){
        const start=path(0,i*.91);
        const end=path(lag,i*.91);
        const g=grad(...start,...end,trail);
        c.globalAlpha=(1-collapse)*(i>5?.17:.46);
        c.lineWidth=(i===0?.011:.001+i*.00015)*M;
        c.strokeStyle=g;c.beginPath();
        for(let j=0;j<105;j++)c.lineTo(...path(lag*j/104,i*.91));
        c.stroke();
      }
      for(let i=0;i<1050;i++){
        const p=motes[i],f=p.z*.49;
        if(f>lag)continue;
        const [x0,y0]=path(f,p.a);
        const spread=M*(f**.72)*(.015+p.f**5*.28);
        const tx=x0+spread*sin(p.a+.24*t),ty=y0+spread*cos(p.a+.24*t);
        stamp(i%29===0?spark:(i%7===0?core:grain),tx,ty,
          M*(i%29===0?.016:.004)*(.16+p.v),(1-f/.47)*(.4+p.h)*rim(tx,ty));
      }
    }
    for(let i=0;i<188;i++){
      const p=motes[i];
      const r=M*(.045+p.r*.20)*pow((t*.68+p.z)%1,1.6)*(1-collapse);
      stamp(i%11===0?spark:grain,x+r*sin(p.a),head+r*cos(p.a),M*(.003+p.h*.004),1-collapse);
    }
    flash(x,head,M*(.216-.179*collapse),.96,false,custom);
    stamp(core,x,head,M*(.105-.074*collapse));
    c.globalCompositeOperation="source-over";c.globalAlpha=1;
  }
  function explosion(x,y,age,custom){
    c.globalCompositeOperation="lighter";
    for(let i=0;i<3;i++){
      const v=clamp((age-i*.073)/1.22);
      if(v<=0||v>=1)continue;
      const r=M*(1-(1-v)**2)*(.9-i*.12);
      c.strokeStyle=custom?.wave.light[i]??["#fbdca2","#b2dfff","#ffa22f"][i];
      for(const k of [1,5,12]){
        c.globalAlpha=(1-v)**2*(.63/k)*(1-.18*i);
        c.lineWidth=(1+v*.5)*k;c.beginPath();
        c.ellipse(x,y,r,r*(1-i*.185),-.23,0,tau);c.stroke();
      }
    }
    for(let j=0;j<680;j++){
      const p=motes[j],v=clamp(age/(.63+.83*p.h));
      const r=(1-(1-v)**2)*M*(.085+.8*p.v);
      const tx=x+r*sin(p.a),ty=y+r*cos(p.a)+v*v*M*.24;
      if(j%8===0&&v<1){
        c.globalAlpha=(1-v)**2*.48;
        ray(tx,ty,tx-.26*r*sin(p.a),ty-.26*r*cos(p.a),.4+M*.0015*p.z,custom?.wave.frost[0]??"#ffe39c");
      }
      stamp(j%16===0?(custom?.shine??glint):(custom?.point??dust),tx,ty,M*(.0015+p.z*.005),1-v);
    }
    flash(x,y,M*1.12,1-smooth(.006,.31,age),false,custom);
    flash(x,y,M*.422,.66*(1-smooth(.06,.78,age)),false,custom);
    c.globalCompositeOperation="source-over";c.globalAlpha=1;
  }
  function rain(x,y,u,f,theme){
    const fade=.57*smooth(5.43,5.69,s)*(1-smooth(7.61,8.17,s));
    c.globalCompositeOperation="lighter";
    for(let j=0;j<motes.length;j++){
      const p=motes[j],lead=f-.52*(p.h**2)+.05*p.v;
      if(lead<0||lead>1.08)continue;
      const angle=p.a+lead*4.1+t*.66;
      const r=(.085+3.16*lead)*(.58+.55*p.x);
      const tx=x+u*(r*sin(angle)+p.y*.1),ty=y+u*(lead*8.22+r*.071*cos(angle));
      const alpha=clamp(1-p.h**2)*fade*(.5+p.z*.52)*(.33+.58*clamp(lead)+.09*p.r);
      const green=!theme.wave&&j%3===0;
      if(j%4===0){
        c.globalAlpha=.4*alpha;
        ray(tx,ty,tx-u*(.32*cos(angle)*lead+sin(angle)*.086)*p.z,ty-u*p.z*.54,
          u*.009,theme.wave?.light[0]??(green?"#79f5ae":"#ffd97e"));
      }
      stamp(j%29===0?theme.shine:green?pine:(j%4===0?theme.bulb:theme.point),tx,ty,u*(.016+.067*p.v)*(j%29===0?1.81:1),alpha);
    }
    c.globalCompositeOperation="source-over";c.globalAlpha=1;
  }
  function before(time,pose,w,h,ratio,custom){
    W=w;H=h;M=min(W,H);dpr=ratio;t=time;s=pose.sec;hold=clamp(pose.charge||0);
    px=W*.5;slide=smooth(1.2,1.95,s);
    unit=min(H*.156,W*.232)*(1+.31*smooth(0,1.22,s)+.044*hold+slide*.54);
    py=H*.465+H*slide*.94;
    lift=.255*smooth(.11,1.18,s)+slide*2;
    glass=1-smooth(1.2,1.49,s);
    c.setTransform(dpr,0,0,dpr,0,0);c.globalAlpha=1;
    if(s<9.22)space();
    if(s<1.51){project=camera();prism()}
    if(s>=1.2&&s<2.69)debris();
    if(s>=1.2&&s<3.65)meteor(custom);
    if(s<3.65)return null;
    // Follow the descending sparks to the ice. The second move tracks
    // the two climbing heads until their orbits meet over the crown.
    const drop=fall(s),rise=lifted(s),out=smooth(8.53,9.22,s);
    const cx=lerp(px,pose.cx,out);
    const dive=lerp(min(H*.186,W*.225),min(H*.165,W*.157),drop);
    const body=lerp(dive,min(H*.137,W*.132),smooth(4.58,5.76,s));
    const near=lerp(body,min(H*.206,W*.263),smooth(6.48,8.43,s));
    const focus=top+(iceY-top)*(drop-rise);
    const aim=H*(.381+.237*drop-.313*rise);
    const scale=lerp(near,pose.scale,out);
    const cy=lerp(aim-focus*near,pose.cy,out),ay=cy+scale*top;
    const front=clamp((s-5.48)/2.31)*1.095;
    const orbit=(1-smooth(3.76,9.22,s))*1.94;
    return {cx,cy,scale,ay,front,orbit,blend:smooth(8.04,9.22,s)};
  }
  function after(view,theme){
    c.setTransform(dpr,0,0,dpr,0,0);
    if(s<5.16)explosion(view.cx,view.ay,s-3.65,theme.wave?theme:null);
    if(s>=5.43&&s<8.17)rain(view.cx,view.ay,view.scale,view.front,theme);
  }
  return {before,after};
}
