function measure({id,name,w,theme}){
const round=Math.round,show=el=>el&&el.getBoundingClientRect().width>0&&el.getBoundingClientRect().height>0&&el.checkVisibility({checkVisibilityCSS:true,checkOpacity:true})&&getComputedStyle(el).clipPath!=='inset(50%)'&&el.offsetWidth>2,style=e=>getComputedStyle(e),tag=e=>e.tagName.toLowerCase()+'.'+String(e.getAttribute('class')||'').trim().replace(/ +/g,'.').slice(0,58),rgba=c=>{if(!c.startsWith('rgb')){const ctx=document.createElement('canvas').getContext('2d');ctx.fillStyle=c;ctx.fillRect(0,0,1,1);const [r,g,b,a]=ctx.getImageData(0,0,1,1).data;return [r,g,b,a/255]}const [r,g,b,a=1]=c.match(/[\d.]+/g).map(Number);return [r,g,b,a]},mix=(a,b)=>{const alpha=a[3]+b[3]*(1-a[3]);return alpha?[0,1,2].map(i=>(a[i]*a[3]+b[i]*b[3]*(1-a[3]))/alpha).concat(alpha):[0,0,0,0]},lum=c=>c.slice(0,3).map(v=>v/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0),ratio=(a,b)=>{const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)},hex=c=>'#'+c.slice(0,3).map(n=>round(n).toString(16).padStart(2,'0')).join(''),bad={},states={},ignore=[],totals={},ctxCache=new Map();
function check(el,kind,c,threshold,txt,outside=false){
 const s=style(el),deactivated=el.closest(':disabled,[aria-disabled=true]');if(deactivated&&kind!=='text')return;
 let fg=rgba(c),bg=[0,0,0,0],unknown=false;
 for(let x=el;x;x=x.parentElement){
  const st=style(x);
  if(x!==el||!outside){if(st.backgroundImage!=='none'&&bg[3]<1)unknown=true;const base=rgba(st.backgroundColor);fg=mix(fg,base);bg=mix(bg,base)}
  const alpha=Number(st.opacity);bg[3]*=alpha;fg[3]*=alpha
 }
 const canvas=[255,255,255,1];fg=mix(fg,canvas);bg=mix(bg,canvas);
 if(unknown){ignore.push(tag(el));return}
 const val=ratio(fg,bg),label=kind+(deactivated?'-inactive':''),pair=hex(fg)+'/'+hex(bg);
 totals[label]=(totals[label]||0)+1;
 if(kind==='text'&&el.closest('.badge,.pill,.status,.notice,.error,[role=alert],[role=status],.status-pill'))states[tag(el)+' '+pair+' '+txt.slice(0,29)]=+val.toFixed(3);
 if(val<threshold){const k=label+' '+pair+' '+tag(el);bad[k]??={t:txt.slice(0,42),n:0,v:+val.toFixed(3),on:tag(el.parentElement||el)};bad[k].n++}
}
let all=Array.from(document.querySelectorAll('body *')),overflow=[],small=[],icons=[];
for(const e of all){
 if(!show(e)||e.closest('svg,script,style,.sr-only,.visually-hidden,.screen-reader-only'))continue;
 const s=style(e),c=s.color,sz=parseFloat(s.fontSize),min=sz>=24||sz>=18.66&&parseInt(s.fontWeight)>=700?3:4.5;
 const txt=Array.from(e.childNodes).filter(x=>x.nodeType===3).map(x=>x.textContent.trim()).join('')|| (e.matches('select')?e.selectedOptions[0]?.textContent:e.matches('input,textarea')&&!['checkbox','radio','file','hidden'].includes(e.type)?e.value:'');
 if(txt)check(e,e.matches('.arab-watermark[aria-hidden=true]')?'decorative':'text',c,min,txt);if(e.matches('button:enabled')&&parseFloat(s.borderLeftWidth)>0&&rgba(s.borderLeftColor)[3]>0)check(e,'buttonEdge',s.borderLeftColor,3,e.innerText||e.ariaLabel||'',true);
 if(e.placeholder&&!e.value){const ph=getComputedStyle(e,'::placeholder');check(e,'placeholder',ph.color,min,e.placeholder)}
 if(e.matches('input,select,textarea')&&!['checkbox','radio','file','hidden','range','color'].includes(e.type)&&parseFloat(s.borderTopWidth)>0)check(e,'border',s.borderTopColor,3,e.outerHTML.slice(0,42),true);
 if(e.matches('button,a,[role=button],input,textarea,select,summary')&&!e.matches(':disabled')){
 const rect=e.getBoundingClientRect();if((rect.width<23.99||rect.height<23.99)&&small.length<10)small.push([tag(e),round(rect.width),round(rect.height),(e.innerText||e.title||e.ariaLabel||'').slice(0,22)]);
 if(!e.innerText?.trim()&&e.querySelector('svg')&&e.matches('button,a')){check(e,'icon',c,3,e.title||e.ariaLabel||'');if(icons.length<24)icons.push([tag(e.parentElement),e.title||e.ariaLabel||''])}
 }
 if(e.matches(':focus-visible')&&parseFloat(s.outlineWidth))check(e,'focus',s.outlineColor,3,e.title||txt||'',true);
 if(e.getBoundingClientRect().right>innerWidth+1&&overflow.length<6&&!e.closest('.table-scroll,.preview-scroll'))overflow.push(tag(e))
}
const navH=document.querySelector('.portal-top')?.clientHeight; const overlap=[...document.querySelectorAll('.chamber-row-tools button,.portal-tools button,.document-tool')].filter(b=>{const r=b.getBoundingClientRect();if(r.width<1)return false;const p=b.closest('td,.pdf-controls,.portal-top')?.getBoundingClientRect();return p&&(r.x<p.x-2||r.right>p.right+2)}).map(b=>b.ariaLabel);const cells=Array.from(document.querySelectorAll('.chamber-row-tools')).map(x=>[...x.children].map(b=>b.dataset.action+'/'+b.getBoundingClientRect().width)).slice(0,5);
const geom=q=>{const e=document.querySelector(q);if(!e)return null;const r=e.getBoundingClientRect();return [round(r.left),round(r.top),round(r.width),round(r.height)]};
return {id,name,w,theme:document.documentElement.dataset.theme,totals,bad,navH,overlap,cells,states,small,icons,skipped:ignore.length,over:document.documentElement.scrollWidth-innerWidth,overflow,layout:['.review-layout','.pack-files','.document-pane','#pack-details-panel','.document-pane .native-paper','.document-pane .paper-space'].map(geom),info:(document.querySelector('main')?.innerText||'').slice(0,96)}
}
const fs=require('node:fs'),path=require('node:path'),pw=require('playwright'),out=path.resolve('qa-results');
fs.mkdirSync(out,{recursive:true});
const http=require('node:http'),root=path.resolve('_site-check');
const server=http.createServer((req,res)=>{
 const name=new URL(req.url,'http://localhost').pathname;
 const file=path.resolve(root,'.'+name+(name.endsWith('/')?'index.html':''));
 if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return res.writeHead(404).end();
 const types={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.woff2':'font/woff2','.json':'application/json'};
 res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream'});
 fs.createReadStream(file).pipe(res);
});

let base;const log=[], portals=['en','et','nl','pt','ca','ie','mt','et-en'];
const storeLog=()=>fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify(log));
const routes={
 chamber:['dashboard','applications','setup/exporters','setup/exporters/account-1','setup/content','setup/staff','setup/payments','setup/deliveries','setup/pricing','setup/workflows','reports','reports/bcc','reports/invoice','reports/audit','reports/aviva','reports/single','reports/users','claims','settings/profile','settings/appearance','settings/details','settings/configuration','settings/staff','settings/notifications','settings/archive','settings/activity','settings/samples','applications/sample-0','applications/sample-12'],
 exporter:['dashboard','applications','stored/buyers','stored/exporters','stored/consignees','stored/manufacturers','stored/declarations','stored/signatories','stored/clients','reports','reports/applications','settings/profile','settings/appearance','settings/defaults','settings/signatories','settings/company','settings/users','settings/notifications','settings/samples',...['coo','arab','ata','eur','eurmed','iic','invoice','upload'].map(t=>'applications/sample-draft-20261117-'+t)]
};
const fail=(id,name,e)=>{log.push({id,name,error:String(e).slice(0,350)});storeLog()};
async function runSite(browser,id){
 const full=id==='en',nl=id==='nl',local=['et','pt'].includes(id);
 for(const theme of ['dark','light']){
 const ctx=await browser.newContext({viewport:{width:1366,height:860},reducedMotion:'reduce'}),p=await ctx.newPage();
 await ctx.addInitScript(({id,theme})=>localStorage.setItem('trade-documents-vue-comparison-v1:'+id+'-ui',JSON.stringify({theme})),{id,theme});
 p.setDefaultTimeout(3200);p.on('pageerror',e=>fail(id,p.url(),e));
 const L=q=>p.locator(q),sleep=n=>p.waitForTimeout(n);
 const snap=async(name,widths,shot=false)=>{for(const w of widths){
  if(w!==p.viewportSize().width)await p.setViewportSize({width:w,height:860});await sleep(65);
  const m=await p.evaluate(measure,{id,name,w,theme});log.push(m);
  if((full&&theme==='dark'&&name==='chamber/applications'&&w===320)||shot||(id==='en'&&theme==='dark'&&['chamber/setup','chamber/applications/Approved','exporter/applications/sample-draft-20261117-coo'].includes(name))||(id==='nl'&&name==='chamber/applications'&&theme==='dark'))await p.screenshot({path:path.join(out,[id,theme,name.replaceAll('/','-'),w].join('_')+'.jpg'),quality:88,timeout:4400});
 }};
 const go=async name=>{await p.evaluate(s=>location.hash='#/'+s,name);await sleep(98)};
 await p.goto(base+'vue/'+id+'.html#/chamber/dashboard',{timeout:20000});await sleep(370);
 for(const role of ['chamber','exporter']){
 const tasks=full?[...routes[role],'settings',...(role==='chamber'?['setup','applications/Approved','applications/Rejected']:[])]:['dashboard','applications','settings',...(role==='chamber'?['setup','applications/sample-0','setup/exporters/account-1','applications/Approved']:['settings/defaults','stored/clients','applications/sample-draft-20261117-ata'])];
 for(const target of tasks){const name=role+'/'+target;try{
 await go(name);if(target.includes('sample'))await sleep(145);
 await snap(name,full||nl||local?[1366,320]:[1366], (full&&(theme==='dark'&&['dashboard','applications','settings','reports','settings/signatories','settings/defaults','setup/exporters/account-1','applications/sample-draft-20261117-ata','claims','setup/staff'].includes(target)||['applications/sample-0','applications/sample-12'].includes(target)))||(nl&&target==='applications/sample-0'&&theme==='dark'));
 }catch(e){fail(id,name,e)}}
 storeLog();
 }
const inspectWorkflows=async()=>{
 const check=(message,ok,detail='')=>{if(!ok)fail(id,theme+' '+message,detail||'failed');else log.push({id,theme,passed:message})},click=async q=>{await L(q).first().click({timeout:2400});await sleep(140)},escape=async()=>{await p.keyboard.press('Escape');await sleep(120)};
 const dialog='dialog[open]',width=async w=>{await p.setViewportSize({width:w,height:860});await sleep(98)};
 const test=async(name,callback)=>{try{await width(1366);await callback()}catch(e){fail(id,theme+' '+name,e);await escape()}};
 const focused=async(q,label)=>{
 const button=L(q).first();await button.focus();await p.keyboard.press('Shift+Tab');await p.keyboard.press('Tab');await sleep(150);
 const state=await button.evaluate(el=>{const s=getComputedStyle(el),r=el.getBoundingClientRect(),at=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return[document.activeElement===el,el.matches(':focus-visible'),s.outlineStyle,at&&el.contains(at)]});
 check(label+' keyboard focus',state[0]&&state[1]&&state[2]!=='none'&&state[3],JSON.stringify(state));await snap('focus-'+label,[1366]);
 await button.hover();await sleep(280);await snap('hover-'+label,[1366]);await p.mouse.move(10,400)
 };
 for(const role of ['chamber','exporter']){
 await test(role+' navigation',async()=>{
  await go(role+'/dashboard');await click('#portal-links a[href$="/settings"]');
  check(role+' default profile',await L('main .section-picker select').first().inputValue()==='profile',await L('main').innerText().then(x=>x.slice(0,65)));
  if(role==='chamber'){await click('#portal-links a[href$="/setup"]');check('Chamber Content default',await L('main .section-picker select').first().inputValue()==='content')}
  await click('.live-chat-button');check(role+' chat opens',await L(dialog+' textarea,'+dialog+' input').count()>0);
  await snap(role+'/chat',full?[1366,390,320]:[1366],full&&theme==='dark');await escape();await width(1366);
  await click('.portal-account');await snap(role+'/account-menu',[1366,320]);await escape()
 });
 }
 await test('portal scope',async()=>{
  await go('chamber/setup/exporters/account-1');const agent=L('main input[type=checkbox]').count();
  check('Agent checkbox',((await agent)>1)===nl,String(await agent));
  await go('exporter/stored/clients');const choice=await L('main .section-picker select').first().inputValue();check('Clients deep link',nl?choice==='clients':choice==='buyers',choice);
  await go('exporter/settings/signatories');await sleep(170);
  const edit='.records-table td .icon-button';check('Signatory pencil',await L(edit+' svg').count()>0&&(await L(edit).first().getAttribute('data-tip'))!=='View');
  await click(edit);check('Edit form',await L(dialog+' input:not([disabled])').count()>0);await snap('exporter/edit-signatory',[1366,390],full&&theme==='dark');await escape()
 });
 await test('document review',async()=>{
  await go('chamber/applications/sample-0');await L('#pack-document-preview').waitFor();await sleep(180);
  const toggle='[aria-controls=pack-document-preview]',panes=['#pack-page-list','#pack-document-preview','#pack-details-panel'];
  check('NL-only visibility switch',await L(toggle).count()===(nl?1:0)&&await L('[aria-controls=pack-page-list],[aria-controls=pack-details-panel]').count()===0);
  if(nl){await click(toggle);check('Dutch preview hides independently',!(await L(panes[1]).isVisible())&&await L(panes[0]).isVisible()&&await L(panes[2]).isVisible());await click('#pack-page-list button');check('File restores preview',await L(panes[1]).isVisible())}
  for(let w of [1366,390,320]){await width(w);const rects=await Promise.all(panes.map(q=>L(q).boundingBox()));
   check('Panels '+w,rects.every(r=>r&&r.width>100&&r.x>=0&&r.x+r.width<=w+1)&&(w>900?rects[1].width>rects[2].width:rects[2].y>=rects[1].y+rects[1].height-1),JSON.stringify(rects))}
  if(full&&theme==='dark')await snap('chamber/review-sizing',[1920,1440,1366,1280,1100,1024,901,900,768,600,390,320],true);
  await width(1366);const zoom=L('.document-preview-component > .pdf-controls select').last();
  await zoom.selectOption('page');await sleep(170);await snap('chamber/fit-page',[1366],full&&theme==='dark');await zoom.selectOption('width');
  await click('#pack-page-list button:nth-of-type(2)');await sleep(250);await snap('chamber/attachment',[1366,320],full&&theme==='dark');await width(1366);
  await click('#pack-page-list button');await click('#pack-details-panel .detail-tabs button:nth-child(2)');await snap('chamber/summary',[1366,320],full&&theme==='dark')
 });
 await test('table actions',async()=>{
  await go('chamber/applications');await L('.chamber-row-tools').first().waitFor();
  const tabs=L('main [role=tablist] button');const num=await tabs.count();check('Chamber tabs',num>4,num);
  for(let i=0;i<num;i++){
    await width(1366);await tabs.nth(i).click();await sleep(155);
    await snap('chamber/status-'+i,full||nl?[1366,768,390,320]:[1366],(full||nl)&&[0,2].includes(i)&&theme==='dark');
    if(i===0&&full&&theme==='dark')await snap('chamber/queue-compact',[320],true);
    const buttons=await L('.chamber-row-tools button').evaluateAll(els=>els.map(e=>[e.dataset.action,!!e.querySelector('svg'),e.getBoundingClientRect().width,e.getBoundingClientRect().height,!!e.ariaLabel,!!e.dataset.tip]));
    check('Visible named action icons '+i,buttons.every(o=>o[1]&&o[2]>=24&&o[3]>=24&&o[4]&&o[5]),JSON.stringify(buttons.slice(0,5)))
  }
  await width(1366);await tabs.first().click();await sleep(160);
  if(full){await focused('[data-action=open]','Review');await focused('[data-action=print]','Print');}
  await click('[data-action=print]');check('Print dialog',await L(dialog).count()>0);await snap('chamber/print',[1366,320]);await escape();await width(1366);
  await click('[data-action=exporter]');check('Exporter details dialog',await L(dialog).count()>0);await snap('chamber/exporter-info',[1366,320]);await escape();await width(1366);
  await click('[data-action=open]');check('Review opens',await L('#pack-details-panel').count()>0);
 });
 if(full||nl)await test('fresh draft defaults',async()=>{
  await go('exporter/settings/defaults');const sel=L('.default-application-fields select');
  for(const [i,value] of ['ATA Carnet','France','eXpress','signatory-1','delivery-3'].entries())await sel.nth(i).selectOption(value);
  await L('.default-application-fields input').fill('Leeds');await click('main .card button.primary');await sleep(650);await p.reload();await sleep(400);
  check('Defaults persist',await sel.first().inputValue()==='ATA Carnet'&&await sel.nth(4).inputValue()==='delivery-3');
  await go('exporter/applications');await click('main button.primary');const form=L('dialog[open] form');
  const inputs=form.locator('input');await inputs.first().fill('QA-NEW-DRAFT');await form.locator('button.primary').click();await sleep(900);
  const result=await p.evaluate(id=>{let all=JSON.parse(localStorage.getItem('trade-documents-vue-comparison-v1:'+id));const r=all?.records?.find(r=>r.yourReference==='QA-NEW-DRAFT');return r&&[r.document,r.destination,r.service,r.exporterSignatory,r.deliveryId,r.place,all.records.filter(v=>v.place==='Leeds').length]},id);
  check('New draft uses six defaults',JSON.stringify(result)===JSON.stringify(['ATA Carnet','France','eXpress','signatory-1','delivery-3','Leeds',1]),JSON.stringify(result))
 });
if(theme==='dark'&&(full||nl||local)){
 await test('header widths',async()=>{
  await go('chamber/applications');await L('.live-chat-button').waitFor();
  const widths=[320,375,430,768,1000,1180,1280,1366,1440,1680];
  for(const role of ['chamber','exporter']){
   await go(role+'/dashboard');
   for(const w of widths){
    await width(w);
    const bounds=await p.evaluate(()=>{
     const items=['.portal-home','.live-chat-button span:not(.icon)','.chamber-button:not(.live-chat-button)','.portal-account'].map(q=>document.querySelector(q)?.getBoundingClientRect());
     const header=document.querySelector('.portal-top').getBoundingClientRect(),chat=document.querySelector('.live-chat-button');
     return {ok:items.every((r,i)=>r&&r.width>0&&r.right<=innerWidth+1&&(!i||r.x>=items[i-1].right-1))&&document.querySelector('.portal-tools-divider')?.getBoundingClientRect().width===1&&document.querySelector('.portal-tools-divider')?.getBoundingClientRect().height>=20,height:header.height,items:items.map(r=>r&&[r.x,r.width])}
    });check(role+' chat text and divider '+w,bounds.ok,JSON.stringify(bounds));
    if((full&&[320,390,1366].includes(w))||(local&&[320,1366].includes(w)))await snap(role+'/header',[w],true);
   }
  }
 });
 await test('resized text',async()=>{
   await p.addStyleTag({content:'html {font-size:200%!important}'});
   for(let key of ['chamber/applications','chamber/applications/sample-0','exporter/settings/defaults','exporter/applications']){
    await go(key);await snap('text-200/'+key,[1366,768],false)
   }
 });
}
};
await inspectWorkflows();storeLog();
 await ctx.close()
 }
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port+'/';const b=await pw.chromium.launch();const queue=[...portals]; await Promise.all([1,2,3].map(async()=>{while(queue.length){const id=queue.shift();try{await runSite(b,id)}catch(e){fail(id,'browser',e)}}}));
 await b.close();server.close();storeLog();
})().catch(e=>{fail('main','runner',e);process.exit(1)});
