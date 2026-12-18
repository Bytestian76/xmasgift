// Shared between WebGL, the Canvas renderer and the placement editor.
// Angles returned by the generator are radians; saved pins use whole degrees.
export const pinHeight = pin => 1.34 + 6.26*pin.y/1000;
export const pinSize = pin => .215 + .095*(pin.size-1);
export const pinOffset = pin => .28 + .06*(pin.size-1);

export const coating = {
  red:'#d4080f',gold:'#ff9c23',white:'#f0dbab',
  teal:'#04544d',pink:'#f54e93',blue:'#167edf'
};

// This is paint, not a light source. Keep even #000000 unmodified.
export function enamelRGB(color){
  const hex=/^#[0-9a-f]{6}$/i.test(color)?color:coating[color];
  return parseInt(hex.slice(1),16);
}

const festive = ['red','red','gold','gold','white','red','gold','teal','gold','red','gold'];
const swatches = {
  festive,
  champagne:['gold','white','gold','gold','white','white','gold'],
  berry:['pink','red','white','pink','gold','red','pink'],
  glacier:['blue','white','teal','blue','white','white','teal']
};

export function ornamentColor(kind,palette,index){
  if(palette==='festive'){
    if(kind==='star'||kind==='bell')return 'gold';
    if(kind==='snow'||kind==='crystal')return 'white';
    if(kind==='bow'||kind==='heart'||kind==='candy')return 'red';
  }
  const colors=swatches[palette];
  return colors[index%colors.length];
}

const tau=Math.PI*2;
function distance2(a,b){
  const chord=2*a.radius*b.radius*(1-Math.cos(a.a-b.a));
  return (a.radius-b.radius)**2+chord+(a.y-b.y)**2;
}
export function overlap(a,b){
  const margin=a.size+b.size+.03;
  return Math.abs(a.y-b.y)<margin&&distance2(a,b)<margin*margin;
}

export function autoOrnaments(design,radiusAt){
  const {ornaments:kinds,model,palette,density,pins}=design;
  if(!density || !kinds.length)return [];
  const classic=kinds.length===2&&kinds.includes('ball')&&kinds.includes('star');
  // Preserve the classic random sequence, including the clearance checks
  // for the second sprinkling of tiny baubles.
  let seed=55357+design.seed;
  const rng=(a=0,b=1)=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return a+(b-a)*seed/4294967296;
  };
  const placed=[];
  function hang(p,kind,color,bands=0){
    const id=rng(0,100);
    const tilt=kind==='star'?.06:rng(-.16,.16);
    const lean=kind==='star'?rng(-.33,.33):rng(-.21,.21);
    placed.push({...p,kind,color,bands,id,tilt,lean});
  }
  const amount=[0,.49,1,1.47][density];
  for(let j=0;j<11;j++){
    const y0=1.28+j*.608;
    const n=model==='classic'?(8.4-j*.62)*2.7:2.8+6.55*radiusAt(y0);
    const count=Math.max(2,Math.floor(n*amount));
    for(let i=0;i<count;i++){
      const a=i/count*tau+j*2.4+rng(-.074,.074),y=y0+rng(-.181,.181);
      const r=radiusAt(y),index=j*4+i;
      const kind=classic?([3,10].includes(index%11)?'star':'ball'):kinds[(placed.length+j)%kinds.length];
      const color=ornamentColor(kind,palette,classic&&palette==='festive'?index:placed.length);
      const size=(kind==='star'?rng(.15,.26):kind==='ball'?rng(.095,.245):rng(.211,.306))*(.72+.112*r);
      const radius=r+(kind==='ball'||kind==='star'?rng(.016,.175):rng(.117,.218));
      // Flaring bells and bows are wider than the small baubles. Trim
      // their radius to the available space on dense, narrow tiers.
      const p={a,y,size,radius};
      for(const prev of placed){
        if(overlap(prev,p))p.size=Math.sqrt(distance2(prev,p))-prev.size-.031;
        if(p.size<size*.68)break;
      }
      if(p.size>=size*.68)hang(p,kind,color,rng());
    }
  }
  if(kinds.includes('ball'))for(let i=0;i<195*amount;i++){
    const y=rng(1.25,7.7),a=rng(0,tau);
    const p={a,y,radius:radiusAt(y)+rng(.05,.25),size:rng(.039,.112)};
    if(placed.some(b=>overlap(b,p)))continue;
    const festiveColor=rng()<.42?'red':'gold';
    hang(p,'ball',palette==='festive'?festiveColor:ornamentColor('ball',palette,placed.length));
  }
  // Make room only after generating the entire layout. Moving a pin must
  // never change the colour or position of neighbours elsewhere on the tree.
  if(!pins.length)return placed;
  const manual=pins.map(pin=>{
    const y=pinHeight(pin);
    return {a:pin.a*tau/360,y,size:pinSize(pin),radius:radiusAt(y)+pinOffset(pin)};
  });
  return placed.filter(p=>!manual.some(m=>overlap(m,p)));
}
