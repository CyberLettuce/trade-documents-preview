const fs=require('node:fs'),path=require('node:path'),pw=require('playwright'),out=path.resolve('qa-results');
fs.mkdirSync(out,{recursive:true});const skin='';function modify(f,s){return s.replace('Trade Documents · Vue · Sample data saved in this browser','Trade Documents · Preview · Sample data only')}
function pack(root,target,portal='en'){
 const file=f=>path.join(root,f),read=f=>fs.readFileSync(file(f),'utf8'),relative=(from,to)=>path.posix.join(path.posix.dirname(from),to.split('?')[0]);
 const modules={},asData=f=>'data:'+({woff2:'font/woff2',svg:'image/svg+xml',webp:'image/webp',png:'image/png'})[f.split('.').pop()]+';base64,'+fs.readFileSync(file(f)).toString('base64');
 const main='vue/'+portal+'.html';let html=read(main);
 const resolve=f=>{
   if(f in modules)return;
   modules[f]='';
   let src=modify(f,read(f));
   if(src.includes('./assets/flag-')){
     const flags=Object.fromEntries(['gb','ca','dk','ee','mt','pt','sa','nl','se','ie'].map(flag=>[flag,asData('vue/assets/flag-'+flag+'.svg')]));
     src=src.replace(/'\.\/assets\/flag-'\+([a-zA-Z.]+)\+'(?:-1)?\.svg'/g,(m,expr)=>"("+JSON.stringify(flags).replaceAll('"',"'")+")["+expr+"]");
   }
   modules[f]=src.replace(/(\b(?:from\s*|import\s*(?:\(\s*)?))(["'])(\.{1,2}\/[^'"\s]+?\.m?js(?:\?[^'"\s]*)?)\2/g,(m,p,qt,dep)=>{
    const name=relative(f,dep);if(name.includes('..'))throw Error(name);
    resolve(name);return p+qt+'portal/'+name+qt
   });
 };
 let styles='',entries=[];
 html=html.replace(/<link rel="icon"[^>]*>/g,'').replace(/<link rel="stylesheet" href="([^"]+)"[^>]*>/g,(m,path)=>{
  const name=relative(main,path);
  styles+=read(name).replace(/url\(['"]?(\.{1,2}\/[^'"\)]+)['"]?\)/g,(m,n)=>'url("'+asData(relative(name,n))+'")')+'\n';
  return '';
 }).replace(/<script type="module" src="([^"]+)"><\/script>/g,(m,ref)=>{const name=relative(main,ref);entries.push(name);resolve(name);return ''});
 const start='if(!location.hash)location.hash="#/chamber/applications";'+
 'const mem=new Map();Object.defineProperty(window,"localStorage",{value:{getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,String(v)),removeItem:k=>mem.delete(k),clear:()=>mem.clear(),key:i=>[...mem.keys()][i],get length(){return mem.size}}});'+
 'const files='+JSON.stringify(modules).replaceAll('<','\\u003c')+';const imports={};for(const [f,s] of Object.entries(files))imports["portal/"+f]=URL.createObjectURL(new Blob([s],{type:"text/javascript"}));'+
 'const map=document.createElement("script");map.type="importmap";map.textContent=JSON.stringify({imports});document.head.append(map);'+
 'const run=document.createElement("script");run.type="module";run.textContent='+JSON.stringify(entries.map(f=>'import "portal/'+f+'";').join('\n'))+';document.body.append(run);';
 html=html.replace('</head>',()=>'<style>'+styles+'\n'+skin+'</style></head>').replace('</body>',()=>'<script>'+start+'</script></body>').replace(/<title>.+?<\/title>/,'<title>Applications · Table layout preview</title>');
 fs.writeFileSync(target,html);
 console.log('Preview',portal,Object.keys(modules).length,html.length)
}
pack('.',path.join(out,'tables.html'));
const log=[],save=()=>fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify(log));
const delay=ms=>new Promise(r=>setTimeout(r,ms)),home='https://cyberlettuce.github.io/trade-documents-preview/';
function scan(){
 const visible=el=>el&&el.getClientRects().length&&el.getBoundingClientRect().width;
 const round=x=>Math.round(x*10)/10;
 function bounds(cell){
  const rects=[],r=cell.getBoundingClientRect(),walk=document.createTreeWalker(cell,NodeFilter.SHOW_TEXT);
  for(let n=walk.nextNode();n;n=walk.nextNode()){
   if(!n.textContent.trim()||n.parentElement.closest('svg,.icon,.visually-hidden,.sr-only,select,option')||!visible(n.parentElement))continue;
   const range=document.createRange();range.selectNodeContents(n);for(const q of range.getClientRects())if(q.width&&q.left>=r.left-10&&q.right<=r.right+10)rects.push(q);
  }
  for(const n of cell.querySelectorAll('svg,input,select'))if(visible(n)&&!n.closest('.column-sort-button,svg svg')&&n.getBoundingClientRect().width>2)rects.push(n.getBoundingClientRect());
  const a=Math.min(...rects.map(x=>x.left)), b=Math.max(...rects.map(x=>x.right));
  if(!isFinite(a))return null;
  const st=getComputedStyle(cell);
  return {x:round(r.x),w:round(r.width),left:round(a-r.left),end:round(r.right-b),mid:round((a+b-r.left-r.right)/2),css:st.textAlign,pad:st.paddingLeft+' '+st.paddingRight,mode:cell.dataset.tableAlign||'',txt:cell.innerText.trim().substring(0,25)}
 }
 const tabs=[];
 for(const t of document.querySelectorAll('main table,dialog[open] table')){
   if(!visible(t)||!t.tHead?.rows.length)continue;
   const headers=[...t.tHead.rows].at(-1),body=[...t.tBodies].flatMap(tb=>[...tb.rows]).filter(r=>r.cells.length===headers.cells.length&&visible(r));
   const cols=[];
   for(const h of headers.cells){
     if(!visible(h))continue;
     const top=bounds(h);if(!top)continue;const i=h.cellIndex,td=body.slice(0,10).map(r=>bounds(r.cells[i])).filter(Boolean);
     const k=top.mode==='center'?'mid':top.mode==='end'?'end':'left';
     cols.push({i,header:top,row:td[0],mode:k,delta:td.length?round(Math.max(...td.map(r=>Math.abs(r[k]-top[k])))):null,worst:td.find(r=>Math.abs(r[k]-top[k])>3)?.txt,geo:td.some(r=>Math.abs(r.x-top.x)>1.1||Math.abs(r.w-top.w)>1.1)});
   }tabs.push({name:t.className,cols,len:body.length});
 }
 const jump=document.querySelector('.results-jump'),label=document.querySelector('.report-metric-label'),metric=jump&&label?round(jump.querySelector('strong').getBoundingClientRect().left-label.getBoundingClientRect().left):null;
 const m=document.querySelector('main'),r=m.getBoundingClientRect(),st=getComputedStyle(m);return {wide:[...document.querySelectorAll('main table,dialog[open] table,.list-options-panel,main>.card,.dialog-actions')].filter(t=>visible(t)&&t.getBoundingClientRect().right>innerWidth+1).map(t=>[t.className,Math.round(t.getBoundingClientRect().right-innerWidth)]),left:Math.round(r.left+parseFloat(st.paddingLeft)),right:Math.round(innerWidth-r.right+parseFloat(st.paddingRight)),tabs,metric,overflow:document.documentElement.scrollWidth-innerWidth,control:[...document.querySelectorAll('main .application-options button')].map(x=>x.textContent.trim()).filter(t=>/Comfortable|Compact|Show details|Hide details|Table options/i.test(t)),compact:document.querySelector('table.application-table')?.classList.contains('compact')}
}
async function qa(browser,id,width,role,theme='light',all=false){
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
  if(n.startsWith('reports')||n==='reports'||n==='overview'){const check=first('table.report-table th:last-child');if(await check.count()&&!(await check.isVisible()))err('Open action hidden')}
  for(const t of data.tabs){for(const c of t.cols){if(c.delta<=3&&!c.geo){delete c.row;c.header={txt:c.header.txt}}}}log.push({label,name,...data});
  if(photo)await page.screenshot({path:path.join(out,label+'-'+n+'.png'),animations:'disabled'});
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
   if(all&&route==='reports/users'&&width>=1366){
     await click(first('.performance-table tbody .reference'));await snap('report-records',id==='en'&&width===1366);await page.keyboard.press('Escape');await delay(180)
   }
   if(route==='reports/users'){const choices=page.locator('#report-results .section-tabs button');for(let i=1;i<await choices.count();i++){await click(choices.nth(i));await snap('users'+i,false,true)}}
  }
 if(all){name='detail';await go('applications');await click(first('table.application-table .application-reference-link'));await delay(550);await snap('detail',width===1910&&id==='en')}
 }catch(e){err(e);await page.screenshot({path:path.join(out,'fail-'+label+'.png')}).catch(()=>{})}finally{save();await ctx.close()}
}
(async()=>{const browser=await pw.chromium.launch(),jobs=[["en",1366,"chamber","light",true],["en",1366,"exporter","light",true],["en",390,"chamber","light",true],["en",390,"exporter","light",true],["nl",1366,"chamber","light",true],["nl",1366,"exporter","light",true],["nl",390,"chamber","light",true],["nl",390,"exporter","light",true],["et",1366,"chamber","dark",true],["et",1366,"exporter","dark",true],["et",390,"chamber","dark",true],["et",390,"exporter","dark",true],["ca",1366,"chamber","dark",true],["ca",1366,"exporter","dark",true],["ca",390,"chamber","dark",true],["ca",390,"exporter","dark",true],["mt",1366,"chamber","dark",true],["mt",1366,"exporter","dark",true],["mt",390,"chamber","dark",true],["mt",390,"exporter","dark",true],["ie",1366,"chamber","light",true],["ie",1366,"exporter","light",true],["ie",390,"chamber","light",true],["ie",390,"exporter","light",true],["en",1910,"chamber","light",true],["en",1910,"exporter","light",true],["et",1024,"chamber","light",false],["et",1024,"exporter","light",false],["nl",320,"chamber","dark",true],["nl",320,"exporter","dark",true],["en",768,"chamber","light",false],["en",768,"exporter","light",false],["en",540,"chamber","light",true],["en",320,"chamber","light",true],["et",320,"exporter","light",true]];await Promise.all([1,2,3,4,5].map(async()=>{while(jobs.length)await qa(browser,...jobs.shift())}));const demo=await browser.newPage();demo.setDefaultTimeout(8000);demo.on('pageerror',e=>log.push({label:'demo',error:e.message}));for(const p of ['chamber/applications','exporter/applications','chamber/reports']){await demo.goto(require('node:url').pathToFileURL(path.join(out,'tables.html')).href+'#/'+p);await demo.locator(p.endsWith('reports')?'.results-jump':'.application-options').first().waitFor();log.push({label:'demo',name:p})}await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1})
