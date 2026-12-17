const fs=require('node:fs'),path=require('node:path'),pw=require('playwright'),out=path.resolve('qa-results');
fs.mkdirSync(out,{recursive:true});
const log=[],save=()=>fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify(log));
const base='http://localhost:8780/',mime={'.css':'text/css','.html':'text/html','.js':'text/javascript','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json','.png':'image/png','.pdf':'application/pdf','.jpg':'image/jpeg'};
async function run(browser,id,mobile){
 const ctx=await browser.newContext({viewport:{width:mobile?390:1660,height:mobile?844:930},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',locale:'en-GB'});
 const page=await ctx.newPage();page.setDefaultTimeout(5000);
 await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin+'/'!==base)return route.abort();
   const root=path.resolve('_site-check'),file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:'missing'});
   return route.fulfill({path:file,contentType:mime[path.extname(file)]||'application/octet-stream'});
 });
 let theme='light',role='exporter',w=mobile?390:1660,screen;
 const L=s=>page.locator(s).first(), sleep=ms=>page.waitForTimeout(ms),go=async s=>{screen=s;await page.evaluate(h=>location.hash=h,'#/'+role+'/'+s);await sleep(150)};
 const error=e=>log.push({id,theme,role,w,screen,error:String(e).slice(0,220)});
 page.on('pageerror',error);
 try{
 await page.goto(base+'vue/'+id+'.html#/exporter/dashboard');await L('.portal-top').waitFor({timeout:12000});await page.evaluate(()=>document.fonts.ready);await page.addScriptTag({content:require('axe-core').source});

 const setCompact=on=>page.evaluate(on=>{
   const s=[...document.styleSheets].find(s=>s.href?.includes('top-navigation.css'));
   if(!window.newDensity){
     window.newDensity=[...s.cssRules].slice(-2).map(r=>[r,r.media.mediaText]);
     if(!window.newDensity[0][0].cssText.includes('queue-table-container.table-card')||!window.newDensity[1][0].cssText.includes('column-sort-button'))throw Error('Missing new density rules')
   }
   window.newDensity.forEach(([r,m])=>r.media.mediaText=on?m:'not all')
 },on);
 const measure=()=>page.evaluate(()=>{
   const t=document.querySelector('main .queue-table-container .application-table'),c=t.closest('.queue-table-container'),r=t.tHead.getBoundingClientRect(),b=c.getBoundingClientRect(),tr=t.tBodies[0]?.rows[0]?.getBoundingClientRect();
   const sizes=x=>[x.offsetWidth,x.offsetHeight],headings=[...t.tHead.rows[0].cells].filter(x=>x.offsetWidth>0);
   return {x:b.x,y:b.y,width:b.width,top:r.top-b.top,header:r.height,depth:r.bottom-b.top,
     overflow:Math.max(document.documentElement.scrollWidth-innerWidth,c.scrollWidth-c.clientWidth),row:tr?.height,
     buttons:headings.map(x=>x.querySelector('button')).filter(Boolean).map(sizes),
     clipped:headings.filter(x=>x.scrollWidth>x.clientWidth+1||x.scrollHeight>x.clientHeight+1).map(x=>x.innerText),
     fonts:headings.map(x=>getComputedStyle(x.querySelector('button')||x).fontSize),
     widths:headings.map(x=>x.offsetWidth),bg:getComputedStyle(t.tHead.querySelector('th.reference-col')).backgroundColor}
 });
const inspect=async (target,shot='')=>{
 const check=await page.evaluate(()=>{
 const visible=[...document.querySelectorAll('main .state-label')].filter(b=>b.offsetWidth);
 const bad=[],entries=new Set(),L=rgb=>rgb.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>v/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0);
 let min=100;
 const contrast=(a,b)=>(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
 for(const n of visible){
 const r=n.getBoundingClientRect(),ico=n.querySelector('svg'),s=getComputedStyle(n),txt=n.lastElementChild,cs=getComputedStyle(ico);
 let bg,el=n;
 while(el){const c=getComputedStyle(el).backgroundColor;if(c!=='rgba(0, 0, 0, 0)'){bg=c;break}el=el.parentElement}
 const c=contrast(L(getComputedStyle(txt).color),L(bg||'rgb(255,255,255)'));min=Math.min(min,c);
 const td=n.closest('td'),box=td?.getBoundingClientRect(),issues=[];
 if(!ico.getBoundingClientRect().width||cs.fill!=='none'||cs.stroke==='none'||ico.getAttribute('aria-hidden')!=='true')issues.push('icon');
 if(!txt.textContent.trim()||s.backgroundColor!=='rgba(0, 0, 0, 0)'||s.boxShadow!=='none')issues.push('label');
 if(n.scrollWidth>n.clientWidth+1||txt.scrollWidth>txt.clientWidth+1||box&&(r.left<box.left-1||r.right>box.right+1))issues.push('size');
 if(c<4.5)issues.push('contrast');
 if(issues.length)bad.push([txt.textContent,issues,r.width,box?.width,s.color,bg]);
 entries.add(n.dataset.tone+' '+txt.textContent)
 }
 return {count:visible.length,bad:bad.slice(0,2),min,entries:[...entries],over:document.documentElement.scrollWidth-innerWidth}
 });
 log.push({id,role,theme,w,target,...check});
 if(shot){
 const card=L(shot);if(await card.isVisible()){
 await page.evaluate(()=>window.scrollTo(0,0));await sleep(70);
 const b=await card.boundingBox(),y=Math.max(0,Math.floor(b.y)-2);
 await page.screenshot({fullPage:true,path:path.join(out,[id,role,theme,w,target].join('_')+'.png'),clip:{x:Math.max(0,Math.floor(b.x)-1),y,width:Math.ceil(b.width)+2,height:Math.min(430,b.height+4)}})
 }}
};
for(theme of ['light','dark']){
 for(role of ['chamber','exporter']){
 w=mobile?390:1660;
 await page.setViewportSize({width:w,height:mobile?844:930});
 await go('settings/appearance');await L('select:has(option[value=dark])').selectOption(theme);await sleep(100);
 const featured=['en','nl','et'].includes(id);
 await go('dashboard');await sleep(125);
 await inspect('dashboard',featured&&id==='en'&&mobile?'.dashboard-grid':'');
 await go('applications');await L('main .queue-table-container .application-table').waitFor();
 const tabs=page.locator('.application-queue-tabs button');const tab=tabs.first();await tab.click();await sleep(100);
 const first=role==='chamber'?'payment':'applications';
 for(w of mobile?[390,320]:[1660,1366,1024,768]){
  await page.setViewportSize({width:w,height:mobile?844:930});
  await setCompact(false);await sleep(65);const before=await measure();await setCompact(true);await sleep(90);
  const after=await measure(),delta=before.depth-after.depth;
  const check={id,role,theme,w,before,after,delta,sameSize:JSON.stringify(before.fonts)===JSON.stringify(after.fonts),sameWidths:JSON.stringify(before.widths)===JSON.stringify(after.widths),sameRows:before.row===after.row,sameButtons:JSON.stringify(before.buttons)===JSON.stringify(after.buttons)};
  log.push(check);
  const shots=featured&&[390,1660].includes(w)||w===320&&id==='nl';
  await inspect(first,shots?'.queue-table-container':'');
  if(role==='chamber'&&[390,1660].includes(w)){
   const sort=L('main .application-table th.reference-col button');
   await sort[mobile?'tap':'click']();await sleep(100);
   check.sorted=await L('main .application-table th.reference-col').getAttribute('aria-sort');
  }
  if(w===1660&&id==='en'){
   const all=L('main .application-table thead input[type=checkbox]');
   if(await all.isVisible()){await all.check();check.select=await all.isChecked();await all.uncheck()}
  }
  if(role==='chamber'){
    await tabs.nth(2).click();await sleep(85);await inspect('approved',shots?'.queue-table-container':'');
    if([320,390,1660].includes(w)&&featured){
     for(const t of (id==='nl'?[1,3,4]:[1,3])){await tabs.nth(t).click();await sleep(90);await inspect('tab'+t,(id==='nl'&&t===3||id==='et'&&t===1)?'.queue-table-container':'')}
    }
    await tab.click();await sleep(70)
  }
 }
 if(featured){
  w=mobile?390:1366;await page.setViewportSize({width:w,height:mobile?844:930});
  await go('reports');await sleep(210);
  await inspect('reports',id==='en'||id==='et'?'.overview-grid':'');
  await go('applications');await sleep(140);await tab.click();await sleep(100);
  const btn=L('main .application-table tbody tr:first-child .actions-col button:visible');
  if(await btn.isVisible()){
    await btn.click();await sleep(360);await inspect('detail');
  }
 }
 save()
 }
}
 }catch(e){error(e)}finally{await ctx.close();save()}
}
(async()=>{const browser=await pw.chromium.launch();const jobs=['en','et','nl','ca','mt','ie','et-en','pt'].flatMap(id=>[false,true].map(m=>[id,m]));await Promise.all([1,2,3,4].map(async()=>{while(jobs.length)await run(browser,...jobs.shift())}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1})

