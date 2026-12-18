const fs=require('node:fs'),path=require('node:path'),pw=require('playwright'),out=path.resolve('qa-results');
fs.mkdirSync(out,{recursive:true});const log=[],save=()=>fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify(log));
const delay=ms=>new Promise(r=>setTimeout(r,ms)),home='https://cyberlettuce.github.io/trade-documents-preview/';
function scan(){
 const visible=el=>el&&el.getClientRects().length&&el.getBoundingClientRect().width;
 const round=x=>Math.round(x*10)/10;
 function bounds(cell){
  const rects=[],r=cell.getBoundingClientRect(),walk=document.createTreeWalker(cell,NodeFilter.SHOW_TEXT);
  for(let n=walk.nextNode();n;n=walk.nextNode()){
   if(!n.textContent.trim()||n.parentElement.closest('svg,.icon,.visually-hidden,.sr-only,select,option')||!visible(n.parentElement))continue;
   const range=document.createRange();range.selectNodeContents(n);for(const q of range.getClientRects())if(q.width&&q.left>=r.left-10&&q.right<=r.right+10)rects.push(q);
  }
  for(const n of cell.querySelectorAll('svg,input,select'))if(visible(n)&&!n.closest('.column-sort-button,svg svg')&&n.getBoundingClientRect().width>2)rects.push(n.getBoundingClientRect());
  const a=Math.min(...rects.map(x=>x.left)), b=Math.max(...rects.map(x=>x.right));
  if(!isFinite(a))return null;
  const st=getComputedStyle(cell);
  return {x:round(r.x),w:round(r.width),left:round(a-r.left),end:round(r.right-b),mid:round((a+b-r.left-r.right)/2),css:st.textAlign,pad:st.paddingLeft+' '+st.paddingRight,mode:cell.dataset.tableAlign||'',txt:cell.innerText.trim().substring(0,25)}
 }
 const tabs=[];
 for(const t of document.querySelectorAll('main table,dialog[open] table')){
   if(!visible(t)||!t.tHead?.rows.length)continue;
   const headers=[...t.tHead.rows].at(-1),body=[...t.tBodies].flatMap(tb=>[...tb.rows]).filter(r=>r.cells.length===headers.cells.length&&visible(r));
   const cols=[];
   for(const h of headers.cells){
     if(!visible(h))continue;
     const top=bounds(h);if(!top)continue;const i=h.cellIndex,td=body.slice(0,10).map(r=>bounds(r.cells[i])).filter(Boolean);
     const k=top.mode==='center'?'mid':top.mode==='end'?'end':'left';
     cols.push({i,header:top,row:td[0],mode:k,delta:td.length?round(Math.max(...td.map(r=>Math.abs(r[k]-top[k])))):null,worst:td.find(r=>Math.abs(r[k]-top[k])>3)?.txt,geo:td.some(r=>Math.abs(r.x-top.x)>1.1||Math.abs(r.w-top.w)>1.1)});
   }tabs.push({name:t.className,cols,len:body.length});
 }
 const jump=document.querySelector('.results-jump'),label=document.querySelector('.report-metric-label'),metric=jump&&label?round(jump.querySelector('strong').getBoundingClientRect().left-label.getBoundingClientRect().left):null;
 const m=document.querySelector('main'),r=m.getBoundingClientRect(),st=getComputedStyle(m);return {wide:[...document.querySelectorAll('main table,dialog[open] table,.list-options-panel,main>.card,.dialog-actions')].filter(t=>visible(t)&&t.getBoundingClientRect().right>innerWidth+1).map(t=>[t.className,Math.round(t.getBoundingClientRect().right-innerWidth)]),left:Math.round(r.left+parseFloat(st.paddingLeft)),right:Math.round(innerWidth-r.right+parseFloat(st.paddingRight)),tabs,metric,overflow:document.documentElement.scrollWidth-innerWidth,control:[...document.querySelectorAll('main .application-options button')].map(x=>x.textContent.trim()).filter(t=>/Comfortable|Compact|Show details|Hide details|Table options/i.test(t)),compact:document.querySelector('table.application-table')?.classList.contains('compact')}
}
async function qa(browser,id,width,role,theme='light',all=false){
 const mobile=width<500,ctx=await browser.newContext({viewport:{width,height:mobile?844:800},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',locale:'en-GB'}),page=await ctx.newPage();
 page.setDefaultTimeout(8000);
 let name='load';const label=[id,role,width,theme].join('-'),err=e=>log.push({label,name,error:String(e).slice(0,245)});page.on('pageerror',err);
 const first=s=>page.locator(s).first();
 const go=async p=>{await page.evaluate(h=>{location.hash=h},'#/'+role+'/'+p);await delay(190);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await delay(70)};
 const click=async el=>{await el.click();await delay(150)};
 const snap=async(n,photo=false,scroll=false)=>{name=n;await page.mouse.move(1,1);
  let q=first('main table:visible');
  if(scroll&&await q.count())await q.evaluate(t=>window.scrollTo({top:t.getBoundingClientRect().top+scrollY-110,behavior:'instant'}));
  await delay(90);
  const data=await page.evaluate(scan);
  if(n.startsWith('reports')||n==='reports'||n==='overview'){const check=first('table.report-table th:last-child');if(await check.count()&&!(await check.isVisible()))err('Open action hidden')}
  for(const t of data.tabs){for(const c of t.cols){if(c.delta<=3&&!c.geo){delete c.row;c.header={txt:c.header.txt}}}}log.push({label,name,...data});
  if(photo)await page.screenshot({path:path.join(out,label+'-'+n+'.png'),animations:'disabled'});
 };
 try{
  await page.goto(home+'vue/'+id+'.html#/'+role+'/applications',{waitUntil:'domcontentloaded',timeout:25000});
  await first('table.application-table tbody').waitFor();await page.evaluate(()=>document.fonts.ready);await delay(320);
  if(theme==='dark'){await go('settings/appearance');await first('select:has(option[value=dark])').selectOption('dark');await go('applications')}
  const tabs=page.locator('main .application-queue-tabs button'),firstTab=tabs.first();
  const count=await tabs.count();
  const ch=role==='chamber',photos=id==='en'||(id==='nl'&&width===1366&&ch);
  for(let i=0;i<count;i++){
    if(!all&&i!==0&&i!==(ch?2:4))continue;
    await click(tabs.nth(i));await snap('app'+i,photos&&(i===0||i===(ch?2:4)));
  }
  await click(firstTab);
  const options=first('.application-options .list-options-toggle');await click(options);await snap('options',id==='en'&&theme==='light');await click(options);
  if(ch){await click(options);await click(first('button.further'));await snap('advanced',id==='en'&&width===1366);await click(first('.queue-shortcuts button:nth-child(3)'));await snap('unassigned',id==='en'&&width===390);await click(first('.chosen-queue'));if(await first('.chosen-queue').count())throw Error('quick filter did not clear')}
  await page.setViewportSize({width:390,height:844});await delay(170);await snap('phone-applications',id==='en');await go('reports');await first('.results-jump').waitFor();await snap('phone-overview',id==='en');await page.setViewportSize({width,height:850});await delay(180);await snap('overview',id==='en');
  await click(first('.results-jump'));await delay(180);await snap('reports',false,true);
  if(!ch){await go('stored/buyers');await first('.records-table').waitFor();await snap('stored')}
  else{await go('claims');await first('.claims-table').waitFor();await snap('claims');await go('setup/exporters');await first('.account-table').waitFor();await snap('accounts')}
  await go('settings/profile');await snap('settings');await go('dashboard');await snap('dashboard');
 }catch(e){err(e);await page.screenshot({path:path.join(out,'fail-'+label+'.png')}).catch(()=>{})}finally{save();await ctx.close()}
}
(async()=>{const browser=await pw.chromium.launch(),jobs=[["en",1366,"chamber","light",false],["en",1366,"exporter","light",false],["ca",1366,"chamber","light",false],["ca",1366,"exporter","light",false],["et",1366,"chamber","dark",false],["et",1366,"exporter","dark",false],["ie",1366,"chamber","light",false],["ie",1366,"exporter","light",false],["mt",1366,"chamber","dark",false],["mt",1366,"exporter","dark",false],["nl",1366,"chamber","light",false],["nl",1366,"exporter","light",false]];
 const response=await browser.newPage();
 const chooser=await response.goto(home);log.push({label:'chooser',status:chooser.status(),links:await response.locator('a[href]').evaluateAll(els=>els.map(e=>e.getAttribute('href')).slice(0,30))});
 const parts=["vue/applications.js","vue/app.js","vue/list-options.js","vue/portal-words.js","vue/chamber-sort.js","vue/settings.js","vue/reports.js","vue/top-navigation.css"];
 for(const file of parts){const resp=await response.request.get(home+file+'?release=6ab37ff024a4');const match=resp.status()===200&&fs.readFileSync(file).equals(await resp.body());log.push({label:'release',file,match,status:resp.status()});}
 await response.close();save();await Promise.all([1,2,3,4].map(async()=>{while(jobs.length)await qa(browser,...jobs.shift())}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1})
