import {t} from './feedback-text.js';
import {ref,computed,nextTick,onMounted,onUnmounted,watch} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {createReferenceQr} from './assets/qr-stamp1.js?v=2026-11-20-acceptance-r1';
import {loadPdf} from './signature.js?v=2026-11-20-acceptance-r1';
import {pdfStore} from './model.js?v=2026-11-20-certificate-review-r1';
import {ws,useApp,download,audit} from './workspace.js?v=2026-11-24-dashboard-image-r1';
import {clone,uid} from './workspace-model.js?v=2026-11-20-acceptance-r1';
const escapeXML=value=>String(value??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));
export function stampOptions(record,signatory,date){const chamber=escapeXML(ws.settings.name),name=escapeXML(signatory),ref=escapeXML(record.stampReference||record.reference),company=escapeXML(record.exporter),signature=ws.signatures.find(s=>s.name===signatory)?.image;const signatureSVG=signature?`<image href="${signature}" x="55" y="205" width="490" height="90" preserveAspectRatio="xMidYMid meet"/>`:`<text x="300" y="273" text-anchor="middle" font-family="cursive" font-style="italic" font-size="42">${name}</text>`;const stamp=(id,label,body)=>({id,name:label,width:600,height:360,defaultWidth:64,svg:`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360" viewBox="0 0 600 360"><rect x="5" y="5" width="590" height="350" fill="white" stroke="black" stroke-width="5"/><g fill="black" font-family="Arial,sans-serif" text-anchor="middle"><text x="300" y="44" font-size="22">${chamber.length>45?chamber.slice(0,45):chamber}</text>${body}<text x="300" y="337" font-size="13">SAMPLE · NOT VALID FOR CERTIFICATION</text></g></svg>`});return[stamp('certifying','Electronic certifying stamp',`<text x="300" y="104" font-size="23" font-weight="bold">ELECTRONIC CERTIFYING STAMP</text><text x="300" y="143" font-size="29">${escapeXML(date)}</text><text x="300" y="177" font-size="20">THIS SIGNATURE IS AUTHENTIC</text><text x="300" y="202" font-size="16">Authorised signatory · ${name}</text>${signatureSVG}`),stamp('signature','Signature certification',`<text x="300" y="83" font-size="20">CERTIFIED</text><text x="300" y="115" font-size="18">Certified by ${name}</text><text x="300" y="148" font-size="25">${escapeXML(date)}</text><text x="300" y="178" font-size="16">Ref: ${ref}</text>${signatureSVG}<text x="300" y="307" font-size="15">The signature on this document is certified.</text>`),stamp('company','Company signature certification',`<text x="300" y="82" font-size="20">CERTIFIED</text><text x="300" y="115" font-size="18">Authorised signatory · ${name}</text><text x="300" y="150" font-size="25">${escapeXML(date)}</text><text x="300" y="181" font-size="16">Ref: ${ref}</text>${signatureSVG}<text x="300" y="307" font-size="15">Company: ${company.slice(0,52)}</text>`),createReferenceQr(record)];}
export const svgURL=svg=>'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
export async function stampPng(stamp){const img=new Image();img.src=svgURL(stamp.svg);await img.decode();const canvas=document.createElement('canvas');canvas.width=stamp.width;canvas.height=stamp.height;canvas.getContext('2d').drawImage(img,0,0);return new Uint8Array(await(await fetch(canvas.toDataURL('image/png'))).arrayBuffer());}
export function clampPlacement(mark){const w=Math.max(.03,Math.min(.9,mark.w)),h=Math.max(.03,Math.min(.9,mark.h));return{...mark,w,h,x:Math.max(0,Math.min(1-w,mark.x)),y:Math.max(0,Math.min(1-h,mark.y))};}
export const StampEditor={
 props:['record','file','initialPage'],emits:['close','saved'],
 setup(props,{emit}){
 const app=useApp(),heading=ref(null),canvas=ref(null),surface=ref(null),scroll=ref(null);
 const page=ref(props.initialPage||1),pages=ref(0),busy=ref(true),saving=ref(false);
 const prepared=ref(0),cancelled=ref(false);
 function cancelCopy(){cancelled.value=true}
 async function prepare(i){
   prepared.value=i-1;
   if(i===1||i%5===0)await new Promise(resolve=>setTimeout(resolve,0));
   if(cancelled.value||closed)throw Error('cancelled');
 }
 const progress=ref('Opening PDF…'),error=ref(''),selectedStamp=ref('certifying'),selectedMark=ref(''),width=ref(64);
 const signatory=ref(props.file.stampSignatory||props.record.signatory||ws.officer);
 const date=ref(props.file.stampDate||new Date().toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric'}));
 const marks=ref(clone(props.file.stamps||[])),rendered=ref(false),zoom=ref('page');
 let pdf,bytes,viewport,renderTask,generation=0,drag,observer,closed=false;
 const stamps=computed(()=>stampOptions(props.record,signatory.value,date.value));
 const currentMarks=computed(()=>marks.value.filter(m=>m.page===page.value));
 const chosen=computed(()=>stamps.value.find(s=>s.id===selectedStamp.value));
 const selected=computed(()=>currentMarks.value.find(m=>m.id===selectedMark.value));
 function close(){if(!saving.value)emit('close',page.value)}
 async function render(){
   if(!pdf||closed||saving.value)return;
   const run=++generation;
   busy.value=true;
   try{
     const previous=renderTask;
     previous?.cancel();
     try{await previous?.promise}catch{}
     if(run!==generation)return;
     const sheet=await pdf.getPage(page.value);
     if(run!==generation)return;
     viewport=sheet.getViewport({scale:1});
     const fit=(scroll.value.clientWidth-20)/viewport.width;
     const height=parseFloat(getComputedStyle(scroll.value).maxHeight)||scroll.value.clientHeight;
     const ratio=zoom.value==='page'?Math.min(fit,(height-20)/viewport.height)
       :zoom.value==='fit'?fit:Number(zoom.value);
     const v=sheet.getViewport({scale:Math.max(.01,ratio)});
     const pixel=Math.min(2,Math.sqrt(16000000/(v.width*v.height)));
     canvas.value.width=Math.ceil(v.width*pixel);
     canvas.value.height=Math.ceil(v.height*pixel);
     surface.value.style.width=v.width+'px';
     surface.value.style.height=v.height+'px';
     renderTask=sheet.render({canvasContext:canvas.value.getContext('2d'),viewport:v,transform:[pixel,0,0,pixel,0,0]});
     await renderTask.promise;
     if(run===generation)progress.value='';
   }catch(e){
     if(run===generation&&e.name!=='RenderingCancelledException'){error.value=t('stampFail');progress.value=''}
   }finally{if(run===generation)busy.value=false}
 }
 onMounted(async()=>{
   heading.value.focus({preventScroll:true});
   heading.value.closest('#pack-document-preview')?.scrollIntoView({block:'start'});
   try{
     bytes=props.file.id==='sample'?await(await fetch('./assets/stamp-sample.pdf')).arrayBuffer():await pdfStore('get',props.file.id);
     if(closed)return;
     if(!bytes)throw Error('Original PDF unavailable. Upload it again.');
     pdf=await loadPdf(bytes);
     if(closed){pdf.destroy();return}
     pages.value=pdf.numPages;
     page.value=Math.min(page.value,pages.value);
     await nextTick();
     if(closed)return;
     observer=new ResizeObserver(render);
     observer.observe(scroll.value);
   }catch(e){error.value=t('stampFail');busy.value=false;progress.value=''}
 });
 onUnmounted(()=>{closed=true;generation++;observer?.disconnect();renderTask?.cancel();pdf?.destroy()});
 watch(page,()=>{selectedMark.value='';scroll.value?.scrollTo(0,0)});
 watch([page,zoom],render,{flush:'post'});
 function dimensions(stamp){const w=Number(width.value)*72/25.4/viewport.width,h=w*viewport.width*(stamp.height/stamp.width)/viewport.height;return{w,h}}
 function place(x=.5,y=.5){if(!viewport||busy.value)return;const stamp=chosen.value,dimensions_=dimensions(stamp),mark=clampPlacement({id:uid(),page:page.value,stamp:stamp.id,x:x-dimensions_.w/2,y:y-dimensions_.h/2,...dimensions_});marks.value.push(mark);selectedMark.value=mark.id;}
 function position(event){const r=surface.value.getBoundingClientRect();return{x:(event.clientX-r.left)/r.width,y:(event.clientY-r.top)/r.height}}
 function drop(event){event.preventDefault();const id=event.dataTransfer.getData('text/plain');const option=stamps.value.find(s=>s.id===id);if(!option)return;if(id!==selectedStamp.value)choose(option);const p=position(event);place(p.x,p.y)}
 function choose(stamp){selectedStamp.value=stamp.id;width.value=stamp.defaultWidth;selectedMark.value=''}
 function selectMark(mark){
   selectedMark.value=mark.id;
   selectedStamp.value=mark.stamp;
   if(viewport)width.value=Math.round(mark.w*viewport.width*25.4/72);
 }
 function start(event,mark){if(busy.value)return;event.preventDefault();event.stopPropagation();selectMark(mark);drag={id:mark.id,start:position(event),x:mark.x,y:mark.y};event.currentTarget.setPointerCapture(event.pointerId)}
 function move(event){if(!drag||busy.value)return;const p=position(event),i=marks.value.findIndex(m=>m.id===drag.id);if(i<0)return;marks.value[i]=clampPlacement({...marks.value[i],x:drag.x+p.x-drag.start.x,y:drag.y+p.y-drag.start.y})}
 function keys(event,mark){const delta=event.shiftKey?.002:.01,offset={ArrowLeft:[-delta,0],ArrowRight:[delta,0],ArrowUp:[0,-delta],ArrowDown:[0,delta]}[event.key];if(offset){event.preventDefault();Object.assign(mark,clampPlacement({...mark,x:mark.x+offset[0],y:mark.y+offset[1]}))}if(event.key==='Delete'||event.key==='Backspace'){event.preventDefault();marks.value=marks.value.filter(m=>m.id!==mark.id)}}
 function resize(event){width.value=Number(event.target.value);if(selected.value&&viewport){Object.assign(selected.value,clampPlacement({...selected.value,...dimensions(stamps.value.find(s=>s.id===selected.value.stamp))}))}}
 async function buildCopy(){const lib=await import('./assets/pdf-lib-1.17.1.esm.js?v=2026-11-20-acceptance-r1'),pngs=Object.fromEntries(await Promise.all(stamps.value.map(async s=>[s.id,await stampPng(s)])));let out;if(!rendered.value){out=await lib.PDFDocument.load(bytes.slice(0));for(const [i,target]of out.getPages().entries()){await prepare(i+1);const sheet=await pdf.getPage(i+1),v=sheet.getViewport({scale:1});for(const mark of marks.value.filter(m=>m.page===i+1)){const x=mark.x*v.width,y=mark.y*v.height,w=mark.w*v.width,h=mark.h*v.height,bl=v.convertToPdfPoint(x,y+h),br=v.convertToPdfPoint(x+w,y+h),tl=v.convertToPdfPoint(x,y),image=await out.embedPng(pngs[mark.stamp]);target.drawImage(image,{x:bl[0],y:bl[1],width:Math.hypot(br[0]-bl[0],br[1]-bl[1]),height:Math.hypot(tl[0]-bl[0],tl[1]-bl[1]),rotate:lib.degrees(Math.atan2(br[1]-bl[1],br[0]-bl[0])*180/Math.PI)});}}return out.save({updateFieldAppearances:false})}
 out=await lib.PDFDocument.create();for(let i=1;i<=pdf.numPages;i++){await prepare(i);progress.value='Preparing page '+i+' of '+pdf.numPages;const sheet=await pdf.getPage(i),v=sheet.getViewport({scale:1}),scale=Math.min(2,Math.sqrt(16000000/(v.width*v.height))),view=sheet.getViewport({scale}),c=document.createElement('canvas');c.width=view.width;c.height=view.height;await sheet.render({canvasContext:c.getContext('2d'),viewport:view}).promise;const target=out.addPage([v.width,v.height]),png=await out.embedPng(await(await fetch(c.toDataURL('image/png'))).arrayBuffer());target.drawImage(png,{x:0,y:0,width:v.width,height:v.height});for(const mark of marks.value.filter(m=>m.page===i)){const image=await out.embedPng(pngs[mark.stamp]);target.drawImage(image,{x:mark.x*v.width,y:(1-mark.y-mark.h)*v.height,width:mark.w*v.width,height:mark.h*v.height});}c.width=c.height=1;}return out.save();}
 async function save(action='save'){if(busy.value||!app.canReview.value)return;if(!marks.value.length){error.value='Place a stamp on the document first.';return}cancelled.value=false;prepared.value=0;busy.value=true;saving.value=true;error.value='';progress.value='Preparing stamped PDF…';try{const output=await buildCopy(),id=uid();if(closed||cancelled.value)return;prepared.value=pages.value;await pdfStore('put',id,output.buffer.slice(output.byteOffset,output.byteOffset+output.byteLength));if(closed||cancelled.value||!app.canReview.value)return;props.file.stamps=clone(marks.value);props.file.stampedId=id;props.file.stampSignatory=signatory.value;props.file.stampDate=date.value;audit('Document stamped',props.file.name);emit('saved');app.flushRecords();if(app.saveIssue.value){error.value=t('saveHelp');return}app.notify('Stamped copy saved. Original PDF retained.');if(action==='save')emit('close',page.value);if(action==='download')download('stamped-'+props.file.name,new Blob([output],{type:'application/pdf'}));if(action==='print'){const url=URL.createObjectURL(new Blob([output],{type:'application/pdf'}));window.open(url,'_blank','noopener');setTimeout(()=>URL.revokeObjectURL(url),60000)}}catch(e){if(!cancelled.value)error.value=rendered.value?t('stampFail'):'The original PDF could not be edited. Try “Create copy from rendered pages” below.'}finally{busy.value=false;saving.value=false;progress.value=''}}
 return {t,cancelCopy,cancelled,prepared,ws,heading,canvas,surface,scroll,page,pages,busy,saving,progress,error,selectedStamp,selectedMark,width,signatory,date,marks,rendered,zoom,stamps,currentMarks,selected,svgURL,place,position,drop,choose,selectMark,start,move,keys,resize,save,close,
   end:()=>drag=null,remove:()=>{marks.value=marks.value.filter(m=>m.id!==selectedMark.value);selectedMark.value=''}};
 },template:String.raw`
<section class="pack-stamping" aria-labelledby="stamp-title" @keydown.esc.stop.prevent="close">
 <div class="stamp-bar">
  <div>
   <h2 id="stamp-title" tabindex="-1" ref="heading"><Icon name="stamp"/>Stamp document</h2>
   <small translate="no">{{file.name}}</small>
  </div>
  <div class="button-row">
   <button type="button"  :disabled="saving&&cancelled" @click="saving?cancelCopy():close()">Cancel</button>
   <button type="button" class="primary" :disabled="busy||!marks.length" @click="save()">Save stamped document</button>
  </div>
 </div>
 <div v-if="error" class="td-problem" role="alert">{{error}} <SupportButton kind="stamp"/></div>
 <div v-if="saving" class="td-stamp-progress" role="status" translate="no">
   <strong>{{t('stamp')}}</strong><progress :aria-label="t('stamp')" :value="prepared" :max="pages||1"></progress>
   <span>{{prepared}} / {{pages}}</span><small>{{t('stampHelp')}}</small>
 </div>
 <p v-else-if="busy&&progress" class="td-wait" role="status">{{progress}}</p>
 <div class="stamp-workspace">
  <aside class="stamp-tray">
   <strong>Drag a stamp onto the document</strong>
   <small>Or choose a stamp and click the page to place it.</small>
   <button v-for="stamp in stamps" :key="stamp.id" type="button" :aria-pressed="selectedStamp===stamp.id"
    :disabled="busy" draggable="true" @dragstart="$event.dataTransfer.setData('text/plain',stamp.id)" @click="choose(stamp)">
    <img :src="svgURL(stamp.svg)" alt="" draggable="false"><span>{{stamp.name}}</span>
   </button>
   <button type="button" :disabled="busy" @click="place()">Place selected stamp</button>
  </aside>
  <div class="stamp-document">
   <div class="stamp-pages">
    <button type="button" :disabled="page<=1||busy" aria-label="Previous PDF page" data-tip="Previous" @click="page--"><Icon name="back"/></button>
    <span aria-live="polite">{{page}} / {{pages||'…'}}</span>
    <button type="button" :disabled="page>=pages||busy" aria-label="Next PDF page" data-tip="Next" @click="page++"><Icon name="next"/></button>
    <label>Zoom<select v-model="zoom" :disabled="busy"><option value="page">Fit page</option><option value="fit">Fit width</option><option value="0.75">75%</option><option value="1">100%</option><option value="1.25">125%</option></select></label>
   </div>
   <div class="stamp-scroll" ref="scroll" role="region" aria-label="PDF document view" tabindex="0">
    <div ref="surface" class="stamp-surface" @dragover.prevent @drop="drop" @click="event=>{if(event.target===canvas){const p=position(event);place(p.x,p.y)}}">
     <canvas ref="canvas" role="img" :aria-label="'PDF page '+page"></canvas>
     <button v-for="mark in currentMarks" :key="mark.id" type="button" class="placed-stamp" :disabled="busy"
      :class="{selected:selectedMark===mark.id}"
      :style="{left:mark.x*100+'%',top:mark.y*100+'%',width:mark.w*100+'%',height:mark.h*100+'%'}"
      :aria-label="'Move '+stamps.find(s=>s.id===mark.stamp)?.name+'; use arrow keys'"
      @click.stop="selectMark(mark)" @focus="selectMark(mark)" @pointerdown="start($event,mark)" @pointermove="move" @pointerup="end" @pointercancel="end" @lostpointercapture="end" @keydown="keys($event,mark)">
      <img :src="svgURL(stamps.find(s=>s.id===mark.stamp).svg)" alt="" draggable="false">
     </button>
    </div>
   </div>
   <div class="stamp-size">
    <label>Stamp width (mm)<input type="range" min="20" max="110" :value="width" :disabled="busy" @input="resize"><span>{{width}} mm</span></label>
    <button type="button" :disabled="!selected||busy" @click="remove">Remove selected stamp</button>
   </div>
  </div>
 </div>
 <details class="stamp-options">
  <summary>More options</summary>
  <div class="fields-grid">
   <label>Chamber signatory<select v-model="signatory" :disabled="busy"><option v-for="s in ws.signatures.filter(s=>s.status==='Active')" :key="s.id">{{s.name}}</option></select></label>
   <label>Stamp date<input v-model="date" :disabled="busy"></label>
   <label class="checkbox-row"><input type="checkbox" v-model="rendered" :disabled="busy">Create copy from rendered pages</label>
  </div>
  <p v-if="rendered">The copy preserves the visible pages as images. The original PDF remains available.</p>
  <div class="button-row">
   <button type="button" :disabled="busy||!marks.length" @click="save('download')">Download stamped PDF</button>
   <button type="button" :disabled="busy||!marks.length" @click="save('print')"><Icon name="print"/>Print stamped PDF</button>
  </div>
 </details>
 <div class="stamp-note"><small role="status"><template v-if="marks.length===1">1 stamp placed</template><template v-else>{{marks.length}} stamps placed</template></small><small>The original PDF stays unchanged.</small></div>
</section>`};
