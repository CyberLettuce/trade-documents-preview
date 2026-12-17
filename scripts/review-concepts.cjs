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
 const top=Q('.portal-top'),headBtns=all('.portal-top button,.portal-top a').filter(x=>!x.closest('[hidden],.popover,[role=menu],details:not([open])'));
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

async function qa(browser,id,mobile){
 const ctx=await browser.newContext({viewport:{width:mobile?390:1366,height:mobile?844:800},hasTouch:mobile,isMobile:mobile,reducedMotion:'reduce',locale:'en-GB'});
 const page=await ctx.newPage();page.setDefaultTimeout(8200);
 let role='chamber',theme='light',w=0,phase='load';
 const error=e=>log.push({type:'error',mobile,id,role,theme,w,phase,error:String(e).slice(0,325)});page.on('pageerror',error);
 const files=['app.js','pages.js','portal-words.js','top-navigation.css'],responses={};
 page.on('response',async res=>{
  const url=new URL(res.url()),name=url.pathname.split('/').pop();
  if(url.pathname.includes('/vue/')&&files.includes(name)){
   try{responses[name]=res.ok()&&(await res.body()).equals(fs.readFileSync(path.resolve('_site-check/vue/'+name)))}catch{responses[name]=false}
  }
 });
 const go=async p=>{await page.evaluate(h=>location.hash='#/'+h,role+'/'+p);await delay(180);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}))};
 const snap=async (type,node)=>{await page.mouse.move(0,0);await node.screenshot({path:path.join(out,[id,role,theme,w,type].join('_')+'.png')})};
 const resize=async width=>{w=width;await page.setViewportSize({width:w,height:mobile?844:800});await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await delay(95)};
 const sizes=mobile?[390,320]:[1366,1161,1920];
 try{
  await load(page,id);await delay(750);
  for(role of ['chamber','exporter'])for(theme of ['light','dark']){
   phase='setting theme';for(let k=0;k<3;k++){
    await go('settings/appearance');const sel=page.locator('select:has(option[value=dark])').first();
    if(await sel.isVisible()){await sel.selectOption(theme);await delay(140);break}await delay(650)
   }
   if(await page.evaluate(()=>document.documentElement.dataset.theme)!==theme)throw Error('Wrong theme')
   phase='dashboard';await go('dashboard');await page.locator('main .metrics button').first().waitFor();
   if(role==='chamber')await page.locator('.attention-panel').waitFor();
   const widths=sizes;
   for(const width of widths){
    await resize(width);
    const info=await page.evaluate(()=>{
     const nav=[...document.querySelectorAll('#portal-links a')],show=nav.filter(a=>a.offsetWidth);
     const fmt=el=>{const s=getComputedStyle(el);return [s.fontSize,s.fontWeight,s.fontFamily,s.lineHeight].join('/')};
     const fonts=[...new Set([...nav,...document.querySelectorAll('.portal-tools .chamber-button,.portal-account')].filter(e=>e.offsetWidth).map(fmt))];
     const wrap=new Set(show.map(x=>Math.round(x.getBoundingClientRect().top))).size>1;
     const dash=document.querySelector('.exporter-dashboard');
     let layout;
     if(dash) {
      const r=el=>el.getBoundingClientRect(),work=r(dash.querySelector('.work-column')),news=r(dash.querySelector('.chamber-column')),cards=[...dash.querySelectorAll('.chamber-block')];
      const side=innerWidth>=960;
      const placement=side?(news.left>=work.right&&work.width>news.width&&Math.abs(news.top-work.top)<1):news.top>=work.bottom;
      const stacked=cards.every((card,i)=>!i||r(card).top>=r(cards[i-1]).bottom);
      const overflow=[...dash.querySelectorAll('.work-column,.chamber-column,.chamber-block,.recent-row,.exporter-work-item,.card,.rejection-followup,button')].filter(e=>e.offsetWidth&&e.scrollWidth>e.clientWidth+2).map(e=>e.className);
      layout={side,placement,stacked,overflow,work:Math.round(work.width),news:Math.round(news.width),count:cards.length,top:Math.round(work.top)}
     }
     const panel=document.querySelector('.attention-panel'),btns=[...document.querySelectorAll('.attention-panel .attention')];
     const cut=btns.some(x=>x.clientWidth<x.scrollWidth-1||x.clientHeight<x.scrollHeight-1||x.querySelector('strong').getBoundingClientRect().right>x.querySelector('span').getBoundingClientRect().left+1);
     return {layout,fonts,wrap,overflow:document.documentElement.scrollWidth-innerWidth,card:panel?.offsetHeight,items:btns.length,cut,names:btns.map(b=>b.querySelector('span').innerText),count:btns.map(b=>Number(b.querySelector('strong').innerText)),stack:new Set(btns.map(x=>x.offsetTop)).size}
    });
    const issues=sizes.includes(w)?(await page.evaluate(examine)).issues:[];
    log.push({type:'nav',role,id,theme,w,...info,issues});
    if(id==='nl'&&role==='chamber'&&w===1161)await snap('nav',page.locator('.portal-top'));
    if(id==='nl'&&role==='exporter'&&[1366,390].includes(w)){
     await snap('nav',page.locator('.portal-top'));
     if(mobile){await page.locator('.navigation-trigger').click();await delay(95);await snap('menu',page.locator('#portal-links'));
      await page.keyboard.press('Escape');await delay(90)}
     if(role==='chamber')await snap('needs',page.locator('.attention-panel'));
     else {
      await page.mouse.move(0,0);
      const box=await page.locator('.exporter-dashboard').boundingBox();
      await page.screenshot({fullPage:true,path:path.join(out,[id,role,theme,w,'work'].join('_')+'.png'),clip:{x:Math.floor(box.x)-2,y:Math.floor(box.y)-2,width:Math.ceil(box.width)+4,height:Math.ceil(box.height)+5}});
     }
    }
   }
   if(role==='chamber'&&theme==='light'){
    phase='links';await resize(sizes[0]);
    for(const i of [0,1,2]){
     await page.locator('.attention-panel .attention').nth(i).click();await delay(315);
     const hash=await page.evaluate(()=>location.hash);
     log.push({type:'links',id,role,theme,w,i,hash,ok:hash.includes(['applications','claims','setup/exporters'][i])});
     await go('dashboard');await page.locator('.attention-panel').waitFor()
    }
   }
   phase='notifications';
   await resize(sizes[0]);await page.locator('.portal-launcher .portal-account').click();
   await page.locator('.shortcut-grid button').filter({hasText:/Notifications|Meldingen|Teavitused/}).first().click();
   await page.locator('.notice-panel .notice-open').first().waitFor();await delay(100);
   const rows=await page.locator('.notice-list li').count();
   await page.locator('.notice-filters button').last().click();await delay(60);
   const unread=await page.locator('.notice-list li').count();
   const cut=await page.locator('.notice-panel').evaluate(d=>d.scrollWidth>d.clientWidth+2||d.getBoundingClientRect().bottom>innerHeight+1);
   log.push({type:'notifications',id,role,theme,w,rows,unread,cut,ok:!cut&&unread>0&&unread<=rows});
   await page.keyboard.press('Escape');await delay(110);
   phase='applications';await go('applications');await page.locator('.queue-table-container thead').first().waitFor();
   for(const width of sizes){
    await resize(width);await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));await delay(55);
    const info=await page.evaluate(()=>{
     const card=document.querySelector('.queue-table-container'),t=card.querySelector('table'),r=t.tHead.getBoundingClientRect(),b=card.getBoundingClientRect();
     const ths=[...t.tHead.rows[0].cells].filter(x=>x.offsetWidth),cells=[...t.tBodies[0].rows[0].cells].filter(x=>x.offsetWidth);
     const gap=[r.left-b.left,b.right-r.right,r.top-b.top],bg=getComputedStyle(t.tHead).backgroundColor,cols=ths.map((x,i)=>Math.abs(x.getBoundingClientRect().left-cells[i].getBoundingClientRect().left));
     return {gap,bg,fg:[...new Set(ths.flatMap(x=>[x,...x.querySelectorAll('button')]).map(x=>getComputedStyle(x).color))],misalign:Math.max(...cols),radius:getComputedStyle(card).borderRadius,clip:getComputedStyle(card).overflow,header:r.height,box:{x:b.x,y:b.y,width:b.width,height:b.height}}
    });
    const rec={type:'edge',id,role,w,theme,...info,issues:(await page.evaluate(examine)).issues};
    if((id==='et'||id==='en')&&[1366,390].includes(w)){
     const {x,y,width,height}=info.box;rec.file=[id,role,theme,w,'table'].join('_')+'.png';
     await page.screenshot({fullPage:true,path:path.join(out,rec.file),clip:{x:Math.floor(x)-3,y:Math.floor(y)-4,width:Math.ceil(width)+6,height:w<=420?206:132}})
    }
    if(w===sizes[0]){
     if(role==='chamber'){await page.locator('th.reference-col .column-sort-button').first().click();await delay(90);rec.sort=await page.locator('th.reference-col').first().getAttribute('aria-sort')}
     else if(!mobile){const cb=page.locator(".queue-table-container th input[type=checkbox]").first(); if(await cb.isVisible()){await cb.check();rec.selection=await cb.isChecked();await cb.uncheck()}}
     rec.sticky=await page.evaluate(async()=>{
      const card=document.querySelector('.queue-table-container'),thead=card.querySelector('thead'),top=document.querySelector('.portal-top');
      const nav=()=>top.getBoundingClientRect().bottom;window.scrollBy({top:card.getBoundingClientRect().top-nav()+110,behavior:'instant'});await new Promise(r=>setTimeout(r,70));
      const tr=thead.getBoundingClientRect();return {left:card.getBoundingClientRect().top,nav:nav(),gap:tr.top-nav(),room:card.getBoundingClientRect().bottom-nav()-tr.height}
     });
    }
    log.push(rec)
   }
   save()
  }
 }catch(e){error(e)}finally{log.push({type:'files',id,mobile,responses,ok:files.every(f=>responses[f])});save();await ctx.close()}
}
(async()=>{const browser=await pw.chromium.launch(),jobs=['nl','et','en','ca','mt','ie','et-en'].flatMap(id=>[false,true].map(m=>[id,m]));await Promise.all([1,2,3,4].map(async()=>{while(jobs.length)await qa(browser,...jobs.shift())}));await browser.close();save()})().catch(e=>{log.push({error:String(e)});save();process.exitCode=1});
