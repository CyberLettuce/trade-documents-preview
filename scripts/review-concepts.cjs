function scanPage({id,name,w}){
 const root=document.querySelector('dialog[open]:last-of-type')||document.body,$=(q,node=root)=>node.querySelector(q),all=(q,node=root)=>[...node.querySelectorAll(q)],box=e=>e.getBoundingClientRect(),vis=e=>e&&!!(e.offsetHeight||e.getClientRects().length)&&getComputedStyle(e).visibility!=='hidden',tidy=s=>(s||'').replace(/[\s\u00a0]+/g,' ').replace(/\u00ad/g,'').trim();
 const hits=[],labels=new Set(),fields=new Set(),attrs=new Set(),seen=new Set();
 const add=(kind,e,more)=>{const val=tidy(e.innerText||e.placeholder||e.ariaLabel||e.value).slice(0,86),where=e.tagName+'.'+String(e.className||e.parentElement.className||'').slice(0,50);const k=kind+' '+where;if(!seen.has(k)&&hits.length<32){hits.push([kind,where,val,more]);seen.add(k)}};
 const skip='[translate="no"],script,style,svg,canvas,option,.visually-hidden,.sr-only,.certificate-sheet,.document-paper,.paper-sheet,.paper-page,.paper-content,.paper-artwork,.signature-thumb,.pdf-text-layer';
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;
 while(n=walker.nextNode()){
   const s=tidy(n.nodeValue),e=n.parentElement;
   if(!/[a-zA-ZÀ-ž]{2}/.test(s)||e.closest(skip)||!vis(e)||s.length>420)continue;
   labels.add(s);
   if(e.closest('button,summary,label,h1,h2,h3,a,legend,th,.badge'))fields.add(s);
 }
 for(const el of all('input[placeholder],textarea[placeholder],[aria-label],[data-tip]')){if(!vis(el)||el.closest(skip))continue;for(let a of ['aria-label','placeholder','data-tip'])if(el.getAttribute(a))attrs.add(tidy(el.getAttribute(a)).slice(0,130))}
 for(const el of all('button,a[href],th,td,h1,h2,h3,label,legend,.badge,.card-heading,.outline-label,.column-sort-button span,.chamber-block,.section-tabs,.portal-home,.queue-shortcuts,.button-row,summary,.field,.portal-setting,.application-options,.detail-tabs,.report-metric-label, .work-row, .attention,.editor-fields,.dashboard-grid,.table-card')){
   if(!vis(el)||el.closest(skip)||el.clientWidth<2)continue;
   const x=el.scrollWidth-el.clientWidth,y=el.scrollHeight-el.clientHeight;
   if(x>3||y>4)add('overflow',el,[x,y]);
   if(el.matches('button,label,th,a,.badge,.outline-label,h2,h3') && el.innerText?.length>=5&&el.offsetHeight>26&&el.offsetWidth<210){
     for(const t of el.childNodes)if(t.nodeType===3&&t.textContent.trim().length>4){
      const r=document.createRange();r.selectNodeContents(t);let rects=[...r.getClientRects()].filter(x=>x.width>1);const lines={};for(let rect of rects)lines[Math.round(rect.y)]=(lines[Math.round(rect.y)]||0)+rect.width;if(Object.values(lines).length>1&&Object.values(lines).some(w=>w<14))add('fragment',el,Object.values(lines).map(n=>Math.round(n)));
     }
   }
 }
 for(const el of all('select')){if(vis(el)&&!el.closest(skip)&&el.selectedOptions[0]){const opt=el.selectedOptions[0],s=tidy(opt.text),cs=getComputedStyle(el),ctx=document.createElement('canvas').getContext('2d');ctx.font=cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;let dx=ctx.measureText(s).width+parseFloat(cs.paddingLeft)+Math.max(19,parseFloat(cs.paddingRight))-el.clientWidth;if(dx>6)add('select',el,[Math.round(dx),s]);if(!el.closest('.field-country'))labels.add(s)}}
 for(const el of all('.card-heading,.button-row,.tabs-toolbar,.section-tabs,.status-tabs,.fields-grid,.help-tabs,.chamber-work-item,.attention,.detail-tabs,.editor-top,.editor-action-bar,.record-toolbar,.review-actions,.portal-top,.portal-tools,#portal-links,.recent-row,.application-options,.assignment,.rejection-followup,.queue-shortcuts')){
  const children=[...el.children].filter(e=>vis(e)&&!['absolute','fixed'].includes(getComputedStyle(e).position)&&!e.matches('.visually-hidden,dialog,script')).map(e=>[e,box(e)]);
  for(let i=0;i<children.length;i++)for(let j=i+1;j<children.length;j++){const [a,A]=children[i],[b,B]=children[j];let dx=Math.min(A.right,B.right)-Math.max(A.left,B.left),dy=Math.min(A.bottom,B.bottom)-Math.max(A.top,B.top);if(dx>4&&dy>4)add('collision',el,[Math.round(dx),Math.round(dy),tidy(a.innerText).slice(0,24),tidy(b.innerText).slice(0,24)])}
 }
 for(const table of all('table')){if(!vis(table)||!table.tHead||!table.tBodies[0]?.rows.length||table.tHead.getBoundingClientRect().top<0)continue;const first=table.tBodies[0].rows[0],last=table.tBodies[0].rows[table.tBodies[0].rows.length-1];const top=box(first).top;const overlap=Math.max(...[...table.tHead.querySelectorAll('th')].map(e=>box(e).bottom))-top;if(top>130&&overlap>3&&box(last).bottom>0)add('cover',table,Math.round(overlap));}
 const centers=sel=>all(sel).filter(vis).map(e=>{const r=box(e);return Math.round(r.x+r.width/2)});
 const align={};
 for(const [k,sel]of Object.entries({counts:'.attention strong',arrows:'.attention .icon',review:'.chamber-work-item .queue-action',pending:'.chamber-work-item .status-stack>.badge:first-child'})){let xs=centers(sel);if(xs.length)align[k]=xs}
 const main=$('#main')||root;
 const autoText=/auto accept|automaatne kinnitamine|automaatselt aktsepteeritud|automatisch (geaccepteerd|goedkeuren)|aprova(?:do automaticamente|ção automática)/i;
 const auto=autoText.test(tidy(root.textContent)),recent=all('.recent-row').map(e=>Math.round(box(e).height));
 const brand=box(document.querySelector('.portal-home')).x;
 const auditFile=$('label.chamber-list-upload');
 const fileDetails=auditFile&&id==='en'?{height:auditFile.clientHeight,sh:auditFile.scrollHeight,outer:box(auditFile).toJSON(),children:[...auditFile.children].map(e=>[e.tagName,box(e).toJSON(),getComputedStyle(e).position]),tail:auditFile.outerHTML.slice(-220)}:null;
 return {id,name,w,auto,recent,brand,fileDetails,lang:document.documentElement.lang,heading:tidy($('h1,h2',main)?.innerText).slice(0,100),overflow:document.documentElement.scrollWidth-innerWidth,hits,align,nav:new Set(all('#portal-links>a').filter(vis).map(a=>a.offsetTop)).size,labels:w===1366||w===390?[...labels]:[],fields:w===1366?[...fields]:[],attrs:w===1366?[...attrs]:[],textLength:main.innerText.length};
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
 const ctx=await browser.newContext({hasTouch:true,viewport:{width:1366,height:860},reducedMotion:'reduce'}),p=await ctx.newPage();
 p.setDefaultTimeout(4000);p.setDefaultNavigationTimeout(24000);
 const full=['en','nl','et','pt'].includes(id),L=q=>p.locator(q), click=q=>L(q).first().click({timeout:2100}),sleep=n=>p.waitForTimeout(n);
 p.on('pageerror',e=>fail(id,p.url(),e));p.on('response',r=>{if(r.status()>=400&&r.url().startsWith(base))fail(id,r.url(),r.status())});
 const shot=async name=>p.screenshot({path:path.join(out,id+'_'+name.replaceAll('/','-')+'.jpg'),quality:84,timeout:5000});
 let took=0;
 async function inspect(name,widths=[1366,390,768]){
   await sleep(65);
   for(const w of widths){
    if(w!==p.viewportSize().width)await p.setViewportSize({width:w,height:860});
    await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));
    const rec=await p.evaluate(scanPage,{id,name,w});log.push(rec);
    if(/^chamber\/(applications$|queue-\d+$)/.test(name)){
      const pair=await L('td.reference-col .queue-company').first();
      const total=await L('td.reference-col .queue-company').count();
      if(total){
        const ok=await L('td.reference-col .queue-company').evaluateAll(els=>els.every(e=>{
          const link=e.previousElementSibling,a=e.getBoundingClientRect(),b=link.getBoundingClientRect();
          return !e.closest('button,a,[role=button]')&&!!link.matches('button.application-reference-link')&&a.top>=b.bottom-0.5&&a.width>0&&parseFloat(getComputedStyle(e).fontSize)<parseFloat(getComputedStyle(link).fontSize);
        }));
        if(!ok)log.push({id,name,w,style:await pair.evaluate(e=>[e.offsetHeight,e.previousElementSibling.offsetHeight,getComputedStyle(e).fontSize,getComputedStyle(e.previousElementSibling).fontSize])});
        const old=p.url();await pair.click({timeout:2000});await sleep(30);
        if(old!==p.url()||await L('dialog[open]').count())throw Error('plain company click opened a window');
        rec.companyRows=total;
      }
    }
    const keyShot=full&&['chamber/setup/content','chamber/applications/sample-12','chamber/queue-1','chamber/queue-2','chamber/post','chamber/user','chamber/setup/staff','chamber/setup/exporters/account-1','chamber/dashboard','exporter/dashboard','chamber/applications','exporter/applications','chamber/claims','chamber/setup/exporters','exporter/stored/clients','exporter/settings/profile','chamber/reports','exporter/reports','chamber/applications/sample-0','exporter/applications/sample-draft-20261117-ata','exporter/guides','chamber/help','chamber/account','exporter/options'].includes(name);
    if((keyShot&&w!==768)||name==='chamber/dashboard'&&w===768&&id==='nl'||name==='exporter/dashboard'&&w===320&&id==='pt'||w===1366&&name.endsWith('/dashboard')||full&&took<12&&(rec.overflow>1||rec.hits.some(x=>x[0]==='collision'||x[0]==='cover'))){await shot(name+'-'+w);took++}
   }
   if(p.viewportSize().width!==1366)await p.setViewportSize({width:1366,height:860});
 }
 for(const role of ['chamber','exporter']){
  try{
   if(id==='et-en')await p.goto(base+'vue/et-en.html#/'+role+'/dashboard');
   else{
    await p.goto(base);const link=L('a[href*="/'+id+'.html#/'+role+'/"]').first();
    if(!await link.count())throw Error('missing selector '+role+' '+await p.title());
    const href=await link.getAttribute('href');await link.click();await L('#main .dashboard-grid').waitFor({timeout:14000});
    log.push({id,landing:role,href,actual:p.url(),title:await p.title()});
   }
   await L('#main .dashboard-grid').waitFor({timeout:12500});await p.evaluate(()=>document.fonts.ready);await sleep(340);
  }catch(e){fail(id,'link-'+role,e);await shot(role+'-error').catch(()=>{});continue}
  const route=async target=>{await p.evaluate(hash=>location.hash=hash,'#/'+role+'/'+target);await sleep(105)};
  for(const key of routes[role]){
   const name=role+'/'+key;
   try{
    if(key!=='dashboard')await route(key);
    const ready=key==='applications'?'.application-table':key.startsWith('applications/')?role==='exporter'?'.editor-fields':'.processing':key.startsWith('reports')?'#report-results':key==='claims'?'.claims-card':key.includes('/')?'.section-picker':'.dashboard-grid';
    await L(ready).first().waitFor({state:'attached',timeout:4500});await sleep(50);
    await inspect(name,key==='dashboard'?[1366,390,768,320,1920]:undefined);
    if(full&&key==='setup/staff'){
     await click('.records-table .reference');await L('.user-signature').waitFor();await inspect('chamber/user',[1366,390]);await p.keyboard.press('Escape');
      if(id==='en'){
       const openUser=()=>click('.records-table .reference');
       await openUser();await click('.signature-methods button:nth-child(2)');
       await L('.signature-create input[type=text]').fill('Sample signatory');
       await click('.signature-create button.primary');await click('dialog[open] form button[type=submit],dialog[open] .dialog-actions .primary,dialog[open] form button.primary:not([type=button])');await sleep(140);
       await openUser();await L('.signature-upload img').first().waitFor({timeout:1800});await p.keyboard.press('Escape');
       await click('.staff-table .row-actions button:nth-child(2)');await L('.user-signature').waitFor();if(await L('.signature-upload img').count())throw Error('signature carried over to copy');await p.keyboard.press('Escape');
       log.push({id,signature:'saved, reopened and not copied'});
       await openUser();
       const png=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=420;c.height=120;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,420,120);g.fillStyle='#212121';g.font='italic 44px sans-serif';g.fillText('Sample only',30,80);return c.toDataURL('image/png').split(',')[1]});
       await L('.signature-upload input[type=file]').setInputFiles({name:'sample.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});
       await L('.signature-upload .crop-source').waitFor();
       await click('.signature-upload button.primary');
       await click('dialog[open] form .dialog-actions button.primary');
       await sleep(150);await openUser();
       if(!await L('.signature-upload img').first().getAttribute('src').then(v=>v.startsWith('data:image/')))throw Error('file signature missing');
       await p.keyboard.press('Escape');log.push({id,signature:'PNG selected and saved'});
      
      }
    }
    if(full&&key==='setup/pricing'){
      await click('.records-table .reference');const field=L('dialog[open] .fields-grid input').first();
      await field.waitFor();const r=await field.boundingBox(),d=await L('dialog[open]').first().boundingBox();
      const x=r.x+r.width-12,y=r.y+r.height/2;
      await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(d.x-16,y,{steps:10});await p.mouse.up();
      await sleep(150);
      if(!await field.isVisible())throw Error('drag dismissed dialog');
      const selected=await field.evaluate(el=>el.selectionEnd-el.selectionStart);
      await p.keyboard.press('Backspace');const cleared=await field.inputValue()==='';
      await p.mouse.click(d.x-12,y);await sleep(150);
      if(!cleared||!selected||await field.isVisible())throw Error('selection or intentional dismissal failed '+[selected,cleared]);
      log.push({id,gesture:'drag-delete-backdrop',selected});
    }
    if(full&&key==='setup/content'){
      await click('.edit-post');await inspect('chamber/post',[1366,390]);
      await click('.add-post');await p.keyboard.type('Test announcement');await click('.preview-posts');
      if(!await L('.content-grid').innerText().then(t=>t.includes('Test announcement')))throw Error('preview missing new item');
      await click('.preview-posts');await click('.post-item:last-of-type .icon-button:last-child');await click('dialog[open] .danger');
      log.push({id,content:'add-preview-delete'});
    }
    if(full&&key==='dashboard'){
      const firstTitle=await L('.chamber-block h3').first().innerText();
      if(firstTitle!==({en:'News & events',nl:'Nieuws en evenementen',et:'Uudised ja sündmused',pt:'Notícias e eventos'})[id])throw Error('headline: '+firstTitle);
      const home=L('a.portal-home'),services=L('#platform-list');
      await home.hover();await services.waitFor();
      if(await services.locator('button:disabled').count()!==2||await home.locator('svg').count()!==1)throw Error('service placeholders or extra icon');
      await services.hover();await inspect(role+'/platforms',[1366]);if(role==='chamber')await shot('platforms');
      await p.keyboard.press('Escape');await services.waitFor({state:'hidden',timeout:1000});
      await p.mouse.move(560,250);await p.keyboard.press('Tab');await home.focus();await services.waitFor({timeout:1500});
      await p.keyboard.press('Escape');await services.waitFor({state:'hidden',timeout:1000});
      await p.setViewportSize({width:320,height:720});await sleep(125);
      await home.tap();await services.waitFor({timeout:1500});const panel=await services.boundingBox();if(panel.x<0||panel.x+panel.width>320)throw Error('phone platform menu overflow '+JSON.stringify(panel));
      if(role==='exporter')await shot('platforms-mobile');
      await p.touchscreen.tap(235,490);await services.waitFor({state:'hidden',timeout:1000});
      await p.setViewportSize({width:1366,height:860});await sleep(125);
      log.push({id,role,destinations:'hover focus tap escape'});
      
      await click('.portal-account');await inspect(role+'/account',[1366,390]);
      const rule=await p.evaluate(()=>[getComputedStyle(document.querySelector('.portal-who')).borderBottomWidth,getComputedStyle(document.querySelector('.shortcut-caption')).borderTopWidth]);
      await click('.edit-tools');await L('.quick-access-options').first().waitFor();
      const enabled=L('.quick-access-options input:checked'),free=L('.quick-access-options input:not(:checked):enabled');
      for(let i=0;i<6&&await enabled.count()<6;i++)await free.first().check();
      if(await enabled.count()!==6||await free.count()||rule.join()!=='0px,1px')throw Error('quick limit or divider '+rule);
      if(role==='chamber')await shot('quick-six');await inspect(role+'/quick',[1366,390]);
      await enabled.first().uncheck();if(!await free.count())throw Error('unchecked still disabled');
      await free.last().check();await click('.quick-access-footer .primary');await click('.portal-account');
      let displayed=await L('.shortcut-grid>button,.portal-shortcut-list>.site-change').count();
      if(displayed!==6)throw Error('shortcuts shown '+displayed);
      await click('.edit-tools');if(await enabled.count()!==6)throw Error('six not retained');
      await click('.quick-access-footer button:first-child');await click('.quick-access-footer .primary');
      log.push({id,role,quick:displayed,rule});await L('.toast').waitFor({state:'hidden',timeout:4800}).catch(()=>{});
      await click('.chamber-button');await inspect(role+'/contact',[1366,390]);await click('.help-tabs button:nth-child(2)');await inspect(role+'/guides',[1366,390]);await click('.help-tabs button:nth-child(3)');await inspect(role+'/help',[1366,390]);await p.keyboard.press('Escape');
    }
    if(full&&key==='applications'){
      await click('.list-options-toggle');await inspect(role+'/options',[1366,390]);await click('.list-options-toggle');
      const tabs=L('.application-queue-tabs>button');
      for(let j=1;j<await tabs.count();j++){await tabs.nth(j).click();await inspect(role+'/queue-'+j,[1366,390])}
      await tabs.first().click();
      if(role==='chamber'&&id==='en'){
       await click('td.reference-col .application-reference-link');await L('.processing').first().waitFor({timeout:4500});log.push({id,refOpens:true});
       await route('applications');await L('.application-table').waitFor();
      }
    }
    if(full&&role==='chamber'&&key==='applications/sample-0'){
      for(let j=1;j<await L('.detail-tabs button').count();j++){await L('.detail-tabs button').nth(j).click();await inspect(role+'/pack-'+j,[1366,390])}
    }
    if(full&&role==='exporter'&&/-(ata|coo)$/.test(key)){
      const group=L('.outline-parent[aria-expanded]').first();if(await group.getAttribute('aria-expanded')==='false')await group.click();
      let steps=await L('.outline-child').evaluateAll(els=>els.map(el=>el.dataset.step));
      for(const s of steps){let loc=L('.outline-child[data-step="'+s+'"]').first();if(!await loc.isVisible())continue;await loc.click();await sleep(70);if(await L('.editor-fields').getAttribute('data-step')!==s)continue;await inspect('step/'+key.split('-').pop()+'-'+s,[1366,390])}
    }
    if(key==='applications/sample-12'&&role==='chamber'&&id==='en'){log.push({id,upload:await L('.chamber-list-upload').first().evaluate(e=>e.outerHTML.slice(0,400)).catch(()=>null)})}
    if(key.endsWith('dashboard')||key.endsWith('applications')||key.endsWith('reports'))storeLog();
   }catch(e){fail(id,name,e);await p.keyboard.press('Escape').catch(()=>{})}
  }
 }
 await ctx.close();storeLog()
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port+'/';const b=await pw.chromium.launch();const queue=[...portals]; await Promise.all([1,2,3].map(async()=>{while(queue.length){const id=queue.shift();try{await runSite(b,id)}catch(e){fail(id,'browser',e)}}}));
 await b.close();server.close();storeLog();
})().catch(e=>{fail('main','runner',e);process.exit(1)});
