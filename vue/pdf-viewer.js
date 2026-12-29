import {t} from './feedback-text.js';
import {reviewPageHeight} from '../assets/review-preferences.js?v=2026-11-20-pending-review-r1';
import {ref,shallowRef,watch,nextTick,onMounted,onUnmounted} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {pdfStore} from './model.js?v=2026-11-20-certificate-review-r1';
import {Icon} from './components.js?v=2026-11-24-icon-parity-r1';
import {PdfTextView} from './pdf-readable.js?v=2026-11-20-acceptance-r1';
import {savedPdfView,savePdfView} from '../assets/pdf-readable-text.js?v=2026-11-20-acceptance-r1';
export const PdfViewer={props:{file:Object,compactFitPage:Boolean,initialPage:Number},emits:['fit-page-width'],components:{Icon,PdfTextView},setup(props,{emit}){const pdf=shallowRef(null),view=ref(savedPdfView()),viewport=ref(null);let observer,frame,lastWidth;const canvas=ref(null),page=ref(1),pages=ref(0),busy=ref('Opening PDF…'),error=ref(''),url=ref(''),zoom=ref('fit');let document,task,renderTask,generation=0,loadGeneration=0,original;
async function render(){const run=++generation;if(!document||!canvas.value||view.value==='text')return;try{const previous=renderTask;previous?.cancel();try{await previous?.promise}catch{}if(run!==generation)return;const sheet=await document.getPage(page.value);if(run!==generation)return;const natural=sheet.getViewport({scale:1}),fitPage=props.compactFitPage&&zoom.value==='page',available=canvas.value.parentElement.clientWidth-(fitPage?16:32),pageScale=Math.min(2,reviewPageHeight(canvas.value.parentElement)/natural.height),scale=fitPage?Math.max(.01,Math.min(pageScale,available/natural.width)):zoom.value==='fit'?Math.max(.15,available/natural.width):Number(zoom.value),view=sheet.getViewport({scale}),pixel=props.compactFitPage?2:Math.min(window.devicePixelRatio||1,2);if(fitPage)emit("fit-page-width",natural.width*pageScale);canvas.value.width=Math.ceil(view.width*pixel);canvas.value.height=Math.ceil(view.height*pixel);canvas.value.style.width=view.width+'px';canvas.value.style.height=view.height+'px';renderTask=sheet.render({canvasContext:canvas.value.getContext('2d'),viewport:view,transform:pixel!==1?[pixel,0,0,pixel,0,0]:undefined});await renderTask.promise;if(run===generation)busy.value='';}catch(e){if(run===generation&&e.name!=='RenderingCancelledException'){error.value=t('pdfHelp');busy.value=''}}}
async function load(){const run=++loadGeneration;error.value='';busy.value='Opening PDF…';document=null;pdf.value=null;pages.value=0;page.value=1;renderTask?.cancel();await task?.destroy();if(url.value)URL.revokeObjectURL(url.value);url.value='';try{const bytes=props.file.id==='sample'?await(await fetch('./assets/stamp-sample.pdf')).arrayBuffer():await pdfStore('get',props.file.id);if(run!==loadGeneration)return;if(!bytes)throw Error('This PDF is unavailable in this browser. Upload it again.');original=bytes;url.value=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));const pdfjs=await import('./assets/pdfjs-5.6.205/pdf.compat.mjs');if(run!==loadGeneration)return;pdfjs.GlobalWorkerOptions.workerSrc='./assets/pdfjs-5.6.205/pdf.worker.compat.mjs';task=pdfjs.getDocument({data:new Uint8Array(bytes.slice(0)),cMapUrl:'./assets/pdfjs-5.6.205/cmaps/',cMapPacked:true,standardFontDataUrl:'./assets/pdfjs-5.6.205/standard_fonts/',wasmUrl:'./assets/pdfjs-5.6.205/wasm/'});task.onPassword=()=>{error.value='Password-protected PDF: use Open original PDF to view it in a compatible reader.';busy.value='';};document=await task.promise;if(run!==loadGeneration)return;pdf.value=document;pages.value=document.numPages;page.value=Math.min(pages.value,Math.max(1,props.initialPage||1));busy.value='';await nextTick();await render();}catch(e){if(run===loadGeneration){error.value=t(url.value?'pdfHelp':'pdfMissing');busy.value='';}}}
function scheduleRender(){
  cancelAnimationFrame(frame);
  frame=requestAnimationFrame(render);
}
watch(()=>props.file.id,load);
watch(view,value=>{savePdfView(value);scheduleRender()},{flush:'post'});
watch([page,zoom],scheduleRender,{flush:'post'});
onMounted(()=>{
  load();
  observer=new ResizeObserver(([entry])=>{
    const width=entry.contentRect.width;
    if(width===lastWidth)return;
    lastWidth=width;
    if(zoom.value==='fit'||zoom.value==='page')scheduleRender();
  });
  if(viewport.value)observer.observe(viewport.value);
  window.addEventListener('resize',scheduleRender);
});
onUnmounted(()=>{
  observer?.disconnect();
  cancelAnimationFrame(frame);
  generation++;
  loadGeneration++;
  renderTask?.cancel();
  task?.destroy();
  if(url.value)URL.revokeObjectURL(url.value);
  window.removeEventListener('resize',scheduleRender);
});return{load,t,canvas,page,pages,busy,error,url,zoom,pdf,view,viewport};},template:String.raw`<section class="pdf-viewer" :class="{'compact-fit-page':compactFitPage&&zoom==='page'&&view==='document'&&pdf&&!error}" aria-label="Uploaded PDF preview"><div v-if="!error||url" class="pdf-controls"><div v-if="pdf" class="pdf-view-choice" role="group" aria-label="PDF view"><button type="button" :aria-pressed="view==='document'" @click="view='document'">Document view</button><button type="button" :aria-pressed="view==='text'" @click="view='text'">Text view</button></div><button class="document-tool" aria-label="Previous PDF page" :disabled="page<=1" @click="page--"><Icon name="back"/><span>Previous</span></button><span aria-live="polite">Page {{page}} of {{pages||'…'}}</span><button class="document-tool" aria-label="Next PDF page" :disabled="page>=pages" @click="page++"><Icon name="next"/><span>Next</span></button><label>Zoom <select v-model="zoom"><option v-if="compactFitPage" value="page">Fit page</option><option value="fit">Fit width</option><option value="0.75">75%</option><option value="1">100%</option><option value="1.25">125%</option></select></label><a v-if="url" :href="url" target="_blank" rel="noopener">{{file.isStamped?'Open stamped PDF':'Open original PDF'}}</a></div><p v-if="busy" role="status" class="td-wait">{{busy}}</p>
  <section v-if="error" role="alert" class="td-problem" translate="no">
    <h3>{{t('pdf')}}</h3><p>{{error}}</p>
    <div class="button-row">
      <button type="button" @click="load">{{t('retry')}}</button>
      <a v-if="url" :href="url" :download="file.name">{{t('download')}}</a>
      <SupportButton kind="pdf"/>
    </div>
  </section><PdfTextView v-if="pdf&&view==='text'" :key="file.id+':'+page" :pdf="pdf" :page="page"/><div class="pdf-canvas" ref="viewport" :hidden="!!error||view==='text'&&!!pdf" role="region" aria-label="PDF document view" tabindex="0"><canvas ref="canvas" :aria-label="file.name+', page '+page+' of '+pages" role="img"></canvas></div><small>The original PDF stays unchanged.</small></section>`};
