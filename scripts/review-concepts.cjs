const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {chromium} = require('./cloud-browser.cjs');

const root = path.resolve('_site-check');
const out = path.resolve('qa-results');
const type = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.pdf':'application/pdf','.png':'image/png','.wasm':'application/wasm','.json':'application/json'};
fs.mkdirSync(out,{recursive:true});
const server=http.createServer((req,res)=>{
  const name=new URL(req.url,'http://localhost').pathname;
  const file=path.resolve(root,'.'+name+(name.endsWith('/')?'index.html':''));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':type[path.extname(file)]||'application/octet-stream'});
  fs.createReadStream(file).pipe(res);
});

const key='trade-documents-vue-comparison-v1';
const proof=[];
async function trace(engine, browser, width, url) {
 const page=await browser.newPage({viewport:{width,height:width===390?844:768},hasTouch:width===390,locale:'en-GB'});
 page.setDefaultTimeout(4500);
 const shot=async n=>{if(engine==='chromium')await page.screenshot({path:path.join(out,'trace-'+width+'-'+n+'.png'),animations:'disabled'})};
 const check={engine,width};
 proof.push(check);
 try{
  await page.goto(url+'chamber/applications');
  await page.locator('.chamber-application-table tbody tr').first().waitFor();
  const heading=page.locator('th.document-col');
  await heading.locator('button').click();
  const sorted=()=>page.locator('tbody .application-reference-link').evaluateAll(els=>els.map(e=>e.title));
  check.sort=await heading.getAttribute('aria-sort');
  check.before=await sorted();
  await shot('sort');
  const readStamp=()=>page.evaluate(({id,key})=>JSON.parse(localStorage.getItem(key)).records.find(r=>r.reference===id)?.updatedAt,{id:check.before[0],key});
  check.beforeTime=await readStamp();
  await page.locator('.application-reference-link').first().click();
  await page.locator('.pack-summary-back').click();
  await heading.waitFor();
  check.returned=await heading.getAttribute('aria-sort');
  check.after=await sorted();
  check.afterTime=await readStamp();
  check.focus=await page.evaluate(()=>document.activeElement.tagName);
  await shot('back');
  await page.goto(url+'chamber/applications/sample-0');
  await page.locator('.pack-summary-back').waitFor();
  if(width>800)await page.getByRole('button',{name:'Hide application details'}).click();
  if(width===390)await page.getByRole('button',{name:'Application details',exact:true}).click();
  await page.getByRole('button',{name:'Approve',exact:true}).click();
  await page.waitForTimeout(350);
  check.approval=await page.evaluate(()=>({focused:document.activeElement.id||document.activeElement.innerText.slice(0,45),visible:document.querySelector('#pack-details-panel')?.getClientRects().length,errors:[...document.querySelectorAll('.error,[role="alert"]')].filter(e=>e.getClientRects().length).map(e=>e.innerText.slice(0,150)),status:document.querySelector('.pack-summary-status')?.innerText}));
  await shot('approval');
  if(width>800&&!check.approval.visible){
   await page.getByRole('button',{name:'Show application details'}).click();
   await page.waitForTimeout(180);
   check.revealed=await page.locator('#pack-details-panel').innerText();
   await shot('reveal');
  }
  await page.goto(url+'exporter/applications/sample-draft-20261117-coo');await page.locator('.editor-fields').waitFor();
  const advance=page.locator('.editor-action-bar .primary');
  await advance.click();await page.waitForTimeout(220);
  check.advance=await page.evaluate(()=>({heading:document.querySelector('#editor-step-title').innerText,y:document.querySelector('#editor-step-title').getBoundingClientRect().top,focus:document.activeElement.tagName,scroll:scrollY}));
  await shot('continue');
  if(await page.locator('.mobile-step-picker').isVisible())await page.locator('.mobile-step-picker').click();
  await page.locator('.outline-child[data-step="goods"]').click();await page.waitForTimeout(180);
  check.step=await page.evaluate(()=>({heading:document.querySelector('#editor-step-title').innerText,y:document.querySelector('#editor-step-title').getBoundingClientRect().top,focus:document.activeElement.tagName,scroll:scrollY}));
  await shot('box6');
 }catch(e){check.error=e.message;await shot('error')}
 await page.close();
}
async function verifyPreview(browser,url){
 const p=await browser.newPage({viewport:{width:1366,height:768},locale:'en-GB'});
 p.setDefaultTimeout(4500);
 const errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 const L=s=>p.locator(s);
 const click=async s=>L(s).first().click();
 const check=async (title,action)=>{
  try{await action();proof.push({task:title,passed:true})}
  catch(err){proof.push({task:title,error:err.message});await p.screenshot({path:path.join(out,'failed-'+title+'.png')})}
 };
 await check('queue',async()=>{
  await p.goto(url+'chamber/applications');await L('.queue-shortcuts').waitFor();
  for(const [label,count] of [['Priority',2],['Awaiting payment',2],['Unassigned',6],['All pending',7]]){
   await L('.queue-shortcuts button').filter({hasText:label}).click();
   assert.equal(await L('.application-table tbody tr').count(),count);
  }
  for(const width of [760,768,800,820,1024,1280,1366,1920]){
   await p.setViewportSize({width,height:900});
   for(const dock of [1,2]){
    if(width>760)await click('.sidebar-collapse-toggle');
    await p.waitForTimeout(120);
    proof.push(await p.evaluate(({width,dock})=>({test:'width',width,dock,overflow:document.documentElement.scrollWidth>innerWidth+1,clip:[...document.querySelectorAll('table th,table td,table button')].filter(e=>e.clientWidth&&e.clientWidth+3<e.scrollWidth).map(e=>e.innerText).slice(0,4)}),{width,dock}));
   }
  }
  await p.setViewportSize({width:768,height:1024});
  await click('.compact-actions button[aria-haspopup=menu]');
  await L('.context-menu').getByText('Print',{exact:true}).click();
  await L('dialog[open] .document-preview-component').waitFor();await p.keyboard.press('Escape');
  await p.setViewportSize({width:1366,height:768});
  await p.goto(url+'chamber/applications/sample-3');await L('.pack-summary-bar').waitFor();
  assert.equal(await p.getByRole('button',{name:'Approve',exact:true}).count(),0);
 });
 await check('editor',async()=>{
  await p.goto(url+'exporter/applications/sample-draft-20261117-coo');
  await L('select.paper-field-picker').waitFor();
  const picker=L('.paper-field-picker');const names=await picker.locator('option').allTextContents();
  assert.equal(names.length-1,await L('.paper-space button.certificate-box-target').count());
  const index=names.findIndex(label=>/Marks|[Gg]oods/.test(label));assert(index>0);
  await picker.focus();assert(await picker.evaluate(el=>el===document.activeElement));await picker.selectOption({index});await L('.editor-fields[data-step=goods]').waitFor();
  await p.setViewportSize({width:390,height:844});await click('.csv-toggle');
  assert(await L('.csv-buttons').getByText('CSV template').isVisible());
  await click('.mobile-step-picker');await click('.outline-child[data-step=consignee]');
  await L('.editor-fields[data-step=consignee]').waitFor();
  await p.setViewportSize({width:1366,height:768});
 });
 await check('rejected',async()=>{
  await p.goto(url+'exporter/dashboard');await click('.rejection-followup button');await L('.application-reference-link').first().waitFor();
  assert.equal(await L('.application-reference-link').count(),4);
  await click('.application-reference-link');await L('.rejection-reason').waitFor();
  await p.getByRole('button',{name:'Copy to new application'}).click();
  await L('.editor-fields').waitFor();
 });
 await check('reports',async()=>{
  await p.goto(url+'chamber/reports/overview');await L('.results-jump').waitFor();
  await L('.vue-donut-legend button').filter({hasText:'Approved'}).first().click();
  await click('.results-jump');
  assert.equal(await L('#report-results tbody tr').count(),5);
  assert(await L('#report-results').evaluate(e=>e===document.activeElement));
  await p.setViewportSize({width:390,height:844});
  await p.goto(url+'chamber/reports/users');await click('.performance-summaries summary');
  await click('.performance-summaries details[open] button');
  await L('dialog[open]').waitFor();await p.keyboard.press('Escape');
 });
 await check('announcements',async()=>{
  await p.goto(url+'chamber/setup/content');await L('.content-preview-controls').waitFor();
  await L('.content-preview-controls select').first().selectOption('nl');
  await L('.content-editor input[dir=auto]').first().fill('Voorbeeld');
  await p.getByRole('button',{name:'Preview',exact:true}).first().click();
  await L('.content-grid').getByText('Voorbeeld').first().waitFor();
  await L('.content-preview-controls select').last().selectOption('announcements');
  assert(await L('.content-grid').getByText('Voorbeeld').first().isVisible());
 });
 proof.push({test:'previewErrors',errors});await p.close()
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/vue/#/';
 for(const engine of ['chromium','firefox','webkit']){
 try{
 const browser=await require('playwright')[engine].launch();for(const width of [1366,390])await trace(engine,browser,width,url);
 
 if(engine==='chromium'){
  await verifyPreview(browser,url);
  const p=await browser.newPage({viewport:{width:1280,height:720}});
  await p.goto(url+'chamber/applications');
  await p.locator('.application-table').waitFor();
  for(const lang of ['sv','pt','et','da']){
   await p.goto(url+'chamber/applications');await p.locator('.chamber-application-table').waitFor();await p.evaluate(({key,lang})=>{const ui=JSON.parse(localStorage.getItem(key+'-ui'));ui.language=lang;localStorage.setItem(key+'-ui',JSON.stringify(ui))},{key,lang});
   await p.reload();await p.waitForFunction(lang=>document.documentElement.lang===lang,lang,{timeout:4000}).catch(()=>{});for(const r of ['chamber/applications','exporter/dashboard']){
    await p.goto(url+r);
    await p.reload();await p.locator('#main').waitFor();await p.waitForTimeout(650);
    proof.push(await p.evaluate(({lang,r})=>({lang,r,actual:document.documentElement.lang,width:document.documentElement.scrollWidth,text:document.querySelector('#main').innerText.slice(0,230)}),{lang,r}));
    await p.screenshot({path:path.join(out,'language-'+lang+'-'+r.split('/')[0]+'.png')});
   }
  }
  await p.close();

 }
 await browser.close();
 }catch(e){proof.push({engine,error:e.message})}
 }
 fs.writeFileSync(path.join(out,'proof.json'),JSON.stringify(proof,null,2));
 server.close();
 require('node:child_process').execFileSync(process.execPath,['scripts/portal-audit.cjs'],{stdio:'inherit'});
})().catch(e=>{console.error(e);process.exit(1)});
