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
        const rowAction=page.locator('.chamber-application-table tbody :is(.queue-action,.compact-row-action):visible').filter({hasText:'Review'}).first();
        assert(await rowAction.isVisible(),'Review label should be visible in the queue');
        await rowAction.click();
        await capture('chamber-review','.pack-summary-bar');
        const reviewUrl=page.url();
        const recordId=new URL(reviewUrl).hash.split('/').at(-1);
        await page.goto(base+'chamber/dashboard');
        await page.locator('.chamber-work-item').first().waitFor();
        const {accountId,company}=await page.evaluate(async id=>{
          const key='trade-documents-vue-comparison-v1';
          const state=JSON.parse(localStorage.getItem(key));
          const {ws:workspace,saveWorkspace}=await import('/vue/workspace.js?v=2026-11-24-dashboard-image-r1');
          const record=state.records.find(row=>row.id===id);
          const account=workspace.accounts.find(row=>row.name===record.exporter);
          if(!account)throw Error('A sample exporter account is required');
          const clientId='cloud-check-client';
          workspace.saved.clients.push({id:clientId,accountId:account.id,name:'Sample linked client',autoEUR1:true,autoCOO:false,autoLegalised:true});
          record.clientId=clientId;
          localStorage.setItem(key,JSON.stringify(state));
          saveWorkspace();
          return {accountId:account.id,company:account.name};
        },recordId);
        await page.reload();
        await page.goto(reviewUrl);
        const accountDialog=page.getByRole('dialog',{name:'Exporter details'});
        await page.getByRole('button',{name:'View exporter details',exact:true}).click();
        await accountDialog.waitFor();
        const facts=await accountDialog.locator('dt').allTextContents();
        for(const label of ['Company name','Address','Email address'])assert(facts.includes(label));
        assert(await accountDialog.getByText(company,{exact:true}).isVisible());
        assert.deepEqual(await accountDialog.locator('.pending-exporter-acceptance li').allTextContents(),['EUR1','Legalised Documents']);
        const notePanel=page.locator('.exporter-notes');
        const notes=notePanel.getByRole('textbox',{name:'Internal notes'});
        const editNote=notePanel.getByRole('button',{name:'Edit',exact:true});
        const saveNote=notePanel.getByRole('button',{name:'Save notes',exact:true});
        const cancelNote=notePanel.getByRole('button',{name:'Cancel',exact:true});
        const verifyLocked=async text=>{
          await editNote.waitFor();
          assert.equal(await notes.inputValue(),text);
          assert.equal(await notes.isEditable(),false);
          assert.equal(await saveNote.count(),0);
          assert.equal(await cancelNote.count(),0);
        };
        const beginEditing=async ()=>{
          await editNote.click();
          assert(await notes.isEditable());
          assert(await notes.evaluate(el=>el===document.activeElement));
          assert(await saveNote.isDisabled());
        };
        const initial=await notes.inputValue();
        await verifyLocked(initial);
        await beginEditing();
        await notes.fill('This draft should be discarded.');
        await cancelNote.click();
        await verifyLocked(initial);
        assert(await editNote.evaluate(el=>el===document.activeElement));
        await beginEditing();
        await notes.fill('Sample internal note for the Chamber.');
        await capture('chamber-exporter-edit','dialog[open] .pending-exporter-facts');
        await saveNote.click();
        await verifyLocked('Sample internal note for the Chamber.');
        assert(await editNote.evaluate(el=>el===document.activeElement));
        await accountDialog.locator('h2').click();
        await capture('chamber-exporter-details','dialog[open] .pending-exporter-facts');
        await accountDialog.getByRole('button',{name:'Close dialog'}).click();
        await accountDialog.waitFor({state:'hidden'});
        await page.goto(base+'chamber/applications');
        const queueDetails=page.getByRole('button',{name:'View exporter details for '+company,exact:true}).first();
        await queueDetails.click();
        await verifyLocked('Sample internal note for the Chamber.');
        await beginEditing();
        await notes.fill('Updated from the pending queue.');
        await saveNote.click();
        await verifyLocked('Updated from the pending queue.');
        await accountDialog.getByRole('button',{name:'Close dialog'}).click();
        await accountDialog.waitFor({state:'hidden'});
        await page.goto(base+'chamber/exporters/'+accountId);
        await page.getByRole('button',{name:'Notes',exact:true}).click();
        await verifyLocked('Updated from the pending queue.');
        await capture('chamber-account-notes','.exporter-notes');
        await beginEditing();
        await notes.fill('Updated from Exporters.');
        await saveNote.click();
        await verifyLocked('Updated from Exporters.');
        await beginEditing();
        await notes.fill('Unsaved note should never be saved by Save account.');
        await page.getByRole('button',{name:'Account details',exact:true}).click();
        await page.getByRole('button',{name:'Save account',exact:true}).click();
        await page.getByRole('button',{name:'Notes',exact:true}).click();
        await verifyLocked('Updated from Exporters.');
        await page.reload();
        await page.goto(reviewUrl);
        await page.getByRole('button',{name:'View exporter details',exact:true}).click();
        await verifyLocked('Updated from Exporters.');
        assert(await page.evaluate(()=>!localStorage.getItem('trade-documents-vue-comparison-v1').includes('Updated from Exporters.')));
        await page.goto(base+'exporter/dashboard');
        assert.equal(await page.getByRole('button',{name:/^View exporter details/}).count(),0);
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

