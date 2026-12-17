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
async function run(browser,id,mobile){
 const w=mobile?390:1366, size=mobile?{width:w,height:844}:{width:w,height:850},ctx=await browser.newContext({viewport:size,deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce',locale:'en-GB'});
 const p=await ctx.newPage();p.setDefaultTimeout(3250);p.setDefaultNavigationTimeout(21000);
 let role='',theme='light',name='chooser';
 const problem=(e)=>log.push({id,role,theme,name,device:w,error:String(e).slice(0,210)});
 const record=(test,ok,details='')=>log.push({id,role,theme,device:w,test,ok,details});
 const L=q=>p.locator(q).first(),sleep=n=>p.waitForTimeout(n);
 const click=async q=>{await L(q)[mobile?'tap':'click']();await sleep(100)};
 const act=async (q)=>{if(mobile)await click('.navigation-trigger');await click('#portal-links a[href$="/'+q+'"]')};
 const move=async target=>{const hash='#/'+role+'/'+target;if(!p.url().endsWith(hash))await p.evaluate(h=>location.hash=h,hash);await sleep(78)};
 const settle=async()=>{await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve()))))};
 p.on('pageerror',e=>problem(e.message));
 p.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400&&!r.url().includes('favicon'))problem('HTTP '+r.status()+' '+r.url())});
 const go=async url=>{for(let i=0;i<2;i++)try{let r=await p.goto(url,{waitUntil:'domcontentloaded'});if(!r.ok())throw Error('HTTP '+r.status());return}catch(e){if(i)throw e;await sleep(620)}};
 const shot=async (target,keep=false,axe=false)=>{
  name=role+'/'+target;
  await settle();
  const args={id,name,w:p.viewportSize().width,theme};
  const row=await p.evaluate(args=>{const v=window.measure(args),x=window.scanPage(args);delete v.icons;delete v.small;delete x.fileDetails;delete x.labels;return {...v,...x,visual:window.extraVisual(),url:location.href,ready:document.querySelectorAll('#main').length}},args);
  row.role=role;row.expected=theme;
  if(axe)row.axe=await p.evaluate(async()=>{let results=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']},resultTypes:['violations']});return results.violations.map(v=>({id:v.id,impact:v.impact,help:v.help,n:v.nodes.length,first:v.nodes.slice(0,3).map(n=>[n.target,n.failureSummary?.slice(0,215)])}))});
  if(row.theme!==theme||!row.ready||row.textLength<8)problem('Missing main or theme '+row.theme+' '+row.textLength);
  if(keep||(row.visual.collisions.length||row.overflow>2||row.visual.trapped.length||row.visual.badImg.length)&&extra.includes(id)){
   const file=[id,theme,name.replaceAll('/','-'),row.w].join('_')+'.jpg';
   try{await p.screenshot({path:path.join(out,file),quality:79,timeout:5000,animations:'disabled'});row.file=file}catch(e){problem(e)}
  }
  log.push(row)
 };
 const check=async(title,task)=>{name=role+'/'+title;try{await task()}catch(e){problem(e);await p.keyboard.press('Escape').catch(()=>{});await sleep(70)}};
 try{
 for(const current of ['exporter']){
  role=current;name=role+'/entry';
  if(id==='et-en')await go(base+'vue/'+id+'.html#/'+role+'/dashboard');
  else{await go(base);await click('a[href$="/'+id+'.html#/'+role+'/dashboard"]')}
  await L('.portal-tools .live-chat-button').waitFor({state:'visible',timeout:9500});await p.evaluate(()=>document.fonts.ready);await sleep(220);
  record('Entry opens dashboard',p.url()===base+'vue/'+id+'.html#/'+role+'/dashboard',p.url());
  const perf=await p.evaluate(()=>({nav:Math.round(performance.getEntriesByType('navigation')[0]?.domContentLoadedEventEnd||0),requests:performance.getEntriesByType('resource').length,bytes:performance.getEntriesByType('resource').reduce((a,x)=>a+x.transferSize,0)}));log.push({id,role,device:w,perf});
  await p.addScriptTag({content:measure.toString()+'\n'+scanPage.toString()+'\n'+extraVisual.toString()});
  await p.addScriptTag({content:axeCode});
  for(const mode of ['light','dark']){
   theme=mode;
   await check('settings',async()=>{
    await act('settings');const value=await L('#main .section-picker select').inputValue();record('Settings opens profile',value==='profile',value);
    await move('settings/appearance');await L('select:has(option[value="dark"])').selectOption(theme);await sleep(90);
    record('Theme selected',await p.locator('html').getAttribute('data-theme')===theme);
    await act('dashboard')
   });
   const keyStats=extra.includes(id);
   const important=['dashboard','applications','reports','claims','setup/content','setup/exporters','applications/sample-0','applications/sample-draft-20261117-ata','settings/defaults','stored/buyers'];
   const rich=['dashboard','applications','settings/profile','applications/sample-0','applications/sample-draft-20261117-ata','claims','reports','setup/content','settings/defaults','stored/buyers'];
   for(const target of routes[role]){
    if(target==='stored/clients'&&id!=='nl')continue;
    await check(target,async()=>{
     if(['applications','reports','claims'].includes(target))await act(target);
     else if(target==='setup/content'){await act('setup');const value=await L('main .section-picker select').inputValue();record('Setup opens content',value==='content',value)}
     else await move(target);
     if(target.includes('sample-')){await L(role==='chamber'?'#pack-details-panel':'.editor-fields').waitFor({state:'visible',timeout:2400});await sleep(102)}
     const screenshot=['dashboard','applications','settings/defaults','applications/sample-draft-20261117-ata'].includes(target)||(keyStats&&important.includes(target))||id==='en'&&['settings/profile','settings/signatories','setup/staff','applications/sample-12','applications/sample-draft-20261117-coo'].includes(target);
     await shot(target,screenshot,rich.includes(target)&&(id==='en'||keyStats&&['dashboard','applications'].includes(target)));
     if(target==='dashboard'){
      if(mobile){await click('.navigation-trigger');await shot('menu',keyStats&&theme==='dark');await click('.navigation-trigger')}
      await click('.portal-account');await shot('my-account',id==='en'&&theme==='dark');await p.keyboard.press('Escape');await sleep(60);
      await click('.live-chat-button');record('Chat opens',await L('dialog[open]').isVisible());await shot('chat',keyStats&&mobile&&theme==='dark');await p.keyboard.press('Escape');await sleep(90);
      await click('.chamber-button:not(.live-chat-button)');await shot('help',keyStats&&mobile&&theme==='dark');await p.keyboard.press('Escape');await sleep(50)
     }
     if(target==='applications'){
      await click('.list-options-toggle');await shot('filters',keyStats&&mobile&&theme==='dark');await click('.list-options-toggle');
      const tabs=p.locator('#main [role=tablist] button');let count=await tabs.count();
      for(let i=1;i<count;i++){await tabs.nth(i)[mobile?'tap':'click']();await sleep(54);await shot('queue-'+i,i===2&&keyStats&&theme==='dark'&&mobile)}
      await tabs.first()[mobile?'tap':'click']();await sleep(90);record('Queue tabs',count>=5,count)
     }
     if(target==='applications/sample-0'){
      const toggle=await p.locator('[aria-controls=pack-document-preview]').count();
      record('Document pack',await L('#pack-page-list').isVisible()&&await L('#pack-document-preview').isVisible()&&await L('#pack-details-panel').isVisible()&&toggle===(id==='nl'?1:0));
      if(id==='nl'){await click('[aria-controls=pack-document-preview]');await shot('hidden-preview',mobile&&theme==='dark');await click('#pack-page-list button')}
      await click('#pack-page-list button:nth-of-type(2)');await sleep(300);await shot('attachment',keyStats&&mobile&&theme==='dark')
     }
    })
   }
   if(mobile){
    await p.setViewportSize({width:320,height:690});
    for(const target of ['dashboard','applications','reports',...(role==='chamber'?['applications/sample-0','setup/exporters']:['settings/defaults','applications/sample-draft-20261117-ata'])]){
     await check(target,async()=>{await move(target);await sleep(78);await shot(target,keyStats&&['applications','dashboard'].includes(target)&&theme==='dark')})
    }
    await p.setViewportSize(size)
   }
   save()
  }
 }
 }catch(e){problem(e)}finally{await ctx.close();save()}
}
async function details(b,id,mobile){
 const w=mobile?390:1366,ctx=await b.newContext({viewport:{width:w,height:mobile?844:850},reducedMotion:'reduce',locale:'en-GB',hasTouch:mobile,isMobile:mobile});
 const p=await ctx.newPage(),L=s=>p.locator(s).first(),sleep=n=>p.waitForTimeout(n);
 let name='',theme='light';p.setDefaultTimeout(3400);
 const go=async s=>{name=s;await p.evaluate(s=>location.hash='#/'+s,s);await sleep(s.includes('sample-')?370:150)};
 const act=async s=>{await L(s)[mobile?'tap':'click']();await sleep(155)};
 const set=async width=>{await p.setViewportSize({width,height:mobile?844:850});await sleep(165)};
 const err=e=>log.push({id,theme,name,error:String(e).slice(0,200)});
 const snap=async(alias,q,audit=false,focusTop=165)=>{
   try{
    await L(q).waitFor({state:'visible'});await L(q).evaluate((e,n)=>window.scrollBy(0,e.getBoundingClientRect().y-n),focusTop);await sleep(180);
    let row=await p.evaluate(async({alias,theme,id,q,audit})=>{
     const box=document.querySelector(q).getBoundingClientRect();
     const details=[...document.querySelectorAll('#pack-details-panel .detail-tabs button,.certificate-box-target,.paper-field-picker,.pdf-controls select,.chamber-row-tools button,.segmented.density button,.portal-account')].filter(x=>x.offsetWidth).slice(0,20).map(x=>{const r=x.getBoundingClientRect(),cs=getComputedStyle(x);return [x.tagName,x.innerText?.slice(0,16)||x.ariaLabel,Math.round(r.width),Math.round(r.height),cs.backgroundColor,cs.borderLeftColor,cs.fontWeight]});
     const axe=audit?(await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']},resultTypes:['violations']})).violations.map(v=>[v.id,v.nodes.length,v.nodes.slice(0,3).map(n=>n.target)]):null;
     return {alias,id,theme,ww:innerWidth,actual:document.documentElement.dataset.theme,rect:[box.x,box.y,box.width,box.height].map(Math.round),details,axe,href:location.href}
    },{alias,theme,id,q,audit});
    row.file=[id,theme,alias,row.ww].join('_')+'.jpg';
    await p.screenshot({path:path.join(out,row.file),quality:88,timeout:5400});log.push(row)
   }catch(e){err(e)}
 };
 try{
  await p.goto(base,{timeout:19000});await sleep(220);if(id==='en'){await p.addScriptTag({content:axeCode});await snap('countries','.country-line',true,320)};void Promise.resolve().catch(()=>{});
  await p.goto(base+'vue/'+id+'.html#/chamber/dashboard',{timeout:19000});await L('.portal-top').waitFor({state:'visible',timeout:10500});await sleep(250);
  await p.addScriptTag({content:axeCode});
  const check=async cb=>{try{await cb()}catch(e){err(e);await p.keyboard.press('Escape')}};
  for(theme of ['light','dark']){
   await go('chamber/settings/appearance');await L('select:has(option[value=dark])').selectOption(theme);await sleep(100);
   await set(w);
   await check(async()=>{
    await go('chamber/applications/sample-0');await snap('detail-tabs','.detail-tabs',true);
    if(mobile){await set(320);await snap('detail-tabs','.detail-tabs');await snap('document-picker','#pack-document-preview',false,75);await set(w)}
    await act('#pack-page-list button:nth-of-type(2)');await sleep(450);
    await snap('pdf-zoom','#pack-document-preview .pdf-controls',true,175)
   });
   await check(async()=>{await go('chamber/applications');await act('.list-options-toggle');await snap('density','.density',true,240);await act('.list-options-toggle')});
   if(mobile){
    await set(320);
    await check(async()=>{await go('exporter/settings/defaults');await snap('defaults','main .card',true,145)});
    await check(async()=>{await go('chamber/setup/exporters');await snap('exporters','main table',true,210)});
    await check(async()=>{await go('exporter/applications');await snap('columns','main table',false,195)});
    await set(w);
    await check(async()=>{await go('chamber/applications');await act('[role=tablist] button:nth-child(2)');await snap('progress','main table',false,250)});
   }
   if(mobile||id==='en'){
    for(const type of ['ata','coo']){
     await check(async()=>{
      await go('exporter/applications/sample-draft-20261117-'+type);
      await snap(type+'-preview','.document-preview-component',true,86);
      if(await L('.paper-field-picker').isVisible()){const fields=await L('.paper-field-picker').evaluate(x=>[...x.options].map(e=>[e.value,e.text]));if(fields.length>2)await L('.paper-field-picker').selectOption(fields[2][0]);await sleep(180);log.push({id,theme,fieldPicker:type,fields:fields.slice(0,7),step:await L('.editor-fields').getAttribute('data-step')})}
     })
    }
   }
   if(!mobile&&theme==='dark'){
    await set(1280);
    const key=await p.addStyleTag({content:'html {font-size:200% !important}'});
    for(const [t,alias] of [['chamber/dashboard','dashboard'],['chamber/applications','applications'],['chamber/applications/sample-0','pack'],['exporter/applications/sample-draft-20261117-ata','draft']]){
     await go(t);await snap('large-text-'+alias,'main',false,0)
    }
    await key.evaluate(e=>e.remove())
   }
   save()
  }
 }catch(e){err(e)}finally{await ctx.close();save()}
}
(async()=>{
 const b=await pw.chromium.launch();
 const tasks=['en','nl','et','pt','et-en'].flatMap(id=>[false,true].map(phone=>[id,phone]));
 await Promise.all([1,2,3,4].map(async()=>{while(tasks.length){const [id,phone]=tasks.shift();if(id==='et-en')await run(b,id,phone);else await details(b,id,phone)}}));await b.close();save()
})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1});
