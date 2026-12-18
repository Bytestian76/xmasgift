// Dimensions in the same local space for foliage, ornaments, hit testing,
// the spiral and Canvas. Changing the species never shifts the apex.
const clamp=x=>Math.max(0,Math.min(1,x));
export function treeRadius(y,model='classic'){
 const t=clamp((8.16-y)/7.1);
 switch(model){
   case 'alpine':return Math.max(.042,2.27*t**1.12+.11*Math.sin(t*Math.PI));
   case 'frost':return Math.max(.035,3.15*t**.79*(.971+.043*Math.cos(10*Math.PI*t)));
   case 'rose':return Math.max(.055,3.03*t**.63*(1.04-.16*Math.pow(t,7)));
   case 'ribbon':return Math.max(.033,2.91*t**.92);
   case 'starlight':return Math.max(.035,2.79*t**.79);
   default:return Math.max(.035,3.045*Math.pow(Math.max(.0001,(8.16-y)/7.1),.87));
 }
}
