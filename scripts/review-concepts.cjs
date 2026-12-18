const fs=require('node:fs'),path=require('node:path'),pw=require('playwright'),out=path.resolve('qa-results');
fs.mkdirSync(out,{recursive:true});
const log=[],save=()=>fs.writeFileSync(path.join(out,'audit.json'),JSON.stringify(log));
const home='https://cyberlettuce.github.io/trade-documents-preview/';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function modify(srcFile,source){
 const sub=(a,b)=>{if(!source.includes(a))throw Error('Missing pattern '+a);source=source.replace(a,()=>b)};
 if(srcFile==='vue/list-options.js'){
   sub('return{open,button,id,toggle,escape};','function closePanel(){toggle(false);button.value?.focus()} return{open,button,id,toggle,escape,closePanel};');
   sub('<button ref="button" type="button"', '<slot name="summary"/><button ref="button" type="button"');
   sub('<div class="list-options-content"><slot/>','<div class="list-options-content"><slot name="quick" :close="closePanel"/><slot/>');
 }
 if(srcFile==='vue/applications.js'){
   const from=source.indexOf('<template v-if="pending&&ui.layout'),end=source.indexOf('<template v-else-if="compactExporterList"');
   if(from<0||end<0)throw Error('Queue views');
   const queue=source.slice(from,end).split('#actions>')[1].split('</template>')[0].replace('@click="ui.queueView=key"','@click="ui.queueView=key;close()"');
   const selected='<template v-if="pending" #quick="{close}"><div class="quick-views"><span class="quick-title">Quick filters</span>'+queue+'</div></template><template v-if="pending&&ui.queueView!==&quot;all&quot;" #summary><button type="button" class="chosen-queue" :aria-label="\'Clear filter: \'+queueLabel" @click="clearQueue"><span>{{queueLabel}}</span><strong>{{rows.length}}</strong><Icon name="close"/></button></template>';
   sub(source.slice(from,end),selected);
   sub('return{pending,loadView,closeMenu',`const queueLabel=computed(()=>queueViews.find(([key])=>key===ui.queueView)?.[1]||'All pending');
 const more=ref(false);
 function clearQueue(e){
    const toggle=e.currentTarget.closest('.application-options').querySelector('.list-options-toggle');
    ui.queueView='all';nextTick(()=>toggle?.focus());
 }
 return{more,queueLabel,clearQueue,pending,loadView,closeMenu`);
   sub("class=\"application-options\" :class=\"{'compact-exporter-list':compactExporterList}\"", "class=\"application-options\" :class=\"{'compact-exporter-list':compactExporterList,'pending-options':pending}\"");
   const aa=source.indexOf('<label class="sort-field">Sort'),b=source.indexOf('<section class="card advanced-filters">',aa),c=source.indexOf('</section><div class="button-row">',b)+10,d=source.indexOf('</ListOptions>',c);
   const sort=source.slice(aa,b),advanced=source.slice(b,c),tools=source.slice(c,d);
   if([aa,b,c,d].some(n=>n<0))throw Error('Shape');
   const expand='<button v-if="pending" type="button" class="further" :aria-expanded="more" aria-controls="queue-extra" @click="more=!more">More filters<Icon name="chevron" :style="{transform:more?\'rotate(180deg)\':undefined}"/></button>';
   const controls='<div v-if="pending" class="quick-settings">'+sort+expand+tools+'</div><template v-else>'+sort+'</template>'+advanced.replace('<section class="card advanced-filters">','<section id="queue-extra" v-show="!pending||more" class="card advanced-filters">')+'<template v-if="!pending">'+tools+'</template>';
   sub(source.slice(aa,d),controls);
   sub('<div v-if="pending&&ui.layout!==\'horizontal\'" class="queue-shortcuts" role="group" aria-label="Quick queue views"><button v-for="[key,label] in queueViews" :key="key" :aria-pressed="ui.queueView===key" @click="ui.queueView=key"><span>{{label}}</span> <strong>{{queueCount(key)}}</strong></button></div>','');
 }
 if(srcFile==='vue/portal-words.js')sub('const entries=[','const entries=[["Quick filters","Snelfilters","Kiirfiltrid"],["More filters","Meer filters","Veel filtreid"],["Clear filter","Filter wissen","Eemalda filter"],');
 if(srcFile==='vue/app.js')sub('Trade Documents · Vue · Sample data saved in this browser','Chamber Applications preview · Sample data only');
 return source;
}
const skin="#main .pending-options .list-options-panel {padding:14px 16px}\n#main .pending-options .list-options-content {gap:12px}\n#main .pending-options .quick-views,#main .pending-options .quick-settings {display:flex;align-items:center;gap:10px;flex-wrap:wrap}\n#main .pending-options .quick-title {font-weight:600;font-size:.875rem;margin-inline-end:4px}\n#main .pending-options .queue-shortcuts {display:flex;gap:8px;align-items:center;flex-wrap:wrap;max-width:100%;margin:0}\n#main .pending-options .queue-shortcuts button {display:inline-flex;gap:8px;align-items:center;min-height:36px;padding:4px 10px;font-size:.875rem;border:1px solid var(--line);border-radius:5px;background:var(--surface);color:var(--text);white-space:normal}\n#main .pending-options .queue-shortcuts button strong,#main .pending-options .chosen-queue strong {font-size:.765rem;font-weight:600;display:inline-grid;place-items:center;min-width:20px;min-height:20px;padding-inline:4px;border-radius:10px;background:var(--sidebar);color:inherit}\n#main .pending-options .queue-shortcuts button[aria-pressed=true],#main .pending-options .queue-shortcuts button:hover,#main .pending-options .chosen-queue {background:var(--tint);color:var(--brand);border-color:var(--brand);font-weight:600}\n#main .pending-options .queue-shortcuts button[aria-pressed=true] strong,#main .pending-options .chosen-queue strong {background:var(--surface)}\n#main .pending-options .chosen-queue {font-size:.855rem;gap:8px;min-width:0;max-width:100%;display:flex;align-items:center;padding:4px 10px}\n#main .pending-options .chosen-queue:hover {background:var(--action);color:var(--action-ink)}\n#main .pending-options .chosen-queue:hover strong {background:transparent}\n#main .pending-options .chosen-queue .icon {width:15px;height:15px}\n#main .pending-options .quick-settings {padding-top:12px;border-top:1px solid var(--line)}\n#main .pending-options .quick-settings .sort-field {display:flex;flex-direction:row;gap:10px;align-items:center;font-size:.875rem;margin:0;width:auto;min-width:0}\n#main .pending-options .quick-settings .sort-field select {margin:0;min-height:36px;width:auto;max-width:100%;padding-block:5px}\n#main .pending-options .quick-settings .button-row {margin:0;margin-inline-start:auto;align-items:center;gap:8px;flex-wrap:wrap;min-width:0}\n#main .pending-options .quick-settings button {min-height:36px;padding-block:5px}\n#main .pending-options .quick-settings .segmented button {min-height:30px}\n#main .pending-options .quick-settings .further {display:flex;gap:8px;align-items:center}\n#main .pending-options .quick-settings .further .icon {width:15px;height:15px}\n#main .pending-options .advanced-filters {border-top:1px solid var(--line);padding-top:12px;border-radius:0}\n#main .pending-options .quick-settings .further[aria-expanded=true] {border-color:var(--brand);color:var(--brand)}\n@media(max-width:1050px){#main .pending-options .quick-settings .button-row {margin-inline-start:0}}\n@media(max-width:740px){\n #main .pending-options .chosen-queue {order:2}\n #main .pending-options .list-options-toggle {order:1}\n #main .pending-options .list-options-search {flex-basis:calc(100% - 165px)!important}\n #main .pending-options .list-options-active {order:3}\n\n #main .pending-options .list-options-panel {padding:12px}\n #main .pending-options .quick-settings,#main .pending-options .quick-views {gap:8px}\n #main .pending-options .queue-shortcuts{gap:6px}\n #main .pending-options .queue-shortcuts button {min-height:40px;padding-inline:8px;font-size:.8125rem}\n #main .pending-options .quick-settings .sort-field {flex:auto;min-width:155px}\n #main .pending-options .quick-settings .sort-field select {flex:1;min-width:0;width:116px;min-height:40px}\n #main .pending-options .quick-settings button {min-height:40px}\n #main .pending-options .quick-settings .button-row {width:100%}\n #main .pending-options .quick-settings .segmented {width:auto}\n #main .pending-options .quick-settings .button-row button {font-size:.8125rem;padding-inline:9px}\n #main .pending-options .quick-settings .button-row>button {flex:auto}\n #main .pending-options .quick-settings .button-row .segmented {flex:1 1 auto}\n #main .pending-options .quick-settings .button-row .segmented button {flex:auto}\n}\n\n@media (max-width:360px){\n #main .pending-options .quick-settings .further {width:100%;justify-content:center}\n}\n#main .pending-options .advanced-filters .record-toolbar{margin-bottom:10px}\n#main .pending-options .quick-settings .further[aria-expanded=false] {border-color:var(--control-stroke)}\n";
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
 html=html.replace('</head>',()=>'<style>'+styles+'\n'+skin+'</style></head>').replace('</body>',()=>'<script>'+start+'</script></body>').replace(/<title>.+?<\/title>/,'<title>Applications · Chamber filter preview</title>');
 fs.writeFileSync(target,html);
 console.log('Preview',portal,Object.keys(modules).length,html.length)
}

for(const p of ['en','nl','et'])pack('.',path.resolve('queue-'+p+'.html'),p);fs.copyFileSync('queue-en.html',path.join(out,'applications.html'));
async function qa(browser,id,width,theme='light'){
 const mobile=width<500,ctx=await browser.newContext({viewport:{width,height:mobile?844:768},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',locale:'en-GB'});
 const page=await ctx.newPage();page.setDefaultTimeout(9000);
 const label=[id,width,theme].join('-'), err=e=>{log.push({label,error:String(e).slice(0,420)});save()};page.on('pageerror',err);
 page.on('requestfailed',req=>err('file failed '+req.url().slice(0,135)));
 const url=require('url').pathToFileURL(path.resolve('queue-'+id+'.html')).href;page.on('console',m=>{if(m.type()==='error')err(m.text().slice(0,210))});
 const one=sel=>page.locator(sel).first();
 const tab='.application-queue-tabs button', buttons='main .queue-shortcuts button',options='main .application-options .list-options-toggle', panel='.application-options .list-options-panel', table='.application-table', toolbar='main .list-options-bar';
 const click=async sel=>{const b=one(sel);await b.waitFor();await b.click();await delay(160)};
 async function capture(name,shot=true){
  await page.mouse.move(1,1);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await delay(100);
  const data=await page.evaluate(({tab,buttons,options,panel,table,toolbar})=>{
    const q=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s)),y=s=>Math.round(q(s)?.getBoundingClientRect().top),h=s=>Math.round(q(s)?.getBoundingClientRect().height),rows=all(table+' tbody tr');
    return {tab:q(tab+'[aria-selected=true]')?.innerText,expanded:q(options)?.getAttribute('aria-expanded'),top:y(table),rowY:y(table+' tbody tr'),bar:h(toolbar),panel:h(panel),rows:rows.map(r=>r.innerText.split('\n')[0]),visible:rows.filter(r=>r.getBoundingClientRect().bottom<innerHeight).length,buttons:all(buttons).map(e=>e.innerText),current:q(buttons+'[aria-pressed=true]')?.textContent,overflow:document.documentElement.scrollWidth-innerWidth,focus:document.activeElement?.className}
   },{tab,buttons,options,panel,table,toolbar});
   log.push({label,name,...data});save();
   if(shot)await page.screenshot({path:path.join(out,label+'-'+name+'.png'),animations:'disabled'});
 }
 try{
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:35000});await one(tab).waitFor();await page.evaluate(()=>document.fonts.ready);await delay(400);
  if(theme==='dark'){await page.evaluate(()=>location.hash='#/chamber/settings/appearance');await one('select:has(option[value=dark])').selectOption(theme);await page.evaluate(()=>location.hash='#/chamber/applications');await one(tab).waitFor();await delay(280)}
  if(!await one(buttons).count())await click(tab);
  if(await one(options).getAttribute('aria-expanded')==='true')await click(options);
  await capture('01-start');  const choice=n=>buttons+':nth-child('+n+')',chip='.chosen-queue';
  await click(options);await capture('02-options');
  await click(choice(3));await capture('03-unassigned');
  await click(chip);await capture('04-cleared',false);
  await click(options);await click(choice(4));await capture('05-priority');
  const search=one('main .list-options-search input');
  const ref=await one('.application-table tbody .application-reference-link').getAttribute('title');await search.fill(ref);await delay(170);await capture('06-search',false);await click(chip);await capture('07-matched',false);await search.fill('Harbour');await delay(180);await capture('07b-harbour',false);await search.fill('');
  await click(options);await click(choice(5));await capture('08-unpaid',mobile);
  await click(options);await click(choice(2));await capture('09-mine',false);
  await click(options);await click(choice(1));await capture('10-all',false);
  await click(options);await click('.further');await capture('11-advanced',width===1366&&theme==='light');
  await page.keyboard.press('Escape');await delay(110);await capture('12-escape',false);
  await click(tab+':nth-child(2)');await capture('13-progress',false);
  await click(tab+':nth-child(1)');await capture('14-pending',false);
  await one(options).focus();await page.keyboard.press('Enter');await delay(120);await page.keyboard.press('Tab');await page.keyboard.press('Tab');await page.keyboard.press('Tab');await page.keyboard.press('Space');await delay(150);await capture('15-keyboard',false);
  await one(chip).focus();await page.keyboard.press('Enter');await delay(130);await capture('16-clear-key',false);

 }catch(e){err(e);await page.screenshot({path:path.join(out,'fail-'+label+'.png')}).catch(()=>{})}finally{save();await ctx.close()}
}
(async()=>{const browser=await pw.chromium.launch(),jobs=[["en",1366],["en",390],["en",1024],["en",390,"dark"],["en",1366,"dark"],["nl",390],["et",1366],["en",320]];await Promise.all([1,2,3].map(async()=>{while(jobs.length)await qa(browser,...jobs.shift())}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1})
