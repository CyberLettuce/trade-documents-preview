const {chromium}=require('playwright'),fs=require('fs'),path=require('path'),http=require('http'),assert=require('assert/strict');
const root=path.resolve('_site-check'),out=path.resolve('qa-results');fs.mkdirSync(path.join(out,'screenshots'),{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.woff2':'font/woff2','.pdf':'application/pdf','.png':'image/png','.webp':'image/webp','.wasm':'application/wasm'};
const server=http.createServer((req,res)=>{let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'');if(!name||name.endsWith('/'))name+='index.html';const file=path.resolve(root,name);if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});fs.createReadStream(file).pipe(res)});
const results=[],axe=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8');let browser;
async function ready(page){await page.waitForFunction(()=>document.querySelector('main')?.innerText.length>200);await page.evaluate(()=>document.fonts.ready)}
async function openSetup(page,portal){
  await page.goto('http://127.0.0.1:5204/vue/'+portal+'.html#/exporter/applications/sample-draft-20261117-ata');
  await page.locator('.vue-document-chooser').waitFor();
  await page.evaluate(()=>document.fonts.ready);
}
async function capture(page,name,locator){const file=path.join(out,'screenshots',name+'.png');await (locator||page).screenshot({path:file});return file}
async function scan(page,selector){await page.addScriptTag({content:axe});const issues=await page.evaluate(async selector=>(await axe.run(document.querySelector(selector),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa','wcag22aa']}})).violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))})),selector);assert.deepEqual(issues,[])}
async function bounds(page){
  const data=await page.evaluate(()=>{
    const tiles=[...document.querySelectorAll('.vue-document-select')];
    return {
      overflow:document.documentElement.scrollWidth>innerWidth+1,
      clipped:tiles.filter(tile=>{
        const text=tile.querySelector('.document-choice-copy');
        const art=tile.querySelector('.document-choice-thumbnail,.document-choice-upload').getBoundingClientRect();
        const check=tile.querySelector('.document-choice-marker')?.getBoundingClientRect();
        const box=tile.getBoundingClientRect();
        return text.scrollWidth>text.clientWidth+1 || text.getBoundingClientRect().bottom>box.bottom ||
          !!check!==(tile.getAttribute('aria-pressed')==='true') ||
          (check && (check.left<art.right || check.right>box.right || check.top<box.top));
      }).map(t=>t.dataset.document)
    };
  });
  assert.deepEqual(data,{overflow:false,clipped:[]});
}
(async()=>{await new Promise(r=>server.listen(5204,'127.0.0.1',r));browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE});
 const context=await browser.newContext({viewport:{width:1906,height:1000}}),page=await context.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12000);
 try{
  await openSetup(page,'en');
  assert.equal(await page.locator('.editor-preview,button:has(.preview-wide-label)').count(),0,'Setup uses the full form width');assert.equal(await page.locator('.vue-document-select').count(),8);assert.equal(await page.locator('.document-choice-thumbnail').count(),7);assert.equal(await page.locator('.document-choice-upload').count(),1);await bounds(page);await scan(page,'.vue-document-chooser');await capture(page,'vue-setup');await capture(page,'vue-document-cards',page.locator('.document-choices'));await capture(page,'vue-first-card',page.locator('.vue-document-card').first());
  await page.waitForFunction(()=>{
    const illustrations=[...document.querySelectorAll('.vue-document-card .document-choice-thumbnail use')];
    return illustrations.length===7 && illustrations.every(icon=>icon.getBBox().width>0);
  });
  const chooser=page.locator('.vue-document-chooser');
  const groups=()=>chooser.locator('.document-choice-group').evaluateAll(gs=>
    gs.map(g=>[...g.querySelectorAll('strong')].map(label=>label.innerText)));
  const destination=page.locator('.editor-setup-basics select').first();
  const order=['UK C of O','EUR1','ATA Carnet','Arab C of O','EUR-MED','International Import Certificate','Commercial Invoice','Upload a Document'];
  await destination.selectOption('');
  assert.equal(await chooser.locator('button:disabled').count(),7);
  assert.deepEqual(await groups(),[order]);
  await destination.selectOption('Morocco');
  assert.equal(await chooser.locator('button:disabled').count(),0);
  assert.deepEqual(await groups(),[order]);
  await destination.selectOption('Germany');
  assert.deepEqual(await groups(),[[order[0],order[2],...order.slice(5)],[order[1],order[3],order[4]]]);
  assert.equal(await chooser.locator('button:disabled').count(),3);
  assert.equal(await chooser.locator('.document-choice-eye').count(),0);
  await chooser.getByRole('button',{name:'UK C of O'}).focus();
  await page.keyboard.press('Tab');
  const carnet=chooser.getByRole('button',{name:'ATA Carnet'});
  assert(await carnet.evaluate(e=>e===document.activeElement));
  assert.equal(await page.locator('#workspace-tooltip').innerText(),'For temporary export of goods');
  await page.keyboard.press('Escape');
  await chooser.getByRole('button',{name:'Upload a Document'}).click();
  const selected=()=>chooser.locator('[aria-pressed=true]').evaluateAll(es=>es.map(e=>e.dataset.document));
  assert.deepEqual(await selected(),['ATA Carnet','Uploaded document']);
  await page.reload();await chooser.waitFor();
  assert.deepEqual(await selected(),['ATA Carnet','Uploaded document']);
  results.push({name:'order-selection-help-keyboard-persistence',pass:true});
  for(const portal of ['en','ca','ie','mt','nl','et','et-en']){
    await openSetup(page,portal);
    if(portal==='et'||portal==='nl')await page.locator('.document-choice-group h4').first().filter({hasText:portal==='et'?'Saksamaa':'Duitsland'}).waitFor();
    for(const theme of ['light','dark']){
      await page.evaluate(t=>document.documentElement.dataset.theme=t,theme);
      for(const width of [1536,768,390,320]){
        await page.setViewportSize({width,height:width<768?1400:900});await bounds(page);
        if(width===1536||width===390)await scan(page,'.vue-document-chooser');
        if(portal==='en')await capture(page,'vue-cards-'+theme+'-'+width,chooser);
        results.push({name:portal+'-'+theme+'-'+width,pass:true});
      }
    }
  }
  assert.deepEqual(errors,[]);
 }catch(e){results.push({name:'document-selection',pass:false,error:e.stack,body:(await page.locator('body').innerText()).slice(0,12000),errors});await capture(page,'failed').catch(()=>{});console.log('FAIL',e.message)}finally{await context.close();await browser.close();server.close()}
 fs.writeFileSync(path.join(out,'document-chooser-results.json'),JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));process.exitCode=results.some(r=>!r.pass)?1:0;
})().catch(e=>{console.error(e);process.exit(1)});
