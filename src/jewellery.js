import * as T from 'three';
import {geom,vec,tau} from './util.js';

// All pieces of one design share a single indexed mesh and draw call.
// "cut" stores facet value, finish and (for fabric or enamel) a material UV.
const GLASS=0, GEM=1, BRASS=2, VELVET=3, SUGAR=4, PRISM=5, BELL=6;
class Setting {
  constructor(){
    this.position=[];this.normal=[];this.cut=[];this.indices=[];
  }
  part(g,finish,detail){
    const {position,normal,uv}=g.attributes;
    const base=this.position.length/3;
    for(let i=0;i<position.count;i++){
      this.position.push(position.getX(i),position.getY(i),position.getZ(i));
      this.normal.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      this.cut.push(1,finish,detail?detail(uv.getX(i),uv.getY(i)):0);
    }
    for(const i of g.index.array)this.indices.push(base+i);
    g.dispose();
  }
  facet(a,b,c,level,side,finish=GEM){
    const n=b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if(n.z*side<0)n.negate();
    const base=this.position.length/3;
    this.indices.push(base,base+1,base+2);
    for(const v of [a,b,c]){
      this.position.push(...v);this.normal.push(...n);this.cut.push(level,finish,0);
    }
  }
  loop(y,r=.138){
    this.part(new T.TorusGeometry(r,.035,4,10).translate(0,y,0),BRASS);
  }
  finish(){
    return geom({position:this.position,normal:this.normal,cut:this.cut}).setIndex(this.indices);
  }
}

function ball(g){
  g.part(new T.SphereGeometry(1,18,13),GLASS);
  g.part(new T.CylinderGeometry(.81,1.18,.93,10).scale(.22,.22,.22).translate(0,1.036,0),BRASS);
  g.loop(1.22,.12);
}

// Original double-sided, bevelled ten-point cut.
function star(g){
  const p=(i,r,z)=>vec(Math.sin(i*Math.PI/5)*r,Math.cos(i*Math.PI/5)*r,z);
  for(const side of [-1,1])for(let i=0;i<10;i++){
    const r=i%2?.455:1, s=i%2?1:.455;
    const a=p(i,r,.015*side),b=p(i+1,s,.015*side);
    const c=p(i,r*.905,.072*side),d=p(i+1,s*.905,.072*side);
    g.facet(a,b,c,1.26,side);
    g.facet(b,c,d,1.12,side);
    g.facet(c,d,vec(0,0,.396*side),i%2?.68:1,side);
    g.facet(a,b,p(i,r,0),.66,side);
    g.facet(p(i,r,0),p(i+1,s,0),b,.66,side);
  }
}

function bell(g){
  // A hollow, turned bell with a rolled lip, recessed shoulder and clapper.
  const profile=[
    [0,.44],[.26,.35],[.42,.05],[.53,-.34],[.79,-.62],[.87,-.63],
    [.91,-.58],[.89,-.52],[.79,-.48],[.675,-.34],[.58,-.075],
    [.525,.26],[.44,.49],[.27,.63],[.13,.672],[0,.676]
  ].map(([x,y])=>new T.Vector2(x,y));
  g.part(new T.LatheGeometry(profile,18),BELL);
  g.part(new T.SphereGeometry(.198,10,6).translate(0,-.70,0),BRASS);
  g.part(new T.CylinderGeometry(.05,.06,1.067,6),BRASS);
  g.part(new T.CylinderGeometry(.16,.23,.134,10).translate(0,.66,0),BRASS);
  g.loop(.804,.142);
}

function candy(g){
  const spine=new T.CurvePath();
  const a=vec(-.19,-.82,0),b=vec(-.19,.53,0),c=vec(.11,.83,0);
  const d=vec(.41,.53,0),e=vec(.41,.42,0);
  spine.add(new T.LineCurve3(a,b));
  spine.add(new T.CubicBezierCurve3(b,vec(-.19,.696,0),vec(-.056,.83,0),c));
  spine.add(new T.CubicBezierCurve3(c,vec(.276,.83,0),vec(.41,.696,0),d));
  spine.add(new T.LineCurve3(d,e));
  // Tube UVs follow arc length around the hook, keeping the pitch constant.
  g.part(new T.TubeGeometry(spine,24,.151,10).rotateZ(-.33),SUGAR,(u,v)=>u*6.6+v);
  for(const p of [a,e]){
    g.part(new T.SphereGeometry(.151,10,5).translate(...p).rotateZ(-.33),GLASS);
  }
}

function bow(g){
  // Two full looped ribbons and two fishtail ends. Derive normals from the
  // folds, avoiding the seams of individually oriented billboards.
  for(const side of [-1,1])for(const tail of [false,true]){
    const ribbon=new T.PlaneGeometry(1,1,tail?9:17,6);
    const {position,uv}=ribbon.attributes;
    for(let i=0;i<position.count;i++){
      const v=2*uv.getY(i)-1;
      let u=uv.getX(i);
      if(tail){
        u-=.205*(1-Math.abs(v))*u**4;
        const x=.098+.44*u+.196*v+.062*Math.sin(5*u);
        const y=.083-.91*u+.114*v;
        const z=.156*Math.sin(5.8*u+.4*v)-.083+.026*Math.cos(5*v);
        position.setXYZ(i,side*x,y,z);
      }else{
        const reach=Math.sin(u*Math.PI);
        const x=.062+reach*(.877-.041*v*v+.034*v);
        const y=.084+.184*reach+(.119+.306*reach)*v;
        const z=.22*Math.sin(tau*u)+.058*Math.cos(v*5.4)*reach+.105*v*reach;
        position.setXYZ(i,side*x,y,z);
      }
    }
    ribbon.computeVertexNormals();
    g.part(ribbon,VELVET,(_,v)=>v*2-1);
  }
  g.part(new T.SphereGeometry(.21,12,8).scale(.95,1.18,.91).translate(0,.091,.125),VELVET);
  g.part(new T.TorusGeometry(.179,.028,5,12).translate(0,.09,.244),BRASS);
  g.part(new T.SphereGeometry(.071,8,5).translate(0,.094,.31),BRASS);
}

function crystal(g){
  const n=8;
  const ring=(i,r,y,phase=0)=>{
    const a=tau*(i+phase)/n;
    return vec(r*Math.sin(a),y,r*Math.cos(a));
  };
  for(let i=0;i<n;i++){
    const a=ring(i,.518,.382),b=ring(i+1,.518,.382);
    const c=ring(i,.39,-.239,.5),d=ring(i+1,.39,-.239,.5);
    g.facet(vec(0,.93,0),a,b,i%2?.61:1.14,0,PRISM);
    g.facet(a,c,b,i%2?.91:.59,0,PRISM);
    g.facet(b,c,d,i%2?.56:1.08,0,PRISM);
    g.facet(c,vec(0,-1.07,0),d,i%2?1.22:.72,0,PRISM);
  }
  g.part(new T.CylinderGeometry(.107,.235,.145,8).translate(0,.786,0),BRASS);
  g.loop(.965,.128);
}

function heart(g,topper){
  // Table, crown and gold bezel are cut around the same continuous outline.
  const count=topper?48:28;
  function contour(i,r,z){
    const a=i*tau/count;
    const y=(13*Math.cos(a)-5*Math.cos(a*2)-2*Math.cos(a*3)-Math.cos(a*4)+2.5)/16;
    return vec(r*Math.sin(a)**3,r*y,z);
  }
  for(const side of [-1,1])for(let i=0;i<count;i++){
    const a=contour(i,1,0),b=contour(i+1,1,0);
    const c=contour(i,.929,.087*side),d=contour(i+1,.929,.087*side);
    const e=contour(i,.60,.272*side),f=contour(i+1,.60,.272*side);
    g.facet(a,b,c,1.19,side,BRASS);
    g.facet(b,d,c,1.11,side,BRASS);
    g.facet(c,d,e,i%2?.77:1.01,side);
    g.facet(d,e,f,i%2?1.04:.7,side);
    g.facet(e,f,vec(0,.012,.363*side),.79+.1*Math.sin(i*.67),side);
  }
  if(!topper)g.loop(.561,.118);
}

function snow(g){
  for(let j=0;j<6;j++){
    const a=j*tau/6;
    const p=(x,y,z=0)=>vec(x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z);
    function lance(x,y,dx,dy,width){
      const u=width/Math.hypot(dx,dy);
      const mx=x+dx*.59,my=y+dy*.59;
      const edges=[p(x,y),p(mx+dy*u,my-dx*u),p(x+dx,y+dy),p(mx-dy*u,my+dx*u)];
      for(const side of [-1,1]){
        const ridge=p(mx,my,.115*side);
        for(let k=0;k<4;k++)g.facet(edges[k],edges[(k+1)%4],ridge,[.68,1.21,.85,1][k],side);
      }
    }
    lance(0,.04,0,.912,.088);
    lance(0,.64,0,.41,.106);
    for(const sign of [-1,1]){
      lance(0,.21,.238*sign,.247,.065);
      lance(0,.46,.218*sign,.262,.076);
    }
    for(const side of [-1,1]){
      g.facet(p(0,.256),p(.222,.128),vec(0,0,.22*side),j%2?.74:1.24,side);
    }
  }
}

const models={ball,star,bell,bow,candy,crystal,heart,snow};
export function jewellery(kind,topper=false){
  const g=new Setting();
  models[kind](g,topper);
  return g.finish();
}
