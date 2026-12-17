const fs=require('node:fs'),path=require('node:path'),pw=require('playwright'),out=path.resolve('qa-results');
fs.mkdirSync(out,{recursive:true});
// Confirm deployment cbc3b4f155bea6ec7494ad7e25064cb0ca4f8a3e from a new browser profile.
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
 const page=await ctx.newPage();page.setDefaultTimeout(45000);
 let role='chamber',theme='light',w=0,phase='load';
 const error=e=>log.push({type:'error',mobile,id,role,theme,w,phase,error:String(e).slice(0,325)});page.on('pageerror',error);
 const go=async p=>{await page.evaluate(h=>location.hash='#/'+h,role+'/'+p);await delay(180);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))};
 const snap=async (type,node)=>{await page.mouse.move(0,0);await node.screenshot({path:path.join(out,[id,role,theme,w,type].join('_')+'.png')})};
 const resize=async width=>{w=width;await page.setViewportSize({width:w,height:mobile?844:800});await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await delay(95)};


 const first=q=>page.locator(q).first(),click=async q=>{await first(q).click();await delay(130)},read=async q=>(await page.locator(q).allTextContents()).map(v=>v.replaceAll('\u00ad','').trim());
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const english=!['nl','et'].includes(id),screens=['nl','et','en'].includes(id);
 page.on('requestfailed',req=>log.push({type:'failed',id,role,url:req.url(),reason:req.failure()?.errorText}));
 page.on('response',r=>{if(r.status()>=400)log.push({type:'http',id,role,url:r.url(),status:r.status()})});
 try{
  phase='load';await load(page,id);await delay(540);await resize(mobile?390:1366);
  for(role of ['exporter','chamber']) {
   theme='dark';await go('settings/appearance');await first('select:has(option[value=dark])').selectOption(theme);await delay(150);
  }
  if(true){
    await resize(mobile?390:1366);
    for(role of ['exporter','chamber']){
      phase='smoke';await go('applications');await click('main .application-queue-tabs button:first-child');
      await snap('selected',first('main .tabs-toolbar'));const header=await first('.application-table th.reference-col').evaluate(el=>el.textContent.replaceAll('\u00ad','').trim());
      const expected=id==='nl'?['Referentie(s)','Referentie / Exporteur']:id==='et'?['Viited','Viide / Eksportija']:['Reference(s)','Reference / Exporter'];
      const colors=await page.evaluate(()=>{
       const chosen=document.querySelector('.application-queue-tabs button:is([aria-selected="true"],[aria-pressed="true"])');
       return getComputedStyle(chosen,'::after').height==='3px'&&getComputedStyle(chosen).color===getComputedStyle(document.querySelector('#portal-links a[aria-current]')).color;
      });
      log.push({type:'header',id,w,role,header,ok:colors&&header===expected[role==='chamber'?1:0]});
      if(role==='exporter'&&mobile){
        phase='more';await click('.application-table tbody tr:first-child .compact-actions button[aria-haspopup="menu"]');
        await first('.context-menu [role=menuitem]').waitFor();
        log.push({type:'menu',id,w,ok:await page.locator('.context-menu [role=menuitem]').count()>=4});
        await page.keyboard.press('Escape');await delay(100);
      }
      phase='open';let t=Date.now();await click('main .application-table tbody tr:first-child td.actions-col button:visible');
      await first(role==='chamber'?'.site-review-pack':'.compact-editor-top').waitFor();
      await page.screenshot({path:path.join(out,id+'_'+role+'_open.png')});
      log.push({type:'open',id,w,role,ms:Date.now()-t,ok:page.url().includes('/applications/')});
      await go('dashboard')
    }
  }
 }catch(e){error(e);await page.screenshot({path:path.join(out,'fail-'+id+'-'+mobile+'.png')}).catch(()=>{})}finally{save();await ctx.close()}
}
(async()=>{const browser=await pw.chromium.launch(),jobs=['nl','et','en','ca','ie','mt','et-en'].flatMap(id=>[true].map(m=>[id,m]));await Promise.all([1,2,3].map(async()=>{while(jobs.length)await qa(browser,...jobs.shift())}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1});
