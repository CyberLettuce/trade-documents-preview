const fs=require('node:fs'),path=require('node:path'),pw=require('playwright'),out=path.resolve('qa-results');
fs.mkdirSync(out,{recursive:true});
const log=[],save=()=>fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify(log));
const home='https://cyberlettuce.github.io/trade-documents-preview/';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function qa(browser,id,width,theme='light'){
 const mobile=width<500,ctx=await browser.newContext({viewport:{width,height:mobile?844:768},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',locale:'en-GB'});
 const page=await ctx.newPage();page.setDefaultTimeout(9000);
 const label=[id,width,theme].join('-'), err=e=>{log.push({label,error:String(e).slice(0,420)});save()};page.on('pageerror',err);
 const url=home+'vue/'+id+'.html#/chamber/applications';
 const one=sel=>page.locator(sel).first();
 const tab='.application-queue-tabs button', buttons='main .queue-shortcuts button',options='main .application-options .list-options-toggle', panel='.application-options .list-options-panel', table='.application-table', toolbar='main .list-options-bar';
 const click=async sel=>{const b=one(sel);await b.waitFor();await b.click();await delay(160)};
 async function capture(name,shot=true){
  await page.mouse.move(1,1);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await delay(100);
  const data=await page.evaluate(({tab,buttons,options,panel,table,toolbar})=>{
    const q=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s)),y=s=>Math.round(q(s)?.getBoundingClientRect().top),h=s=>Math.round(q(s)?.getBoundingClientRect().height),rows=all(table+' tbody tr');
    return {tab:q(tab+'[aria-selected=true]')?.innerText,expanded:q(options)?.getAttribute('aria-expanded'),top:y(table),rowY:y(table+' tbody tr'),bar:h(toolbar),panel:h(panel),rows:rows.map(r=>r.innerText.split('\n')[0]),visible:rows.filter(r=>r.getBoundingClientRect().bottom<innerHeight).length,buttons:all(buttons).map(e=>e.innerText),current:q(buttons+'[aria-pressed=true]')?.textContent,overflow:document.documentElement.scrollWidth-innerWidth,focus:document.activeElement?.className}
   },{tab,buttons,options,panel,table,toolbar});
   log.push({label,name,...data});save();
   if(shot)await page.screenshot({path:path.join(out,label+'-'+name+'.png'),animations:'disabled'});
 }
 try{
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:35000});await one(tab).waitFor();await page.evaluate(()=>document.fonts.ready);await delay(400);
  if(theme==='dark'){await page.evaluate(()=>location.hash='#/chamber/settings/appearance');await one('select:has(option[value=dark])').selectOption(theme);await page.evaluate(()=>location.hash='#/chamber/applications');await one(tab).waitFor();await delay(280)}
  if(!await one(buttons).count())await click(tab);
  if(await one(options).getAttribute('aria-expanded')==='true')await click(options);
  await capture('01-start');
  await click(options);await capture('02-options');
  await click(options);await click(buttons+':nth-child(3)');await capture('03-unassigned');
  await click(buttons+':nth-child(4)');await capture('04-priority',false);
  await click(buttons+':nth-child(5)');await capture('05-payment',false);
  await click(buttons+':nth-child(2)');await capture('06-mine',false);
  await click(buttons+':nth-child(1)');await capture('07-clear',false);

 }catch(e){err(e);await page.screenshot({path:path.join(out,'fail-'+label+'.png')}).catch(()=>{})}finally{save();await ctx.close()}
}
(async()=>{const browser=await pw.chromium.launch(),jobs=[["en",1366],["en",390],["nl",390],["et",1366],["en",1024]];await Promise.all([1,2,3].map(async()=>{while(jobs.length)await qa(browser,...jobs.shift())}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1})
