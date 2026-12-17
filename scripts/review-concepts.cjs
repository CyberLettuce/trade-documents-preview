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
 for(const f of ["app.js","profile.js","quick-access.js","portal-words.js","settings.js","top-navigation.css","accounts-claims.js","dashboard-image.js","interface-model.js","pages.js","reports.js","workspace-model.js"]){
  const body=fs.readFileSync(path.resolve('_site-check/vue/'+f),'utf8');
  await page.route('**/vue/'+f+'*',route=>route.fulfill({body,contentType:f.endsWith('.js')?'application/javascript':'text/css'}))
 }
 const go=async p=>{await page.evaluate(h=>location.hash='#/'+h,role+'/'+p);await delay(180);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))};
 const snap=async (type,node)=>{await page.mouse.move(0,0);await node.screenshot({path:path.join(out,[id,role,theme,w,type].join('_')+'.png')})};
 const resize=async width=>{w=width;await page.setViewportSize({width:w,height:mobile?844:800});await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await delay(95)};


 const first=q=>page.locator(q).first(),click=async q=>{await first(q).click();await delay(130)},read=async q=>(await page.locator(q).allTextContents()).map(v=>v.replaceAll('\u00ad','').trim());
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const english=!['nl','et'].includes(id),screens=['nl','et','en'].includes(id);
 async function inspect(what,query,expected,roleName='chamber'){
  phase=what;await first(query).waitFor({state:'attached'});await delay(110);
  const labels=await read(query),overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
  log.push({type:'names',what,id,mobile,labels,overflow,ok:(!english||expected.every(v=>labels.includes(v)))&&overflow<=1})
 }
 async function openStages(){
  await click('.claims-table tbody td button');await click('dialog[open] .section-tabs button:nth-child(2)');await first('dialog[open] .claim-letter').waitFor();await delay(120)
 }
 async function measure(before=false){
  const info=await page.evaluate(()=>{
   const dialog=document.querySelector('dialog[open]'),rows=[...dialog.querySelectorAll('.claim-letter')],r=x=>x.getBoundingClientRect(),date=rows[0].querySelector('input[type=date]');
   const bad=rows.some(row=>row.scrollWidth>row.clientWidth+1||r(row.querySelector('input[type=date]')).right>r(row).right+1||r(row.children[0]).right>r(row.children[1]).left+1||r(row.querySelector('input[type=date]')).width<112);
   return {height:Math.round(r(rows.at(-1)).bottom-r(rows[0]).top),n:rows.length,bad,scroll:dialog.querySelector('.modal-body').scrollWidth-dialog.querySelector('.modal-body').clientWidth,label:rows[0].innerText,date:date.labels[0].textContent,day:r(date).width}
  });
  log.push({type:'stages',id,theme,w,before,...info});
  if(screens&&(w===1366||w===390))await snap(before?'before':'stages',first('dialog[open]'));
 }
 try{
  if(false){
   phase='before';await page.unrouteAll();await load(page,id);await delay(600);await go('claims');await openStages();w=mobile?390:1366;await measure(true);await page.goto('about:blank');
   for(const f of ["app.js","profile.js","quick-access.js","portal-words.js","settings.js","top-navigation.css","accounts-claims.js","dashboard-image.js","interface-model.js","pages.js","reports.js","workspace-model.js"]){
    const body=fs.readFileSync(path.resolve('_site-check/vue/'+f),'utf8');
    await page.route('**/vue/'+f+'*',route=>route.fulfill({body,contentType:f.endsWith('.js')?'application/javascript':'text/css'}))
   }
  }
  phase='load';await load(page,id);await delay(640);await resize(mobile?390:1366);
  role='exporter';await go('settings/profile');await inspect('exporterSettings','main .section-picker option',['My Workspace','Language & Display','Account Defaults','Company Details']);
  if(screens&&!mobile)await snap('settings',first('main .section-tabs'));
  await go('stored/declarations');await inspect('stored','main .section-picker option',['Invoice Declarations']);
  if(screens&&!mobile)await snap('stored',first('main .section-tabs'));
  await go('reports');await inspect('exporterReports','main .section-tabs button',['Overview','Applications report']);
  role='chamber';await go('settings/profile');await inspect('chamberSettings','main .section-picker option',['My Workspace','Language & Display']);
  await go('setup/content');await inspect('setup','main .section-picker option',['Users & Signatures','Payments','Delivery Methods','Pricing','Workflow Steps']);
  if(screens&&!mobile){await snap('chamber-tabs',first('main .section-tabs'))}
  phase='content';await first('.chamber-posts').waitFor();const noBoxes=await page.locator('.post-body input[type=checkbox]').count();
  if(screens&&!mobile)await snap('setup',first('main .section-tabs'));
  await first('.post-bar select').selectOption('image');await click('.add-post');
  const imageRow=page.locator('.post-body:visible').last();const size=imageRow.locator('select');
  const toggles=await imageRow.locator('input[type=checkbox]').count();await size.selectOption('medium');
  await imageRow.locator('input[type=text],input:not([type])').first().fill('Sample dashboard photo');
  const png=await page.screenshot({clip:{x:0,y:0,width:60,height:45}});
  await imageRow.locator('input[type=file]').setInputFiles({name:'test.png',mimeType:'image/png',buffer:png});
  await imageRow.locator('img').waitFor();
  if(screens&&!mobile)await snap('image',imageRow);
  await click('.preview-posts');const preview=await page.locator('.chamber-posts .exporter-dashboard-image[data-size=medium]').count();
  await click('.publish-posts');role='exporter';await go('dashboard');await first('main .metrics button').waitFor();await delay(150);
  const result=await page.locator('main .exporter-dashboard-image[data-size=medium]').count(),duplicates=await page.locator('main .chamber-block.image').count();
  log.push({id,theme,w,type:'content',preview,result,noBoxes,toggles,duplicates,ok:preview===1&&result===1&&!noBoxes&&!toggles&&!duplicates});
  await page.reload({waitUntil:'domcontentloaded'});await first('main .exporter-dashboard-image[data-size=medium]').waitFor();await delay(160);
  const legacy=await page.evaluate(async()=>{
   const source=[...performance.getEntriesByType('resource')].map(x=>x.name).find(x=>x.includes('/vue/interface-model.js'));
   const {visibleContent}=await import(source);
   return visibleContent([{title:'Legacy',visible:false},{title:'Expired',visible:true,expires:'2000-01-01'},{title:'Current',expires:'2200-01-01'}],'en').map(b=>b.title)
  });log.push({type:'legacy',id,mobile,ok:equal(legacy,['Legacy','Current'])});
  role='chamber';await go('reports');await inspect('chamberReports','main .chamber-report-tabs button',['Overview','BCC','Invoice','Audit','Aviva','Single Check','User Performance']);
  if(screens&&!mobile)await snap('reports',first('main .chamber-report-tabs'));
  await go('reports/bcc');await first('#report-results h2').waitFor();const bcc=await read('#report-results h2');log.push({id,mobile,type:'bcc',bcc,ok:bcc[0]==='BCC'});
  for(theme of ['light','dark']){
   phase='theme';await resize(mobile?390:1366);await go('settings/appearance');await first('select:has(option[value=dark])').selectOption(theme);await delay(110);
   phase='claims';await go('claims');await first('.claims-table tbody td button').waitFor();await delay(95);
   if(screens&&!mobile&&theme==='light')await snap('claims',first('main .status-tabs'));
   const labels=await page.locator('main .status-tabs button').evaluateAll(b=>b.map(e=>e.childNodes[0].textContent.trim()));
   await click('main .status-tabs button:nth-child(2)');const closed=(await read('main .claims-card h2'))[0];
   await click('main .status-tabs button:nth-child(1)');const open=(await read('main .claims-card h2'))[0];
   log.push({type:'claimnames',id,theme,w,labels,closed,open,ok:!english||open==='Open'&&closed==='Closed'});
   phase='stages';await openStages();
   for(const size of mobile?[390,320]:[1366,768]){await resize(size);await measure()}
   phase='stage interaction';const chk=first('.claim-letter input[type=checkbox]'),date=first('.claim-letter input[type=date]');
   await chk.check();const auto=await date.inputValue();await date.fill('2026-12-04');const manual=await date.inputValue();await chk.uncheck();const disabled=await date.isDisabled();log.push({type:'date',id,theme,w,ok:!!auto&&manual==='2026-12-04'&&disabled});
   if(theme==='dark'){
    const checks=page.locator('.claim-letter input[type=checkbox]'),dates=page.locator('.claim-letter input[type=date]');
    for(let j=0;j<8;j++){
      await checks.nth(j).check();if(!await dates.nth(j).inputValue())throw Error('No default date on letter '+j);
      await dates.nth(j).fill('2026-11-0'+(j+1));
    }
    if(screens)await snap('completed',first('dialog[open]'));
    phase='save claim';await click('dialog[open] .dialog-actions .primary');
    await page.locator('dialog[open]').first().waitFor({state:'hidden'});
    await openStages();const saved=await dates.evaluateAll(els=>els.map(x=>x.value));
    log.push({type:'allDates',id,mobile,saved,ok:saved.length===8&&saved.every((d,j)=>d==='2026-11-0'+(j+1))});
   }
   await page.keyboard.press('Escape');await delay(130);save()
  }
 }catch(e){error(e);await page.screenshot({path:path.join(out,'fail-'+id+'-'+mobile+'.png')}).catch(()=>{})}finally{save();await ctx.close()}
}
(async()=>{const browser=await pw.chromium.launch(),jobs=['nl','et','en','ca','mt','ie','et-en'].flatMap(id=>[false,true].map(m=>[id,m]));await Promise.all([1,2,3,4].map(async()=>{while(jobs.length)await qa(browser,...jobs.shift())}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1});
