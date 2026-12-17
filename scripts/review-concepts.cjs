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
function examine(){
 const Q=q=>document.querySelector(q),R=x=>x.getBoundingClientRect(),S=x=>getComputedStyle(x),vis=x=>!!x&&R(x).width>0&&R(x).height>0,all=q=>[...document.querySelectorAll(q)].filter(vis);
 const issues=[],rect=x=>[R(x).x,R(x).y,R(x).width,R(x).height].map(Math.round);
 function flag(kind,x,note=''){if(issues.length<18)issues.push([kind,x?.innerText?.replaceAll('\n',' ').slice(0,56),note])}
 const L=c=>c.match(/[\d.]+/g).slice(0,3).map(v=>Number(v)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)).reduce((s,v,i)=>s+[.2126,.7152,.0722][i]*v,0);
 function contrast(e){
  let bg=null,parent=e;while(parent){const b=S(parent).backgroundColor;if(b!=='rgba(0, 0, 0, 0)'&&b!=='transparent'){bg=b;break}parent=parent.parentElement}
  const a=L(S(e).color),b=L(bg||'rgb(255,255,255)');return +((Math.max(a,b)+.05)/(Math.min(a,b)+.05)).toFixed(2)
 }
 const box=(n,p)=>{const a=R(n),b=R(p);return a.x>=b.x-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1};
 function collisions(nodes,type){
  for(let i=0;i<nodes.length;i++)for(const b of nodes.slice(i+1)){
   const a=nodes[i],v=R(a),w=R(b);if(a.contains(b)||b.contains(a))continue;
   if(Math.min(v.right,w.right)-Math.max(v.left,w.left)>2&&Math.min(v.bottom,w.bottom)-Math.max(v.top,w.top)>2)flag(type,a,(b.innerText||b.className).slice(0,30))
  }
 }
 const overflow=document.documentElement.scrollWidth-innerWidth;
 if(overflow>1)flag('page overflow',null,overflow);
 const top=Q('.portal-top'),headBtns=all('.portal-top button,.portal-top a').filter(x=>!x.closest('[hidden],.popover,[role=menu]'));
 collisions(headBtns,'header controls overlap');
 const bars=all('.portal-tools-divider').map(rect);
 if(bars.length!==2||bars.some(r=>r[2]!==1||r[3]!==26||r[1]!==bars[0][1]))flag('divider',null,bars);
 const t=Q('.application-table'),m=Q('main .metrics'),a=Q('.chamber-dashboard .attention')?.closest('section');
 let totals=[],headerHeight=0,headings=[],minStatus=100,minText=100;
 if(m){
  if(document.querySelectorAll('main .metrics').length!==1||R(m).top<R(top).bottom-1||R(m).bottom>R(Q('.dashboard-grid')).top+1)flag('totals placement',m);
  const buttons=all('main .metrics button');collisions(buttons,'totals overlap');
  for(const b of buttons){
   const label=b.querySelector('span'),v=b.querySelector('strong');
   totals.push([label.innerText.trim(),v.innerText.trim()]);
   if(!vis(label)||!vis(v)||!box(label,b)||!box(v,b)||!vis(v.querySelector('svg'))||!/^\d+$/.test(v.innerText.trim()))flag('total',b)
  }
  if(totals.length!==4)flag('missing total',m);
 }
 if(t){
  headerHeight=R(t.tHead).height;
  const ths=all('.application-table thead th');
  headings=ths.map(x=>x.innerText.trim());collisions(ths,'overlapping headings');
  const r=t.tBodies[0]?.rows[0];if(r&&R(t.tHead).bottom>R(r).top+1)flag('heading overlaps data',t.tHead);
  if(t.scrollWidth>t.clientWidth+2)flag('table overflow',t,t.scrollWidth-t.clientWidth);
 }
 for(const x of all('.portal-top button,.portal-top a,.portal-top b,.portal-country,.metrics button,.metrics span,.metrics strong,.application-table thead th,.column-sort-button,.attention,.state-label span')){
   if(x.clientWidth>0&&(x.scrollWidth>x.clientWidth+2||x.scrollHeight>x.clientHeight+2))flag('clipped control',x,[x.scrollWidth,x.clientWidth,x.scrollHeight,x.clientHeight]);
   if(x.innerText?.trim()&&x.innerText.trim().length>1){
    const score=contrast(x);
    minText=Math.min(score,minText);if(score<4.5)flag('text contrast',x,score)
   }
 }
 const labels=all('main .state-label'),states=new Set();
 for(const lab of labels){
  const txt=lab.lastElementChild,score=contrast(txt),ic=lab.querySelector('svg');
  minStatus=Math.min(minStatus,score);states.add(lab.dataset.tone+' '+txt.textContent.trim());
  if(!vis(ic)||!ic.querySelector('path[d]')||S(ic).stroke==='none'||S(ic).fill!=='none'||!txt.innerText.trim())flag('status',lab);
  if(lab.closest('td')&&!box(lab,lab.closest('td')))flag('status overflow',lab);
  if(vis(ic)&&R(ic).right>R(txt).left+1)flag('icon overlap',lab);
 }
 if(t&&!labels.length)flag('empty statuses',t);
 for(const row of all('.chamber-work-item,.recent-row,.attention'))collisions([...row.querySelectorAll('.badge,.reference,.queue-action,.icon-button,:scope>strong,:scope>span:not(.icon)')].filter(vis),'row overlap');
 return {totals,states:[...states],n:labels.length,minText,minStatus,overflow,bars,issues,headerHeight,headings,site:location.host,nav:rect(top),lang:document.documentElement.lang,themeValue:document.documentElement.dataset.theme,attention:a?{size:rect(a),items:all('.attention').map(b=>b.innerText)}:null}
}
async function test(browser,id,mobile){
 const wide=mobile?[390,320]:[1366,1920,768];
 const ctx=await browser.newContext({viewport:{width:wide[0],height:mobile?844:768},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',locale:'en-GB'});
 const page=await ctx.newPage();page.setDefaultTimeout(6000);
 let role='chamber',theme='light',w=wide[0],view='load';
 const error=e=>log.push({type:'error',id,role,theme,mobile,w,view,error:String(e).slice(0,260)});
 page.on('pageerror',error);
 const go=async route=>{await page.evaluate(h=>{location.hash='#/'+h},role+'/'+route);await delay(135)};
 const first=q=>page.locator(q).first();
 try{
  await load(page,id);
  await page.addScriptTag({content:require('axe-core').source});
  for(theme of ['light','dark'])for(role of ['chamber','exporter']){
    view='settings';await go('settings/appearance');
    await first('select:has(option[value=dark])').selectOption(theme);await delay(95);
    const snap=async (v,w,take,screen)=>{
     view=v;await page.setViewportSize({width:w,height:mobile?844:w>1400?1080:768});await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await delay(135);
     const rec={id,role,theme,mobile,w,view,...await page.evaluate(examine)};
     if(rec.themeValue!==theme)rec.issues.push(['theme',rec.themeValue,theme]);
     if(take){
      rec.file=[id,role,theme,w,v].join('_')+'.png';
      await page.screenshot({path:path.join(out,rec.file)});
     }
     if(screen){
      rec.axe=await page.evaluate(async()=>{const run=await axe.run({include:['.portal-top','main .metrics','main .application-table','main .state-label','main .attention'].filter(q=>document.querySelector(q)).map(q=>[q])},{runOnly:{type:'rule',values:['color-contrast','button-name','link-name','aria-hidden-focus','aria-required-attr','aria-valid-attr-value']},resultTypes:['violations']});return run.violations.map(v=>[v.id,v.nodes.length,v.nodes[0]?.target,v.nodes[0]?.failureSummary?.slice(-155)])})
     }
     log.push(rec);return rec
    };
    await go('dashboard');await first('main .metrics button').waitFor();await delay(100);
    let row;
    for(w of wide){
      row=await snap('dashboard',w,w===wide[0]||w===320&&['nl','et','en'].includes(id),w===wide[0]);
      if(role==='chamber'&&w===wide[0])await first('section:has(> .attention)').screenshot({path:path.join(out,[id,role,theme,w,'needs'].join('_')+'.png')});
    }
    w=wide[0];await page.setViewportSize({width:w,height:mobile?844:768});
    for(const [i,[name,total]] of row.totals.entries()){
     if(i)await go('dashboard');
     view='queue'+i;const b=page.locator('main .metrics button').nth(i);await b[mobile?'tap':'click']();
     const selected=first('.application-queue-tabs button[aria-selected=true]');await selected.waitFor();await delay(125);
     const [tab,n]=await selected.evaluate(el=>[el.firstChild.textContent.trim(),el.querySelector('.count').innerText.trim()]);
     log.push({id,theme,role,w,type:'queue',name,total,tab,n,ok:tab===name&&total===n});
     if(i>0)await snap('queue'+i,w,i===3&&role==='chamber'&&['en','et','nl'].includes(id),false);
    }
    const tabs=page.locator('.application-queue-tabs button');
    await tabs.first().click();await delay(160);await first('.application-table tbody tr').waitFor();
    for(w of wide)await snap('applications',w,w===wide[0]||w===320&&['nl','et','en'].includes(id),w===wide[0]);
    if(role==='chamber'){
     const sort=first('th.reference-col button');await sort[mobile?'tap':'click']();await delay(120);
     log.push({type:'sort',id,role,theme,w,sort:await first('th.reference-col').getAttribute('aria-sort')})
    }
    save()
  }
 }catch(e){error(e)}finally{await ctx.close();save()}
}
(async()=>{const browser=await pw.chromium.launch(),jobs=countries.flatMap(id=>[false,true].map(m=>[id,m]));await Promise.all([1,2,3,4].map(async()=>{while(jobs.length)await test(browser,...jobs.shift())}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1});
