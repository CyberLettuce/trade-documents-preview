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
const base="https://cyberlettuce.github.io/trade-documents-preview/", log=[], extra=['nl','et','pt','en'], countries=['en','nl','et','pt','ie','ca','mt','et-en'];
const routes={
 chamber:['dashboard','applications','setup/exporters','setup/exporters/account-1','setup/content','setup/staff','setup/payments','setup/deliveries','setup/pricing','setup/workflows','reports','reports/bcc','reports/invoice','reports/audit','reports/aviva','reports/single','reports/users','claims','settings/profile','settings/appearance','settings/details','settings/configuration','settings/notifications','settings/archive','settings/activity','settings/samples','applications/sample-0','applications/sample-12'],
 exporter:['dashboard','applications','stored/buyers','stored/exporters','stored/consignees','stored/manufacturers','stored/declarations','stored/signatories','stored/clients','reports','reports/applications','settings/profile','settings/appearance','settings/defaults','settings/signatories','settings/company','settings/users','settings/notifications','settings/samples',...['coo','arab','ata','eur','eurmed','iic','invoice','upload'].map(t=>'applications/sample-draft-20261117-'+t)]
};

const save=()=>fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify(log));
const axeCode=require('axe-core').source;

function extraVisual(){
 const seen=el=>el?.getClientRects().length&&el.getBoundingClientRect().width>1&&getComputedStyle(el).visibility!=='hidden', short=el=>(el.innerText||el.ariaLabel||el.title||'').trim().slice(0,70);
 const all=q=>[...document.querySelectorAll(q)].filter(seen);
 const clipped=[],tiny=[],trapped=[],missing=[],collisions=[];
 for(const el of all('button,summary,a[href],input:not([type=hidden]),select,textarea,[role=button]')){
   if(el.closest('.native-paper, .sr-only,.visually-hidden')||el.disabled)continue;
   const rect=el.getBoundingClientRect(),s=getComputedStyle(el);
   if((rect.width<23.95||rect.height<23.95)&&!el.matches('input[type=checkbox],input[type=radio]')&&!el.closest('p,small'))tiny.push([el.tagName,short(el),Math.round(rect.width),Math.round(rect.height)]);
   if(!short(el)&&el.tagName==='BUTTON'&&!el.getAttribute('aria-labelledby')&&!el.querySelector('img[alt]'))missing.push(el.outerHTML.slice(0,100));
   if((s.overflowX==='hidden'||s.overflowX==='clip')&&el.scrollWidth>el.clientWidth+3&&el.innerText)clipped.push(short(el));
   if(!el.closest('.paper-space,dialog:not([open])')&&(rect.left<-2||rect.right>innerWidth+2))trapped.push(short(el));
 }
 for(const item of all('.chamber-row-tools,.portal-tools,.pdf-controls,.review-layout,.application-options,.status-stack,.fields-grid,.review-actions,.section-tabs,.status-tabs,.record-toolbar,.card-heading,.portal-top')){
    const boxes=[...item.children].filter(e=>seen(e)&&!['absolute','fixed'].includes(getComputedStyle(e).position)&&!e.matches('.visually-hidden')).map(e=>[e.getBoundingClientRect(),short(e)]);
    boxes.forEach(([a,t],i)=>boxes.slice(i+1).forEach(([b,u])=>{if(Math.min(a.right,b.right)>Math.max(a.left,b.left)+4&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+4)collisions.push([item.className,t,u])}))
 }
 const pack=all('#pack-page-list,#pack-document-preview,#pack-details-panel').map(x=>x.id),badImg=all('img').filter(img=>img.complete&&!img.naturalWidth).map(img=>img.src.slice(0,110));
 const heading=all('#main h2,#main h3').map(short).slice(0,4),menu=all('#portal-links a').map(short);
 return {clipped:clipped.slice(0,5),tiny:tiny.slice(0,7),trapped:trapped.slice(0,5),missing:missing.slice(0,4),collisions:collisions.slice(0,5),pack,badImg,heading,menu};
}

async function examine(b,engine,id){
 const touch=engine==='webkit',w=touch?375:1280,ht=touch?812:800;
 const ctx=await b.newContext({viewport:{width:w,height:ht},...(touch?{isMobile:true,hasTouch:true}:{}),deviceScaleFactor:1,locale:'en-GB',reducedMotion:'reduce'});
 const p=await ctx.newPage();p.setDefaultTimeout(2800);p.setDefaultNavigationTimeout(20000);
 const L=q=>p.locator(q).first(), sleep=n=>p.waitForTimeout(n),tap=async q=>{await L(q)[touch?'tap':'click']();await sleep(150)};
 let role='chamber',theme='light',name='entry';const special=['nl','et','pt','en'].includes(id);
 function fail(e){log.push({id,role,engine,theme,name,error:String(e).slice(0,225)})}
 p.on('pageerror',e=>fail(e.message));
 const go=async t=>{name=role+'/'+t;await p.evaluate(x=>location.hash=x,'#/'+name);await sleep(130)};
 const shot=async(t,keep,stats=false)=>{
  name=role+'/'+t;const dims=p.viewportSize();await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))));
  const o=await p.evaluate(a=>{
    const vals=window.scanPage(a),v=window.extraVisual();delete vals.labels;delete vals.attrs;delete vals.fields;delete vals.fileDetails;
    const z=q=>{const el=document.querySelector(q);if(el){const r=el.getBoundingClientRect();return [r.left,r.top,r.width,r.height].map(Math.round)}};
    const box=q=>[...document.querySelectorAll(q)].filter(e=>e.clientWidth).map(e=>[e.getAttribute('data-action')||e.tagName,e.clientWidth,e.clientHeight]).slice(0,6);
    return {...vals,visual:v,theme:document.documentElement.dataset.theme,location:location.href,header:z('.portal-top'),footer:z('.editor-action-bar,.review-actions'),tools:box('.chamber-row-tools button,.portal-tools button'),editor:document.querySelector('.editor-fields')?.getAttribute('data-step'),live:document.querySelector('.live-chat-button')?.innerText};
  },{name,id,w:dims.width});o.engine=engine;o.expected=theme;o.role=role;if(o.theme!==theme||!o.live||!o.textLength)fail('Expected '+theme+', got '+o.theme+' '+o.live+' '+o.textLength);
  if(keep||o.overflow>1||o.visual.collisions.length||o.visual.trapped.length){
    const file=[engine,id,theme,name.replaceAll('/','-'),dims.width].join('_')+'.jpg';
    try{await p.screenshot({path:path.join(out,file),quality:78,timeout:5100});o.file=file}catch(e){fail(e)}
  }
  log.push(o)
 };
 try{
  const doc=base+'vue/'+id+'.html#/chamber/dashboard';const r=await p.goto(doc,{waitUntil:'domcontentloaded'});if(!r.ok())throw Error(r.status()+' on '+doc);
  await L('.portal-tools').waitFor({timeout:15000});await p.evaluate(()=>document.fonts.ready);
  await p.addScriptTag({content:scanPage.toString()+'\n'+extraVisual.toString()});await sleep(180);
  for(const mode of ['light','dark']){
    theme=mode;
    for(const site of ['chamber','exporter']){
     role=site;await go('settings/appearance');await L('select:has(option[value="dark"])').selectOption(theme);await sleep(130);
     for(let target of ['dashboard','applications','reports',...(role==='chamber'?['setup','setup/exporters','claims','applications/sample-0']:['stored','settings/defaults','applications/sample-draft-20261117-ata']),'settings']){
       try{await go(target);
        if(target.includes('sample-')){await L(role==='chamber'?'#pack-document-preview':'.editor-fields').waitFor({timeout:5100});await sleep(280)}
        await shot(target,special&&((target==='dashboard'||target==='applications')&&theme==='dark'||target.includes('sample-')&&theme==='light'));
        if(target==='dashboard'){
         if(touch){
           await tap('.navigation-trigger');await shot('navigation',special&&theme==='dark');await tap('.navigation-trigger')
         }else{
           await L('.portal-home').hover();await sleep(170);await shot('platforms',id==='en'&&theme==='dark');await p.mouse.move(10,340);await sleep(170)
         }
         if(special){await tap('.live-chat-button');await shot('chat',id==='en'&&theme==='light');await p.keyboard.press('Escape');await sleep(95)}
        }
        if(target==='applications'&&role==='chamber'&&special){
         await tap('[data-action=exporter]');await shot('exporter-info',theme==='dark'&&touch);
         await p.keyboard.press('Escape');await sleep(130)
        }
        if(role==='exporter'&&target.endsWith('-ata')&&special){
         for(const key of ['intendedUse','countries','goods','security']){
           if(await L('.mobile-step-picker').isVisible()&&!(await L('.editor-outline .outline-parent').isVisible()))await tap('.mobile-step-picker');
           let selector='.outline-child[data-step="'+key+'"]';
           if(!await L(selector).isVisible())await tap('.outline-group:nth-child(2) > .outline-parent');
           await tap(selector);await sleep(100);await shot('ata-'+key,theme==='dark'&&touch||id==='en'&&theme==='light');
         }
        }
       }catch(e){fail(e);await p.keyboard.press('Escape').catch(()=>{});await sleep(110)}
     }
     if(special&&theme==='dark'){
      for(const width of (touch?[768,844]:[1024,1536])){
       await p.setViewportSize({width,height:width===844?390:width===768?1024:850});await sleep(140);
       for(const t of ['dashboard','applications',role==='chamber'?'applications/sample-0':'applications/sample-draft-20261117-coo']){
        await go(t);await sleep(130);await shot(t,(id==='en'||id==='pt')&&[844,1024].includes(width));
       }
      }
      await p.setViewportSize({width:w,height:ht})
     }
     save()
    }
  }
 }catch(e){fail(e)}finally{await ctx.close();save()}
}
(async()=>{
 for(const engine of ['webkit','firefox']){
  const b=await pw[engine].launch();let q=[...countries];
  await Promise.all([1,2].map(async()=>{while(q.length)await examine(b,engine,q.shift())}));await b.close()
 }
})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1});

