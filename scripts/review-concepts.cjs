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
 let theme='light',role='exporter',w=mobile?390:1660,screen;
 const L=s=>page.locator(s).first(), sleep=ms=>page.waitForTimeout(ms),go=async s=>{screen=s;await page.evaluate(h=>location.hash=h,'#/'+role+'/'+s);await sleep(150)};
 const error=e=>log.push({id,theme,role,w,screen,error:String(e).slice(0,220)});
 page.on('pageerror',error);
 try{
 await page.goto(base+'vue/'+id+'.html#/exporter/dashboard');await L('.portal-top').waitFor({timeout:12000});await page.evaluate(()=>document.fonts.ready);await page.addScriptTag({content:require('axe-core').source});
 const comparison=async before=>page.evaluate(on=>{let sheet=[...document.styleSheets].find(x=>x.href?.includes('/top-navigation.css'));if(!sheet)throw Error('sheet');if(!window.brandRules)window.brandRules=[...sheet.cssRules].filter(r=>r.media&&r.cssText.includes('data-portal="et"')&&r.cssText.includes('--ee-')).map(r=>[r,r.media.mediaText]);window.brandRules.forEach(([rule,media])=>rule.media.mediaText=on?'not all':media)},before);
 for(theme of ['light','dark']){
  for(role of ['exporter','chamber']){
   await go('settings/appearance');await L('select:has(option[value=dark])').selectOption(theme);await sleep(90);
   for(w of mobile?[390,320]:[1660,1366,1024,768]){
    await page.setViewportSize({width:w,height:mobile?844:930});
    let key=id.startsWith('et'),primary=key?'setup/exporters':'applications';
    for(let s of role==='chamber'?(key&&w>=1366?[primary,'claims','applications']:[primary]):(key&&w>=1366?['applications','dashboard','stored/buyers']:['applications'])){
     await go(s);await sleep(100);const focus=(role==='chamber'&&s===primary||role==='exporter'&&s==='applications');
     if(focus)await L('main table').waitFor();
     if(id==='en'&&role==='chamber'){const approved=page.locator('.tabs-toolbar button,[role=tablist] button').filter({hasText:/^Approved/}).first();if(await approved.isVisible()){await approved.click();await sleep(195)}}
     const full=focus&&[1660,390].includes(w)&&['et','et-en','en'].includes(id);
     const take=async state=>{
       const file=[id,role,theme,w,s.replace('/','-'),state].join('_')+'.png';
       const size=await page.viewportSize();
       await page.screenshot({path:path.join(out,file),clip:{width:w,height:state==='all'?size.height:w<600?445:role==='chamber'&&id==='en'?310:245,x:0,y:0}});
       return file
     };
     const headerState=()=>page.evaluate(()=>[...document.querySelectorAll('.portal-top,.portal-top *')].filter(x=>x.getBoundingClientRect().width>0).map(x=>{const c=getComputedStyle(x),r=x.getBoundingClientRect();return [x.tagName,c.backgroundColor,c.color,c.boxShadow,r.x,r.y,r.width,r.height]}));
     let before,after,headerSame=null;
     if(full){
       await comparison(true);await sleep(120);before=await take('before');const start=await headerState();await comparison(false);await sleep(160);after=await take('after');headerSame=JSON.stringify(start)===JSON.stringify(await headerState())
     }
     let row=await page.evaluate(async check=>{
       const $=q=>document.querySelector(q),stats=q=>{let e=$(q);if(!e||!e.offsetWidth)return null;let r=e.getBoundingClientRect(),c=getComputedStyle(e);return [e.innerText.slice(0,45),c.color,c.backgroundColor,Math.round(r.width),Math.round(r.height),Math.round(r.x)]};
       let axe=check?(await window.axe.run(document,{runOnly:{type:'rule',values:['color-contrast']},resultTypes:['violations']})).violations.map(v=>v.nodes.slice(0,4).map(n=>n.target)):null;
       return {portal:document.documentElement.dataset.portal,actual:document.documentElement.dataset.theme,overflow:document.documentElement.scrollWidth-innerWidth,header:$('.portal-top').offsetHeight,home:stats('.portal-home b'),chamber:stats('.chamber-button:not(.live-chat-button)>span:not(.icon)'),chat:stats('.live-chat-button'),account:stats('.account-title'),create:stats('main button.new-record'),th:stats('.application-table th.reference-col'),axe};
     },full);
     log.push({id,role,theme,w,screen,before,after,headerSame,...row});
     if(focus&&w===1024&&theme==='light'&&id.startsWith('et'))await take('after');
     if(focus&&w===1366&&id==='et'||focus&&w===320&&id==='et'&&theme==='light')await take('after');
     if(id==='en'&&role==='chamber'&&w===1660){
       const sort=L('th.reference-col button');await sort.click();await sleep(140);
       log.push({id,role,theme,w,sort:await L('th.reference-col').getAttribute('aria-sort')})
     }
    }
    save()
   }
  }
 }
 }catch(e){error(e)}finally{await ctx.close();save()}
}
(async()=>{const browser=await pw.chromium.launch();const jobs=['et','et-en','en','ca'].flatMap(id=>[false,true].map(m=>[id,m]));await Promise.all([1,2,3,4].map(async()=>{while(jobs.length)await run(browser,...jobs.shift())}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1})

