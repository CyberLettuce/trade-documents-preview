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
async function qa(browser,id,mobile){
 const ctx=await browser.newContext({viewport:{width:mobile?390:1366,height:mobile?844:800},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',locale:'en-GB'});
 const page=await ctx.newPage();page.setDefaultTimeout(8200);
 let role='chamber',theme='light',w=0,phase='load';
 const error=e=>log.push({type:'error',mobile,id,role,theme,w,phase,error:String(e).slice(0,325)});page.on('pageerror',error);
 const mount=async page=>{await page.route(home+'**',async route=>{
  let p=new URL(route.request().url()).pathname.slice(new URL(home).pathname.length)||'index.html';
  if(p.endsWith('/'))p+='index.html';
  const file=path.resolve('_site-check',p);if(!file.startsWith(path.resolve('_site-check')+path.sep)||!fs.existsSync(file)){log.push({error:'missing '+p});return route.fulfill({status:404,body:'missing'})}
  return route.fulfill({path:file})
 })};
 await mount(page);
 const go=async p=>{await page.evaluate(h=>location.hash='#/'+h,role+'/'+p);await delay(180);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))};
 const snap=async (type,node)=>{await page.mouse.move(0,0);await node.screenshot({path:path.join(out,[id,role,theme,w,type].join('_')+'.png')})};
 const resize=async width=>{w=width;await page.setViewportSize({width:w,height:mobile?844:800});await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await delay(95)};


 const first=q=>page.locator(q).first(),click=async q=>{await first(q).click();await delay(130)},read=async q=>(await page.locator(q).allTextContents()).map(v=>v.replaceAll('\u00ad','').trim());
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const english=!['nl','et'].includes(id),screens=['nl','et','en'].includes(id);
 try{
  phase='load';await load(page,id);await delay(540);await resize(mobile?390:1366);
  const inspect=async (name,shoot)=>{await page.mouse.move(1,1);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await delay(48);
   const data=await first('main .application-table').evaluate(table=>{
    const rect=e=>e.getBoundingClientRect(),vis=e=>rect(e).width>0,round=Math.round,center=r=>r.left+r.width/2;
    const r=rect(table),rows=[...table.tBodies[0].rows],last=rows[Math.min(2,rows.length-1)],bottom=rect(last).bottom;
    const errors=new Set(),head=[...table.tHead.rows[0].cells].filter(vis),bounds=head.map(rect),cols=head.length;
    if(Math.abs(r.right-innerWidth)>innerWidth||r.left<-.5||r.right>innerWidth+1||document.documentElement.scrollWidth>innerWidth+1)errors.add("page overflow");
    const action=head.at(-1),a=rect(action),label=document.createRange();label.selectNodeContents(action);
    const delta=Math.abs(center(label.getBoundingClientRect())-center(a));
    if(delta>1.5)errors.add('heading off '+round(delta));
    const slotXs=[],topWidths=[],allXs=[];
    const issues=(cell,i,header=false)=>{
      let c=rect(cell);
      if(Math.abs(c.left-bounds[i].left)>1||Math.abs(c.right-bounds[i].right)>1)errors.add('grid '+i);
      if(cell.scrollWidth>cell.clientWidth+2)errors.add('wide '+(header?'th':'td')+i+':'+cell.scrollWidth+'/'+cell.clientWidth);
      if(!header&&Math.abs(parseFloat(getComputedStyle(cell).paddingLeft)-parseFloat(getComputedStyle(head[i]).paddingLeft))>1)errors.add('padding '+i);
    };
    head.forEach((h,i)=>issues(h,i,true));
    let buttons=0;for(const tr of rows){
     const cells=[...tr.cells].filter(vis);
     if(cells.length!==cols){errors.add('cells');continue}
     cells.forEach((cell,i)=>issues(cell,i));
     const icons=[...cells.at(-1).querySelectorAll('button')].filter(vis).map(rect);
     buttons+=icons.length;if(!icons.length)errors.add('no actions');
     if((innerWidth>650||!table.classList.contains('chamber-application-table'))&&icons.some(e=>Math.abs(e.top-icons[0].top)>2))errors.add('wrap');
     for(const [i,b] of icons.entries()){
       if(b.left<a.left-1||b.right>a.right+1)errors.add('off action '+i);
       if(b.width<23.9||b.height<23.9)errors.add('size');
       if(Math.abs((slotXs[i]??=center(b))-center(b))>1)errors.add('slot '+i);
       if(i&&b.top===icons[i-1].top&&b.left<icons[i-1].right-.1)errors.add('collide');
       allXs.push(center(b));
     }
    }
    const gap=Math.abs((Math.min(...allXs)+Math.max(...allXs))/2-center(a));
    if(gap>1)errors.add('icons off '+round(gap));
    return {clip:{x:r.left,y:r.top,width:r.width,height:bottom-r.top},cols,rows:rows.length,buttons,offset:+delta.toFixed(2),gap:+gap.toFixed(2),errors:[...errors]}
   });
   const {clip,...rest}=data; log.push({type:name,id,w,role,theme,ok:!rest.errors.length,...rest});
   if(shoot)await page.screenshot({path:path.join(out,[id,role,theme,w,name].join('_')+'.png'),clip,animations:'disabled',fullPage:true})
  };
  for(role of ['exporter','chamber'])for(theme of ['light','dark']){
   phase='appearance';await go('settings/appearance');await first('select:has(option[value=dark])').selectOption(theme);await delay(120);
   phase='applications';await go('applications');await first('.application-table tbody .application-reference-link').waitFor({state:'attached'});await delay(155);
   for(const [q,n] of [['table',1],['done',role==='chamber'?3:5],...(screens&&theme==='light'?[['second',2],['rejected',role==='chamber'?4:4]]:[])]){
    await click('main .application-queue-tabs button:nth-child('+n+')');
    if(!await first('main .application-table tbody tr').count()){log.push({type:'empty',role,id,q});continue}
    for(const width of (screens&&theme==='light'&&n!==2&&n!==4?(mobile?[390,320,421]:[1820,1366,1130,1024,1000,768,551]):[mobile?390:1366])){
      await resize(width);await inspect(q,screens&&['table','done'].includes(q)&&([1366,390].includes(width)||theme==='light'))
    }
   }
   save()
  }
  if(screens&&!mobile){
    phase='extra';await page.evaluate(async()=>{
     const u=performance.getEntriesByType('resource').find(x=>x.name.includes('/vue/model.js?v=2026-12-17-samples'));
     const {STORAGE}=await import(u.name),k=STORAGE+'-ui',v=JSON.parse(localStorage.getItem(k));
     v.showDetails=true;v.density='compact';v.columns={destination:true,submitted:true,owner:true,payment:true,certificate:true};v.queues.exporter.columns={...v.columns};localStorage.setItem(k,JSON.stringify(v))
    });
    await page.reload();await first('main .application-table tbody').waitFor();
    for(role of ['chamber','exporter']){
      await go('applications');await click('main .application-queue-tabs button:nth-child('+(role==='chamber'?3:1)+')');
      for(const width of [1920,1460,1366,1024]){await resize(width);await inspect('extra',true)}
    }
  }
 }catch(e){error(e);await page.screenshot({path:path.join(out,'fail-'+id+'-'+mobile+'.png')}).catch(()=>{})}finally{save();await ctx.close()}
}
(async()=>{const browser=await pw.chromium.launch(),jobs=['nl','et','en','ca','mt','ie','et-en'].flatMap(id=>[false,true].map(m=>[id,m]));await Promise.all([1,2,3,4].map(async()=>{while(jobs.length)await qa(browser,...jobs.shift())}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1});
