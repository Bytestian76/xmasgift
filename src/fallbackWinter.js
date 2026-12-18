// Canvas 2D background. Cache the landscape once per size. Only light,
// fog, the aurora and the actual reflection move from frame to frame.
const {sin,cos,PI,min,max,ceil,floor}=Math;
const tau=PI*2;
const clamp=x=>min(1,max(0,x));
function smooth(x){x=clamp(x);return x*x*(3-2*x)}

function fields(make,random){
  const rand=random(171133),grid=Float32Array.from({length:4096},rand);
  function noise(x,y){
    const ix=floor(x),iy=floor(y),a=smooth(x-ix),b=smooth(y-iy);
    const i=ix&63,j=(ix+1)&63,u=(iy&63)*64,v=((iy+1)&63)*64;
    return ((1-a)*grid[u+i]+a*grid[u+j])*(1-b)+((1-a)*grid[v+i]+a*grid[v+j])*b;
  }
  // Use a seamless, low-resolution density field twice, at different speeds.
  const mist=make(448,88,c=>{
    const image=c.createImageData(448,88),pixels=image.data;
    for(let y=0,k=0;y<88;y++)for(let x=0;x<448;x++,k+=4){
      const u=x/448,v=y/88;
      const bend=.143*sin(tau*(u*2+.3))+.071*sin(tau*5*u);
      const fog=noise(u*64,1.85*v)*.25+noise(u*64+6.2*v,8.4*v)*.18+
        .24+.135*sin(tau*(u*3-v*.12))+.11*cos(8*tau*u+4*v);
      const dist=v-.5-bend;
      pixels[k]=136;pixels[k+1]=183;pixels[k+2]=223;
      pixels[k+3]=255*clamp(fog)*Math.exp(-20*dist*dist)*smooth(v*7)*smooth((1-v)*7);
    }
    c.putImageData(image,0,0);
  });
  const veil=make(640,224,c=>{
    for(let x=0;x<640;x++){
      const u=x/640,fold=sin(u*17+.52*sin(7*u))*.132+.044*cos(u*23+.1);
      const h=224*(.58+fold+.06*noise(7*u,3)),a=noise(8*u,2);
      const rays=.31+.29*noise(74*u,9)+.21*noise(143*u,7)+.19*rand();
      const band=c.createLinearGradient(0,h-54-48*a,0,h+36);
      band.addColorStop(0,"#6e67d200");band.addColorStop(.37,"#657bdf27");
      band.addColorStop(.66,"#239fb16a");band.addColorStop(.745,"#41d3c478");
      band.addColorStop(.8,"#41d3c43d");band.addColorStop(1,"#0c4f9d00");
      c.globalAlpha=(.29+.71*a)*rays;
      c.fillStyle=band;c.fillRect(x,0,1,224);
    }
  });
  return {mist,veil,noise};
}

export function createWinter(canvas,ctx,{make,random,bloom,stamp,line,oval}){
  const {mist,veil,noise}=fields(make,random);
  const bokeh=bloom([[0,"#fff4c9"],[.21,"#ffe5a3f7"],[.32,"#ffbf63dd"],
    [.41,"#ffae5578"],[.57,"#ff8a302f"],[.82,"#ff7c1412"],[1,"#ff7c1400"]]);
  const ember=bloom([[0,"#ffe1a1d9"],[.22,"#ffa33d88"],[.56,"#ff8b2148"],[1,"#ec5b0900"]]);
  const cloud=bloom([[0,"#96c7f792"],[.38,"#5bb9ff6a"],[1,"#496def00"]]);
  let cache,mirror,water;
  let w,h,dpr,horizon,unit,cacheScale,level,lowLevel;
  const lamps=[];
  function ridges(c,r){
    // Thin, overlapping snowfields on two distinct ridgelines.
    for(let layer=0;layer<2;layer++){
      const ridge=(x)=>{
        const u=x/unit;
        return horizon-unit*((layer?.87:1.45)+(.7+.37*layer)*noise(u*.53,layer+3)
          +.45*sin(u*.9+layer*3.67)+.23*noise(u*2.8,7)+.10*noise(u*8.3,layer+2));
      };
      const g=c.createLinearGradient(0,horizon-3.2*unit,0,horizon);
      g.addColorStop(0,layer?"#233f66":"#46688e");
      g.addColorStop(.41,layer?"#234567":"#34557e");
      g.addColorStop(1,"#4c7797");
      c.fillStyle=g;c.beginPath();c.moveTo(-8,horizon);
      for(let x=-8;x<w+10;x+=2)c.lineTo(x,ridge(x));
      c.lineTo(w+12,horizon);c.fill();
      // Blue moonlight grazes the western slope. Distant crags lose contrast.
      for(let x=-8;x<w+10;x+=2){
        const y=ridge(x),slope=clamp((ridge(x-.28*unit)-y)/unit+.12);
        const length=unit*slope*(.33+noise(x/unit*12,6)*.68);
        c.globalAlpha=.085+slope*.29;
        line(c,x,y,x-length*.47,y+length,2.4,"#aec9ee");
      }
      c.globalAlpha=1;
    }
    for(let i=0;i<3;i++){
      const dense=["#264863","#1c354e","#102539"][i];
      const step=unit*(.072+.032*i);
      for(let x=-unit;x<w+unit;x+=step){
        const u=x/unit;
        const y=horizon+unit*(-.13+.145*i+.21*sin(.94*u+1.6*i));
        const tall=unit*(.31+noise(u*.89,i+3)*.7+r()**2*(.66+.34*i));
        const wide=tall*(.15+r()*.094);
        const g=c.createLinearGradient(0,y-tall,0,y);
        g.addColorStop(0,dense);g.addColorStop(.53,dense);g.addColorStop(1,"#3a5871");
        c.fillStyle=g;
        c.beginPath();
        for(const s of [-1,1]){
          c.moveTo(x,y-tall);
          for(let k=0;k<12;k++){
            const v=(k+1)/12;
            const side=s*wide*(.048+v**.87)*(.72+r()*.33);
            const tip=y-tall*(1-v)+r()*.016*tall;
            c.quadraticCurveTo(x+side*.45,tip-tall*.024,x+side,tip+.017*tall);
            c.lineTo(x+side*.53,tip);
          }
          c.lineTo(x,y);c.closePath();
        }
        c.fill();
      }
      // A different optical depth for each stand of trees.
      const mist=c.createLinearGradient(0,horizon-unit*2,0,horizon+.2*unit);
      mist.addColorStop(0,"#5282ac00");mist.addColorStop(1,i===2?"#5781a134":"#78a6c577");
      c.fillStyle=mist;c.fillRect(0,horizon-unit*2,w,unit*2.2);
    }
  }

  function village(c,r){
    // Intermittent pools of warm light, with lower contrast between them.
    // At this distance only the frosted gables are legible behind the bokeh.
    const n=max(4,ceil(w/unit*.44));
    for(let i=0;i<n;i++){
      const x=(i+.12+r()*.68)*w/n;
      const y=horizon+unit*(r()*.196-.124+.091*sin(x/unit*.76));
      const size=unit*(.127+r()*.114);
      c.save();
      c.translate(x,y);c.scale(size,size);
      c.fillStyle="#223046";
      c.beginPath();c.moveTo(-1,0);c.lineTo(-1,-.83);c.lineTo(-.05,-1.7);
      c.lineTo(1.42,-1.18);c.lineTo(1.9,-.91);c.lineTo(1.9,.06);c.closePath();c.fill();
      c.fillStyle="#7990a9";
      c.beginPath();c.moveTo(-.08,-1.73);c.lineTo(.98,-1.67);c.lineTo(2.1,-.81);
      c.lineTo(.92,-.83);c.closePath();c.fill();
      line(c,-1.17,-.73,-.08,-1.66,.14,"#95afc9");
      c.restore();
      const strength=.57+r()*.35;
      lamps.push([x+size*.4,y-size*.44,size*2.42,r()*tau,strength*.76,ember]);
      const count=3+floor(r()*4);
      for(let j=0;j<count;j++){
        const px=x+size*(j/count*2.5-.89),py=y-size*(.31+.26*r());
        lamps.push([px,py,size*(.49+r()*.65),r()*tau,strength*(.52+r()*.48),bokeh]);
      }
      for(let j=0;j<3;j++){
        const px=x+(r()-.5)*unit*1.91,py=y-(.16+r()*.22)*unit;
        lamps.push([px,py,unit*(.038+r()*.093),r()*tau,.18+r()*.43,bokeh]);
      }
    }
  }

  // Islands are painted back to front. Each spruce is built of boughs
  // with a blue shadow underneath and a broken ridge of moonlit snow.
  function spruce(c,x,y,height,r){
    c.save();
    c.translate(x,y);c.scale(height*(.82+r()*.27),-height);
    c.lineCap="round";
    line(c,0,0,0,1,.014,"#102339");
    for(let j=0;j<14;j++){
      const a=j/14;
      const waist=.052+.86*a;
      for(const side of [-1,1]){
        const span=side*(.034+.205*(1-a)**.76)*(.72+r()*.36);
        const drop=.022+(1-a)*(.065+.045*r());
        const tip=waist-drop;
        c.fillStyle=j%3===0?"#132d46":"#11273d";
        c.beginPath();c.moveTo(0,waist+.103);
        c.quadraticCurveTo(span*.33,waist,span,tip);
        c.quadraticCurveTo(span*.63,tip-.014,0,waist-.038);c.fill();
        for(let k=0;k<6;k++){
          const f=(k+r()*.58)/6;
          const px=f*span,py=waist+.066-(drop+.052)*f;
          const end=px+span*(.17+r()*.17);
          line(c,px,py,end,py-.049,.021,"#234762");
          line(c,px,py+.009,end,py-.021,.015,k%2?"#507293":"#7291ac");
          if(r()>.46)line(c,px,py+.014,end,py-.014,.008,"#a2c0d7");
        }
      }
    }
    c.restore();
  }

  function glowOnIce(c,x,y,length,power,r){
    c.save();c.globalCompositeOperation="lighter";
    c.globalAlpha=power*.25;
    c.drawImage(ember,x-length*.27,y,length*.54,length);
    for(let j=0;j<44;j++){
      const d=r()**1.5,dx=(r()-.5)*length*(.051+.16*d);
      const s=length*(.004+.067*r()**3);
      c.globalAlpha=power*(1-d)**2*(.19+.6*r());
      line(c,x+dx-s,y+length*d,x+dx+s,y+length*d,.4+r()*.85,"#ffb968");
    }
    c.restore();
  }

  function shore(c,side,reach,depth,scale,count,r){
    c.save();
    const start=side===1?0:w;
    c.translate(start,horizon+depth);c.scale(side,1);
    const bend=r()*tau;
    const waterline=u=>scale*(.073*noise(6*u,bend)+.135*sin(u*4.7+bend)+.154*(1-u));
    const bank=u=>waterline(u)-scale*(1-u)**.65*(.36+.083*sin(u*9+bend)+.215*noise(u*6,bend));
    const path=(f,offset)=>{
      for(let i=0;i<=88;i++){
        const u=i/88;
        c.lineTo(reach*u,f(u)+offset);
      }
    };
    c.save();c.globalAlpha=.29;
    c.beginPath();path(waterline,0);c.lineTo(0,scale*.76);c.closePath();
    c.fillStyle="#07162d";c.fill();c.restore();
    const snow=c.createLinearGradient(0,-scale*.37,0,scale*.43);
    snow.addColorStop(0,"#55759b");snow.addColorStop(.48,"#8cabc8");
    snow.addColorStop(.78,"#365474");snow.addColorStop(1,"#122942");
    c.beginPath();path(bank,0);
    for(let i=88;i>=0;i--)c.lineTo(reach*i/88,waterline(i/88)+scale*.064);
    c.closePath();c.fillStyle=snow;c.fill();
    c.beginPath();path(waterline,scale*.059);
    c.strokeStyle="#c3e4ff8a";c.lineWidth=.72;c.stroke();
    for(let i=0;i<count;i++){
      const u=(.14+r()*.72+i)/count*.76;
      const x=reach*u,y=bank(u)+.061*scale;
      const tall=min(.23*h,scale*(.62+1.4*r())*(1-.69*u));
      spruce(c,x,y,tall,r);
      oval(c,x,y,tall*.19,tall*.024,"#1a375561");
    }
    if(count>1){
      const u=.795,x=reach*u,y=bank(u)+scale*.045;
      line(c,x,y,x,y-scale*.16,max(1,scale*.028),"#0e1e34");
      c.globalAlpha=.51;c.drawImage(ember,x-.36*scale,y-.11*scale,.72*scale,.24*scale);
      lamps.push([start+side*x,horizon+depth+y-.16*scale,scale*.145,r()*tau,.97,bokeh]);
      lamps.push([start+side*x,horizon+depth+y-.16*scale,scale*.61,r()*tau,.68,ember]);
      glowOnIce(c,x,waterline(u)+scale*.071,scale*1.57,.95,r);
    }
    c.restore();
  }

  function dispose(){
    for(const layer of [cache,mirror])if(layer)layer.width=layer.height=1;
    cache=mirror=water=null;
  }
  function resize(width,height,ratio){
    dispose();
    w=width;h=height;dpr=ratio;
    unit=min(w/8.3,h/10.8);
    // A fixed vertical panorama. Moving the subject within the frame
    // never changes the direction of the horizon or the northern lights.
    level=h*(.49+.148*smooth((w/h-.44)*1.57));
    lowLevel=h*(.58+.21*smooth((w/h-.35)*2.38));
    horizon=h*.91;
    const extent=horizon+h*.938;
    cacheScale=min(ratio,1.42,Math.sqrt(2100000/(w*extent)));
    const r=random(33017);
    lamps.length=0;
    cache=make(ceil(w*cacheScale),ceil(extent*cacheScale),c=>{
      c.scale(cacheScale,cacheScale);
      const sky=c.createLinearGradient(0,0,0,horizon);
      sky.addColorStop(0,"#020718");sky.addColorStop(.34,"#07132c");
      sky.addColorStop(.68,"#112e50");sky.addColorStop(.91,"#29547a");sky.addColorStop(1,"#567699");
      c.fillStyle=sky;c.fillRect(0,0,w,h);
      // Irregular starlight and a thin, drifting band of dust.
      for(let j=0;j<210;j++){
        const x=r()*w,y=horizon*(.72-.64*x/w)+(r()+r()+r()-1.5)*unit*1.81;
        const radius=unit*(.39+2.2*r());
        c.globalAlpha=.009+r()*.026;
        c.drawImage(cloud,x-radius,y-radius,2*radius,2*radius);
      }
      for(let j=0;j<min(w*h/928,3200);j++){
        const x=r()*w,y=r()*horizon*.92,peak=r()**6;
        const size=.24+peak*.65;
        c.globalAlpha=(.25+r()*.58)*(1-.89*smooth(y/horizon));
        oval(c,x,y,size,size,j%8===0?"#ffdaa0":"#dbedff");
      }
      c.globalAlpha=1;
      // An optical low-pass on the far plane works without ctx.filter on
      // older mobile WebViews. The foreground and lettering stay untouched.
      const low=min(.55,max(.27,24/unit)),start=horizon-4*unit,end=horizon+unit;
      const plate=make(ceil((w+6)*low),ceil((end-start)*low),p=>{
        p.scale(low,low);p.translate(3,-start);
        ridges(p,r);village(p,r);
      });
      c.save();
      if("filter" in c)c.filter="blur("+max(.8,unit*.019*cacheScale)+"px)";
      c.drawImage(plate,-3,start,w+6,end-start);c.restore();
      plate.width=plate.height=1;
      const depth=extent-horizon;
      const lake=c.createLinearGradient(0,horizon,0,horizon+depth);
      lake.addColorStop(0,"#3d6488");lake.addColorStop(.12,"#234365");
      lake.addColorStop(.32,"#102746");lake.addColorStop(.57,"#0d223e");lake.addColorStop(1,"#071833");
      c.fillStyle=lake;c.beginPath();c.moveTo(-2,extent+2);
      for(let x=-2;x<w+8;x+=5){
        c.lineTo(x,horizon+unit*(.09+.062*cos(x/unit*.76)+.045*sin(x/unit*1.8)));
      }
      c.lineTo(w+8,extent+2);c.fill();
      for(const [x,,rad,,strength,img] of lamps){
        if(img!==ember)continue;
        glowOnIce(c,x,horizon+.2*unit,rad*3.73,strength*.68,r);
      }
      // Veins in the ice and scattered ice crystals, denser near the banks.
      for(let i=0;i<94;i++){
        const x=r()*w,y=horizon+.35*unit+r()*depth;
        const a=unit*(.5+2.31*r()),b=a*(.047+.113*r());
        c.globalAlpha=.027+.074*r();
        c.drawImage(cloud,x-a,y-b,a*2,b*2);
      }
      for(let i=0;i<min(w*depth/92,5200);i++){
        const x=r()*w,d=r()**1.44,y=horizon+unit*.17+d*depth;
        c.globalAlpha=(.023+.143*r())*(1.-.54*d);
        const size=r()**5;
        line(c,x,y,x+unit*(.017+.38*size),y+.33,.32+r()*.58,i%4?"#98b9d6":"#c4dff1");
        if(i%7===0)oval(c,x,y,.19+size*.48,.19+size*.48,"#f7fbff");
      }
      c.globalAlpha=1;
      const span=min(w*.258,unit*4.18);
      // Distant lights behind nearer branches are baked before the banks,
      // leaving only unobstructed lights in the animated pass.
      for(let k=lamps.length-1;k>=0;k--){
        const [x,y,rad,,strength,img]=lamps[k];
        if(x>span&&x<w-span*.8)continue;
        c.globalAlpha=strength*.89;c.globalCompositeOperation="lighter";
        c.drawImage(img,x-rad,y-rad,rad*2,rad*2);
        lamps.splice(k,1);
      }
      c.globalAlpha=1;c.globalCompositeOperation="source-over";
      shore(c,1,span,unit*.52,unit*.87,8,r);
      shore(c,-1,span*.77,unit*.91,unit,6,r);
      shore(c,1,span*.56,unit*1.95,unit*1.27,3,r);
      shore(c,-1,span*.36,unit*2.2,unit*1.42,2,r);
      shore(c,1,span*.67,h*1.31-level,unit*1.83,2,r);
      shore(c,-1,span*.89,h*1.36-level,unit*2.36,3,r);
      const shade=c.createLinearGradient(0,0,w,0);
      shade.addColorStop(0,"#01061761");shade.addColorStop(.31,"#01061700");
      shade.addColorStop(.69,"#01061700");shade.addColorStop(1,"#01061761");
      c.fillStyle=shade;c.fillRect(0,0,w+1,extent+1);
    });
    // Allocate only the lower part of the frame at 2/3 linear resolution.
    mirror=make(ceil(canvas.width*2/3),ceil(canvas.height*.214),()=>{});
    water=mirror.getContext("2d");
  }

  function draw(t,alpha,low,high,detail){
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const target=level+(lowLevel-level)*low+(.107*h-level)*high+(.77*h-level)*detail;
    const shift=target-horizon;
    ctx.globalAlpha=alpha;
    ctx.drawImage(cache,0,-shift*cacheScale,w*cacheScale,h*cacheScale,0,0,w,h);
    const span=min(h*.52,6.18*unit),offset=sin(t*.063);
    const sky=alpha*(1-smooth(high*1.75));
    ctx.globalCompositeOperation="lighter";
    if(sky>.004){
      // The curtain lives well above the peaks even at the highest fold.
      const north=target-3.05*unit-span;
      ctx.globalAlpha=sky*(.75+.083*cos(t*.21));
      ctx.drawImage(veil,w*(-.21+.16*offset),north,1.4*w,span);
      ctx.globalAlpha=sky*.34;
      ctx.drawImage(veil,w*(-.59-.13*offset),north-.24*span,1.95*w,span*1.13);
    }
    for(const [x,y,r,p,strength,img] of lamps){
      if(y+shift+r<0||y+shift-r>h)continue;
      stamp(img,x,y+shift,r,strength*alpha*(.89+.086*sin(t*.94+p)+.021*sin(2.3*t-p)));
    }
    ctx.globalCompositeOperation="source-over";
    for(let i=0;i<2;i++){
      const tile=max(w*.91,unit*(i?8.7:13.3)),vel=i?-.013:.009;
      const drift=((vel*t+.39*i)%1+1)%1;
      const high=unit*(i?1.62:2.49);
      const top=target-high*(i?.49:.74)+unit*.061*sin(.21*t+i);
      ctx.globalAlpha=alpha*(i?.165:.211);
      for(let x=-tile*drift;x<w;x+=tile)ctx.drawImage(mist,x,top,tile+.31,high);
    }
    ctx.globalAlpha=1;
    return target;
  }

  // Mirror the just-rendered parcels before any foreground snow. Sample
  // fine horizontal strips with less distortion near the shoreline.
  function reflect(time,fade,m,X,Y){
    const bottom=Y+4.47*m;
    if(fade<.01||bottom>=canvas.height-2||bottom<=0)return;
    const h=min(m*1.68,canvas.height-bottom,bottom*.78,mirror.height*1.5*.78);
    const left=max(0,X-3.91*m),w=min(canvas.width,X+3.91*m)-left;
    if(h<1||w<1)return;
    const width=ceil(w*2/3),rows=ceil(h/.78*2/3);
    water.setTransform(1,0,0,-1,0,rows);
    water.drawImage(canvas,left,bottom-h/.78,w,h/.78,0,0,width,rows);
    water.setTransform(1,0,0,1,0,0);
    water.globalCompositeOperation="destination-in";
    const edge=water.createLinearGradient((X-3.91*m-left)*2/3,0,(X+3.91*m-left)*2/3,0);
    edge.addColorStop(0,"#0000");edge.addColorStop(.19,"#000");edge.addColorStop(.81,"#000");edge.addColorStop(1,"#0000");
    water.fillStyle=edge;water.fillRect(0,0,width,rows);water.globalCompositeOperation="source-over";
    ctx.setTransform(1,0,0,1,0,0);
    const step=h/rows;
    for(let i=0;i<rows;i++){
      const q=i/rows,age=q*(h/(m*1.68));
      const drift=sin(i*.413+time*1.16)+.69*cos(i*1.32-time)+.51*sin(i*1.87+time*.81);
      const x=left+(.0028+.022*age)*m*drift;
      ctx.globalAlpha=fade*.61*(1-smooth(age))*(1-.57*age)*(.91+.084*sin(i*3.31-time));
      ctx.drawImage(mirror,0,i,width,1,x,bottom+i*step,w,step+.23);
    }
  }
  // A small separate light buffer keeps the reflected heart free of
  // mountain silhouettes. Tap the actual animated particle positions.
  const heartGlass=make(240,64,()=>{}),glints=heartGlass.getContext("2d");
  function reflectHeart(t,alpha,m,X,Y,objects,ruby,light){
    const bottom=Y+3.67*m;
    if(alpha<.015||bottom>canvas.height||bottom<0)return;
    glints.clearRect(0,0,240,64);
    glints.globalCompositeOperation="lighter";
    glints.globalAlpha=.62;
    for(let i=0;i<objects.length;i+=5){
      const p=objects[i];
      if(p.scatter<.16)continue;
      const size=3.4+p.spin*5;
      glints.drawImage(p.scatter<.75?ruby:light,120+p.x*32-size/2,27-p.yy*9-size*.23,size,size*.46);
    }
    ctx.save();ctx.setTransform(1,0,0,1,0,0);
    ctx.globalCompositeOperation="lighter";
    const step=m*.029;
    for(let i=0;i<64;i++){
      const dx=.029*sin(i*.53-t)+.034*cos(i*2+t*.61);
      ctx.globalAlpha=alpha*(.85-.57*i/64)*(.88+.12*sin(i*1.34+t*2));
      ctx.drawImage(heartGlass,0,i,240,1,X+(dx-3.75)*m,bottom+i*step,7.5*m,step+.38);
    }
    ctx.restore();
  }
  return {resize,draw,reflect,reflectHeart,dispose};
}
