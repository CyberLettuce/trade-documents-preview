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
 const comparison=async before=>page.evaluate(on=>{let sheet=[...document.styleSheets].find(x=>x.href?.includes('/top-navigation.css'));if(!sheet)throw Error('sheet');if(!window.brandRules)window.brandRules=[...sheet.cssRules].filter(r=>r.media&&r.cssText.includes('data-portal="et"')&&r.cssText.includes('--ee-')).map(r=>[r,r.media.mediaText]);window.brandRules.forEach(([rule,media])=>rule.media.mediaText=on?'not all':media)},before);
 for(theme of ['light','dark']){
  for(role of ['exporter','chamber']){
   await go('settings/appearance');await L('select:has(option[value=dark])').selectOption(theme);await sleep(90);
   if(id==='en'&&role==='chamber'){
     await go('applications/sample-0');
     const approve=L('footer.review-actions button.primary');await approve.waitFor({timeout:7000});
     log.push({id,theme,role,type:'approve',mobile,bg:await approve.evaluate(btn=>getComputedStyle(btn).backgroundColor)});
   }
   for(w of mobile?[390,320]:[1660,1366,1024,768]){
    await page.setViewportSize({width:w,height:mobile?844:930});
    let key=id.startsWith('et'),primary=key?'setup/exporters':'applications';
    for(let s of role==='chamber'?(key&&w>=1366?[primary,'claims','applications']:key?[primary,'applications']:[primary]):(key&&w>=1366?['applications','dashboard','stored/buyers']:['applications'])){
     await go(s);await sleep(100);const focus=(role==='chamber'&&s===primary||role==='exporter'&&s==='applications');
     if(focus)await L('main table').waitFor();
     if(id==='en'&&role==='chamber'){const approved=page.locator('.tabs-toolbar button,[role=tablist] button').filter({hasText:/^Approved/}).first();if(await approved.isVisible()){await approved.click();await sleep(195)}}
     const full=focus&&[1660,390].includes(w)&&['et','et-en','en'].includes(id);
     const take=async state=>{
       const file=[id,role,theme,w,s.replace('/','-'),state].join('_')+'.png';
       const size=await page.viewportSize();
       await page.screenshot({path:path.join(out,file),clip:{width:w,height:state==='all'?size.height:w<600?445:role==='chamber'&&id==='en'?310:245,x:0,y:0}});
       return file
     };
     const headerState=()=>page.evaluate(()=>[...document.querySelectorAll('.portal-top,.portal-top *')].filter(x=>x.getBoundingClientRect().width>0).map(x=>{const c=getComputedStyle(x),r=x.getBoundingClientRect();return [x.tagName,c.backgroundColor,c.color,c.boxShadow,r.x,r.y,r.width,r.height]}));
     let before,after,headerSame=null;
     if(full){
       await comparison(true);await sleep(120);before=await take('before');const start=await headerState();await comparison(false);await sleep(160);after=await take('after');headerSame=JSON.stringify(start)===JSON.stringify(await headerState())
     }
     let row=await page.evaluate(async check=>{
       const $=q=>document.querySelector(q),stats=q=>{let e=$(q);if(!e||!e.offsetWidth)return null;let r=e.getBoundingClientRect(),c=getComputedStyle(e);return [e.innerText.slice(0,45),c.color,c.backgroundColor,Math.round(r.width),Math.round(r.height),Math.round(r.x)]};
       let axe=check?(await window.axe.run(document,{runOnly:{type:'rule',values:['color-contrast']},resultTypes:['violations']})).violations.map(v=>v.nodes.slice(0,4).map(n=>n.target)):null;
       return {statusCount:document.querySelectorAll('main .state-label .status-icon').length,head:document.querySelector('.application-table thead')?.getBoundingClientRect().height,portal:document.documentElement.dataset.portal,actual:document.documentElement.dataset.theme,overflow:document.documentElement.scrollWidth-innerWidth,header:$('.portal-top').offsetHeight,home:stats('.portal-home b'),chamber:stats('.chamber-button:not(.live-chat-button)>span:not(.icon)'),chat:stats('.live-chat-button'),account:stats('.account-title'),create:stats('main button.new-record'),th:stats('.application-table th.reference-col'),axe};
     },full);
     if(id==='en'&&role==='chamber'){
       row.heading=await page.locator('.chamber-application-table thead th').evaluateAll(ths=>ths.filter(th=>th.offsetWidth).map(th=>{
         const btn=th.querySelector('button')||th,header=getComputedStyle(th),text=getComputedStyle(btn);
         return [th.innerText,header.backgroundColor,text.color,text.backgroundColor]
       }))
     }
     log.push({id,role,theme,w,screen,before,after,headerSame,...row});
     if(focus&&w===1024&&theme==='light'&&id.startsWith('et'))await take('after');
     if(focus&&w===1366&&id==='et'||focus&&w===320&&id==='et'&&theme==='light')await take('after');
     if(id==='en'&&role==='chamber'&&w===1660){
       const sort=L('th.reference-col button');await sort.hover();await sleep(110);const hover=await sort.evaluate(el=>[getComputedStyle(el).color,getComputedStyle(el).backgroundColor]);await sort.click();await sleep(140);
       log.push({id,role,theme,w,hover});
       log.push({id,role,theme,w,sort:await L('th.reference-col').getAttribute('aria-sort')})
     }
    }
    save()
   }
  }
 }
 }catch(e){error(e)}finally{await ctx.close();save()}
}
async function boards(browser,id,mobile,checkExporter,theme){
 const ctx=await browser.newContext({viewport:{width:mobile?390:1660,height:mobile?844:930},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',locale:'en-GB'});
 const page=await ctx.newPage();page.setDefaultTimeout(5000);
 await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin+'/'!==base)return route.abort();
   const root=path.resolve('_site-check'),file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:'missing'});
   return route.fulfill({path:file,contentType:mime[path.extname(file)]||'application/octet-stream'});
 });

 const sleep=ms=>page.waitForTimeout(ms),w=mobile?390:1660,go=async key=>{await page.evaluate(h=>location.hash=h,'#/'+key);await sleep(135)};
 let role='chamber';
 page.on('pageerror',e=>log.push({type:'dashboard',id,theme,role,w,error:e.message.slice(0,185)}));
 try{
  await page.goto(base+'vue/'+id+'.html#/chamber/settings/appearance');
  await page.locator('select:has(option[value=dark])').first().selectOption(theme);await sleep(110);
  await page.evaluate(()=>document.fonts.ready);
  for(role of ['chamber','exporter']){
    const record={type:'dashboard',id,role,w,theme,checks:[]};log.push(record);
    await go(role+'/dashboard');
    await page.locator('main .dashboard-grid').waitFor();await page.evaluate(()=>scrollTo(0,0));await sleep(190);
    Object.assign(record,await page.evaluate(()=>{
      const metrics=document.querySelector('main .metrics'),grid=document.querySelector('main .dashboard-grid'),nav=document.querySelector('.portal-top');
      const bar=[...document.querySelectorAll('.portal-tools-divider')].map(x=>{let r=x.getBoundingClientRect();return [r.height,r.width,r.y,getComputedStyle(x).backgroundColor]});
      const chamberButton=document.querySelector('.portal-tools .chamber-button:not(.live-chat-button)');
      return {bar,title:document.title,link:document.querySelector('#portal-links a[href$="/dashboard"]')?.textContent.trim(),chamberText:chamberButton.textContent.trim(),tip:chamberButton.getAttribute('data-tip'),label:chamberButton.getAttribute('aria-label'),rows:document.querySelectorAll('main .metrics').length,top:metrics?.getBoundingClientRect().y,end:metrics?.getBoundingClientRect().bottom,grid:grid.getBoundingClientRect().y,nav:nav.getBoundingClientRect().bottom,overflow:document.documentElement.scrollWidth-innerWidth,
        first:!!metrics&&Array.from(document.querySelector('main').children).filter(x=>x.offsetHeight>3)[0]===metrics,
        totals:[...(metrics?.querySelectorAll('button')||[])].map(x=>[x.querySelector('span').innerText.trim(),x.querySelector('strong').innerText.trim()])}
    }));
    if(['en','et','nl'].includes(id)&&(role==='chamber'||checkExporter)){
      record.file=[id,role,'dashboard',theme,w].join('_')+'.png';
      await page.screenshot({path:path.join(out,record.file),clip:{x:0,y:0,width:w,height:mobile?565:398}});
    }
    
    if(!record.totals.length){record.good=false;continue}
    for(const [i,[status,total]] of record.totals.entries()){
      if(i>0)await go(role+'/dashboard');
      const metric=page.locator('main .metrics button').nth(i);await metric[mobile?'tap':'click']();
      const selected=page.locator('.application-queue-tabs button[aria-selected=true]').first();await selected.waitFor();await sleep(125);
      const [tab,n]=await selected.evaluate(el=>[el.firstChild.textContent.trim(),el.querySelector('.count').innerText.trim()]);
      record.checks.push({status,total,tab,n,ok:tab===status&&n===total})
    }
    record.good=record.rows===1&&record.first&&record.top>=record.nav-1&&record.end<=record.grid+1&&record.overflow<2&&record.checks.length===4&&record.checks.every(x=>x.ok);
  }
 }catch(e){log.push({type:'dashboard',role,id,w,error:String(e).slice(0,260)})}finally{await ctx.close();save()}
}
async function accounts(browser,id,mobile){
 const ctx=await browser.newContext({viewport:{width:mobile?390:1366,height:mobile?844:930},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',locale:'en-GB'});
 const page=await ctx.newPage();page.setDefaultTimeout(5000);
 
 await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin+'/'!==base)return route.abort();
   const root=path.resolve('_site-check'),file=path.resolve(root,'.'+decodeURIComponent(url.pathname));
   if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return route.fulfill({status:404,body:'missing'});
   return route.fulfill({path:file,contentType:mime[path.extname(file)]||'application/octet-stream'});
 });

 const rec={type:'accounts',id,mobile,checks:[]};log.push(rec);
 const err=e=>rec.error=String(e).slice(0,240);page.on('pageerror',err);
 const sleep=ms=>page.waitForTimeout(ms),go=async path=>{await page.evaluate(h=>location.hash=h,'#/'+path);await sleep(230)};
 const check=(k,v)=>{rec.checks.push([k,!!v]);if(!v)throw Error('Account check '+k)};
 try{
 await page.goto(base+'index.html');await page.locator('a[href*=dashboard]').first().waitFor();
 const links=await page.locator('a[href*=dashboard]').evaluateAll(x=>x.map(a=>a.getAttribute('href')));
 check('six countries',links.length===12&&!links.some(l=>l.includes('pt.html'))&&['en','et','nl','ie','ca','mt'].every(x=>['chamber','exporter'].every(role=>links.includes('./vue/'+x+'.html#/'+role+'/dashboard'))));
 if(id!=='et-en')await page.locator('a[href="./vue/'+id+'.html#/exporter/dashboard"]').click();
 else await page.goto(base+'vue/'+id+'.html#/exporter/dashboard');
 await page.locator('main .metrics').waitFor();
 const ref=page.locator('main form input[readonly]').first(), table=page.locator('main .account-table tbody');
 async function verify(label){
 await ref.waitFor();const value=await ref.inputValue();check(label+' locked',!!value&&!(await ref.isEditable())&&await ref.isEnabled());await ref.focus();await page.keyboard.press('Control+a');await page.keyboard.press('Backspace');
 check(label+' retained',value===await ref.inputValue());return value
 }
 await go('exporter/settings/company');const orig=await verify('exporter');
 await go('chamber/setup/exporters');await table.waitFor();const known=await table.locator('tr td:first-child small').allTextContents();
 await table.locator('tr').first().click();const existing=await verify('chamber');check('matches row',known.some(v=>v.includes(existing)));
 await go('chamber/setup/exporters');await table.waitFor();await page.locator('main .new-record').first().click();
 const created=await verify('created');check('automatic reference',/^DEM\d{7}$/.test(created)&&!known.some(v=>v.includes(created))&&orig!==created);
 if(id==='en'&&!mobile){
 const form=page.locator('main form').filter({has:page.locator('input[readonly]')}).first();
 await form.locator('input[type=text]:not([readonly])').first().fill('Preview test company');
 await form.locator('input[type=email]').first().fill('sample@example.com');
 await form.locator('button.primary').last().click();await sleep(250);
 await go('chamber/dashboard');await go('chamber/setup/exporters');await table.waitFor();
 const row=table.locator('tr').filter({hasText:'Preview test company'});await row.first().waitFor();
 check('saved in test browser',(await row.first().textContent()).includes(created));
 await row.first().click();check('same after save',created===await verify('reopened'));
 }
 rec.good=true;
 }catch(e){err(e)}finally{await ctx.close();save()}
}
(async()=>{const browser=await pw.chromium.launch();const jobs=[
 ...['en','ca','et','et-en','ie','mt','nl'].flatMap(id=>[false,true].map(m=>[accounts,id,m])),
 ...['et','et-en','en','ca'].flatMap(id=>[false,true].map(m=>[run,id,m])),
 ...['en','ca','et','et-en','ie','mt','nl'].flatMap(id=>[false,true].flatMap(m=>['light','dark'].map(t=>[boards,id,m,t])))
 ];await Promise.all([1,2,3,4].map(async()=>{while(jobs.length){let [fn,id,m,t]=jobs.shift();await fn(browser,id,m,true,t)}}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1})

