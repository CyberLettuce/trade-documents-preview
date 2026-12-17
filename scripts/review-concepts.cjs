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

async function notifications(browser,id,role,mobile){
 const w=mobile?390:1366;const ctx=await browser.newContext({viewport:{width:w,height:mobile?844:768},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',locale:'en-GB'});
 const page=await ctx.newPage();page.setDefaultTimeout(9300);let phase='start',theme='light';
 const err=e=>log.push({error:String(e).slice(0,360),id,role,w,theme,phase});
 page.on('pageerror',err);
 const go=async p=>{await page.evaluate(h=>location.hash='#/'+h,role+'/'+p);await delay(230)};
 const first=s=>page.locator(s).first(),click=async s=>{await first(s).click();await delay(95)};
 const open=async()=>{await click('.portal-launcher .portal-account');await page.locator('.shortcut-grid button').filter({hasText:/Notifications|Meldingen|Teavitused/}).first().click();await page.mouse.move(1,1);await first('dialog[open]').waitFor();await delay(265)};
 const shot=async mode=>{const file=[id,role,theme,w,mode].join('_')+'.png';await first('dialog[open]').screenshot({path:path.join(out,file)})};
 const assert=(v,m)=>{if(!v)throw Error(m)};
 const read=async()=>page.evaluate(()=>{const dialog=document.querySelector('dialog.notice-panel'),r=x=>x.getBoundingClientRect(),v=x=>x.offsetWidth>0&&x.offsetHeight>0,
 list=dialog.querySelector('.notice-list'),rows=[...dialog.querySelectorAll('li')],btns=[...dialog.querySelectorAll('button')].filter(v);
 let cut=[...dialog.querySelectorAll('span,button,div,li,ul')].filter(v).filter(x=>!x.classList.contains('visually-hidden')&&x.scrollWidth>x.clientWidth+2).map(e=>e.className);
 const small=btns.filter(x=>r(x).height<24||r(x).width<24).map(x=>x.className);
 const overlap=rows.filter(li=>r(li.firstElementChild).right>r(li.lastElementChild).left+1).length;
 return {title:dialog.querySelector('h2').innerText,tools:dialog.querySelector('.notice-tools').innerText,language:document.documentElement.lang,total:rows.length,unread:dialog.querySelectorAll('.is-unread').length,cut,small,overlap,
    outside:r(dialog).left<0||r(dialog).top<0||r(dialog).bottom>innerHeight+1||r(dialog).right>innerWidth+1,
    theme:document.documentElement.dataset.theme,
    rows:[...new Set(rows.map(li=>li.querySelector('.state-label,.notice-event')?.innerText))]};});
 const check=async size=>{await page.setViewportSize({width:size,height:mobile?844:768});await delay(120);const info=await read();log.push({type:'layout',id,role,w:size,mode:theme,...info});assert(info.total>0,'no items')};
 try {
  if(false){
   phase='before';await load(page,id);await delay(620);await go('dashboard');await open();await shot('before');await page.keyboard.press('Escape');
  }
  phase='start preview';
  for(const file of ['pages.js','portal-words.js','top-navigation.css']){
   const body=fs.readFileSync(path.resolve('_site-check/vue/'+file),'utf8');
   await page.route('**/vue/'+file+'*',route=>route.fulfill({body,contentType:file.endsWith('.js')?'application/javascript':'text/css'}));
  }
  await load(page,id);await delay(630);
  
  for(theme of ['dark']){
   phase='theme';await go('settings/appearance');await first('select:has(option[value=dark])').selectOption(theme);await delay(180);await go('dashboard');
   phase='open preview';await open();await first('dialog.notice-panel[open]').waitFor();await check(w);
   
   await check(mobile?320:768);await page.setViewportSize({width:w,height:mobile?844:768});await delay(100);
   if(false){
    phase='accessibility';
    const issues=await page.evaluate(async()=>{let r=await window.axe.run(document.querySelector('dialog.notice-panel'),{runOnly:{type:'rule',values:['color-contrast','button-name','aria-valid-attr-value','aria-dialog-name','aria-allowed-attr','aria-required-attr','target-size']}});return r.violations.map(v=>[v.id,v.nodes.length,v.nodes[0].failureSummary?.slice(0,160),v.nodes[0].target])});log.push({type:'axe',issues,id,role,w,theme});
   }
   if(theme==='light'){await page.keyboard.press('Escape');await delay(130);assert(!await first('dialog.notice-panel').isVisible(),'Escape failed')}
  }
  phase='read';const before=await read();const ref=await first('.notice-copy .notice-detail').textContent();
  await click('.notice-read');assert((await read()).unread===before.unread-1,'mark read failed');
  await click('.notice-read');assert((await read()).unread===before.unread,'mark unread failed');
  await click('.notice-filters button:nth-child(2)');await click('.notice-read');assert((await read()).total===before.total-1,'unread filter failed');
  phase='undo';await click('.notice-dismiss');assert((await read()).total===before.total-2,'dismiss failed');
  await click('.notice-undo button');assert((await read()).total===before.total-1,'undo failed');
  phase='bulk';await click('.notice-all');assert((await read()).unread===0&&await first('.notice-empty').isVisible(),'mark all failed');
  await click('.notice-empty button');assert((await read()).total===before.total,'show all failed');
  phase='reopen';await page.keyboard.press('Escape');await delay(170);await page.reload({waitUntil:'domcontentloaded'});await delay(720);await open();assert((await read()).unread===0,'read state not saved');assert(!await first('.portal-account .account-unread').count(),'unread indicator remained');
  phase='follow';await first('.notice-open').focus();await page.keyboard.press('Enter');await page.waitForURL('**/applications/*');await delay(420);assert(!await first('dialog.notice-panel').isVisible(),'follow link failed');
  log.push({type:'actions',id,role,w,ok:true})
 }catch(e){err(e);await page.screenshot({path:path.join(out,'fail-'+id+'-'+role+'-'+w+'.png')}).catch(()=>{})}finally{save();await ctx.close()}
}
(async()=>{const browser=await pw.chromium.launch(),jobs=['en','nl','et','ca','mt','ie','et-en'].flatMap(id=>['chamber','exporter'].flatMap(role=>[false,true].map(m=>[id,role,m])));await Promise.all([1,2,3,4].map(async()=>{while(jobs.length){const args=jobs.shift();await notifications(browser,...args)}}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1});
