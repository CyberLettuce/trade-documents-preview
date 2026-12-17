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

 const assert=require('node:assert/strict'),w=mobile?390:1660;
 let step='load',run={id,w,steps:[]};
 const wait=n=>page.waitForTimeout(n),L=q=>page.locator(q).first(),ref='main .fields-grid .form-field > input[readonly]',name='main .fields-grid .form-field input:not([readonly])';
 page.on('pageerror',e=>log.push({id,w,error:e.message.slice(0,190)}));
 const go=async route=>{step=route;await page.evaluate(h=>location.hash='#/'+h,route);await wait(260);};
 const click=async q=>{await L(q)[mobile?'tap':'click']();await wait(240)};
 const validate=async(label,expected,picture=false)=>{
   step=label;await L(ref).waitFor({timeout:5300});await wait(100);
   const code=await L(ref).inputValue();if(expected)assert.equal(code,expected);assert.match(code,/^DEM\d{7}$/);
   assert.equal(await L(ref).isEditable(),false);assert.equal(await L(ref).isEnabled(),true);
   await L(ref).focus();await L(ref).press('End');await page.keyboard.type('91');await L(ref).press('Backspace');
   assert.equal(await L(ref).inputValue(),code);
   const selected=await L(ref).evaluate(x=>{x.select();return x.value.slice(x.selectionStart,x.selectionEnd)});assert.equal(selected,code);
   if(label==='chamber'&&id==='en')await L(ref).screenshot({path:path.join(out,'selected-'+w+'.png')});
   const colours=await L(ref).evaluate(x=>{const normal=getComputedStyle(x),selected=getComputedStyle(x,'::selection');x.setSelectionRange(0,0);x.blur();return [normal.color,normal.backgroundColor,selected.color,selected.backgroundColor]});
   run.colours=colours;
   run.steps.push([label,code,await L(ref).getAttribute('aria-label')]);
   if(picture&&['en','et','nl'].includes(id)){
    const file=id+'_'+label+'_'+w+'.png';
    await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await wait(220);
    await page.screenshot({path:path.join(out,file),clip:{x:0,y:0,width:w,height:mobile?760:530}});
   }
   return code
 };
 const submit=async()=>{await L(ref).evaluate(x=>{x.value='Edited reference';x.dispatchEvent(new Event('input',{bubbles:true}));x.dispatchEvent(new Event('change',{bubbles:true}))});await click('main form button.primary');await wait(420)};
 try{
  await page.goto(base+'vue/'+id+'.html#/chamber/setup/exporters/account-1');await L('.portal-top').waitFor({timeout:12000});await page.evaluate(()=>document.fonts.ready);
  if(mobile){await go('chamber/settings/appearance');await L('select:has(option[value=dark])').selectOption('dark');await go('chamber/setup/exporters/account-1')}
  const old=await validate('chamber','DEM0053204',true);
  await L(name).fill('Chamber sample update');await submit();await page.reload();await validate('chamber-reload',old);assert.equal(await L(name).inputValue(),'Chamber sample update');
  await go('exporter/settings/company');await validate('company',old,true);assert.equal(await L(name).inputValue(),'Chamber sample update');
  await L(name).fill('Exporter sample update');await submit();await page.reload();await validate('company-reload',old);assert.equal(await L(name).inputValue(),'Exporter sample update');
  await go('chamber/setup/exporters/account-1');await validate('shared',old);assert.equal(await L(name).inputValue(),'Exporter sample update');
  await go('chamber/setup/exporters');await click('main .new-record');const fresh=await validate('new',null,true);assert.notEqual(old,fresh);
  await L(name).fill('New sample exporter');await L('main input[type=email]').fill('newexporter@example.com');await submit();
  await go('chamber/dashboard');await go('chamber/setup/exporters');
  const row=page.locator('main .account-table tbody tr').filter({hasText:'New sample exporter'}).first();await row.waitFor();await row.locator('button').last().click();await validate('new-saved',fresh);
  await go('exporter/applications/sample-draft-20261117-ata');const draft=L('.editor-fields .form-field input[type=text]');await draft.waitFor();
  assert(await draft.isEditable());const prev=await draft.inputValue();await draft.fill('MY-APPLICATION-123');assert.equal(await draft.inputValue(),'MY-APPLICATION-123');
  run.draft=[await draft.getAttribute('aria-label'),prev];run.ok=true
 }catch(e){run.error=String(e).slice(0,330);run.step=step;run.here=page.url();run.tail=await page.locator('main').innerText({timeout:1000}).then(x=>x.slice(0,115)).catch(()=>null)}
 finally{log.push(run);await ctx.close();save()}
}
(async()=>{const b=await pw.chromium.launch();const jobs=['en','et','et-en','ca','ie','mt','nl','pt'].flatMap(id=>[false,true].map(m=>[id,m]));await Promise.all([1,2,3,4].map(async()=>{while(jobs.length)await run(b,...jobs.shift())}));await b.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1})

