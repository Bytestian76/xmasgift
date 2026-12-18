// Work in the same tree-local coordinates as the projected fir. These
// analytical paths also drive the camera, including on a slow first frame.
const {min,max,sin,cos,PI}=Math,tau=2*PI;
const clamp=v=>max(0,min(1,v));
function ease(a,b,x){
  const v=clamp((x-a)/(b-a));
  return v*v*(3-2*v);
}
export const top=-3.985,iceY=4.17;
export const fall=s=>ease(3.72,4.61,s);
export const lifted=s=>{
  const v=clamp((s-5.03)/3.4);
  return v+.084*sin(PI*v)*(2*v-1);
};
export function createWave(c,presets,stamp,random){
  const original={
    themes:presets,light:["#ffdb74","#72d6ff","#ffa2d3"],
    frost:["#fff4bc","#dcfaff","#ffdaeb"],glowTint:["#f7a531","#2f9efd","#ee61ad"]
  };
  let {themes,light,frost,glowTint}=original;
  function setColor(custom){
    ({themes,light,frost,glowTint}=custom??original);
  }
  const rnd=random(63051);
  // Reuse the angular samples across the disc, comet tails and crown.
  // Their spread, phases and lifetimes never depend on the frame rate.
  const seeds=Array.from({length:2240},()=>{
    const angle=rnd()*tau;
    return {angle,dx:sin(angle),dy:cos(angle),offset:rnd()-.5,
      distance:rnd(),size:rnd(),brightness:rnd(),phase:rnd()*tau};
  });
  function flare(x,y,diameter,opacity){
    stamp(themes[0].halo,x,y,diameter,.75*opacity);
    stamp(themes[0].shine,x,y,diameter*.46,opacity);
    c.save();c.translate(x,y);c.scale(1,.033);
    stamp(themes[1].bulb,0,0,diameter*3.3,opacity);
    c.restore();
  }

  // Three bands of the same travelling wave differ in speed and radius.
  // Lifted crests subside while the spray settles into flat orbits.
  function ice(s,t,m,opacity){
    if(s<4.61||opacity<.01)return;
    const age=s-4.61,late=ease(5.33,6.5,s);
    const amplitude=ease(0,.18,age)*(1-ease(.18,1.04,age));
    const pitch=.18-.06*late;
    const power=opacity*ease(0,.095,age)*(1-.51*late-.26*ease(7.1,8.9,s));
    const count=m<90?1380:seeds.length;
    c.save();c.globalCompositeOperation="lighter";
    for(let j=0;j<3;j++){
      const id=[0,2,1][j],rad=3.73+j*1.43;
      const front=1-(1-clamp(age/(.83+.08*j)))**2.35;
      const radius=rad*front,phase=j*1.6+t*(j===1?-.47:.35);
      const lift=amplitude*(.96+j*.10);
      const wave=a=>lift*(.57+.42*cos(5*a-8.4*age-j*.64)+.16*sin(3*a+age*5.1+j*.27));
      // Draw the incandescent seam beneath the individual glitter grains.
      c.beginPath();
      for(let k=0;k<=144;k++){
        const a=tau*k/144;
        c.lineTo(radius*sin(a),iceY+radius*pitch*cos(a)-wave(a));
      }
      c.strokeStyle=glowTint[id];c.globalAlpha=.086*power;
      c.lineWidth=.21+.29*amplitude;c.stroke();
      c.strokeStyle=light[id];c.globalAlpha=.15*power;
      c.lineWidth=.123;c.stroke();
      c.strokeStyle=frost[id];c.globalAlpha=.83*power;
      c.lineWidth=max(.85/m,.015);c.stroke();
      const sn=sin(phase),cs=cos(phase);
      const size=max(.82/m,.0132);
      for(let k=0;k<count;k++){
        const p=seeds[(k+j*659)%seeds.length];
        const alpha=k<185?power:power*(1-late);
        if(alpha<.006)break;
        const u=p.dx*cs+p.dy*sn,v=p.dy*cs-p.dx*sn;
        const r=radius+front*(.46+1.48*amplitude)*p.offset;
        const width=.044+.39*amplitude;
        const x=r*u,y=iceY+r*v*pitch-wave(p.angle+phase)+width*(p.distance-.5);
        const tw=.71+.27*sin(5*t+p.phase);
        if(k%63===0)stamp(themes[id].shine,x,y,.05+.10*p.size,tw*alpha);
        else{
          c.fillStyle=p.size>.7?frost[id]:light[id];
          c.globalAlpha=alpha*tw*(.29+.71*p.brightness);
          const d=size*(.8+1.31*p.size);
          c.fillRect(x,y,d,d);
          if(amplitude>.032){
            c.globalAlpha*=amplitude*.76;
            c.fillRect(x+v*.23*p.offset,y+.28*(p.size-.5),d,d);
          }
        }
      }
    }
    if(age<.48)flare(0,iceY,1.88,1-ease(.045,.48,age));
    c.restore();
  }

  function comet(s,m,angle,behind,down,id){
    const q=down?(s-3.72)/.89:(s-5.03)/3.4;
    const power=down?1-ease(4.61,5.12,s):ease(0,.05,q)*(1-ease(8.43,8.89,s));
    if(q<0||power<=0)return;
    const lead=clamp(q),arc=down?1.25:3.08;
    const phase=angle+(down?id*tau/3:(id*PI+1.25+(s-5.03)*.21));
    const brush=themes[id];
    let x,y,z;
    function project(v){
      const u=down?ease(0,1,v):1-lifted(5.03+3.4*v);
      const a=phase+v*arc*tau;
      const r=down?1.87*sin(PI*v):(.51+2.98*u)*(1-ease(.92,1,v))*(.8+.2*ease(0,.06,v));
      z=cos(a)*r;
      x=r*sin(a)*(1+.019*z);
      y=top+u*(iceY-top)+z*(down?.13:.084);
    }
    const span=down?.62:.38;
    c.lineCap="round";
    for(let i=0;i<14;i++){
      const f=lead-span*i/14,g=max(0,f-span/14);
      if(f<=0)break;
      const weight=(1-i/14)**1.32*power;
      let visible=false;
      c.beginPath();
      for(let j=0;j<=11;j++){
        project(f+(g-f)*j/11);
        if((z<0)===behind){
          if(visible)c.lineTo(x,y);else c.moveTo(x,y);
          visible=true;
        }else visible=false;
      }
      c.strokeStyle=light[id];c.globalAlpha=.15*weight;
      c.lineWidth=.115*weight+.025;c.stroke();
      c.globalAlpha=.56*weight;c.lineWidth=.034*weight+.008;c.stroke();
      c.strokeStyle=frost[id];c.globalAlpha=.46*weight;c.lineWidth=max(1/m,.014*weight);c.stroke();
    }
    const count=down?490:m<90?890:1430;
    for(let k=0;k<count;k++){
      const p=seeds[(k+id*317)%seeds.length];
      const age=span*p.distance**1.42,v=lead-age;
      if(v<0)continue;
      project(v);
      if((z<0)!==behind)continue;
      const size=(.012+.034*p.size);
      const spread=(.036+.11*age+.43*age*p.size**4)*(.44+p.brightness);
      const a=power*(1-p.distance**2)*(.47+.28*cos(p.phase+s*6));
      const sparkle=k%67===0;
      stamp(sparkle?brush.shine:brush.point,x+spread*p.dx,y+spread*p.dy+.63*age*age*p.brightness,
        sparkle?size*3.7:size,a);
    }
    project(lead);
    if((z<0)!==behind)return;
    const glow=power*ease(0,.078,q)*(down?1-ease(4.61,4.76,s):1-ease(8.34,8.45,s));
    stamp(brush.halo,x,y,.87,glow);
    stamp(brush.bulb,x,y,.55,glow);
    stamp(brush.shine,x,y,.30+.036*cos(s*16),glow);
  }

  // A translucent imprint of the fir grows out of the wave while the
  // opaque branches are still high above. Reuse their exact positions.
  function needles(s,m,angle,tiers){
    if(s<4.97||s>=8.15)return;
    c.save();c.globalCompositeOperation="lighter";
    c.lineWidth=max(.69/m,.008);
    c.strokeStyle=themes===presets?"#47dbcb":light[0];
    c.fillStyle=themes===presets?"#b3fff6":frost[0];
    for(let i=16;i>=0;i--){
      const f=i/16,up=ease(4.97,5.61,s-1.20*(1-f));
      if(!up)break;
      const a=up*(1-ease(5.59,6.04,s-2.09*f));
      if(a<.01)continue;
      c.globalAlpha=a*.4;
      c.beginPath();
      for(const p of tiers[i]){
        const phi=angle+p.angle+.36*(1-up);
        const r=p.r*(.85+.15*up);
        const z=r*cos(phi),x=r*sin(phi)*(1+.019*z);
        const y=p.y+.078*z+.25*f+.63*(1-up);
        c.moveTo(.69*x,y-.13);
        c.lineTo(x,y);
        c.fillRect(x,y,.015+.014*p.spin,.022);
      }
      c.stroke();
    }
    c.restore();
  }

  // Split the trails and crown ellipses across the two depth passes.
  function trails(s,m,angle,behind){
    if(s<3.72||s>8.89)return;
    c.save();c.globalCompositeOperation="lighter";
    if(s<5.12)for(let id=0;id<3;id++)comet(s,m,angle,behind,true,id);
    if(s>=5.03)for(let id=0;id<2;id++)comet(s,m,angle,behind,false,id);
    c.restore();
  }
  function crown(s,m,behind){
    if(s<8.28||s>=9.87)return;
    c.save();c.translate(0,top);c.globalCompositeOperation="lighter";
    const power=ease(8.28,8.53,s)*(1-ease(8.93,9.38,s));
    if(power>0)for(let j=0;j<2;j++){
      const radius=.56+.41*ease(8.28,8.66,s)+.73*ease(8.72,9.38,s);
      const b=radius*(.18+.082*sin((s-8.28)*5.6+1.52*j));
      const tilt=(j?1:-1)*(.18+.38*ease(8.32,8.74,s));
      const id=j*2;
      c.save();c.rotate(tilt);
      c.beginPath();c.ellipse(0,0,radius,b,0,behind?PI:0,behind?tau:PI);
      c.strokeStyle=light[id];c.globalAlpha=.15*power;c.lineWidth=.063;c.stroke();
      c.lineWidth=max(1/m,.014);c.globalAlpha=power;c.stroke();
      for(let k=0;k<110;k++){
        const p=seeds[k+122*j],a=p.angle+(s-8.28)*3.4;
        if((sin(a)<0)!==behind)continue;
        stamp(themes[id].point,(radius+p.offset*.083)*cos(a),(b+p.offset*.056)*sin(a),.029,power*p.brightness);
      }
      const a=(s-8.28)*8.2+j*PI;
      if((sin(a)<0)===behind)stamp(themes[id].shine,radius*cos(a),b*sin(a),.21,power);
      c.restore();
    }
    if(!behind&&s>=8.72){
      const age=s-8.72;
      for(let i=0;i<1140;i++){
        const p=seeds[i],v=age/(.52+.62*p.size);
        if(v>=1)continue;
        const r=.24+(1-(1-v)**2.1)*(.78+6.71*p.distance);
        const brush=themes[i%3],glint=i%28===0;
        stamp(glint?brush.shine:brush.point,r*p.dx,r*p.dy+v*v*2.32,
          (.018+.042*p.brightness)*(glint?3:1),(1-v)*(.46+.54*p.size));
      }
      flare(0,0,1.17,.74*(1-ease(.012,.175,age)));
    }
    c.restore();
  }
  return {ice,needles,trails,crown,setColor};
}
