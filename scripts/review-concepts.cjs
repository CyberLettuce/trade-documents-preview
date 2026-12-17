const fs=require('node:fs'), http=require('node:http'), path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve('_site-check'),out=path.resolve('qa-results');
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 const file=path.resolve(root,'.'+name+(name.endsWith('/')?'index.html':''));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
 const types={'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json'};
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});
 fs.createReadStream(file).pipe(res);
});
const results=[],save=()=>fs.writeFileSync(path.join(out,'navigation.json'),JSON.stringify(results,null,2));
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/vue/';
 for(const engine of ['chromium','firefox','webkit']){
 const b=await require('playwright')[engine].launch();
 const p=await b.newPage({viewport:{width:1366,height:800}});p.setDefaultTimeout(4200);
 const L=s=>p.locator(s),click=async s=>L(s).first().click(),shot=async n=>{if(engine==='chromium')await p.screenshot({path:path.join(out,n+'.png')})};
 const go=async(code,route)=>{await p.goto(url+code+'.html#/'+route);await L('#main').waitFor();await p.waitForTimeout(380)};
 p.on('pageerror',e=>results.push({engine,pageError:e.message}));p.on('response',r=>{if(r.status()>399)results.push({url:r.url(),status:r.status()})});
 async function inspect(n){
   await p.waitForTimeout(180);
   results.push(await p.evaluate(n=>{const el=s=>document.querySelector(s),links=[...document.querySelectorAll('#portal-links>a')],header=el('.portal-top');return {screen:n,lang:document.documentElement.lang,dir:document.documentElement.dir,overflow:document.documentElement.scrollWidth-innerWidth,menu:links.length,header:header.offsetHeight,rows:[...new Set(links.map(a=>a.offsetTop))],search:el('.search-input')?.clientWidth,account:el('.portal-account').innerText,sidebar:!!el('.sidebar'),count:document.querySelectorAll('tbody tr').length}},n));await shot(n);save()
 }
 const byText=(selector,t)=>L(selector).filter({hasText:t}).first();
 const noOverflow=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),p.url()+' page overflow');
 const check=async(name,test)=>{try{await test();results.push({engine,test:name,ok:true})}catch(e){results.push({engine,test:name,error:e.message.slice(0,480),url:p.url()});await shot('issue-'+name)}save()};
 const verifyHelp=async()=>{
   const url=p.url();
   await click('.chamber-button');await L('dialog[open] .contact-info a[href^="mailto:"]').waitFor();
   assert(await L('dialog[open] .contact-info a[href^="tel:"]').isVisible());
   await noOverflow();await p.waitForTimeout(200);await shot((p.viewportSize().width<761?'mobile-':'')+'contact');
   await click('.help-tabs button:nth-child(2)');assert(await L('.guide-card').count()>=6);await click('.guide-card');
   await L('dialog[open]').nth(1).waitFor();await p.keyboard.press('Escape');await p.waitForTimeout(130);
   await click('.help-tabs button:nth-child(3)');await L('.chamber-help textarea').first().waitFor();await noOverflow();
   await p.keyboard.press('Escape');await L('.chamber-help').waitFor({state:'hidden'});assert.equal(url,p.url());
 };
 await check('overview',async()=>{
   const geometry=()=>p.evaluate(()=>{
     const table=document.querySelector('#report-results .report-table');
     const box=el=>el.getBoundingClientRect(),ths=[...table.querySelectorAll('thead th')],first=table.querySelector('tbody tr');
     return {top:Math.round(box(table).top),headerTop:Math.round(box(table.tHead).top),overlap:Math.round(Math.max(...ths.map(th=>box(th).bottom))-box(first).top),rows:table.tBodies[0].rows.length};
   });
   for(const role of ['chamber','exporter']){
     for(const w of (engine==='chromium'?[1824,1024,390]:[1366,390])){
       await p.setViewportSize({width:w,height:w===390?844:810});await go('en',role+'/reports');
       await L('#report-results .report-table tbody tr').first().waitFor();await L('#report-results').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));await p.waitForTimeout(120);
       const bounds=await geometry();
       assert(await p.evaluate(()=>{const t=document.querySelector('#report-results .report-table'),first=t.tBodies[0].rows[0];
         const visible=[...first.cells].filter(el=>el.clientWidth);
         const rect=el=>el.getBoundingClientRect(),a=rect(visible[0]),b=rect(visible[1]);
         return visible.length>=4&&visible.every(el=>el.scrollWidth<=el.clientWidth+2)&& (a.right<=b.left+1 || a.bottom<=b.top+1);
       }),'Visible report fields overlap or clip');results.push({engine,report:role,w,...bounds});await shot(role+'-overview-'+w);
       assert(bounds.overlap<=1&&Math.abs(bounds.top-bounds.headerTop)<=1,'Report headings cover a record');
       await p.evaluate(()=>window.scrollBy(0,120));await p.waitForTimeout(110);assert((await geometry()).overlap<=1);
       if(role==='chamber'&&w>760){await click('#report-results th button');await p.waitForTimeout(160);assert((await geometry()).overlap<=1)}
       await noOverflow();
     }
   }
 });
 await p.setViewportSize({width:1366,height:800});
 await check('exporter-profile',async()=>{
   await go('en','exporter/dashboard');await click('#portal-links a[href$="/settings"]');await byText('#main h2','My account').waitFor();
   await byText('#main .section-tabs button','Company details').click();await byText('#main h2','Company details').waitFor();assert(!/VAT number/i.test(await L('#main').innerText()));await shot('company');
   await byText('#main .section-tabs button','Language & display').click();await L('.portal-setting').waitFor();
   await click('#portal-links a[href$="/settings"]');await byText('#main h2','My account').waitFor();await shot('profile');
 });
 await check('setup',async()=>{
   await go('en','chamber/dashboard');assert.equal(await L('#portal-links a').count(),6);await shot('dashboard');
   await click('#portal-links a[href$="/setup"]');await L('.wide-manage').first().waitFor({state:'attached'});
   const tabs=await L('main .section-tabs button').allTextContents();
   assert(tabs.includes('Exporters')&&tabs.indexOf('Exporters')+1===tabs.indexOf('Signatures'));await inspect('setup');
   await click('button[aria-label^="Manage account"]');await byText('button','All exporters').waitFor();assert(p.url().includes('/setup/exporters/'));await shot('exporter-detail');
   await byText('button','All exporters').click();await L('.wide-manage').first().waitFor({state:'attached'});
   await byText('main .section-tabs button','Signatures').click();await p.waitForTimeout(180);assert(p.url().endsWith('/setup/signatures'));
   await byText('main .section-tabs button','Workflow steps').click();await p.waitForTimeout(120);assert(p.url().endsWith('/setup/workflows'));
   await byText('main .section-tabs button','Announcements').click();await L('.content-editor').first().waitFor();
   await byText('main .page-heading button','Preview').click();assert(!/Dashboard view|both dashboard views/.test(await L('#main').innerText()));await shot('content');
   await go('en','chamber/exporters');assert(p.url().endsWith('/setup/exporters'));
 });
 await check('settings',async()=>{
   await go('en','chamber/settings/appearance');await L('.portal-setting').waitFor();await inspect('settings');
   assert(!/Navigation layout|Exporter dashboard|Sidebar dock/.test(await L('#main').innerText()));
   await byText('main .section-tabs button','Chamber details').click();await byText('main h2','Chamber details').waitFor();assert(!/VAT registration/i.test(await L('#main').innerText()));await shot('details');
   await byText('main .section-tabs button','Configuration').click();await p.waitForTimeout(90);assert(!/Signatories|Workflow steps/.test(await L('#main').innerText()));await shot('configuration');
   await click('.portal-account');await shot('my-account');assert.equal(await L('.site-change,#language-sites').count(),0);
   assert(!/layout|sidebar dock|language/i.test(await L('.portal-shortcut-list').innerText()));
   await click('.edit-tools');await L('.quick-access-picker').waitFor();assert(!/layout|sidebar dock|language/i.test(await L('.quick-access-picker').innerText()));await p.keyboard.press('Escape');
   await click('.portal-account');await click('.portal-who button');await L('dialog[open]').waitFor();assert(!/Navigation layout/.test(await L('dialog[open]').innerText()));await p.keyboard.press('Escape');
   await go('en','exporter/settings/dashboard');await byText('#main h2','My account').waitFor();assert(!/Dashboard preferences|Navigation layout/.test(await L('#main').innerText()));
 });
 await check('contact',async()=>{
   await go('en','exporter/dashboard');await L('.announcement-first .chamber-content').waitFor();
   assert.equal(await L('#portal-links a').count(),5);assert.equal(await L('.dashboard-order,.metrics,.contact-card,#portal-links a[href$="/help"]').count(),0);
   await inspect('exporter-home');await verifyHelp();
   await go('en','exporter/help/guides');await L('dialog[open] .guide-card').first().waitFor();await p.keyboard.press('Escape');
 });
 await check('mobile',async()=>{
   await p.setViewportSize({width:390,height:844});await go('en','chamber/setup/exporters');await L('.section-picker select').first().waitFor();await inspect('mobile');
   await verifyHelp();await click('.navigation-trigger');await p.waitForTimeout(110);await shot('mobile-nav');await click('#portal-links a[href$="/settings"]');await L('.portal-setting').waitFor();
   await click('.portal-account');await shot('mobile-account');await p.keyboard.press('Escape');
 });
 await check('estonia',async()=>{
   await p.setViewportSize({width:1366,height:800});await go('et','exporter/settings/appearance');
   await L('.estonia-language').waitFor();assert.equal(await L('.estonia-language').inputValue(),'et');
   assert.equal(await L('html').getAttribute('lang'),'et');await p.waitForTimeout(460);
   results.push({engine,etMenu:await L('#portal-links a').allTextContents(),etTab:await L('main .section-tabs button').nth(1).textContent()});await inspect('estonia-settings');
   await L('.estonia-language').selectOption('en');await p.waitForURL('**/et-en.html#/exporter/settings/appearance');await L('.estonia-language').waitFor();assert.equal(await L('.estonia-language').inputValue(),'en');
   assert.equal(await L('html').getAttribute('lang'),'en');await inspect('estonia-english');
   await L('.estonia-language').selectOption('et');await p.waitForURL('**/et.html#/exporter/settings/appearance');
 });
 if(engine==='chromium'){
  await check('links',async()=>{
    await p.goto(new URL('../#chamber/dashboard',url).href);await p.waitForURL('**/react.html#chamber/dashboard');await L('#root').waitFor({state:'attached'});await p.waitForTimeout(280);assert((await L('#root').innerText()).trim().length>15);
    await p.goto(new URL('../',url).href);await click('a[href*="ca.html#/chamber"]');await L('#main').waitFor();assert(p.url().includes('ca.html#/chamber/applications'));
  });
  await check('countries',async()=>{
   await p.goto(new URL('../',url).href);await p.waitForTimeout(150);assert.equal(await L('tbody a').count(),14);await shot('countries');await p.setViewportSize({width:360,height:812});await noOverflow();await shot('mobile-countries');
   await p.setViewportSize({width:1440,height:880});
   await go('en','exporter/applications');await click('.application-options .primary');await L('dialog[open] input[required]').first().fill('UK-SITE-ONLY');await click('dialog[open] button.primary');await L('.editor-fields').waitFor();await p.waitForTimeout(420);
   await click('.chamber-button');await L('dialog[open] .contact-info').waitFor();await p.keyboard.press('Escape');await L('.editor-fields').waitFor();
   for(const [id,lang] of [["en","en"],["ca","en"],["et","et"],["ie","en"],["mt","en"],["nl","nl"],["pt","pt"],["et-en","en"]]){
    for(const role of ['chamber','exporter']){
      await go(id,role+'/applications');await L('.application-table').waitFor();await inspect(id+'-'+role);
      assert.equal(await L('html').getAttribute('lang'),lang);await noOverflow();
      if(id!=='en')assert(!(await L('#main').innerText()).includes('UK-SITE-ONLY'));
      if(role==='chamber'){
       await p.setViewportSize({width:1161,height:800});await inspect('compact-'+id);
       await p.setViewportSize({width:390,height:844});await inspect('phone-'+id);await p.setViewportSize({width:1440,height:880});
      }
    }
    await go(id,'chamber/settings/appearance');await L('.portal-setting').waitFor();
    assert.equal(await L('.estonia-language').count(),id.startsWith('et')?1:0);
    await click('.portal-account');assert.equal(await L('.site-change').count(),lang==='en'?0:1);
    if(lang!=='en'){await click('.site-change');assert.equal(await L('#language-sites a').count(),7);await shot('portal-menu')}
    await p.keyboard.press('Escape');
   }
   results.push({keys:await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.includes('comparison-v1:')&&!k.endsWith('-ui')).map(k=>[k,localStorage[k].includes('UK-SITE-ONLY')]))});
  });
  await check('wrapping',async()=>{
    const scan=async(code,route,width)=>{
      await p.waitForTimeout(140);
      const data=await p.evaluate(()=>{
        const nav=document.querySelector('#portal-links'),sel='.section-tabs button,.card-heading h2,.chamber-help button,.shortcut-grid button,.report-metric-label,.portal-tools button,.portal-tools summary,.queue-shortcuts button,.portal-setting,.fields-grid label,.account-table th button,.application-table th button,.report-table th button,#portal-links a,.page-heading button,.portal-home';
        const items=[...document.querySelectorAll(sel)].filter(el=>el.offsetWidth&&el.offsetHeight);
        const cut=items.filter(el=>el.scrollHeight-el.clientHeight>3||el.scrollWidth-el.clientWidth>3).map(el=>[el.innerText?.slice(0,45),el.scrollWidth-el.clientWidth,el.scrollHeight-el.clientHeight]);
        return {overflow:document.documentElement.scrollWidth-innerWidth,extraRows:new Set([...nav.children].map(x=>x.offsetTop)).size,cut};
      });
      if(data.overflow>0||data.extraRows>1||data.cut.length)results.push({code,route,width,wrap:data});
    };
    for(const code of ['nl','et','pt','en']){
     for(const route of ['chamber/setup/exporters','chamber/settings/appearance','chamber/reports','exporter/dashboard','exporter/settings']){
      await p.setViewportSize({width:1366,height:804});await go(code,route);await scan(code,route,1366);
      for(const w of [768,390,320]){await p.setViewportSize({width:w,height:820});await scan(code,route,w);if(route==='chamber/reports'&&w===320){
         await L('#report-results').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));await p.waitForTimeout(140);await shot('report-small-'+code);
      }}
      if(route==='exporter/dashboard'){
        await click('.chamber-button');await L('.chamber-help').waitFor();await scan(code,'contact',320);await shot('small-help-'+code);await click('.help-tabs button:nth-child(2)');await scan(code,'guides',320);await p.keyboard.press('Escape');
      }
     }
    }
    results.push({languageChecks:88});
  });
  await check('layouts',async()=>{
   for(const width of [320,768,1024,1161,1440]){
    await p.setViewportSize({width,height:850});await go('en','chamber/setup/exporters');await inspect('chamber-'+width);
   }
   await go('en','exporter/applications/sample-draft-20261117-coo');await inspect('edit');
   await go('en','chamber/applications/sample-0');await inspect('review');
   await go('en','chamber/applications');await L('.queue-shortcuts').first().waitFor();await click('.portal-account');
   await byText('.shortcut-grid button','Dark mode').click();await click('.chamber-button');await L('.contact-info').waitFor();await shot('night');
  });
 }
 await b.close();save();
 }
 server.close();
})().catch(e=>{results.push({fatal:String(e)});save();process.exit(1)});
