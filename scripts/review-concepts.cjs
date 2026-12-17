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
 for(const f of ["app.js","profile.js","quick-access.js","portal-words.js","settings.js","top-navigation.css","accounts-claims.js","dashboard-image.js","interface-model.js","pages.js","reports.js","workspace-model.js","top-navigation.js","model.js","review.js","documents.js","native-paper.js"]){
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
  phase='load';await load(page,id);await delay(640);await resize(mobile?390:1366);


  phase='reference formats';
  const numbers=await page.evaluate(async()=>{
    const url=performance.getEntriesByType('resource').map(r=>r.name).find(x=>x.includes('/vue/model.js?v=2026-12-17-numbering'));
    const {submitRecord,usesAutomaticNumbers,certificatePlaceholder}=await import(url);
    const codes={'UK Certificate of Origin':'E','Arab Certificate of Origin':'A',EUR1:'U','EUR-MED':'M','ATA Carnet':'N','Import certificate':'G','Commercial invoice':'I','Uploaded document':'E'};
    const rows=[];
    for(const [document,code] of Object.entries(codes))for(const service of ['Standard','eXpress']){
      const row=submitRecord({exporterAccount:'DEM0053206',yourReference:'USER-22',service,document},rows);
      const valid=new RegExp('^DEM0053206/[0-9]{9}'+(service==='Standard'?'':'X')+'/'+code+'$').test(row.reference);
      rows.push({reference:row.reference,assigned:Boolean(row.certificate),valid:valid&&row.yourReference==='USER-22'});
    }
    return {rows,active:usesAutomaticNumbers(),placeholder:certificatePlaceholder};
  });
  const nl=id==='nl';
  log.push({id,mobile,type:'generated',sample:numbers.rows[11].reference,n:numbers.rows.length,ok:numbers.active===nl&&numbers.rows.every(r=>r.valid&&r.assigned===nl)&&new Set(numbers.rows.map(r=>r.reference)).size===16&&(nl||numbers.placeholder==='—')});
  phase='printed reference';
  const printed=await page.evaluate(async()=>{
    const {paperRecord}=await import('./native-paper.js?v=2026-12-17-numbering');
    const {submitRecord}=await import('./model.js?v=2026-12-17-numbering');
    const record=submitRecord({document:'ATA Carnet',exporterAccount:'DEM0053206',service:'eXpress',yourReference:'USER-104',invoices:[]},[]);
    const cover=paperRecord(record);
    const coo=paperRecord({...record,document:'UK Certificate of Origin'});
    return {valid:cover.reference===record.reference&&coo.reference==='USER-104',number:cover.certificate,reference:record.reference}
  });
  log.push({type:'paper',id,mobile,...printed,ok:printed.valid&&/^DEM0053206\/[0-9]{9}X\/N$/.test(printed.reference)&&(nl?printed.number.length===10:printed.number==='—')});
  phase='Chamber manual number';role='chamber';await go('applications/sample-0');await first('#review-certificate').waitFor({state:'attached'});await delay(220);
  const numberField=first('#review-certificate'),number=nl?await numberField.textContent():await numberField.inputValue();
  const assignedMsg=await page.locator('.native-paper').evaluateAll(a=>a.some(x=>x.textContent.includes('Assigned on submission')));
  log.push({type:'reviewNumber',id,mobile,number,assignedMsg,ok:(nl?/^[a-z0-9]{10}$/.test(number):number==='')&&!assignedMsg});
  if(!nl){
   phase='manual validation';await click('main footer .reject + .primary');
   const error=await first('#certificate-error').isVisible();
   await numberField.fill('MANUAL-72');
   log.push({type:'required',id,mobile,error,ok:error&&!await first('#certificate-error').isVisible()});await delay(400);
   await go('dashboard');await first('.metrics button').waitFor();await go('applications/sample-0');await first('#review-certificate').waitFor({state:'attached'});
   log.push({type:'retained',id,mobile,ok:await first('#review-certificate').inputValue()==='MANUAL-72'});
  }
  await go('dashboard');await first('main .metrics button').waitFor();save();
  role='exporter';phase='exporter queue';await go('dashboard');
  const tabs='.application-queue-tabs [role=tab]',active=async()=>page.locator(tabs).evaluateAll(els=>els.findIndex(x=>x.getAttribute('aria-selected')==='true'));
  const nav=async(id)=>{
    const menu=first('button.navigation-trigger');
    if(await menu.isVisible()&&await menu.getAttribute('aria-expanded')!=='true')await menu.click();
    await click('#portal-links a[href$="/'+id+'"]');
  };
  const expectTab=async(label,n)=>{
    phase=label;await first(tabs).waitFor({state:'attached'});await delay(90);
    const i=await active(), search=await first('main .search-input input').inputValue();
    log.push({id,mobile,type:'tab',label,active:i,search,ok:i===n&&search===''&&!!(await page.locator('.application-table tbody .application-reference-link').count())});
  };
  await click('main .metrics button:first-child');await expectTab('Drafts shortcut',1);
  phase='open draft';await click('.application-table tbody .application-reference-link');
  await click('.editor-back-applications');await expectTab('Back to Drafts',1);
  phase='filtered drafts';await first('main .search-input input').fill('ZZZ unmatched 9876');await delay(180);
  await nav('applications');await expectTab('Applications over filtered drafts',0);
  phase='saved tab';await page.locator(tabs).nth(1).click();await nav('dashboard');await first('main .metrics button').waitFor();await delay(350);
  await page.reload({waitUntil:'domcontentloaded'});await first('main .metrics button').waitFor();await delay(180);
  await nav('applications');await expectTab('Applications after relaunch',0);
  await nav('dashboard');await click('main .metrics button:nth-child(2)');await expectTab('Submitted shortcut',2);
  await nav('applications');await expectTab('Applications after Submitted',0);
  phase='nav from editor';await page.locator(tabs).nth(1).click();await delay(130);await click('.application-table tbody .application-reference-link');await first('.editor-back-applications').waitFor({state:'attached'});
  await nav('applications');await expectTab('Applications from editor',0);
  phase='chamber';role='chamber';await go('dashboard');await nav('applications');await expectTab('Chamber primary link',0);
  await delay(150);save();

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

  role='exporter';theme='dark';await resize(mobile?390:1366);await go('applications');await first(tabs).waitFor({state:'attached'});

  phase='set shortcuts';await click('summary.portal-account');await click('.shortcut-caption .edit-tools');
  const choices=page.locator('.quick-access-picker input[type=checkbox]');
  for(const el of await choices.all())if(await el.isChecked())await el.uncheck();
  await first('.quick-access-picker input[value=applications]').check();
  await first('.quick-access-picker input[value=search]').check();
  await click('.quick-access-footer .primary');
  await page.locator(tabs).nth(1).click();await click('summary.portal-account');
  const shortcutButtons=page.locator('.shortcut-grid button');
  const titles=await shortcutButtons.allTextContents();
  const menuLabel=await first('#portal-links a[href$="/applications"] > span').textContent();
  const which=titles.findIndex(s=>s.trim()===menuLabel.trim());
  if(which===-1||titles.length!==2)throw Error(JSON.stringify({menuLabel,titles}));
  await shortcutButtons.nth(which).click();await expectTab('Quick access applications',0);
  await page.locator(tabs).nth(1).click();await click('summary.portal-account');
  await shortcutButtons.nth(1-which).click();await click('.search-results button:nth-child(2)');await expectTab('Workspace search applications',0);
 }catch(e){error(e);await page.screenshot({path:path.join(out,'fail-'+id+'-'+mobile+'.png')}).catch(()=>{})}finally{save();await ctx.close()}
}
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
(async()=>{const browser=await pw.chromium.launch(),jobs=['nl','et','en','ca','mt','ie','et-en'].flatMap(id=>[false,true].map(m=>[id,m]));await Promise.all([1,2,3,4].map(async()=>{while(jobs.length)await qa(browser,...jobs.shift())}));await icons(browser,true);await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1});
