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
 const checkAction=async (screen,kind='new',required=true)=>{
   const selector=kind==='new'?'main button.primary.new-record:enabled:visible':kind==='dialog'?'[role=dialog] button.primary:enabled:visible,dialog button.primary:enabled:visible':'main button.primary:enabled:visible';
   const bt=first(selector);await page.mouse.move(1,1);await delay(90);
   if(!await bt.count()){log.push({type:'button',id,w,role,theme,screen,missing:true,ok:!required});return}
   const measure=()=>bt.evaluate(el=>{
    const css=getComputedStyle,style=css(el),bg=style.backgroundColor,ink=style.color;
    const lum=s=>s.match(/[0-9]+/g).slice(0,3).map(Number).map(c=>c/255).map(c=>c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4)).reduce((acc,c,i)=>acc+c*[.2126,.7152,.0722][i],0);
    const x=lum(bg),y=lum(ink),contrast=(Math.max(x,y)+.05)/(Math.min(x,y)+.05);
    const svg=el.querySelector('svg');
    return {bg,ink,contrast:+contrast.toFixed(2),icon:svg?css(svg).color:null,fit:el.scrollWidth<=el.clientWidth+1,focus:style.outlineStyle};
   });
   const a=await measure(),label=(await bt.innerText()).slice(0,48);
   const ee=kind==='new'&&id.startsWith('et'),expected=ee?'rgb(0, 126, 168)':theme==='dark'?'rgb(255, 181, 138)':'rgb(167, 65, 0)';
   if(screens&&screen!=='dialog')await snap('action-'+screen,bt);
   if(!mobile){await bt.hover();await delay(110)}
   const hover=await measure();
   await page.mouse.move(1,1);await page.keyboard.press('Tab');await bt.focus();await delay(100);
   const focused=await measure();
   log.push({type:'button',id,w,role,theme,screen,label,...a,hover:hover.bg,hoverRatio:hover.contrast,focusRatio:focused.contrast,ring:focused.focus,ok:a.bg===expected&&a.fit&&(!a.icon||a.icon===a.ink)&&a.contrast>=4.5&&(mobile||a.bg!==hover.bg)&&hover.contrast>=4.5&&focused.contrast>=4.5&&focused.focus!=='none'});
   await bt.evaluate(el=>el.blur());
 };
 try{
  phase='load';await load(page,id);await delay(540);await resize(mobile?390:1366);
  for(role of ['exporter','chamber'])for(theme of ['light','dark']){
   phase='appearance';await go('settings/appearance');await first('select:has(option[value=dark])').selectOption(theme);await delay(140);
   phase='applications';await go('applications');await first('.application-table tbody').waitFor();await delay(200);
   for(const n of [1,2]){
    await click('main .application-queue-tabs button:nth-child('+n+')');
    await first('main .application-table thead').waitFor();
    await page.mouse.move(1,1);await delay(80);
    const a=await page.evaluate(()=>{
      const el=document.querySelector('.application-queue-tabs button:is([aria-selected=true],[aria-pressed=true])'),t=document.querySelector('table.application-table'),top=document.querySelector('#portal-links a[aria-current]');
      const css=getComputedStyle,heads=[...t.tHead.rows[0].cells].filter(e=>e.offsetWidth>0);
      const bg=css(t.tHead).backgroundColor,ink=css(heads[0]).color,tab=css(el).color,underline=css(el,'::after').backgroundColor,main=css(top).color;
      const same=heads.every(e=>css(e).backgroundColor===bg&&css(e).color===ink&&(!e.querySelector('button')||css(e.querySelector('button')).color===ink));
      const lum=s=>s.match(/[0-9]+/g).slice(0,3).map(Number).map(c=>c/255).map(c=>c<=0.04045?c/12.92:Math.pow((c+0.055)/1.055,2.4)).reduce((acc,c,i)=>acc+c*[.2126,.7152,.0722][i],0);
      const x=lum(bg),y=lum(ink),contrast=(Math.max(x,y)+.05)/(Math.min(x,y)+.05);
      return {bg,ink,tab,underline,main,same,contrast:+contrast.toFixed(2),edge:css(t.closest('.queue-table-container')).borderTopColor}
    });
    const estonian=id==='et'||id==='et-en';
    log.push({id,w,role,theme,n,...a,ok:a.tab===a.underline&&a.tab===a.main&&a.bg===a.edge&&a.same&&a.contrast>=4.5&&(estonian?a.bg==='rgb(0, 126, 168)':a.bg===a.tab)});
    if(n===1&&screens){
     await snap('tabs',first('main .tabs-toolbar'));await snap('head',first('main .application-table thead'));
     const clip=await page.evaluate(()=>{const q=document.querySelector('main .tabs-toolbar').getBoundingClientRect(),t=document.querySelector('.application-table'),b=t.tBodies[0].rows[0].getBoundingClientRect();return {x:Math.floor(q.left)-1,y:Math.floor(q.top),width:Math.ceil(q.width)+2,height:Math.ceil(b.bottom-q.top)}});
     await page.screenshot({clip,path:path.join(out,[id,role,theme,w,'compare'].join('_')+'.png'),animations:'disabled',fullPage:true});
    }
   }
   if(role==='exporter'){
     phase='new application';await checkAction('applications');
     if(await first('main button.primary.new-record:visible').count()){
       await click('main button.primary.new-record:visible');await checkAction('dialog','dialog',false);await page.keyboard.press('Escape');await delay(150);
     }
   }
   phase='dashboard';await go('dashboard');await checkAction('dashboard',role==='exporter'?'new':'queue');
   for(const route of role==='exporter'?['stored']:['setup/exporters','claims']){
     phase=route;await go(route);await checkAction(route.split('/').pop())
   }
   save();
  }
 }catch(e){error(e);await page.screenshot({path:path.join(out,'fail-'+id+'-'+mobile+'.png')}).catch(()=>{})}finally{save();await ctx.close()}
}
(async()=>{const browser=await pw.chromium.launch(),jobs=['nl','et','en','ca','mt','ie','et-en'].flatMap(id=>[false,true].map(m=>[id,m]));await Promise.all([1,2,3,4].map(async()=>{while(jobs.length)await qa(browser,...jobs.shift())}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1});
