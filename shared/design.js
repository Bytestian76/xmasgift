// This is the complete wire format. Clients select built-in assets only.
// The base theme remains separate for compatibility with old cards.
export const DEFAULT_DESIGN = Object.freeze({
  model:'classic', topper:'star', ornaments:Object.freeze(['ball','star']),
  palette:'festive', density:2, lights:'twinkle', garland:'spiral',
  snow:1, seed:0, pins:Object.freeze([])
});

const models = ['classic','alpine','frost','rose','ribbon','starlight'];
const toppers = ['star','snow','heart'];
const kinds = ['ball','star','bell','bow','candy','crystal','heart','snow'];
const colours = ['red','gold','white','blue','pink','teal'];
const palettes = ['festive','champagne','berry','glacier'];
const lights = ['twinkle','steady','chase','off'];
const garlands = ['spiral','pearls','none'];
const designKeys = [...Object.keys(DEFAULT_DESIGN),'lightColor'];
const pinKeys = ['kind','color','y','a','size'];
const integer = (value,min,max) => Number.isInteger(value) && value>=min && value<=max;
export function normalizeHex(value) {
  return typeof value==='string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value.toUpperCase() : null;
}

function record(value,allowed) {
  if (!value || typeof value!=='object' || Array.isArray(value)) return false;
  const proto=Object.getPrototypeOf(value);
  return (proto===Object.prototype || proto===null) && Object.keys(value).every(k=>allowed.includes(k));
}

// Missing top-level settings inherit the classic defaults. Return null for
// invalid submissions instead of replacing a sender's choices silently.
export function parseDesign(raw = {}) {
  if (!record(raw,designKeys)) return null;
  const d={...DEFAULT_DESIGN,...raw};
  if (Object.prototype.hasOwnProperty.call(d,'lightColor')) {
    d.lightColor=normalizeHex(d.lightColor);
    if (!d.lightColor) return null;
  }
  if (!models.includes(d.model) || !toppers.includes(d.topper) ||
      !palettes.includes(d.palette) || !lights.includes(d.lights) ||
      !garlands.includes(d.garland) || !integer(d.density,0,3) ||
      !integer(d.snow,0,2) || !integer(d.seed,0,65535)) return null;
  if (!Array.isArray(d.ornaments) || d.ornaments.length>kinds.length ||
      new Set(d.ornaments).size!==d.ornaments.length) return null;
  for (const kind of d.ornaments) if (!kinds.includes(kind)) return null;
  if (!Array.isArray(d.pins) || d.pins.length>20) return null;
  const pins=[];
  for (const pin of d.pins) {
    if (!record(pin,pinKeys)) return null;
    const {kind,y,a,size}=pin;
    const color=colours.includes(pin.color) ? pin.color : normalizeHex(pin.color);
    if (!kinds.includes(kind) || !color || !integer(y,0,1000) ||
        !integer(a,0,359) || !integer(size,1,3)) return null;
    pins.push({kind,color,y,a,size});
  }
  // Build new arrays and keep key ordering stable for confirmation signatures.
  return {...d,ornaments:[...d.ornaments],pins};
}

// Legacy cards and unreadable drafts always render a complete, editable tree.
export function normalizeDesign(raw) {
  return parseDesign(raw) ?? parseDesign();
}
