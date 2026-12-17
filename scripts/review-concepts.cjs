const fs=require('node:fs'),path=require('node:path'),pw=require('playwright'),out=path.resolve('qa-results');
fs.mkdirSync(out,{recursive:true});
const log=[],save=()=>fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify(log));
const home='https://cyberlettuce.github.io/trade-documents-preview/',countries=['en','ca','ie','mt','et','et-en','nl'];
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function load(page,id){
 const url=home+'vue/'+id+'.html#/chamber/dashboard';
 let last;
 for(let i=0;i<3;i++){
  try{
   const res=await page.goto(url,{waitUntil:'domcontentloaded',timeout:24000});
   if(!res.ok())throw Error(res.status()+' on '+url);
   await page.locator('main .metrics button').first().waitFor({timeout:10000});
   await page.evaluate(()=>document.fonts.ready);
   return;
  }catch(err){last=err;await delay(1100)}
 }
 throw last
}
async function qa(browser,id,mobile){
 const ctx=await browser.newContext({viewport:{width:mobile?390:1366,height:mobile?844:800},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',locale:'en-GB'});
 const page=await ctx.newPage();page.setDefaultTimeout(8200);
 let role='chamber',theme='light',w=0,phase='load';
 const error=e=>log.push({type:'error',mobile,id,role,theme,w,phase,error:String(e).slice(0,325)});page.on('pageerror',error);
 for(const f of ["app.js","applications.js","model.js","interface-model.js","sample-drafts.js","portal-words.js","top-navigation.css"]){
  const body=fs.readFileSync(path.resolve('_site-check/vue/'+f),'utf8');
  await page.route('**/vue/'+f+'*',route=>route.fulfill({body,contentType:f.endsWith('.js')?'application/javascript':'text/css'}))
 }
 const go=async p=>{await page.evaluate(h=>location.hash='#/'+h,role+'/'+p);await delay(180);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))};
 const snap=async (type,node)=>{await page.mouse.move(0,0);await node.screenshot({path:path.join(out,[id,role,theme,w,type].join('_')+'.png')})};
 const resize=async width=>{w=width;await page.setViewportSize({width:w,height:mobile?844:800});await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await delay(95)};


 const first=q=>page.locator(q).first(),click=async q=>{await first(q).click();await delay(130)},read=async q=>(await page.locator(q).allTextContents()).map(v=>v.replaceAll('\u00ad','').trim());
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const english=!['nl','et'].includes(id),screens=['nl','et','en'].includes(id);
 try{
  phase='load';await load(page,id);await delay(540);await resize(mobile?390:1366);
  const inspect=async (name,shoot)=>{await page.mouse.move(1,1);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await delay(65);
   const data=await first('main .application-table').evaluate(table=>{
    const rect=e=>e.getBoundingClientRect(),vis=e=>rect(e).width>0,round=Math.round;
    const box=e=>{const r=rect(e);return [round(r.left),round(r.top),round(r.width),round(r.height)]};
    const r=rect(table),rows=[...table.tBodies[0].rows],last=rows[Math.min(2,rows.length-1)],bottom=rect(last).bottom;
    const data={clip:{x:r.left,y:r.top,width:r.width,height:bottom-r.top},columns:[...table.tHead.rows[0].cells].filter(vis).map(c=>[c.textContent.trim(),box(c),getComputedStyle(c).textAlign]),rows:rows.map(t=>[t.querySelector('td.reference-col button').title,box(t),[...t.querySelectorAll('td.actions-col button')].filter(vis).map(box)])};return data
   });
   const {clip,...rest}=data; log.push({type:name,id,w,role,theme,...rest});
   if(shoot)await page.screenshot({path:path.join(out,[id,role,theme,w,name].join('_')+'.png'),clip,animations:'disabled',fullPage:true})
  };
  for(role of ['exporter','chamber']){
   phase='applications';await go('applications');await first('.application-table tbody .application-reference-link').waitFor({state:'attached'});await delay(140);
   for(const [q,n] of [['table',1],['done',role==='chamber'?3:5]]){
    await click('main .application-queue-tabs button:nth-child('+n+')');
    for(const width of mobile?[390,320]:[1820,1366,1130,1024,768,551]){await resize(width);await inspect(q,true)}
   }
  }
 }catch(e){error(e);await page.screenshot({path:path.join(out,'fail-'+id+'-'+mobile+'.png')}).catch(()=>{})}finally{save();await ctx.close()}
}
(async()=>{const browser=await pw.chromium.launch(),jobs=['en','nl','et'].flatMap(id=>[false,true].map(m=>[id,m]));await Promise.all([1,2,3,4].map(async()=>{while(jobs.length)await qa(browser,...jobs.shift())}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1});
