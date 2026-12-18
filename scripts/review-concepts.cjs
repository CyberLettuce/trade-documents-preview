const fs=require('node:fs'),path=require('node:path'),pw=require('playwright'),out=path.resolve('qa-results');
fs.mkdirSync(out,{recursive:true});const log=[],save=()=>fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify(log));
const delay=ms=>new Promise(r=>setTimeout(r,ms)),home='https://cyberlettuce.github.io/trade-documents-preview/';
function scan(){
 const visible=e=>e&&e.clientWidth!==undefined&&e.getClientRects().length&&e.getBoundingClientRect().width&&getComputedStyle(e).visibility!=='hidden';
 const bad={},where=e=>{const parts=[];for(let i=0;i<5&&e&&e.tagName!=='BODY';i++,e=e.parentElement){parts.push(e.classList.length?'.'+[...e.classList].slice(0,2).join('.'):e.tagName.toLowerCase()+(e.matches('td,th')?e.cellIndex:''))}return parts.reverse().join(' ')};
 const add=(reason,word,e)=>{const key=reason+' '+word;if(!(key in bad))bad[key]=where(e)};
 const d=document.querySelector('dialog[open]')||document.body, walk=document.createTreeWalker(d,NodeFilter.SHOW_TEXT), range=document.createRange();
 for(let n=walk.nextNode();n;n=walk.nextNode()){
  const el=n.parentElement,s=n.textContent;
  if(!s.trim()||el.closest('script,style,svg,select,option,textarea,.sr-only,.visually-hidden,.paper-document,.document-paper,.paper-goods,.document-preview .document-artwork,.screen-reader-only,[hidden],.tooltip')||!visible(el))continue;
  if(el.getBoundingClientRect().width<3)continue;
  range.selectNodeContents(n);const rects=Array.from(range.getClientRects()).filter(r=>r.width>0.5);
  if(!rects.length)continue;
  if(rects.length>1&&rects.at(-1).top-rects[0].top>4){
    for(const match of s.matchAll(/[\p{L}\p{M}]{3,}/gu)){
     range.setStart(n,match.index);range.setEnd(n,match.index+match[0].length);
     const rows=[...range.getClientRects()].filter(r=>r.width>.5);if(rows.length>1&&rows.at(-1).top-rows[0].top>4)add('split',match[0],el)
    }
  }
  const cell=el.closest('button,td,th,.badge,.card,dialog,header');
  if(cell){const r=cell.getBoundingClientRect();if(rects.some(b=>b.x<r.left-1.5||b.right>r.right+1.5))add('leak',s.trim().slice(0,30),el)}
 }
 for(const el of d.querySelectorAll('button,th,td,h1,h2,h3,label,.card,.badge,select,input[type=search],a,.list-options,main')){
  if(!visible(el)||el.clientWidth<3||el.closest('[hidden],.visually-hidden'))continue;
  const st=getComputedStyle(el);
  if(el.scrollWidth>el.clientWidth+2&&st.overflowX!=='auto')add('wide',el.textContent.trim().slice(0,28),el);
  if(el.matches('button,th,.badge')&&el.scrollHeight>el.clientHeight+3)add('tall',el.textContent.trim().slice(0,28),el);
  if(el.matches('input[type=search]')&&el.placeholder){const c=document.createElement('canvas').getContext('2d');const p=getComputedStyle(el,'::placeholder');c.font=p.fontWeight+' '+p.fontSize+' '+p.fontFamily;
    if(c.measureText(el.placeholder).width>el.clientWidth-parseFloat(st.paddingLeft)-parseFloat(st.paddingRight)+1)add('placeholder',el.placeholder,el)}
  if(el.matches('select')&&el.selectedIndex!==-1){let t=el.selectedOptions[0].textContent;const c=document.createElement('canvas').getContext('2d');c.font=st.fontWeight+' '+st.fontSize+' '+st.fontFamily;
    if(c.measureText(t).width>el.clientWidth-parseFloat(st.paddingLeft)-parseFloat(st.paddingRight)-14)add('select',t.trim().slice(0,32),el)}
 }
 return {bad,overflow:document.documentElement.scrollWidth-innerWidth}
}async function qa(browser,id,width,role,theme='light',all=false){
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
  const data=await page.evaluate(scan);
  const x=await page.evaluate(()=>{
    const issues=[];
    for(const row of document.querySelectorAll('table tr,.vue-document-card,.detail-tabs')){
      const children=[...row.querySelectorAll(row.matches('tr')?':scope > td,:scope > th':row.matches('.vue-document-card')?'.document-choice-copy,.document-choice-marker,.document-choice-actions .icon-button':':scope > button')].map(c=>c.getBoundingClientRect()).filter(r=>r.width>1&&r.height>1);
      if(children.some((a,i)=>children.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)))issues.push(row.className||row.closest('table')?.className||'row');
    }
    return [...new Set(issues)]
  });if(x.length)data.overlap=x;log.push({label,name,...data});const active=Object.keys(data.bad).length;
  if((id==='nl'&&width<=390||id==='et'&&width===320||id==='nl'&&width===430&&n==='app2')&& (['pricing-rates','reports-bcc','user-drill','users2','detail-tabs','choices','exporter-applications','settings-users','setup-staff'].includes(n)||['app0','app2','advanced','options','overview','reports','pricing-rates','dashboard','detail','claims','setup-exporters','reports-users','stored-buyers'].includes(n)||active>0))await page.screenshot({path:path.join(out,label+'-'+n+'.png'),animations:'disabled',fullPage:false});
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
  const ch=role==='chamber',photos=id==='en'||(id==='nl'&&width===1366&&ch);
  for(let i=0;i<count;i++){
    if(!all&&i!==0&&i!==(ch?2:4))continue;
    await click(tabs.nth(i));await snap('app'+i,photos&&(i===0||i===(ch?2:4)));
  }
  await click(firstTab);
  const options=first('.application-options .list-options-toggle');await click(options);await snap('options',id==='en'&&theme==='light');await click(options);
  if(ch){await click(options);await click(first('button.further'));await snap('advanced',id==='en'&&width===1366);await click(first('.queue-shortcuts button:nth-child(3)'));await snap('unassigned',id==='en'&&width===390);await click(first('.chosen-queue'));if(await first('.chosen-queue').count())throw Error('quick filter did not clear')}
  await go('dashboard');await snap('dashboard',width===1910&&id==='en');
  const routes=['reports',...(all?['settings/profile','settings/appearance','settings/notifications','settings/samples',...(ch?['settings/details','settings/configuration','setup/content']:['settings/company','settings/defaults'])]:[]),...(all?(ch?['reports/bcc','reports/invoice','reports/single','reports/aviva','reports/audit','reports/users','claims','setup/exporters','setup/staff','setup/payments','setup/deliveries','setup/pricing','setup/workflows','settings/archive','settings/activity']:['stored/buyers','stored/exporters','stored/consignees','stored/manufacturers','stored/declarations','stored/signatories','stored/clients','settings/users','settings/signatories','reports/applications']):ch?['claims','setup/exporters']:['stored/buyers'])];
  for(const route of routes){
   name=route;await go(route);
   if(route==='reports'){await first('.results-jump').waitFor();await snap('overview',photos);await click(first('.results-jump'));await delay(200)}
   const n=route.replaceAll('/','-');await snap(n,(id==='nl'&&route==='stored/clients')||photos&&(route==='reports'||all&&['claims','setup/exporters','reports/users','stored/buyers','setup/staff','reports/invoice','reports/audit','stored/signatories'].includes(route)),true);
   if(all&&route==='claims'){
     await click(first('.claims-table tbody .reference'));await click(page.locator('dialog[open] .section-tabs button').nth(1));await snap('claim-stages');await page.keyboard.press('Escape');await delay(180);await click(page.locator('main .status-tabs button').nth(1));await snap('claims-closed');
   }
   if(all&&route==='setup/exporters'){
     await click(first('.account-table tbody .reference'));await snap('exporter-details');await click(page.locator('.exporter-identity+.section-tabs button').nth(1));await snap('exporter-applications',id==='en'&&width===1366)
   }
   if(all&&route==='setup/pricing'){
     await click(first('.records-table tbody .reference'));await snap('pricing-rates',id==='en'&&width<=1366);await page.keyboard.press('Escape');await delay(150);
   }
   if(all&&route==='reports/users'&&width<650){
     const drill=first('#report-results details');if(await drill.count()&&await drill.isVisible()){
        await click(drill.locator('summary'));await click(drill.locator('button').first());await snap('user-drill');await page.keyboard.press('Escape');await delay(140)
     }
   }
   if(all&&route==='reports/users'&&width>=1366){
     await click(first('.performance-table tbody .reference'));await snap('report-records',id==='en'&&width===1366);await page.keyboard.press('Escape');await delay(180)
   }
   if(route==='reports/users'){const choices=page.locator('#report-results .section-tabs button');for(let i=1;i<await choices.count();i++){await click(choices.nth(i));await snap('users'+i,false,true)}}
  }
 if(all){name='detail';await go('applications');await click(first('table.application-table .application-reference-link'));await delay(550);await snap('detail');const target=first(ch?'#pack-details-panel .detail-tabs':'.vue-document-chooser');if(await target.count()){await target.evaluate(t=>t.scrollIntoView({behavior:'instant',block:'center'}));await snap(ch?'detail-tabs':'choices')}}
 }catch(e){err(e);await page.screenshot({path:path.join(out,'fail-'+label+'.png')}).catch(()=>{})}finally{save();await ctx.close()}
}
(async()=>{const browser=await pw.chromium.launch(),jobs=[["nl",320,"chamber","light",true],["nl",320,"exporter","light",true],["nl",360,"chamber","dark",true],["nl",360,"exporter","dark",true],["nl",390,"chamber","light",true],["nl",390,"exporter","light",true],["nl",430,"chamber","light",true],["nl",430,"exporter","light",true],["et",320,"chamber","light",true],["et",320,"exporter","light",true],["et",360,"chamber","dark",true],["et",360,"exporter","dark",true],["et",390,"chamber","light",true],["et",390,"exporter","light",true],["et",430,"chamber","light",true],["et",430,"exporter","light",true],["en",320,"chamber","light",true],["en",320,"exporter","light",true],["en",360,"chamber","dark",true],["en",360,"exporter","dark",true],["en",390,"chamber","light",true],["en",390,"exporter","light",true],["en",430,"chamber","light",true],["en",430,"exporter","light",true]];await Promise.all([1,2,3,4,5].map(async()=>{while(jobs.length)await qa(browser,...jobs.shift())}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1})
