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
 if(txt)check(e,'text',c,min,txt);
 if(e.placeholder&&!e.value){const ph=getComputedStyle(e,'::placeholder');check(e,'placeholder',ph.color,min,e.placeholder)}
 if(e.matches('input,select,textarea')&&!['checkbox','radio','file','hidden','range','color'].includes(e.type)&&parseFloat(s.borderTopWidth)>0)check(e,'border',s.borderTopColor,3,e.outerHTML.slice(0,42),true);
 if(e.matches('button,a,[role=button],input,textarea,select,summary')&&!e.matches(':disabled')){
 const rect=e.getBoundingClientRect();if((rect.width<23.99||rect.height<23.99)&&small.length<10)small.push([tag(e),round(rect.width),round(rect.height),(e.innerText||e.title||e.ariaLabel||'').slice(0,22)]);
 if(!e.innerText?.trim()&&e.querySelector('svg')&&e.matches('button,a')){check(e,'icon',c,3,e.title||e.ariaLabel||'');if(icons.length<24)icons.push([tag(e.parentElement),e.title||e.ariaLabel||''])}
 }
 if(e.matches(':focus-visible')&&parseFloat(s.outlineWidth))check(e,'focus',s.outlineColor,3,e.title||txt||'',true);
 if(e.getBoundingClientRect().right>innerWidth+1&&overflow.length<6&&!e.closest('.table-scroll,.preview-scroll'))overflow.push(tag(e))
}
const cells=Array.from(document.querySelectorAll('.chamber-row-tools')).map(x=>[...x.children].map(b=>b.dataset.action+'/'+b.getBoundingClientRect().width)).slice(0,5);
const geom=q=>{const e=document.querySelector(q);if(!e)return null;const r=e.getBoundingClientRect();return [round(r.left),round(r.top),round(r.width),round(r.height)]};
return {id,name,w,theme:document.documentElement.dataset.theme,totals,bad,cells,states,small,icons,skipped:ignore.length,over:document.documentElement.scrollWidth-innerWidth,overflow,layout:['.review-layout','.pack-files','.document-pane','#pack-details-panel','.document-pane .native-paper','.document-pane .paper-space'].map(geom),info:(document.querySelector('main')?.innerText||'').slice(0,96)}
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
  if(shot||(id==='en'&&theme==='dark'&&['chamber/setup','chamber/applications/Approved','exporter/applications/sample-draft-20261117-coo'].includes(name))||(id==='nl'&&name==='chamber/applications'&&theme==='dark'))await p.screenshot({path:path.join(out,[id,theme,name.replaceAll('/','-'),w].join('_')+'.jpg'),quality:88,timeout:4400});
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
 await ctx.close()
 }
}
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port+'/';const b=await pw.chromium.launch();const queue=[...portals]; await Promise.all([1,2,3].map(async()=>{while(queue.length){const id=queue.shift();try{await runSite(b,id)}catch(e){fail(id,'browser',e)}}}));
 await b.close();server.close();storeLog();
})().catch(e=>{fail('main','runner',e);process.exit(1)});
