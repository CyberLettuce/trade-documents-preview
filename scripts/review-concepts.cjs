const fs=require('node:fs'),path=require('node:path'),pw=require('playwright'),out=path.resolve('qa-results');
fs.mkdirSync(out,{recursive:true});
const log=[],save=()=>fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify(log));
const home='https://cyberlettuce.github.io/trade-documents-preview/',countries=['en','ca','ie','mt','et','et-en','nl'];
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function icons(browser,preview){
 const pages=["index.html","vue/index.html","vue/ca.html","vue/en.html","vue/et.html","vue/et-en.html","vue/mt.html","vue/ie.html","vue/nl.html","vue/pt.html"],expected=home+'assets/placeholder-logo.svg';
 const ctx=await browser.newContext();const affected=pages.slice();
 await Promise.all([1,2,3].map(async()=>{
  const page=await ctx.newPage();
  page.setDefaultTimeout(14500);
  if(preview)await page.route('**/*',route=>{
   const req=route.request(),url=new URL(req.url());
   if(req.resourceType()==='document'){
    const filename=url.pathname.slice(new URL(home).pathname.length)||'index.html';
    if(pages.includes(filename))return route.fulfill({path:path.join('_site-check',filename),contentType:'text/html; charset=utf-8'});
   }
   if(req.resourceType()==='script'||req.resourceType()==='stylesheet')return route.abort();
   return route.continue()
  });
  while(affected.length){
   const name=affected.shift();
   try{
    const result=await page.goto(home+(name==='index.html'?'':name),{waitUntil:'domcontentloaded',timeout:25000});
    const info=await page.evaluate(async()=>{
     const links=[...document.querySelectorAll('link[rel~=icon]')];if(!links.length)return {};
     const image=new Image();image.src=links.at(-1).href;await image.decode();
     return {url:image.src,width:image.naturalWidth,num:links.length}
    });
    log.push({type:'favicon',name,...info,ok:result.ok()&&info.url===expected&&info.width===48&&info.num===1});
   }catch(e){log.push({type:'favicon',name,error:String(e).slice(0,325),ok:false})}
  }await page.close();
 }));
 await ctx.close();save();
}
(async()=>{const browser=await pw.chromium.launch();await icons(browser,true);await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1});
