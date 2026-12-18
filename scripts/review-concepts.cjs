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
 return {tabs,metric,overflow:document.documentElement.scrollWidth-innerWidth,control:[...document.querySelectorAll('main .application-options button')].map(x=>x.textContent.trim()).filter(t=>/Comfortable|Compact|Show details|Hide details|Table options/i.test(t)),compact:document.querySelector('table.application-table')?.classList.contains('compact')}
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
  const data=await page.evaluate(scan);log.push({label,name,...data});
  if(photo)await page.screenshot({path:path.join(out,label+'-'+n+'.png'),animations:'disabled'});
 };
 try{
  await page.route(home+'**',async route=>{
    let p=new URL(route.request().url()).pathname.slice(new URL(home).pathname.length)||'index.html';if(p.endsWith('/'))p+='index.html';
    const file=path.resolve('_site-check',p);if(!file.startsWith(path.resolve('_site-check')+path.sep)||!fs.existsSync(file))return route.fulfill({status:404,body:'missing'});
    return route.fulfill({path:file});
  });
  await page.goto(home+'vue/'+id+'.html#/'+role+'/applications',{waitUntil:'domcontentloaded',timeout:25000});
  await first('table.application-table tbody').waitFor();await page.evaluate(()=>document.fonts.ready);await delay(320);
  if(theme==='dark'){await go('settings/appearance');await first('select:has(option[value=dark])').selectOption('dark');await go('applications')}
  const tabs=page.locator('main .application-queue-tabs button'),firstTab=tabs.first();
  const count=await tabs.count();
  const ch=role==='chamber',photos=id==='en'||(width===1366&&ch);
  for(let i=0;i<count;i++){
    if(!all&&i!==0&&i!==(ch?2:4))continue;
    await click(tabs.nth(i));await snap('app'+i,photos&&(i===0||i===(ch?2:4)));
  }
  await click(firstTab);
  const options=first('.application-options .list-options-toggle');await click(options);await snap('options',id==='en'&&theme==='light');await click(options);
  
  const routes=['reports',...(all?(ch?['reports/bcc','reports/invoice','reports/single','reports/aviva','reports/audit','reports/users','claims','setup/exporters','setup/staff','setup/payments','setup/deliveries','setup/pricing','setup/workflows','settings/archive','settings/activity']:['stored/buyers','stored/exporters','stored/consignees','stored/manufacturers','stored/declarations','stored/signatories','stored/clients','settings/users','settings/signatories','reports/applications']):ch?['claims','setup/exporters']:['stored/buyers'])];
  for(const route of routes){
   name=route;await go(route);
   if(route==='reports'){await first('.results-jump').waitFor();await snap('overview',photos);await click(first('.results-jump'));await delay(200)}
   const n=route.replaceAll('/','-');await snap(n,photos&&(route==='reports'||all&&['claims','setup/exporters','reports/users','stored/buyers','setup/staff','reports/invoice','stored/signatories'].includes(route)),true);
   if(route==='reports/users'){const choices=page.locator('#report-results .section-tabs button');for(let i=1;i<await choices.count();i++){await click(choices.nth(i));await snap('users'+i,false,true)}}
  }
 }catch(e){err(e);await page.screenshot({path:path.join(out,'fail-'+label+'.png')}).catch(()=>{})}finally{save();await ctx.close()}
}
(async()=>{const browser=await pw.chromium.launch(),jobs=[["en",1366,"chamber","light",true],["en",1366,"exporter","light",true],["en",390,"chamber","light",true],["en",390,"exporter","light",true]];await Promise.all([1,2,3,4].map(async()=>{while(jobs.length)await qa(browser,...jobs.shift())}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1})
