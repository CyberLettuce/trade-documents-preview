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
 for(const f of ['app.js','profile.js','quick-access.js','settings.js','portal-words.js','top-navigation.css']){
  const body=fs.readFileSync(path.resolve('_site-check/vue/'+f),'utf8');
  await page.route('**/vue/'+f+'*',route=>route.fulfill({body,contentType:f.endsWith('.js')?'application/javascript':'text/css'}))
 }
 const go=async p=>{await page.evaluate(h=>location.hash='#/'+h,role+'/'+p);await delay(180);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))};
 const snap=async (type,node)=>{await page.mouse.move(0,0);await node.screenshot({path:path.join(out,[id,role,theme,w,type].join('_')+'.png')})};
 const resize=async width=>{w=width;await page.setViewportSize({width:w,height:mobile?844:800});await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await delay(95)};

 const sizes=mobile?[320,360,390,430,760]:[761,768,900,950,1024,1160,1161,1165,1170,1200,1230,1231,1260,1280,1281,1290,1300,1340,1360,1361,1366,1399,1400,1410,1440,1480,1510,1511,1600,1920];
 const expected=({nl:['Mijn werkruimte','Werkruimte-instellingen'],et:['Minu tööruum','Tööruumi seaded']})[id]||['My Workspace','Workspace settings'];
 const clean=x=>x.replaceAll('\u00ad','').trim();
 const first=selector=>page.locator(selector).first();
 const title=first('.portal-account .account-title'),summary=first('.portal-account');
 try{
  await load(page,id);await delay(650);
  for(role of ['chamber','exporter'])for(theme of ['light','dark']){
   phase='theme';await resize(mobile?390:1366);
   await go('settings/appearance');const sel=first('select:has(option[value=dark])');await sel.selectOption(theme);await delay(150);
   await go('dashboard');await first('main .metrics button').waitFor();await delay(160);
   phase='header';
   for(const width of (theme==='light'?sizes:mobile?[320,390]:[768,1161,1281,1366,1400,1920])){
    await resize(width);
    const info=await page.evaluate(()=>{
     const R=x=>x.getBoundingClientRect(),visible=x=>x.offsetWidth>0&&x.offsetHeight>0;
     const links=[...document.querySelectorAll('#portal-links a')].filter(visible),label=document.querySelector('.portal-account .account-title'),button=document.querySelector('.portal-account'),top=document.querySelector('.portal-top'),tools=document.querySelector('.portal-tools');
     const wrap=new Set(links.map(a=>Math.round(R(a).top))).size>1;
     const overlap=links.some(a=>R(a).right>R(tools).left&&R(a).top<R(tools).bottom&&R(a).bottom>R(tools).top);
     const cut=visible(label)&&(label.scrollWidth>label.clientWidth+1||R(label).right>R(button).right||R(label).left<R(button).left);
     return {wrap,overlap,cut,visible:visible(label),overflow:document.documentElement.scrollWidth>innerWidth+1,off:R(button).right>innerWidth+1||R(button).left<0,style:document.documentElement.dataset.theme,text:label.textContent,accessible:button.getAttribute('aria-label')};
    });
    log.push({type:'header',id,role,w,theme,...info,ok:!info.wrap&&!info.overlap&&!info.cut&&!info.overflow&&!info.off&&info.style===theme&&clean(info.text)===expected[0]&&clean(info.accessible)===expected[0]});
    if((theme==='light'&&[1161,1281,1400].includes(w)&&id==='nl'&&role==='chamber')||([390,1366,1920].includes(w)&&['en','nl','et'].includes(id)))await snap('header',first('.portal-top'))
   }
   phase='menu';await resize(mobile?390:1366);await summary.focus();await page.keyboard.press('Enter');await delay(200);
   const launcher=first('.portal-who button');await launcher.waitFor();const link=clean(await launcher.innerText());
   const menuOK=await first('.portal-shortcut-list').evaluate(x=>x.getBoundingClientRect().right<=innerWidth+1&&x.getBoundingClientRect().left>=-1&&x.scrollWidth<=x.clientWidth+1);
   if(['en','nl','et'].includes(id))await snap('menu',first('.portal-shortcut-list'));
   phase='dialog';await launcher.click();await first('dialog[open] .account-preferences').waitFor();await delay(170);
   const heading=clean(await first('dialog[open] h2').innerText());const action=page.locator('dialog[open] button').filter({hasText:new RegExp(expected[0],'i')}).first();const buttons=await page.locator('dialog[open] button').allInnerTexts();
   if(!await action.count()){log.push({type:'labels',role,id,theme,w,ok:false,link,heading,buttons});await page.keyboard.press('Escape');continue}
   phase='profile';await action.click();await page.waitForURL('**/settings/profile');await first('main .card h2').waitFor();await delay(250);
   const actual=await page.evaluate(()=>({headings:[...document.querySelectorAll('main h2')].map(x=>x.innerText),tabs:[...document.querySelectorAll('main button')].map(x=>x.innerText).slice(0,14),overflow:document.documentElement.scrollWidth>innerWidth+1}));
   const ok=link===expected[1]&&menuOK&&heading===expected[0]&&actual.headings.map(clean).includes(expected[0])&&actual.tabs.map(clean).includes(expected[0])&&!actual.overflow;
   log.push({type:'labels',id,role,theme,w,ok,link,heading,...actual});save()
  }
 }catch(e){error(e)}finally{save();await ctx.close()}
}
(async()=>{const browser=await pw.chromium.launch(),jobs=['nl','et','en','ca','mt','ie','et-en'].flatMap(id=>[false,true].map(m=>[id,m]));await Promise.all([1,2,3,4].map(async()=>{while(jobs.length)await qa(browser,...jobs.shift())}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1});
