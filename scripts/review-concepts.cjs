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

 const setCompact=on=>page.evaluate(on=>{
   const s=[...document.styleSheets].find(s=>s.href?.includes('top-navigation.css'));
   if(!window.newDensity){
     window.newDensity=[...s.cssRules].slice(-2).map(r=>[r,r.media.mediaText]);
     if(!window.newDensity[0][0].cssText.includes('queue-table-container.table-card')||!window.newDensity[1][0].cssText.includes('column-sort-button'))throw Error('Missing new density rules')
   }
   window.newDensity.forEach(([r,m])=>r.media.mediaText=on?m:'not all')
 },on);
 const measure=()=>page.evaluate(()=>{
   const t=document.querySelector('main .queue-table-container .application-table'),c=t.closest('.queue-table-container'),r=t.tHead.getBoundingClientRect(),b=c.getBoundingClientRect(),tr=t.tBodies[0]?.rows[0]?.getBoundingClientRect();
   const sizes=x=>[x.offsetWidth,x.offsetHeight],headings=[...t.tHead.rows[0].cells].filter(x=>x.offsetWidth>0);
   return {x:b.x,y:b.y,width:b.width,top:r.top-b.top,header:r.height,depth:r.bottom-b.top,
     overflow:Math.max(document.documentElement.scrollWidth-innerWidth,c.scrollWidth-c.clientWidth),row:tr?.height,
     buttons:headings.map(x=>x.querySelector('button')).filter(Boolean).map(sizes),
     clipped:headings.filter(x=>x.scrollWidth>x.clientWidth+1||x.scrollHeight>x.clientHeight+1).map(x=>x.innerText),
     fonts:headings.map(x=>getComputedStyle(x.querySelector('button')||x).fontSize),
     widths:headings.map(x=>x.offsetWidth),bg:getComputedStyle(t.tHead.querySelector('th.reference-col')).backgroundColor}
 });
 for(theme of ['light','dark']){
  for(role of ['chamber','exporter']){
   await go('settings/appearance');await L('select:has(option[value=dark])').selectOption(theme);await sleep(110);
   await go('applications');await L('main .queue-table-container .application-table').waitFor();
   const tab=L('.application-queue-tabs button');await tab.click();await sleep(120);
   for(w of mobile?[390,320]:[1660,1366,1024,768]){
    await page.setViewportSize({width:w,height:mobile?844:930});
    const take=[1660,390].includes(w)&&['en','nl','et'].includes(id);
    const test=async variant=>{
      await setCompact(variant==='after');await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await sleep(120);
      let m=await measure();
      if(take){
       const file=[id,role,theme,w,variant].join('_')+'.png';
       await page.screenshot({path:path.join(out,file),clip:{x:Math.floor(m.x)-2,y:Math.floor(m.y)-4,width:Math.ceil(m.width)+4,height:mobile?232:145}});
       m.file=file;
      }
      return m
    };
    const before=await test('before'),after=await test('after');
    const check={id,role,theme,w,screen,before,after,delta:before.depth-after.depth,
      sameSize:JSON.stringify(before.fonts)===JSON.stringify(after.fonts),sameWidths:JSON.stringify(before.widths)===JSON.stringify(after.widths),
      sameRows:before.row===after.row,sameButtons:JSON.stringify(before.buttons)===JSON.stringify(after.buttons)};
    log.push(check);
    if(role==='chamber'&&[390,1660].includes(w)){
      const sort=L('main .application-table th.reference-col button');
      await sort[mobile?'tap':'click']();await sleep(120);
      check.sorted=await L('main .application-table th.reference-col').getAttribute('aria-sort');
    }
    if(w===1660&&id==='en'){
      const all=L('main .application-table thead input[type=checkbox]');
      if(await all.isVisible()){await all.check();check.select=await all.isChecked();await all.uncheck()}
    }
    if(w===390&&id==='en'&&role==='chamber'){
      await L('.application-queue-tabs button:nth-of-type(3)').tap();await sleep(120);
      const approved=await measure();check.alt=approved.depth;
      await tab.tap();await sleep(75)
    }
   }
   save()
  }
 }
 }catch(e){error(e)}finally{await ctx.close();save()}
}
(async()=>{const browser=await pw.chromium.launch();const jobs=['en','et','nl','ca','mt','ie','et-en','pt'].flatMap(id=>[false,true].map(m=>[id,m]));await Promise.all([1,2,3,4].map(async()=>{while(jobs.length)await run(browser,...jobs.shift())}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1})

