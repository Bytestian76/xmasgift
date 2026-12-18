// Match the WebGL and Canvas renderers in display space. For light sources
// only, lift a dark value without shifting its hue. Fade the deepest 8 codes
// toward neutral so #000001 doesn't become unexpectedly electric blue.
export function lampRGB(hex){
  const rgb=parseInt(hex.slice(1),16);
  const channels=[rgb>>16,(rgb>>8)&255,rgb&255];
  const peak=Math.max(...channels);
  const floor=Math.max(8,peak);
  const level=.43+.57*peak/255;
  return channels.map(c=>(c+floor-peak)*level/floor);
}

export const lampGLSL=`
 uniform vec4 customLight;
 vec3 lampRGB(){
   vec3 rgb=customLight.rgb;
   float peak=max(max(rgb.r,rgb.g),rgb.b);
   float base=max(8./255.,peak);
   return (rgb+(base-peak))*((.43+.57*peak)/base);
 }
`;
