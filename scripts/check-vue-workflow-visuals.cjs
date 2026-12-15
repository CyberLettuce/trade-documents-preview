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

(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const base='http://127.0.0.1:'+server.address().port+'/vue/#/';
  const browser=await chromium.launch();
  const checks=[];
  const failures=[];
  try{
    for(const [size,viewport] of [['desktop',{width:1440,height:900}],['mobile',{width:390,height:844}]]){
      const page=await browser.newPage({viewport,locale:'en-GB',isMobile:size==='mobile',hasTouch:size==='mobile'});
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      const capture=async (name,selector)=>{
        await page.locator(selector).first().waitFor();
        await page.evaluate(()=>document.fonts.ready);
        if(name!=='exporter-next-step')await page.evaluate(()=>window.scrollTo(0,0));
        await page.mouse.move(0,0);
        const report=await page.evaluate(()=>{
          const clipped=[...document.querySelectorAll('.dashboard-draft-action,.queue-action,.application-reference-link')].filter(e=>e.getClientRects().length&&e.scrollWidth>e.clientWidth+2).map(e=>[e.innerText,e.clientWidth,e.scrollWidth]);
          const splitStatus=[...document.querySelectorAll('.application-table .status-col .badge')].filter(el=>el.getClientRects().length&&['Pending','Draft','Submitted','Approved','Rejected','Completed'].includes(el.textContent.trim())&&el.offsetHeight>parseFloat(getComputedStyle(el).lineHeight)+12).map(el=>el.textContent.trim());
          return {width:innerWidth,document:document.documentElement.scrollWidth,font:getComputedStyle(document.body).fontFamily,clipped,splitStatus};
        });
        await page.screenshot({path:path.join(out,size+'-'+name+'.png'),fullPage:name.endsWith('dashboard')});
        assert(report.document<=report.width+2,'Horizontal overflow on '+name+' '+JSON.stringify(report));
        assert.deepEqual(report.clipped,[],'Clipped action or reference on '+name);
        assert.deepEqual(report.splitStatus,[],'Status labels broke inside a word on '+name);
        assert.match(report.font,/DM Sans/i);
        checks.push({size,name,...report});
        console.log('PASS',size,name,JSON.stringify(report));
      };
      try{
        await page.goto(base+'chamber/dashboard');
        await capture('chamber-dashboard','.chamber-work-item');
        assert.equal(await page.getByLabel('Dashboard order').inputValue(),'tasks');
        assert(await page.evaluate(()=>document.querySelector('.dashboard-grid').compareDocumentPosition(document.querySelector('.metrics')) & Node.DOCUMENT_POSITION_FOLLOWING));
        const chamberAction=page.locator('.chamber-work-item').getByRole('button',{name:/^(Review|View) application /}).first();
        assert.match((await chamberAction.innerText()).trim(),/^(Review|View)$/);
        await page.getByRole('button',{name:/^View all pending|^View pending queue/}).click();
        await capture('chamber-queue','.chamber-application-table tbody tr');
        const rowAction=page.locator('.chamber-application-table tbody .queue-action').filter({hasText:'Review'}).first();
        assert(await rowAction.isVisible(),'Review label should be visible in the queue');
        await rowAction.click();
        await capture('chamber-review','.pack-summary-bar');

        await page.goto(base+'exporter/dashboard');
        await capture('exporter-dashboard','.exporter-work-item');
        const next=page.locator('.exporter-work-item').filter({hasText:'SAMPLE-COO-2026'}).locator('.dashboard-draft-action');
        assert.match(await next.innerText(),/Review your application/);
        await next.click();
        await page.waitForSelector('.editor-fields[data-step="review"]');
        await page.goto(base+'exporter/applications');
        await capture('exporter-applications','.application-table tbody tr');

        await page.goto(base+'exporter/dashboard');
        await page.locator('.exporter-work-item').first().waitFor();
        await page.evaluate(()=>{
          const key='trade-documents-vue-comparison-v1';
          const state=JSON.parse(localStorage.getItem(key));
          const record=state.records.find(record=>record.id==='sample-draft-20261117-coo');
          record.evidence='post';
          record.evidenceWetStamp='';
          record.editorStep='setup';
          localStorage.setItem(key,JSON.stringify(state));
        });
        await page.reload();
        assert.match(await next.innerText(),/Complete Supporting Evidence/);
        await next.click();
        await page.waitForSelector('.editor-fields[data-step="evidence"]');
        await page.waitForFunction(()=>{
          const heading=document.getElementById('editor-step-title');
          const box=heading?.getBoundingClientRect();
          return heading===document.activeElement&&box.top>=0&&box.bottom<innerHeight-100;
        });
        await capture('exporter-next-step','.editor-fields[data-step="evidence"]');
        assert.deepEqual(errors,[]);
      }catch(error){
        failures.push({size,message:error.message});
        console.error(size,error.message);
        await page.screenshot({path:path.join(out,size+'-failure.png')});
      }finally{
        await page.close();
      }
    }
  }finally{
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
    fs.writeFileSync(path.join(out,'checks.json'),JSON.stringify({checks,failures},null,2));
  }
  assert.deepEqual(failures,[]);
})().catch(error=>{console.error(error);process.exitCode=1;});
