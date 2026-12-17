const fs=require('node:fs'),path=require('node:path'),pw=require('playwright'),out=path.resolve('qa-results');
fs.mkdirSync(out,{recursive:true});
const log=[],save=()=>fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify(log));
const base='http://localhost:8780/',mime={'.css':'text/css','.html':'text/html','.js':'text/javascript','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json','.png':'image/png','.pdf':'application/pdf','.jpg':'image/jpeg'};
async function run(browser,id,mobile){
 const ctx=await browser.newContext({viewport:{width:mobile?390:1660,height:mobile?844:930},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',locale:'en-GB'});
 const page=await ctx.newPage();page.setDefaultTimeout(5000);
 await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin+'/'!==base)return route.abort();
   const root=path.resolve('_site-check'),file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:'missing'});
   return route.fulfill({path:file,contentType:mime[path.extname(file)]||'application/octet-stream'});
 });

 const assert=require('node:assert/strict'),w=mobile?390:1660;
 try{
  const countries=['en','ca','et','ie','mt','nl'],links=countries.flatMap(id=>['chamber','exporter'].map(role=>'./vue/'+id+'.html#/'+role+'/dashboard'));
  for(const [i,href] of links.entries()){
   await page.goto(base+'index.html');await page.locator('table a').first().waitFor();
   if(!i){
    const actual=await page.locator('table a').evaluateAll(els=>els.map(e=>e.getAttribute('href')));
    assert.deepEqual(actual,links);assert.doesNotMatch(await page.locator('main').innerText(),/Portugal/i);
    const file='chooser-'+w+'.png';await page.screenshot({path:path.join(out,file),fullPage:true});log.push({file,links:actual.length,w,overflow:await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)});
   }
   await page.locator('table a').nth(i)[mobile?'tap':'click']();
   await page.locator('.portal-top').waitFor({timeout:9500});
   const url=page.url(),active=await page.locator('#portal-links [aria-current]').first().getAttribute('href');
   assert.equal(url,new URL(href,base).href);assert(active.endsWith('/dashboard'));log.push({url,active,w,ok:true});
  }
  for(const role of ['chamber','exporter']){
    await page.goto(base+'vue/pt.html#/'+role+'/dashboard');await page.locator('.portal-top').waitFor({timeout:9500});
    assert.equal(await page.locator('html').getAttribute('data-portal'),'pt');log.push({direct:role,w,ok:true})
  }
 }catch(e){log.push({w,error:String(e).slice(0,310),url:page.url()})}finally{await ctx.close();save()}
}
(async()=>{const browser=await pw.chromium.launch();await Promise.all([false,true].map(m=>run(browser,'chooser',m)));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1})

