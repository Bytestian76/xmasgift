const fs=require("node:fs");
const read=file=>fs.readFileSync(file,"utf8");
const b64=file=>{try{return fs.readFileSync(file,"base64");}
catch{let out="",i=1;try{return fs.readFileSync(file+".b64","utf8").replace(/\s/g,"");}
catch{while(true){try{out+=fs.readFileSync(file+".b64."+i++,"utf8").replace(/\s/g,"");}
catch{break;}}return out;}}};
const modules="node_modules/";
const source=read("output/scene.js").replace(/<\/script/gi,"<\\/script");
const styles=(read("src/page.css")+"\n"+read("src/show.css")+"\n"+read("src/post.css")).replace(/font:(great-vibes|cormorant-garamond)/g,(_,name)=>{
 const weight=name==="great-vibes"?400:500;
 return "data:font/woff2;base64,"+b64(modules+"@fontsource/"+name+"/files/"+name+"-latin-"+weight+"-normal.woff2");
}).replace("paper:cotton","data:image/webp;base64,"+b64("assets/letter/letter-paper.webp"));
const audio=JSON.stringify(Object.fromEntries(["open","star","carol","fanfare"].map(n=>[n,b64("assets/"+n+".mp3")])));
const notices=["three","@fontsource/great-vibes","@fontsource/cormorant-garamond"].map(name=>read(modules+name+"/LICENSE"))
  .concat(["LongCang","PinyonScript"].map(name=>read("assets/letter/"+name+"-OFL.txt"))).join("\n\n");
const icons=/href="\/assets\/(favicon\.svg|favicon\.png|apple-touch-icon\.png)"/g;
const embeddedIcons=html=>html.replace(icons,(_,name)=>
  'href="data:image/'+(name.endsWith('.svg')?'svg+xml':'png')+';base64,'+b64('assets/'+name)+'"');
const html=embeddedIcons(read("src/page.html"))
  .replace("/*GREET*/",b64("assets/letter/greeting.bin"))
  .replace("/*INK*/",()=>b64("assets/letter/hand.bin"))
  .replace("/*AUDIO*/",()=>audio)
  .replace("/*STYLE*/",()=>styles)
  .replace("/*SCRIPT*/",()=>source)
  .replace("</body>",()=>"<sc"+"ript type=\"text/plain\" id=\"licenses\">"+notices+"</scr"+"ipt>\n</body>");
if(require.main===module){
 fs.writeFileSync("index.html",html);
 console.log(Buffer.byteLength(html),"bytes");
}
module.exports={read,styles,notices,modules,b64,icons,embeddedIcons};
