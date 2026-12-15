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

const axe=fs.readFileSync(require.resolve('axe-core/axe.min.js'),'utf8');
const screens=[
 ['01-home','exporter/dashboard'],['02-applications','exporter/applications'],
 ['03-setup','coo','setup'],['04-goods','coo','goods'],['05-evidence','coo','evidence'],['06-review','coo','review'],['07-payment','coo','payment'],
 ['08-list','ata','goods'],['09-security','ata','security'],['10-data','exporter/stored/buyers'],['11-reports','exporter/reports'],['12-help','exporter/help'],['13-settings','exporter/settings'],
 ['14-work','chamber/dashboard'],['15-queue','chamber/applications'],['16-pack','chamber/applications/sample-0'],['17-notes','chamber/applications/sample-0'],['18-exporters','chamber/exporters'],['19-claims','chamber/claims'],['20-reports','chamber/reports/overview'],['21-people','chamber/reports/users'],['22-setup','chamber/setup/signatures'],['23-content','chamber/setup/content'],['24-settings','chamber/settings'],
 ['25-arab','arab','foreignEvidence'],['26-eur','eur','goods'],['27-med','eurmed','cumulation'],['28-invoice','invoice','invoice'],['29-import','iic','iic'],['30-upload','upload','evidence']];
const key='trade-documents-vue-comparison-v1';
async function wait(page){
 await page.locator('#main').waitFor();
 await page.evaluate(async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))});
}
function stats(){
 const inView=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 const dims=e=>{const {x,y,width,height}=e.getBoundingClientRect();return [x,y,width,height].map(Math.round)};
 const describe=e=>[e.tagName,String(e.className).slice(0,45),(e.getAttribute('aria-label')||e.innerText||'').trim().slice(0,45),...dims(e)];
 const els=[...document.querySelectorAll('main *')].filter(inView);
 const clipped=els.filter(e=>e.matches('button,a,th,td,label,.badge,summary,h1,h2,h3')&&e.scrollWidth>e.clientWidth+3&&e.clientWidth>0).map(describe);
 const outside=els.filter(e=>e.matches('button,input,select,table,textarea,.card')&&(e.getBoundingClientRect().right>innerWidth+4||e.getBoundingClientRect().left<-4)).map(describe);
 const small=els.filter(e=>e.matches('button,a[href],input,select,summary')&&Math.min(...dims(e).slice(2))<24).map(describe);
 const table=els.filter(e=>e.matches('table')).map(e=>({box:dims(e),first:e.querySelector('tbody tr')&&dims(e.querySelector('tbody tr')),visible:[...e.querySelectorAll('tbody tr')].filter(r=>inView(r)&&r.getBoundingClientRect().bottom<=innerHeight).length}));
 const headers=els.filter(e=>e.matches('h1,h2,h3')).slice(0,9).map(describe);
 const first=els.filter(e=>e.matches('input:not([type=hidden]),select,textarea')).slice(0,4).map(describe);
 return {width:innerWidth,height:innerHeight,scroll:document.documentElement.scrollWidth,docHeight:document.documentElement.scrollHeight,title:document.title,language:document.documentElement.lang,dir:document.documentElement.dir,theme:document.documentElement.dataset.theme,clipped:clipped.slice(0,10),outside:outside.slice(0,8),small:small.slice(0,6),table,headers,first,text:document.querySelector('main').innerText.slice(0,180)};
}
async function scan(page){
 return page.evaluate(async()=>{
  const results=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']},resultTypes:['violations']});
  return results.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,count:v.nodes.length,examples:v.nodes.slice(0,4).map(n=>[n.target,n.failureSummary,n.html.slice(0,180)])}));
 });
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const url='http://127.0.0.1:'+server.address().port+'/vue/#/';
 const browser=await chromium.launch();
 const checks=[],failures=[];
 const variants=[
  ['desktop',1366,768,'en','light'],['mobile',390,844,'en','light'],['narrow',320,640,'en','light'],
  ['tablet',768,1024,'en','light'],['night',1366,768,'en','dark'],['arabic',390,844,'ar','light'],['dutch',1280,720,'nl','light']];
 const main=[1,2,3,4,6,8,14,15,16,17,18,19,20,24];
 const task=async ([mode,width,height,language,theme])=>{
   const page=await browser.newPage({viewport:{width,height},locale:'en-GB',hasTouch:width<900,isMobile:width<900});
   page.setDefaultTimeout(5500);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto(url+'exporter/dashboard');await wait(page);
   if(mode==='desktop'){
    const resources=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>({name:r.name.split('/').at(-1),size:r.decodedBodySize})));
    fs.writeFileSync(path.join(out,'startup.json'),JSON.stringify(resources,null,2));
   }
   await page.evaluate(({key,theme,language})=>{
    const ui=JSON.parse(localStorage.getItem(key+'-ui'));
    localStorage.setItem(key+'-ui',JSON.stringify({...ui,theme,language}));
   },{key,theme,language});
   await page.reload();await wait(page);
   for(const [name,route,step] of screens){
    const n=Number(name.slice(0,2));
    if(!['desktop','mobile','narrow'].includes(mode)&&!main.includes(n))continue;
    try{
     if(step){
      await page.goto(url+'exporter/dashboard');await page.locator('.exporter-work-item').first().waitFor();
      const id='sample-draft-20261117-'+route;
      await page.evaluate(({id,key,step})=>{
       const state=JSON.parse(localStorage.getItem(key));const row=state.records.find(r=>r.id===id);row.editorStep=step;localStorage.setItem(key,JSON.stringify(state));
      },{id,key,step});
      await page.reload();await wait(page);await page.goto(url+'exporter/applications/'+id);
      await page.locator('.editor-fields[data-step="'+step+'"]').waitFor();
     }else await page.goto(url+route);
     await wait(page);
     if(n===17){await page.locator('.pack-summary-bar button[aria-haspopup=dialog]').first().click();await page.locator('.exporter-notes').waitFor();}
     await page.evaluate(()=>window.scrollTo(0,0));
     await page.waitForTimeout(language==='en'?120:400);
     const data=await page.evaluate(stats);
     const item={name,mode,route,step,...data,errors:errors.splice(0)};
     const shot=['desktop','mobile'].includes(mode)||[1,2,3,4,6,8,14,15,16,17,18,19,20,24].includes(n)||data.scroll>width+1;
     if(shot){
      item.image=mode+'-'+name+'.png';
      await page.screenshot({path:path.join(out,item.image),animations:'disabled'});
     }
     if(step&&width<=390&&[3,4,8,9,7].includes(n)){
       await page.locator('.editor-fields').evaluate(e=>e.scrollIntoView({block:'start'}));
       await page.screenshot({path:path.join(out,mode+'-form-'+name+'.png'),animations:'disabled'});
     }
     if(['desktop','mobile','night'].includes(mode)){
       if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({content:axe});
       item.issues=await scan(page);
     }
     checks.push(item);
     console.log(mode,name,data.scroll,item.issues?.map(x=>x.id));
     if(n===17)await page.keyboard.press('Escape');
    }catch(e){failures.push({mode,name,issue:e.message,errors:errors.splice(0)});console.log(mode,name,String(e));await page.keyboard.press('Escape');}
   }
   await page.close();
 };
 try{
   for(let i=0;i<variants.length;i+=2)await Promise.all(variants.slice(i,i+2).map(task));
 }finally{
   fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify({checks,failures},null,2));
   await browser.close();server.close();
 }
})().catch(e=>{console.error(e);process.exit(1)});