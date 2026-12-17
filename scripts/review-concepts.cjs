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
  const verifyRows=async(prepare=false)=>page.evaluate(async prepare=>{
    const model=performance.getEntriesByType('resource').find(x=>x.name.includes('/vue/model.js?v=2026-12-17-samples'));
    const {STORAGE}=await import(model.name),state=JSON.parse(localStorage.getItem(STORAGE));
    const codes={'UK Certificate of Origin':'E','Arab Certificate of Origin':'A',EUR1:'U','EUR-MED':'M','ATA Carnet':'N','Import certificate':'G','Commercial invoice':'I','Uploaded document':'E'};
    const rows=state.records,refs=rows.map(r=>r.reference),drafts=rows.filter(r=>r.status==='Draft');
    const valid=rows.every(r=>new RegExp('^DEM[0-9]{7}/[0-9]{9}'+(r.service==='eXpress'?'X':'')+'/'+codes[r.document]+'$').test(r.reference)&&r.exporterAccount===r.reference.split('/')[0]);
    const target=rows.find(r=>r.id==='sample-draft-20261117-coo'),sample=rows.find(r=>r.id==='sample-21');
    if(prepare){
     target.reference='DRAFT-SAMPLE-COO';target.yourReference='CUSTOM-2026';
     delete target.sampleExporterId;delete target.exporterAccount;
     rows.find(r=>r.id==='sample-5').reference='DRAFT-006';
     localStorage.setItem(STORAGE,JSON.stringify(state));
    }
    return {refs,valid,n:refs.length,unique:new Set(refs).size,nd:drafts.length,sample:sample.reference,coo:target.yourReference};
  },prepare);
  phase='sample references';const start=await verifyRows(true);
  async function reread(){await page.reload({waitUntil:'domcontentloaded'});await first('.metrics button').waitFor();await delay(260);return await verifyRows()}
  const updated=await reread(),loaded=await reread();
  log.push({type:'samples',id,w,n:start.n,nd:start.nd,sample:start.sample,ok:[start,updated,loaded].every(r=>r.valid&&r.n===33&&r.nd===12&&r.unique===33)&&updated.coo==='CUSTOM-2026'&&updated.sample===start.sample&&equal(updated.refs,loaded.refs)});
  const expected=id==='nl'?['Referentie(s)','Referentie / Exporteur']:id==='et'?['Viited','Viide / Eksportija']:['Reference(s)','Reference / Exporter'];
  async function inspectTabs(group,area){
   const css=await page.evaluate(group=>{
    const bar=document.querySelector(group),chosen=bar.querySelector('button:is([aria-selected="true"],[aria-pressed="true"])');
    const style=getComputedStyle(chosen),line=getComputedStyle(chosen,'::after'),head=document.querySelector('#portal-links a[aria-current]'),top=getComputedStyle(head);
    return {text:chosen.innerText.trim(),active:style.color,nav:top.color,bg:style.backgroundColor,border:style.borderBottomWidth,line:line.height,ink:line.backgroundColor,show:line.display,weight:style.fontWeight,offset:document.documentElement.scrollWidth-innerWidth};
   },group);
   log.push({id,w,theme,role,type:'tab',area,...css,ok:css.bg==='rgba(0, 0, 0, 0)'&&css.active===css.nav&&css.line==='3px'&&css.ink===css.active&&css.show!=='none'&&css.border==='0px'&&css.offset<=1})
  }
  for(role of ['exporter','chamber'])for(theme of ['light','dark']){
    phase='appearance';await go('settings/appearance');await first('select:has(option[value=dark])').selectOption(theme);await delay(150);
    if(!mobile)await inspectTabs('main .section-tabs','settings');
    phase='applications';await go('applications');await first('.application-table tbody .application-reference-link').waitFor({state:'attached'});await delay(230);
    const name=await first('.application-table th.reference-col').evaluate(el=>el.textContent.replaceAll('\u00ad','').trim());
    const titles=await page.locator('.application-table tbody .application-reference-link').evaluateAll(els=>els.map(el=>el.title));
    log.push({type:'headings',id,w,theme,role,name,n:titles.length,ok:name===expected[role==='chamber'?1:0]&&titles.length>0&&titles.every(r=>loaded.refs.includes(r))});
    const group='main .application-queue-tabs';
    await click(group+' button:first-child');await inspectTabs(group,'applications');
    if(screens){await snap('tabs',first('main .tabs-toolbar'));await snap('heading',first('main .application-table thead'))}
    await click(group+' button:nth-child(2)');await inspectTabs(group,'second');
    if(role==='chamber'){phase='claims';await go('claims');await first('main .status-tabs').waitFor();await inspectTabs('main .status-tabs','claims')}
    save();
  }
 }catch(e){error(e);await page.screenshot({path:path.join(out,'fail-'+id+'-'+mobile+'.png')}).catch(()=>{})}finally{save();await ctx.close()}
}
(async()=>{const browser=await pw.chromium.launch(),jobs=['nl','et','en','ca','mt','ie','et-en'].flatMap(id=>[false,true].map(m=>[id,m]));await Promise.all([1,2,3,4].map(async()=>{while(jobs.length)await qa(browser,...jobs.shift())}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1});
