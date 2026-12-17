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
 try{
  await go('en','chamber/applications');await L('.queue-shortcuts').waitFor();await inspect('chamber');
  await L('.queue-shortcuts button').filter({hasText:'Priority'}).click();assert.equal(await L('.application-table tbody tr').count(),2);await shot('priority');
  await click('.queue-shortcuts button');await click('.portal-account');await shot('my-account');
  await click('.site-change');await shot('language-list');assert.equal(await L('#language-sites a').count(),7);await p.keyboard.press('Escape');
  await click('#portal-links a[href$="/claims"]');await L('.claims-card').waitFor();await shot('claims');
  await go('en','exporter/applications');await L('.application-table').waitFor();await inspect('exporter');
  await click('.list-options-toggle');await shot('options');await click('.list-options-toggle');
  await click('.portal-account');await click('.portal-who button');await L('dialog[open]').waitFor();await p.keyboard.press('Escape');
  await p.setViewportSize({width:390,height:844});await inspect('mobile');await click('.navigation-trigger');await p.waitForTimeout(170);await shot('mobile-nav');assert(!await L('#workspace-tooltip').isVisible());await click('#portal-links a[href$="/reports"]');await L('.section-tabs').first().waitFor();
  await click('.portal-account');await shot('mobile-account');await p.keyboard.press('Escape');
  results.push({engine,interaction:true});
 }catch(e){results.push({engine,interaction:false,error:e.message.slice(0,450)});await shot('issue1')}
 if(engine==='chromium'){
  try{
   for(const width of [320,768,1024,1161,1440]){
     await p.setViewportSize({width,height:850});await go('en','chamber/applications');await inspect('chamber-'+width);
   }
   await go('en','exporter/applications/sample-draft-20261117-coo');await inspect('edit');
   await go('en','chamber/applications/sample-0');await inspect('review');
   await go('en','chamber/applications');await L('.queue-shortcuts').first().waitFor();await click('.portal-account');
   await L('.shortcut-grid button').filter({hasText:'Dark mode'}).first().click();await shot('night');
   for(const code of ['nl','sv','pt','et','da','ar','en']){
    for(const portal of ['chamber','exporter']){
      await go(code,portal+'/applications');await L('.application-table').waitFor();await inspect(code+'-'+portal);
      if(portal==='chamber'){
        await p.setViewportSize({width:1161,height:800});await inspect('compact-'+code);
        await p.setViewportSize({width:390,height:844});await inspect('phone-'+code);
        await p.setViewportSize({width:1440,height:850});
      }
    }
   }
   results.push(await p.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('trade-documents-vue-comparison-v1')).map(k=>[k,JSON.parse(localStorage[k]).theme])));
   await click('.portal-account');await click('.site-change');await click('#language-sites a[href*="nl.html"]');await p.waitForURL('**/nl.html#/exporter/applications');await L('.portal-top').waitFor();
   results.push({switchSite:await p.evaluate(()=>[location.pathname,document.documentElement.dataset.theme])});
   await go('en','exporter/applications');await click('.application-options .primary');await L('dialog[open] input[required]').first().fill('ENGLISH-SITE-ONLY');
   await click('dialog[open] button.primary');await L('.editor-fields').waitFor();await p.waitForTimeout(300);
   await click('.portal-account');await click('.site-change');await click('#language-sites a[href*="nl.html"]');
   await p.waitForURL('**/nl.html#/exporter/applications');await L('.application-table').waitFor();
   assert(!await L('.application-table').getByText('ENGLISH-SITE-ONLY').count());
   const isolation=await p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).filter(k=>k.match(/trade-documents-vue-comparison-v1:[a-z]{2}$/)).map(k=>[k.split(':')[1],localStorage[k].includes('ENGLISH-SITE-ONLY')])));
   results.push({isolation});assert.equal(isolation.en,true);assert.equal(Object.values(isolation).filter(Boolean).length,1);
   await go('en','chamber/applications');
   await click('.portal-account');await L('.shortcut-grid button').filter({hasText:'Light mode'}).first().click();
   await click('.portal-account');await L('.shortcut-grid button').filter({hasText:'Switch to sidebar dock'}).first().click();
   await L('#workspace-sidebar').waitFor();await shot('sidebar');
   await click('.sidebar-collapse-toggle');await shot('sidebar-mini');
   await click('.sidebar-collapse-toggle');await click('.identity');await L('dialog[open] select').nth(1).selectOption('horizontal');await p.keyboard.press('Escape');await L('.portal-top').waitFor();await shot('restored');
   results.push({sidebar:true});
   for (const id of ['dashboard','applications','exporters','reports','claims','setup','settings']){
    await click('#portal-links a[href$="/'+id+'"]');await p.waitForTimeout(240);
    results.push({destination:id,hash:new URL(p.url()).hash});if(['dashboard','reports','exporters','settings'].includes(id))await shot('visit-'+id);
   }
   await go('en','exporter/dashboard');await shot('exporter-home');for(const id of ['applications','stored','reports','help','settings','dashboard']){
    await click('#portal-links a[href$="/'+id+'"]');await p.waitForTimeout(240);
    results.push({destination:id,hash:new URL(p.url()).hash});
   }
 
  }catch(e){results.push({engine,error:e.message.slice(0,390)});await shot('issue2')}
 }
 await b.close();save()
 }
 server.close();
})().catch(e=>{results.push({fatal:String(e)});save();process.exit(1)});
