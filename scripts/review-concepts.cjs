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
  if(width>800){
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
  await page.locator('.outline-child[data-step="goods"]').click();await page.waitForTimeout(180);
  check.step=await page.evaluate(()=>({heading:document.querySelector('#editor-step-title').innerText,y:document.querySelector('#editor-step-title').getBoundingClientRect().top,focus:document.activeElement.tagName,scroll:scrollY}));
  await shot('box6');
 }catch(e){check.error=e.message;await shot('error')}
 await page.close();
}
async function design(browser,url,id,width,height,dest,extra){
 const p=await browser.newPage({viewport:{width,height},hasTouch:width<900,locale:'en-GB'});
 p.setDefaultTimeout(6000);
 try{
 await p.goto(url+'exporter/dashboard');await p.locator('.exporter-work-item').first().waitFor();
 if(extra)await p.evaluate(({key,extra})=>{
   if(extra==='goods'){const records=JSON.parse(localStorage.getItem(key));for(const r of records.records.filter(r=>['sample-draft-20261117-coo','sample-draft-20261117-ata'].includes(r.id)))r.editorStep='goods';localStorage.setItem(key,JSON.stringify(records));}
   if(extra==='night'){const data=JSON.parse(localStorage.getItem(key));data.records.find(r=>r.id==='sample-draft-20261117-ata').editorStep='goods';localStorage.setItem(key,JSON.stringify(data));const ui=JSON.parse(localStorage.getItem(key+'-ui'));ui.theme='dark';localStorage.setItem(key+'-ui',JSON.stringify(ui))}
 },{key,extra});
 if(extra)await p.reload();
 await p.goto(url+dest);await p.locator('#main').waitFor();
 await p.evaluate(()=>document.fonts.ready);
 await p.waitForTimeout(400);
 if(width===768){
   const rail=fs.readFileSync(path.join(root,'assets/sidebar-collapse.css'),'utf8').replaceAll('801px','761px').replaceAll('800px','760px');
   await p.addStyleTag({content:rail+'\n#workspace-sidebar .sidebar-heading .brand{display:none!important} #workspace-sidebar .sidebar-collapse-toggle{display:inline-flex!important;margin:0 auto!important} html[data-sidebar-collapsed=true] body #main{margin-inline-start:80px!important}'});
   await p.locator('.sidebar-collapse-toggle').click();
 }
 await p.mouse.move(0,0);
 await p.evaluate(({id,width})=>{
  const table=document.querySelector('.application-table');
  if(table){
    const chamber=table.classList.contains('chamber-application-table');
    const rows=[...table.tBodies[0].rows];
    for(const tr of rows){
      const data=tr.cells;
      if(chamber){
        const priority=tr.querySelector('.priority'),awaiting=tr.innerText.includes('Awaiting payment');
        const status=tr.querySelector('.status-col');
        status.innerHTML='';
        if(priority)status.appendChild(priority);
        if(awaiting)status.insertAdjacentHTML('beforeend','<span class="due">Awaiting payment</span>');
        if(!awaiting)status.insertAdjacentHTML('beforeend','<span class="low" style="display:block">Paid</span>');
        if(width===768){
          const owner=tr.querySelectorAll('.secondary-col')[2]?.innerText;
          if(owner!=='Unassigned')tr.querySelector('.document-col').insertAdjacentHTML('beforeend','<small>'+owner+'</small>');
        }
        const a=tr.querySelector('.reference-col');
        a.insertBefore(a.querySelector('.queue-exporter-details'),a.querySelector('.application-reference-link'));
      }
    }
    if(chamber){
     table.querySelector('th.status-col').innerHTML='Priority / payment';
     table.querySelector('.reference-col span').innerText='Exporter / reference';
     if(width>800){
       table.querySelector('thead th:nth-child(4) span').innerText='Destination';
       table.querySelector('thead th:nth-child(7) span').innerText='Owner';
       const filters=document.createElement('div');filters.className='pin';filters.innerHTML='<span>All pending <b>7</b></span><span>Unassigned <b>6</b></span><span>Priority <b>2</b></span><span>Awaiting payment <b>2</b></span>';
       document.querySelector('.queue-layout').before(filters);
     }
     rows.sort((a,b)=>Number(!!b.querySelector('.priority'))-Number(!!a.querySelector('.priority'))).forEach(r=>table.tBodies[0].append(r));
    }
    if(width===768)for(const r of rows){
      const acts=r.querySelector('.row-actions,.carnet-row-actions');
      if(!acts)continue;
      acts.innerHTML=(chamber?'<button class="text-button">'+r.querySelector('.queue-action')?.innerText+'</button>':'<button class="text-button">'+(r.innerText.includes('Draft')?'Edit':'View')+'</button>')+'<button aria-label="More actions" class="more"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><circle cx="3" cy="8" r="1.3"/><circle cx="8" cy="8" r="1.3"/><circle cx="13" cy="8" r="1.3"/></svg></button>';
    }
  }
  if(id==='claims'){for(const e of document.querySelectorAll('small,span'))if(e.innerText==='1 claims'&&e.childElementCount===0)e.innerText='1 claim';}
  if(id==='form'){
   document.querySelector('.editor-outline').innerHTML='<button class="stepbar">Certificate details <b>Box 6 of 9</b><svg width="16" height="16" fill="none" stroke="currentColor"><path d="M3 6l5 5 5-5"/></svg></button>';
   const row=document.querySelector('.editor-top .button-row');
   row.lastElementChild.innerText='Preview';
   const b=[...document.querySelectorAll('button')].find(e=>e.innerText.trim()==='CSV template');
   if(b){const group=b.parentElement;group.innerHTML='<button>CSV options <svg width="16" height="16" fill="none" stroke="currentColor"><path d="M3 6l5 5 5-5"/></svg></button>';}
   document.querySelector('.stepbar b').textContent='All steps';
  }
  if(id==='home'){
   const panel=document.querySelector('.work-column .card');
   const div=document.createElement('div');div.className='resolve';div.innerHTML='<div><b>4 rejected applications</b><div>Read the Chamber’s reasons before making corrections.</div></div><button>View rejected</button>';
   panel.querySelector('.card-heading').after(div);
   panel.querySelector('small').textContent='Follow up or continue a draft';
   for(const row of panel.querySelectorAll('.exporter-work-item')){
    const action=row.querySelector('.dashboard-draft-action');row.querySelector('.status-stack').replaceWith(action);
   }
  }
 },{id,width});
 await p.addStyleTag({content:`
 #main .application-table .reference-col button.queue-exporter-details{font-weight:650!important;color:var(--text);text-align:left;font-size:13px!important}
 #main .application-table .reference-col button.application-reference-link {font-size:12px!important}
 #main .application-table .status-col{text-align:left!important}
 #main .application-table tbody .status-col .due {display:block;color:#8a3b13;font-weight:600;font-size:12px;line-height:1.5}
 #main .application-table tbody .status-col .low {font-size:13px;color:#45504b}
 .pin{display:flex;gap:12px;padding-bottom:14px;align-items:center}.pin span{display:flex;gap:7px;align-items:center;background:white;border:1px solid #ddd;border-radius:5px;padding:7px 10px;font-size:13px}.pin span:first-child{color:#913400;border-color:#a74100;background:#fff1e8}.pin b{font-variant-numeric:tabular-nums}
 .resolve {display:flex;justify-content:space-between;align-items:center;background:#fff5f2;padding:12px 15px;gap:15px;border-radius:6px;margin:14px 0 2px;color:#792723}
 .resolve div div{color:#583b38;font-size:13px;margin-top:3px}
 #main .exporter-work-item{display:flex!important;align-items:center;justify-content:space-between}
 #main .exporter-work-item .dashboard-draft-action{font-size:14px!important;justify-content:flex-end;text-align:end}
 #main .native-paper .document-paper .carnet-general-list table thead tr th{color:#192619!important}
 @media (min-width:1000px) {
 html body #main .application-table .secondary-col:last-of-type{display:table-cell}
 html body #main .application-table tr>:nth-child(8){display:none!important}
 html body #main .application-table th.reference-col{width:22%!important}
 html body #main .application-table th.status-col{width:14%!important}
 html body #main .application-table th.document-col{width:16%!important}
 html body #main .application-table th.actions-col{width:134px!important}
 html body #main .application-table th:nth-child(5){width:12%!important}
 html body #main .application-table tr>:nth-child(5){white-space:nowrap}
 html body #main .application-table thead th {padding-block:10px!important}
 }
 @media (max-width:900px) {
 html body #main .application-table tr>:is(.secondary-col,.selection){display:none!important}
 html body #main .application-table th.reference-col{width:34%!important}
 html body #main .application-table th.status-col{width:22%!important}
 html body #main .application-table th.actions-col{width:114px!important}
 html body #main .application-table th.document-col{width:auto!important}
 html body #main .application-table .row-actions {display:flex!important;gap:4px;align-items:center!important;flex-wrap:nowrap!important}
 html body #main .application-table .row-actions button{min-width:32px;padding-inline:5px;font-size:13px;}
 html body #main .application-table :is(td,th){padding:10px 6px!important}
 html body #main .application-table .more{background:transparent;border-color:transparent}
 html body #main .claims-table tr>:is(.claim-country,.claim-carnet,.claim-deadline){display:none!important}
 html body #main .claims-table th.claim-ref{width:25%!important}
 html body #main .claims-table th.claim-processing{width:20%!important}
 html body #main .claims-table th.claim-next{width:26%!important}
 html body #main .claims-table th.claim-owner{width:16%!important}
 html body #main .claims-table th.claim-actions{width:13%!important}
 #main .editor-outline .stepbar {width:100%;display:flex;align-items:center;padding-inline:12px;border:1px solid #e6c2ab;color:#853000;background:#fff3eb;font-weight:600;font-size:14px}
 #main .editor-outline .stepbar b{margin-inline-start:auto;font-weight:500;font-size:13px}
 #main .editor-outline{margin:0;padding:0}
 #main .editor-fields .card-heading h2{font-size:18px!important}
 #main .editor-fields textarea{min-height:62px!important;height:64px!important}
 }
 `});
 await p.waitForTimeout(350);
 await p.screenshot({path:path.join(out,'idea-'+id+'.png'),animations:'disabled'});
 proof.push({id,width,rows:await p.evaluate(()=>[...document.querySelectorAll('tbody tr')].filter(r=>r.getBoundingClientRect().bottom<=innerHeight).length),headers:await p.evaluate(()=>[...document.querySelectorAll('main h2,main th')].map(r=>[r.innerText,Math.round(r.getBoundingClientRect().top)]).slice(0,15))});
 }catch(e){proof.push({id,error:e.message})}
 await p.close();
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/vue/#/';
 for(const engine of ['chromium']){
 try{
 const browser=await require('playwright')[engine].launch();
 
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
  for(const data of [['queue',768,1024,'chamber/applications'],['all',768,1024,'exporter/applications'],['claims',768,1024,'chamber/claims'],['home',1366,768,'exporter/dashboard'],['pending',1366,768,'chamber/applications'],['form',390,844,'exporter/applications/sample-draft-20261117-coo','goods'],['night',1366,768,'exporter/applications/sample-draft-20261117-ata','night']])await design(browser,url,...data);
 }
 await browser.close();
 }catch(e){proof.push({engine,error:e.message})}
 }
 fs.writeFileSync(path.join(out,'proof.json'),JSON.stringify(proof,null,2));
 server.close();
})().catch(e=>{console.error(e);process.exit(1)});