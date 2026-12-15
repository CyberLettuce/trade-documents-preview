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
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/vue/#/';
 for(const engine of ['chromium','firefox','webkit']){
 try{
 const browser=await require('playwright')[engine].launch();for(const width of [1366,390])await trace(engine,browser,width,url);
 
 if(engine==='chromium'){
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
