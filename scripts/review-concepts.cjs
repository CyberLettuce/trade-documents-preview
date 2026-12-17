const fs=require('node:fs'),path=require('node:path'),pw=require('playwright'),out=path.resolve('qa-results');
fs.mkdirSync(out,{recursive:true});
const log=[],save=()=>fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify(log));
const home='https://cyberlettuce.github.io/trade-documents-preview/',countries=['en','ca','ie','mt','et','et-en','nl'];
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function load(page,id){
 const url=home+'vue/'+id+'.html#/chamber/dashboard';
 let last;
 for(let i=0;i<3;i++){
  try{
   const res=await page.goto(url,{waitUntil:'domcontentloaded',timeout:24000});
   if(!res.ok())throw Error(res.status()+' on '+url);
   await page.locator('main .metrics button').first().waitFor({timeout:10000});
   await page.evaluate(()=>document.fonts.ready);
   return;
  }catch(err){last=err;await delay(1100)}
 }
 throw last
}
function examine(){
 const Q=q=>document.querySelector(q),R=x=>x.getBoundingClientRect(),S=x=>getComputedStyle(x),vis=x=>!!x&&R(x).width>0&&R(x).height>0,all=q=>[...document.querySelectorAll(q)].filter(vis);
 const issues=[],rect=x=>[R(x).x,R(x).y,R(x).width,R(x).height].map(Math.round);
 function flag(kind,x,note=''){if(issues.length<18)issues.push([kind,x?.innerText?.replaceAll('\n',' ').slice(0,56),note])}
 const L=c=>c.match(/[\d.]+/g).slice(0,3).map(v=>Number(v)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)).reduce((s,v,i)=>s+[.2126,.7152,.0722][i]*v,0);
 function contrast(e){
  let bg=null,parent=e;while(parent){const b=S(parent).backgroundColor;if(b!=='rgba(0, 0, 0, 0)'&&b!=='transparent'){bg=b;break}parent=parent.parentElement}
  const a=L(S(e).color),b=L(bg||'rgb(255,255,255)');return +((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2)
 }
 const box=(n,p)=>{const a=R(n),b=R(p);return a.x>=b.x-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1};
 function collisions(nodes,type){
  for(let i=0;i<nodes.length;i++)for(const b of nodes.slice(i+1)){
   const a=nodes[i],v=R(a),w=R(b);if(a.contains(b)||b.contains(a))continue;
   if(Math.min(v.right,w.right)-Math.max(v.left,w.left)>2&&Math.min(v.bottom,w.bottom)-Math.max(v.top,w.top)>2)flag(type,a,(b.innerText||b.className).slice(0,30))
  }
 }
 const overflow=document.documentElement.scrollWidth-innerWidth;
 if(overflow>1)flag('page overflow',null,overflow);
 const top=Q('.portal-top'),headBtns=all('.portal-top button,.portal-top a').filter(x=>!x.closest('[hidden],.popover,[role=menu],details:not([open])'));
 collisions(headBtns,'header controls overlap');
 const bars=all('.portal-tools-divider').map(rect);
 if(bars.length!==2||bars.some(r=>r[2]!==1||r[3]!==26||r[1]!==bars[0][1]))flag('divider',null,bars);
 const t=Q('.application-table'),m=Q('main .metrics'),a=Q('.chamber-dashboard .attention')?.closest('section');
 let totals=[],headerHeight=0,headings=[],minStatus=100,minText=100;
 if(m){
  if(document.querySelectorAll('main .metrics').length!==1||R(m).top<R(top).bottom-1||R(m).bottom>R(Q('.dashboard-grid')).top+1)flag('totals placement',m);
  const buttons=all('main .metrics button');collisions(buttons,'totals overlap');
  for(const b of buttons){
   const label=b.querySelector('span'),v=b.querySelector('strong');
   totals.push([label.innerText.trim(),v.innerText.trim()]);
   if(!vis(label)||!vis(v)||!box(label,b)||!box(v,b)||!vis(v.querySelector('svg'))||!/^\d+$/.test(v.innerText.trim()))flag('total',b)
  }
  if(totals.length!==4)flag('missing total',m);
 }
 if(t){
  headerHeight=R(t.tHead).height;
  const ths=all('.application-table thead th');
  headings=ths.map(x=>x.innerText.trim());collisions(ths,'overlapping headings');
  const r=t.tBodies[0]?.rows[0];if(r&&R(t.tHead).bottom>R(r).top+1)flag('heading overlaps data',t.tHead);
  if(t.scrollWidth>t.clientWidth+2)flag('table overflow',t,t.scrollWidth-t.clientWidth);
 }
 for(const x of all('.portal-top button,.portal-top a,.portal-top b,.portal-country,.metrics button,.metrics span,.metrics strong,.application-table thead th,.column-sort-button,.attention,.state-label span')){
   if(x.clientWidth>0&&(x.scrollWidth>x.clientWidth+2||x.scrollHeight>x.clientHeight+2))flag('clipped control',x,[x.scrollWidth,x.clientWidth,x.scrollHeight,x.clientHeight]);
   if(x.innerText?.trim()&&x.innerText.trim().length>1){
    const score=contrast(x);
    minText=Math.min(score,minText);if(score<4.5)flag('text contrast',x,score)
   }
 }
 const labels=all('main .state-label'),states=new Set();
 for(const lab of labels){
  const txt=lab.lastElementChild,score=contrast(txt),ic=lab.querySelector('svg');
  minStatus=Math.min(minStatus,score);states.add(lab.dataset.tone+' '+txt.textContent.trim());
  if(!vis(ic)||!ic.querySelector('path[d]')||S(ic).stroke==='none'||S(ic).fill!=='none'||!txt.innerText.trim())flag('status',lab);
  if(lab.closest('td')&&!box(lab,lab.closest('td')))flag('status overflow',lab);
  if(vis(ic)&&R(ic).right>R(txt).left+1)flag('icon overlap',lab);
 }
 if(t&&!labels.length)flag('empty statuses',t);
 for(const row of all('.chamber-work-item,.recent-row,.attention'))collisions([...row.querySelectorAll('.badge,.reference,.queue-action,.icon-button,:scope>strong,:scope>span:not(.icon)')].filter(vis),'row overlap');
 return {totals,states:[...states],n:labels.length,minText,minStatus,overflow,bars,issues,headerHeight,headings,site:location.host,nav:rect(top),lang:document.documentElement.lang,themeValue:document.documentElement.dataset.theme,attention:a?{size:rect(a),items:all('.attention').map(b=>b.innerText)}:null}
}

async function edge(browser,mobile,role){
 const ctx=await browser.newContext({viewport:{width:mobile?390:1366,height:mobile?760:705},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',locale:'en-GB'});
 const page=await ctx.newPage();page.setDefaultTimeout(12000);
 const error=e=>log.push({type:'edge',mobile,role,error:String(e).slice(0,250)});page.on('pageerror',error);
 const css=fs.readFileSync(path.resolve('_site-check/vue/top-navigation.css'),'utf8');
 await page.route('**/vue/top-navigation.css*',route=>route.fulfill({body:css,contentType:'text/css'}));
 const go=async p=>{await page.evaluate(h=>location.hash='#/'+h,role+'/'+p);await delay(190)};
 try{
 await load(page,'en');await delay(850);
 for(const theme of ['light','dark']){
  for(let attempt=0;attempt<3;attempt++){
  await go('settings/appearance'); const sel=page.locator('select:has(option[value=dark])').first();
  if(await sel.isVisible()){await sel.selectOption(theme);await delay(200);break}
  await delay(850);
  if(attempt===2)throw Error('Could not open theme menu for '+page.url())
  }
  if(await page.evaluate(()=>document.documentElement.dataset.theme)!==theme)throw Error('Wrong theme at '+page.url())
  await go('applications');const tabs=page.locator('.application-queue-tabs button');
  await tabs.first().waitFor();
  for(const w of mobile?[390,320,375,414]:[1366,1920,1024,768,1200]){
   await page.setViewportSize({width:w,height:mobile?760:705});await delay(130);
   for(const tab of (role==='chamber'?[0,2]:[0,1])){
    await tabs.nth(tab).click();await delay(130);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await delay(65);
    const info=await page.evaluate(()=>{
     const card=document.querySelector('.queue-table-container'),t=card.querySelector('table'),r=t.tHead.getBoundingClientRect(),b=card.getBoundingClientRect();
     const ths=[...t.tHead.rows[0].cells].filter(x=>x.offsetWidth),cells=[...t.tBodies[0].rows[0].cells].filter(x=>x.offsetWidth);
     const gap=[r.left-b.left,b.right-r.right,r.top-b.top],bg=getComputedStyle(t.tHead).backgroundColor,cols=ths.map((x,i)=>Math.abs(x.getBoundingClientRect().left-cells[i].getBoundingClientRect().left));
     return {gap,bg,misalign:Math.max(...cols),radius:getComputedStyle(card).borderRadius,clip:getComputedStyle(card).overflow,header:r.height,box:{x:b.x,y:b.y,width:b.width,height:b.height}}
    });
    const read=await page.evaluate(examine);
    const rec={type:'edge',role,w,theme,tab,...info,issues:read.issues};
    if(([1366,1920,390,320].includes(w)&&tab===0)||([1366,390,320].includes(w)&&tab>0)){
     const {x,y,width,height}=info.box;rec.file=['uk',role,theme,w,tab].join('_')+'.png';
     await page.screenshot({fullPage:true,path:path.join(out,rec.file),clip:{x:Math.floor(x)-3,y:Math.floor(y)-4,width:Math.ceil(width)+6,height:w<=420?226:141}})
    }
    if(role==='chamber'){const button=page.locator('th.reference-col .column-sort-button').first();await button.click();await delay(80);
    rec.sort=await page.locator('th.reference-col').first().getAttribute('aria-sort');
    }else if(w>=1366){const cb=page.locator(".queue-table-container th input[type=checkbox]").first(); if(await cb.isVisible()){await cb.check();rec.selection=await cb.isChecked();if(w===1366&&tab===0){const {x,y,width}=info.box;await page.screenshot({fullPage:true,path:path.join(out,'uk-selected-'+theme+'.png'),clip:{x:Math.floor(x)-3,y:Math.floor(y)-4,width:Math.ceil(width)+6,height:110}})}await cb.uncheck()}} rec.sticky=await page.evaluate(async()=>{
     const card=document.querySelector('.queue-table-container'),thead=card.querySelector('thead'),top=document.querySelector('.portal-top');
     const nav=()=>top.getBoundingClientRect().bottom;window.scrollBy({top:card.getBoundingClientRect().top-nav()+110,behavior:'instant'});await new Promise(r=>setTimeout(r,60));
     const tr=thead.getBoundingClientRect();return {left:card.getBoundingClientRect().top,nav:nav(),gap:tr.top-nav(),room:card.getBoundingClientRect().bottom-nav()-tr.height}
    });
    log.push(rec);
   }
   save()
  }
 }
 }catch(e){error(e)}finally{save();await ctx.close()}
}
async function sweep(browser,id){
 const ctx=await browser.newContext({viewport:{width:1366,height:800},reducedMotion:'reduce',locale:'en-GB'});
 const page=await ctx.newPage();page.setDefaultTimeout(6400);
 const css=fs.readFileSync(path.resolve('_site-check/vue/top-navigation.css'),'utf8');
 await page.route('**/vue/top-navigation.css*',route=>route.fulfill({body:css,contentType:'text/css'}));
 try {
 await load(page,id);
 for(const role of ['chamber','exporter']){
  await page.evaluate(h=>location.hash='#/'+h+'/dashboard',role);await delay(195);await page.evaluate(()=>document.fonts.ready);
  for(const w of [761,768,900,1160,1161,1170,1200,1239,1240,1280,1281,1336,1360,1361,1366,1399,1400,1410,1440,1450,1480,1500,1511,1580,1660]){
   await page.setViewportSize({width:w,height:800});await delay(75);
   const info=await page.evaluate(()=>{
    const links=[...document.querySelectorAll('#portal-links a')].filter(x=>x.offsetWidth);
    const ys=links.map(x=>Math.round(x.getBoundingClientRect().top));
    return {wrap:new Set(ys).size!==1,ys,lang:document.documentElement.lang,overflow:document.documentElement.scrollWidth-innerWidth}
   });
   log.push({type:'width',id,role,w,...info});
   if(id==='nl'&&role==='chamber'&&[1161,1400].includes(w))await page.screenshot({path:path.join(out,'nl-fixed-'+w+'.png'),clip:{x:0,y:0,width:w,height:165}});
  }
  save();
 }
 }catch(e){log.push({type:'width',id,error:String(e).slice(0,240)})}finally{save();await ctx.close()}
}
(async()=>{const browser=await pw.chromium.launch(),jobs=[...[true,false].flatMap(m=>['chamber','exporter'].map(role=>[edge,m,role])),...countries.map(id=>[sweep,id])];await Promise.all([1,2,3].map(async()=>{while(jobs.length){const [fn,...args]=jobs.shift();await fn(browser,...args)}}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1});
