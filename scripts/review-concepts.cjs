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
 const top=Q('.portal-top'),headBtns=all('.portal-top button,.portal-top a').filter(x=>!x.closest('[hidden],.popover,[role=menu]'));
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
const trialCSS="\n/* Preview choices use the same actions and data as the Chamber dashboard. */\n#main .chamber-dashboard section.needs {\n  padding:16px 22px;\n}\n#main .chamber-dashboard .needs .card-heading {\n margin:0 0 10px;gap:0 12px;align-items:center;flex-wrap:wrap\n}\n#main .chamber-dashboard .needs .card-heading h2 {margin:0;font-size:18px;line-height:1.35}\n#main .chamber-dashboard .needs .card-heading button {\n min-height:32px;height:auto;padding:3px 0;font-size:13px;white-space:normal;text-align:start\n}\n#main .chamber-dashboard .needs .attention {\n color:var(--text);font-size:14px;font-weight:500;border:0;background:none;\n text-decoration:none;padding:0;margin:0;border-radius:0;min-width:0;gap:10px;\n line-height:1.35;box-shadow:none\n}\n#main .chamber-dashboard .needs .attention span:first-child {text-align:start}\n#main .chamber-dashboard .needs .attention strong {font-weight:600}\n#main .chamber-dashboard .needs .attention .icon {color:var(--brand);width:16px;height:16px}\n#main .chamber-dashboard .needs .attention:hover>span:first-child,\n#main .chamber-dashboard .needs .attention:focus-visible>span:first-child {color:var(--brand);text-decoration:underline;text-underline-offset:3px}\n#main .chamber-dashboard .needs .attention:focus-visible {outline:2px solid var(--focus);outline-offset:2px}\n#main .chamber-dashboard .needs .attention[data-empty] strong {color:var(--muted)}\n#main .chamber-dashboard .needs.columns {\n display:grid; grid-template-columns:repeat(3,minmax(0,1fr));align-items:stretch;padding-bottom:20px\n}\n#main .chamber-dashboard .columns .card-heading {grid-column:1/-1;margin-bottom:14px}\n#main .chamber-dashboard .columns .attention {\n grid-template-columns:auto minmax(0,1fr) 16px;min-height:46px;align-items:center;\n gap:12px; padding-inline-end:clamp(10px,1.25cqi,20px)\n}\n#main .chamber-dashboard .columns .attention + .attention {\n padding-inline-start:clamp(12px,2cqi,28px);border-inline-start:1px solid var(--line)\n}\n#main .chamber-dashboard .columns .attention:last-child {padding-inline-end:0}\n#main .chamber-dashboard .columns .attention strong {\n grid-area:1/1;font-size:26px;font-variant-numeric:tabular-nums;letter-spacing:-.02em\n}\n#main .chamber-dashboard .needs.list {padding-bottom:10px}\n#main .chamber-dashboard .list .card-heading {margin-bottom:6px}\n#main .chamber-dashboard .list .attention {grid-template-columns:20px minmax(0,1fr) auto 16px;min-height:42px;padding-block:6px}\n#main .chamber-dashboard .list .attention+.attention {border-top:1px solid var(--line)}\n#main .chamber-dashboard .list .attention .task-symbol {grid-area:1/1;color:var(--muted);width:18px;height:18px}\n#main .chamber-dashboard .list .attention strong {font-size:15px}\n#main .chamber-dashboard .needs.links {display:flex;gap:0 28px;flex-wrap:wrap;align-items:center;padding-bottom:12px}\n#main .chamber-dashboard .links .card-heading {flex:1 0 100%;margin-bottom:4px}\n#main .chamber-dashboard .links .attention {\n display:inline-flex;align-items:center;min-height:38px;width:auto;max-width:100%;gap:6px;padding-block:5px;\n color:var(--brand);font-weight:600;\n}\n#main .chamber-dashboard .links .attention strong {order:-1;font-weight:700;font-size:15px}\n#main .chamber-dashboard .links .attention[data-empty],\n#main .chamber-dashboard .links .attention .icon {display:none}\n#main .chamber-dashboard .links .attention>span:first-child {text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px}\n#main .chamber-dashboard .links .all-clear {color:var(--muted);margin:8px 0 6px}\n@container worklist (max-width:745px){\n #main .chamber-dashboard section.needs {padding-inline:16px}\n #main .chamber-dashboard .needs.columns {display:block;padding-bottom:10px}\n #main .chamber-dashboard .columns .card-heading {margin-bottom:6px}\n #main .chamber-dashboard .needs.columns .attention {\n  grid-template-columns:minmax(2ch,auto) minmax(0,1fr) 16px;min-height:44px;\n  padding:7px 0;border:0;gap:12px\n }\n #main .chamber-dashboard .columns .attention strong {font-size:19px;text-align:center}\n #main .chamber-dashboard .needs.links {display:block}\n #main .chamber-dashboard .links .attention:not([data-empty]) {display:flex;width:100%}\n}\n@container worklist (max-width:400px) {\n #main .chamber-dashboard section.needs {padding-inline:14px;padding-block-start:14px}\n #main .chamber-dashboard .needs .card-heading h2 {font-size:17px}\n #main .chamber-dashboard .needs .card-heading button {font-size:12px}\n #main .chamber-dashboard .needs .attention {font-size:13px;gap:8px}\n}\n";
const marks=['M14 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-9M14 4l6 6h-6zM8 13h7m-7 4h5','M12 2 3 6v6q1 6 9 10 8-4 9-10V6l-9-4zm0 6v4m0 4v.1','M3 21V4a1 1 0 0 1 1-1h8v18m0-13h8v13M1 21h22M6 7h2m-2 4h2m-2 4h2m7-3h2m-2 4h2'];
async function prep(page,mode,id,counts){
 await page.evaluate(({mode,id,counts,marks})=>{
 const panel=document.querySelector('section:has(> .attention)');
 panel.className='card'+(mode==='original'?'':' needs '+mode);
 panel.querySelector('.all-clear')?.remove();
 [...panel.querySelectorAll('.attention')].forEach((el,i)=>{
   const label=el.querySelector('span'),v=el.querySelector('strong');
   if(!el.dataset.long){el.dataset.long=label.textContent;el.dataset.value=v.textContent}
   if(i===2&&mode==='columns')label.textContent=({nl:'Exporteursaccounts',et:'Eksportijate kontod'}[id]||'Exporter accounts');
   else label.textContent=el.dataset.long;
   v.textContent=counts?String(counts[i]):el.dataset.value;
   el.toggleAttribute('data-empty',Number(v.textContent)===0);
   el.querySelector('.task-symbol')?.remove();
   if(mode==='list')el.insertAdjacentHTML('beforeend','<svg class="task-symbol" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+marks[i]+'"/></svg>')
 });
 if(mode==='links'&&panel.querySelectorAll('[data-empty]').length===3){
   const msg=document.createElement('p');msg.className='all-clear';msg.textContent=({nl:'Alles is bijgewerkt.',et:'Kõik on korras.'}[id]||'Nothing needs your attention.');panel.append(msg);
 }
 },{mode,id,counts,marks});await delay(75)
}
async function tiles(browser,id,mobile){
 const ctx=await browser.newContext({viewport:{width:mobile?390:1366,height:mobile?844:800},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',locale:'en-GB'});
 const page=await ctx.newPage();page.setDefaultTimeout(6500);
 const error=e=>log.push({id,mobile,type:'choices',error:String(e).slice(0,200)});page.on('pageerror',error);
 try{
 await load(page,id);
 await page.addStyleTag({content:trialCSS});
 const go=async p=>{await page.evaluate(h=>location.hash='#/chamber/'+h,p);await delay(170)};
 for(const theme of ['light','dark']){
  await go('settings/appearance');await page.locator('select:has(option[value=dark])').first().selectOption(theme);await delay(140);
  await go('dashboard');const card=page.locator('section:has(> .attention)').first();await card.waitFor();
  for(const w of mobile?[390,320]:[1366,1024,768,1920]){
   await page.setViewportSize({width:w,height:mobile?844:800});await delay(130);
   if(!mobile&&id==='nl'&&theme==='light'){
     for(const testW of (w===768?[761,768,800,900,950,1160,1161,1240,1280,1281,1360,1361,1400]:[])){
      await page.setViewportSize({width:testW,height:800});await page.evaluate(()=>window.scrollTo(0,0));await delay(125);
      const meta=await page.evaluate(()=>{
       const rect=x=>{const b=x.getBoundingClientRect();return [b.x,b.y,b.width,b.height].map(Math.round)};
       return [...document.querySelectorAll('.portal-top a,.portal-top button,.portal-top summary')].filter(x=>x.getBoundingClientRect().width>0).map(x=>{const r=x.getBoundingClientRect();return [x.innerText.trim().slice(0,24),x.className,rect(x),[getComputedStyle(x).visibility,x.closest('details:not([open])')?.className||'-',document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)?.closest('a,button,summary')?.className]]} )
      }).catch(()=>[]);
      log.push({type:'width',w:testW,meta});
      if([761,768,1161,1281,1361,1400].includes(testW))await page.screenshot({path:path.join(out,'nl-header-'+testW+'.png'),clip:{x:0,y:0,width:testW,height:165}})
     }
     await page.setViewportSize({width:w,height:800})
   }
   for(const mode of ['original','columns','list','links']){
    for(const data of [null,...(id==='en'&&theme==='light'&&[1366,390,320].includes(w)&&mode!=='original'?[[12,13,3],[0,0,0]]:[])]){
     await prep(page,mode,id,data);
     const item=await card.evaluate(node=>{
      const r=node.getBoundingClientRect();
      const items=[...node.querySelectorAll('.attention')].filter(el=>el.offsetWidth);
      return {overflow:node.scrollWidth-node.clientWidth,width:Math.round(r.width),height:Math.round(r.height),buttons:items.length,small:items.some(el=>el.offsetHeight<30),cut:items.some(el=>el.scrollWidth>el.clientWidth+2||el.getBoundingClientRect().right>r.right||el.getBoundingClientRect().left<r.left),texts:items.map(el=>el.innerText)}
     });
     let file;
     if([390,1366].includes(w)||w===320&&theme==='light'&&!data){
      file=[id,theme,w,mode,data?(data[0]===0?'clear':'busy'):'current'].join('_')+'.png';await card.screenshot({path:path.join(out,file)});
     }
     log.push({type:'design',id,theme,w,mode,data,...item,file})
    }
   }
  }
 }
 }catch(e){error(e)}finally{save();await ctx.close()}
}
async function edge(browser,mobile){
 const ctx=await browser.newContext({viewport:{width:mobile?390:1366,height:mobile?760:705},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',locale:'en-GB'});
 const page=await ctx.newPage();page.setDefaultTimeout(6400);
 const error=e=>log.push({type:'edge',mobile,error:String(e).slice(0,250)});page.on('pageerror',error);
 const css=fs.readFileSync(path.resolve('_site-check/vue/top-navigation.css'),'utf8');
 await page.route('**/vue/top-navigation.css*',route=>route.fulfill({body:css,contentType:'text/css'}));
 const go=async p=>{await page.evaluate(h=>location.hash='#/chamber/'+h,p);await delay(190)};
 try{
 await load(page,'en');
 for(const theme of ['light','dark']){
  await go('settings/appearance');await page.locator('select:has(option[value=dark])').first().selectOption(theme);await delay(130);
  await go('applications');const tabs=page.locator('.application-queue-tabs button');
  await tabs.first().waitFor();
  for(const w of mobile?[390,320,375,414]:[1366,1920,1024,768,1200]){
   await page.setViewportSize({width:w,height:mobile?760:705});await delay(130);
   for(const tab of [0,2]){
    await tabs.nth(tab).click();await delay(130);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await delay(65);
    const info=await page.evaluate(()=>{
     const card=document.querySelector('.queue-table-container'),t=card.querySelector('table'),r=t.tHead.getBoundingClientRect(),b=card.getBoundingClientRect();
     const ths=[...t.tHead.rows[0].cells].filter(x=>x.offsetWidth),cells=[...t.tBodies[0].rows[0].cells].filter(x=>x.offsetWidth);
     const gap=[r.left-b.left,b.right-r.right,r.top-b.top],bg=getComputedStyle(t.tHead).backgroundColor,cols=ths.map((x,i)=>Math.abs(x.getBoundingClientRect().left-cells[i].getBoundingClientRect().left));
     return {gap,bg,misalign:Math.max(...cols),radius:getComputedStyle(card).borderRadius,clip:getComputedStyle(card).overflow,header:r.height,box:{x:b.x,y:b.y,width:b.width,height:b.height}}
    });
    const read=await page.evaluate(examine);
    const rec={type:'edge',w,theme,tab,...info,issues:read.issues};
    if(([1366,1920,390,320].includes(w)&&tab===0)||([1366,390,320].includes(w)&&tab===2)){
     const {x,y,width,height}=info.box;rec.file=['uk',theme,w,tab].join('_')+'.png';
     await page.screenshot({fullPage:true,path:path.join(out,rec.file),clip:{x:Math.floor(x)-3,y:Math.floor(y)-4,width:Math.ceil(width)+6,height:w<=420?226:141}})
    }
    const button=page.locator('th.reference-col .column-sort-button').first();await button.click();await delay(80);
    rec.sort=await page.locator('th.reference-col').first().getAttribute('aria-sort');
    rec.sticky=await page.evaluate(async()=>{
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
(async()=>{const browser=await pw.chromium.launch(),jobs=[...[true,false].map(m=>[edge,m]),...['en','et','nl'].flatMap(id=>[true,false].map(m=>[tiles,id,m]))];await Promise.all([1,2,3,4].map(async()=>{while(jobs.length){const [fn,...args]=jobs.shift();await fn(browser,...args)}}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1});
