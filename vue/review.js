import {rejectionReason} from './dashboard-model.js';
import {usesAutomaticNumbers} from './model.js?v=2026-12-17-numbering';
import {ExporterDetailsDialog} from './exporter-review-details.js?v=2026-12-15-portal3';
import {SECURITY_FILES_TITLE,securityFiles} from './carnet-fields.js?v=2026-12-08-vue-carnet-preview';
import {UK_CERTIFICATE,UK_EVIDENCE_OPTIONS} from './uk-certificate-fields.js?v=2026-12-09-uk-certificate';
import {certificateApplicant,renderCertificateDetails,pendingCertificateDefaults} from '../assets/chamber-certificate-review.js?v=2026-11-20-certificate-review-r1';
import {CopyValue} from './reference-values.js';
import {certificateTypes,certificateOnRecord} from '../assets/certificate-numbering2.js?v=2026-11-20-certificate-review-r1';
import {fieldHelp} from '../assets/field-help.js?v=2026-11-20-certificate-review-r1';
import {installReviewMagnifier} from '../assets/review-magnifier.js?v=2026-11-20-pending-review-r1';
import {copiedDraft} from './applications.js?v=2026-12-15-portal3';
import {eligiblePrintActions,changePrintAccess,printActions} from './approved-actions.js?v=2026-11-20-certificate-review-r1';
import {h,ref,computed,watch,nextTick,onMounted,onUnmounted} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {ws,useApp,audit,formatDate,money,download} from './workspace.js?v=2026-11-24-dashboard-image-r1';
import {DocumentPreview,PAGES} from './documents.js?v=2026-12-17-numbering';
import {SupportingFiles} from './form-controls.js?v=2026-12-15-portal3';
import {StampEditor} from './stamping.js?v=2026-11-24-dashboard-image-r1';
import {quoteDocuments} from './form-model.js?v=2026-12-09-uk-certificate';
import {Icon} from './components.js?v=2026-12-15-portal3';
import {parseCSV,uid} from './workspace-model.js?v=2026-11-20-acceptance-r1';
import {carnetApplicant,readCarnetGeneralList,carnetGeneralListCsv,renderChamberCarnet} from '../assets/chamber-carnet-details.js?v=2026-11-24-danish-density-r1';
const ChamberCarnetApplication={
 props:{record:Object,writable:Boolean},
 setup(props){
  const app=useApp(),uploading=ref(false),message=ref('');
  let active=true;
  onUnmounted(()=>{active=false});
  function update(key,value){
   if(!props.writable)return;
   props.record[key]=value;
  }
  async function upload(event){
   const input=event.currentTarget,file=input.files?.[0];
   input.value='';
   if(!file||!props.writable||uploading.value)return;
   uploading.value=true;message.value='';
   try{
    const record=props.record;
    const items=await readCarnetGeneralList(file,parseCSV,uid,record.origin||'United Kingdom');
    if(!active||!props.writable||record.id!==props.record.id)return;
    if(record.items?.length&&!window.confirm('Replace the current General List with this CSV?'))return;
    update('items',items);
    app.saveEdit('General List replaced.');
   }catch(error){if(active)message.value=error.message;}
   finally{if(active)uploading.value=false;}
  }
  return()=>{
   const record=props.record,account=ws.accounts.find(account=>account.id===(record.sampleExporterId||record.accountId));
   return renderChamberCarnet((tag,attrs,...children)=>h(tag,attrs,children),{
    record,applicant:carnetApplicant(record,ws.saved.signatories),expiry:account?.renewal,
    formatDate,writable:props.writable,uploading:uploading.value,message:message.value,
    icon:name=>h(Icon,{name:name==='upload'?'new':name}),update,upload,notify:app.notify,download:()=>download('general-list.csv',carnetGeneralListCsv(record.items||[]))
   });
  };
 }
};
const ChamberCertificateApplication={
 props:{record:Object,writable:Boolean},
 setup(props){
  const app=useApp(),checked=ref({});
  return()=>{
   const record=props.record;
   const account=ws.accounts.find(account=>!record.sampleExporterId&&/^sample-\d+$/.test(record.id)&&account.name===record.exporter)
    ||ws.accounts.find(account=>account.id===(record.sampleExporterId||record.accountId));
   const applicant=certificateApplicant(record,ws.saved.signatories,account);
   // The shared UK certificate view supplies a read-only number. Only manual
   // portals need an input in place of that value during Chamber processing.
   function detailNode(tag,attrs,...children){
    if(tag!=='span'||attrs.id!=='review-certificate'||!props.writable||usesAutomaticNumbers()){
     return h(tag,attrs,children);
    }
    const error=app.errors.value.certificate;
    return h('div',{class:'certificate-review-input'},[
     h('div',{class:'number-editor'},[
     h('input',{id:attrs.id,type:'text',value:record.certificate,autocomplete:'off',spellcheck:false,
      'aria-label':'Certificate number','aria-required':!!ws.settings.mandatoryCertificate,
      'aria-invalid':error?'true':undefined,'aria-describedby':error?'certificate-error':undefined,
      onInput:event=>{
       record.certificate=event.target.value;
       if(record.certificate.trim())delete app.errors.value.certificate;
      },onBlur:()=>{record.certificate=(record.certificate||'').trim()}
     }),
     h(CopyValue,{value:record.certificate,kind:'certificate'})]),
     error?h('small',{id:'certificate-error',class:'field-error',role:'alert'},error):null
    ]);
   }
   const details=renderCertificateDetails(detailNode,{
    record,applicant,expiry:account?.renewal,formatDate,writable:props.writable,
    copyNumber:(doc,value)=>doc==='coo'&&props.writable&&!usesAutomaticNumbers()?null:h(CopyValue,{value,kind:'certificate'}),
    update:changes=>Object.assign(record,changes),
    onNumberBlur:doc=>{checked.value[doc]=true},
    checkedNumber:doc=>checked.value[doc]||app.errors.value["certificate-"+doc]
   });
   const method=UK_EVIDENCE_OPTIONS[record.evidence];
   if(record.document!==UK_CERTIFICATE||!method)return details;
   const facts=[["Evidence method",method]];
   if(record.evidence==="post"&&record.evidenceWetStamp)facts.push(["Wet stamp required",record.evidenceWetStamp==="yes"?"Yes":"No"]);
   if(record.evidence==="other"&&record.evidenceDetails)facts.push(["Other arrangement",record.evidenceDetails]);
   return [details,h("section",{class:"chamber-certificate-application"},[
    h("h3","Supporting Evidence"),
    h("div",{class:"chamber-certificate-fields"},facts.map(([label,value])=>h("dl",{class:"chamber-certificate-fact"},[h("dt",label),h("dd",value)])))
   ])];
  };
 }
};
export const ReviewPage={props:['record'],components:{DocumentPreview,SupportingFiles,StampEditor,ChamberCarnetApplication,ChamberCertificateApplication,ExporterDetailsDialog},setup(props){const app=useApp(),previewPane=ref(null),preview=ref(true),active=ref('application'),tab=ref('application'),stampFile=ref(null),useStamped=ref(true),busy=ref(false),comment=ref(''),details=ref(false),printPreview=ref(false),exporterDetailsOpen=ref(false),f=computed(()=>props.record),isCarnet=computed(()=>(f.value.documents||[f.value.document]).includes("ATA Carnet")),certificateReview=computed(()=>app.chamber.value&&certificateTypes(f.value).length>0),showSummaryTab=computed(()=>app.chamber.value&&(isCarnet.value||certificateReview.value)),detailTabs=computed(()=>['application',...(showSummaryTab.value?['summary']:[]),'files','comments','history']),attachments=computed(()=>f.value.files||[]),file=computed(()=>attachments.value.find(x=>x.id===active.value)),displayFile=computed(()=>file.value?{...file.value,isStamped:!!(useStamped.value&&file.value.stampedId),id:useStamped.value&&file.value.stampedId?file.value.stampedId:file.value.id}:null),fees=computed(()=>f.value.fees||quoteDocuments(f.value,ws)),reviewable=app.canReview,canHidePreview=app.portal.id==='nl';

 const toolbar=ref(null), toolbarHeight=ref(0), paperPreview=ref(null), printing=ref(false);
 const documentNumbers=computed(()=>{const types=certificateTypes(f.value);return types.length?types.map(type=>({type,value:certificateOnRecord(f.value,type)})):[{type:isCarnet.value?'ata':'',value:f.value.certificate}]});
 const selectedDocument=ref(''), selectedPage=ref(0);
 function syncDocument(name,index){selectedDocument.value=name;selectedPage.value=index}
 const requested=computed(()=>[...new Set(f.value.documents?.length?f.value.documents:[f.value.document])].filter(name=>name&&name!=='Uploaded document'));
 async function chooseRequested(name,index,print=false){
   if(printing.value)return;
   printing.value=print;
   try{
     openFile('application');
     await nextTick();
     await paperPreview.value?.selectDocument(name,index,print);
   }finally{printing.value=false}
 }
 let sizeObserver;
 onMounted(()=>{
   sizeObserver=new ResizeObserver(()=>{toolbarHeight.value=toolbar.value?.offsetHeight||0});
   if(toolbar.value)sizeObserver.observe(toolbar.value);
 });
 onUnmounted(()=>sizeObserver?.disconnect());
 // A file choice also restores a hidden Dutch preview. Keep the list and details in place.
 const reasonPanel=ref(null);
 onMounted(()=>{if(reasonPanel.value&&new URLSearchParams(app.route.value.split('?')[1]).get('focus')==='reason'){
   reasonPanel.value.focus({preventScroll:true});
   reasonPanel.value.scrollIntoView({block:'nearest'});
 }});
 function openFile(id){
  active.value=id;
  preview.value=true;
  if(matchMedia('(max-width: 900px)').matches)nextTick(()=>previewPane.value?.scrollIntoView({block:'start'}));
 }
 let timer;const recordId=props.record.id;let removeMagnifier;onMounted(()=>{if(app.chamber.value)removeMagnifier=installReviewMagnifier(previewPane.value)});onUnmounted(()=>removeMagnifier?.());watch(()=>props.record,()=>{clearTimeout(timer);timer=setTimeout(()=>app.edit.value?.id===recordId&&app.saveEdit(),250)},{deep:true});onUnmounted(()=>{clearTimeout(timer);if(app.edit.value?.id===recordId)app.saveEdit()});
 watch(reviewable,writable=>{
  const record=f.value;
  if(!writable||!certificateReview.value||record.status!=='Pending')return;
  Object.assign(record,pendingCertificateDefaults(record,app.records.value,ws.officer,usesAutomaticNumbers()));
 },{immediate:true});
 // Opening a record may initialise dates and its certificate number. They
 // should only be written with an actual change or decision.
 app.captureDefaults();
 watch(app.errors,async errors=>{
   const first=Object.keys(errors)[0];
   if(!first)return;

   tab.value='application';
   await nextTick();
   const panel=document.getElementById('pack-details-panel');
   const field=document.getElementById('review-'+first)||panel?.querySelector('[aria-invalid="true"]')||panel?.querySelector('[role=alert]');
   field?.focus({preventScroll:true});
   field?.scrollIntoView({block:'center',behavior:'instant'});
 });
 function saveComment(){if(!comment.value.trim())return;f.value.history.push({at:new Date().toISOString(),title:'Comment: '+comment.value.trim(),user:ws.officer});audit('Application comment added',f.value.reference);comment.value='';app.saveEdit('Comment saved.');}
 function requestChanges(){if(!comment.value.trim()){app.notify('Enter the changes required in the comment field.');return}f.value.workflow='Evidence requested';f.value.history.push({at:new Date().toISOString(),title:'Changes requested: '+comment.value.trim(),user:ws.officer});comment.value='';app.saveEdit('Changes requested.');}
 const pdfPreview=ref(null),pdfPage=ref(1),stampTrigger=ref(null);
 watch(active,()=>{pdfPage.value=1});
 function stamp(file){
   if(!reviewable.value||!file)return;
   pdfPage.value=pdfPreview.value?.page||1;
   stampFile.value=file;
 }
 async function closeStamp(page){
   pdfPage.value=page;
   stampFile.value=null;
   await nextTick();
   stampTrigger.value?.focus({preventScroll:true});
   previewPane.value?.scrollIntoView({block:'nearest'});
 }
 watch(reviewable,canEdit=>{if(!canEdit)stampFile.value=null});
 function amend(){const draft=copiedDraft(f.value);app.records.value.unshift(draft);app.go('applications/'+draft.id);app.notify('New draft created. The rejected application and its history are retained.');}
 function simulatePrint(kind){try{changePrintAccess(f.value,kind,true,'Exporter (preview)');app.saveEdit('Exporter print click simulated. A Chamber reset is required to use it again.')}catch(e){app.notify(e.message)}}
 return{pdfPreview,pdfPage,stampTrigger,closeStamp,documentNumbers,toolbar,toolbarHeight,paperPreview,printing,selectedDocument,selectedPage,syncDocument,requested,chooseRequested,PAGES,exporterDetailsOpen,SECURITY_FILES_TITLE,securityFiles,canHidePreview,openFile,previewPane,fieldHelp,isCarnet,certificateReview,showSummaryTab,detailTabs,eligiblePrintActions,printActions,printPreview,simulatePrint,reasonPanel,rejectionReason,app,ws,preview,active,tab,stampFile,useStamped,busy,comment,details,f,attachments,file,displayFile,fees,reviewable,formatDate,money,recalculate:()=>{f.value.fees=quoteDocuments(f.value,ws);app.saveEdit('Fees recalculated.')},saveComment,requestChanges,stamp,amend,assign:()=>{f.value.owner=ws.officer;app.saveEdit('Assigned to you.')}}},template:String.raw`<header class="pack-summary-bar" :inert="!!stampFile" ref="toolbar" :class="{'processing-toolbar':reviewable}">
 <h1 class="pack-summary-heading">Application document pack</h1>
 <button type="button" class="text-button pack-summary-back" @click="app.go('applications')"><Icon name="back"/>Back to Applications</button>
 <p class="pack-summary-identity"><strong><ReferenceValue :record="f"/></strong><span translate="no">{{f.exporter}}</span></p>
 <div class="pack-summary-status"><StatusLabel :status="app.label(f)"/></div>
 <div class="pack-summary-tools">
  <div class="review-layout-actions" role="group" aria-label="Review layout">
   <button v-if="app.chamber.value&&f.status==='Pending'" type="button" aria-haspopup="dialog" @click="exporterDetailsOpen=true">View exporter details</button>
   <button v-if="canHidePreview" type="button" :aria-expanded="preview" aria-controls="pack-document-preview" @click="preview=!preview">{{preview?'Hide document preview':'Show document preview'}}</button>
  </div>
 <div class="pack-summary-save"><span class="autosave-status" title="Review edits are saved for recovery. Decisions remain manual."><Icon name="check"/>Autosave is on <span class="pack-summary-save-hint">Review edits are saved for recovery. Decisions remain manual.</span></span></div>
  <div v-if="reviewable" class="processing-decisions" role="group" aria-label="Application actions">
   <button type="button" @click="app.archive(f)"><Icon name="archive"/>Archive</button>
   <button class="reject" :disabled="busy" @click="app.showDialog('reject')">Reject</button><button class="primary" :disabled="busy" @click="tab='application';app.approve()">Approve <Icon name="check"/></button>
  </div>
 </div>
</header><div :style="{'--decision-height':toolbarHeight+'px'}" class="review-layout site-review-pack files-open details-open" :class="{'preview-hidden':!preview}"><aside class="card pack-files" id="pack-page-list" :inert="!!stampFile"><h2><Icon name="templates"/>Application pack</h2>
 <template v-if="app.chamber.value&&requested.length&&['Pending','In Progress'].includes(f.status)">
  <div v-for="(doc,docIndex) in requested" :key="doc" class="requested-document">
   <div class="pack-print-row" :class="{'is-selected':active==='application'&&selectedDocument===doc}">
    <button type="button" class="pack-open" :id="'pack-doc-'+docIndex" :aria-pressed="active==='application'&&selectedDocument===doc" @click="chooseRequested(doc,null)">{{doc}}</button>
    <button type="button" class="pack-print" :aria-describedby="'pack-doc-'+docIndex" :disabled="printing" @click="chooseRequested(doc,null,true)"><Icon name="print"/>Print</button>
   </div>
   <template v-if="doc==='ATA Carnet'">
    <div class="pack-print-row pack-part" v-for="(label,i) in PAGES[doc]" :key="i" :class="{'is-selected':active==='application'&&selectedDocument===doc&&selectedPage===i}">
     <button class="pack-open" type="button" :id="'pack-part-'+i" :aria-pressed="active==='application'&&selectedDocument===doc&&selectedPage===i" @click="chooseRequested(doc,i)">{{label}}</button>
     <button class="icon-button pack-print" type="button" :disabled="printing" :aria-labelledby="'print-part-'+i+' pack-part-'+i" data-tip="Print" @click="chooseRequested(doc,i,true)"><Icon name="print"/><span class="visually-hidden" :id="'print-part-'+i">Print</span></button>
    </div>
   </template>
  </div>
 </template>
 <button v-else :aria-pressed="active==='application'" @click="openFile('application')"><Icon name="applications"/><span>Application<small>{{f.documents.join(', ')}}</small></span></button><button v-for="item in attachments" :key="item.id" :aria-pressed="active===item.id" @click="openFile(item.id)"><Icon name="templates"/><span translate="no">{{item.name}}<small v-if="item.stampedId">Stamped copy available</small></span></button><button v-if="f.id.startsWith('sample-')&&!attachments.length" :aria-pressed="active==='sample'" @click="openFile('sample')"><Icon name="templates"/><span>Supporting PDF<small>stamp-sample.pdf · 3 pages</small></span></button></aside><section :hidden="!preview" aria-label="Document preview" class="card document-pane" id="pack-document-preview" ref="previewPane">
 <StampEditor v-if="stampFile&&reviewable" :key="stampFile.id" :record="f" :file="stampFile" :initial-page="pdfPage"
  @close="closeStamp" @saved="app.saveEdit();useStamped=true"/>
 <template v-else>
 <div v-if="active!=='application'" class="document-heading"><strong>{{active==='sample'?'stamp-sample.pdf':file?.name}}</strong><div class="button-row"><label v-if="file?.stampedId" class="checkbox-row"><input type="checkbox" v-model="useStamped">Stamped copy</label><button v-if="app.chamber.value&&reviewable&&file&&(file.type==='application/pdf'||/\.pdf$/i.test(file.name))" type="button" ref="stampTrigger" :disabled="busy" @click="stamp(file)"><Icon name="stamp"/>Stamp document</button></div></div><DocumentPreview ref="paperPreview" @selection="syncDocument" v-if="active==='application'" :record="f" :compact-fit-page="app.chamber.value"/><PdfViewer v-else-if="active==='sample'&&!file" :file="{id:'sample',name:'stamp-sample.pdf'}" :compact-fit-page="app.chamber.value"/><PdfViewer ref="pdfPreview" :initial-page="pdfPage" v-else-if="displayFile&&(file.type==='application/pdf'||/\.pdf$/i.test(file.name))" :file="displayFile" :compact-fit-page="app.chamber.value"/><p v-else class="notice">Use the Files tab to download the original attachment.</p>
 </template>
 </section><aside class="card processing" id="pack-details-panel" :inert="!!stampFile"><div class="card-heading"><h2>Application details</h2><small>{{f.service}}</small></div><div class="detail-tabs" :class="{'has-summary':showSummaryTab}"><button v-for="name in detailTabs" :key="name" :aria-pressed="tab===name" @click="tab=name">{{name[0].toUpperCase()+name.slice(1)}}</button></div><template v-if="tab==='application'||tab==='summary'"><template v-if="tab==='application'"><section v-if="!app.chamber.value&&f.status==='Rejected'" class="rejection-reason" ref="reasonPanel" tabindex="-1" aria-label="Reason for rejection"><h3>Reason for rejection</h3><p v-if="rejectionReason(f)" :translate="f.id.startsWith('sample-')&&f.rejectionReason===rejectionReason(f)?'yes':'no'">{{rejectionReason(f)}}</p><p v-else>Contact your chamber for details.</p></section><p v-if="app.locked.value" class="notice"><span translate="no">{{f.owner}}</span> owns this application. Processing controls are read-only.</p><template v-if="app.chamber.value"><div :class="{'carnet-application-columns':isCarnet,'certificate-application-columns':certificateReview}"><ChamberCarnetApplication v-if="isCarnet" :record="f" :writable="reviewable"/><SupportingFiles v-if="isCarnet&&securityFiles(f).length" :record="f" category="security" :heading="SECURITY_FILES_TITLE" readonly @preview="openFile($event.id)"/><ChamberCertificateApplication v-else-if="certificateReview" :record="f" :writable="reviewable"/><section><h3>Processing</h3><div class="assignment"><span class="avatar" translate="no">{{(f.owner||ws.officer).split(' ').map(n=>n[0]).join('')}}</span><div><strong :translate="f.owner?'no':'yes'">{{f.owner||'Unassigned'}}</strong><small>{{app.locked.value?'Assigned reviewer':'Ready for processing'}}</small></div><button v-if="reviewable&&!f.owner" class="text-button" @click="assign">Assign to me</button></div><div class="review-processing-fields"><div v-if="!certificateReview" class="number-field"><label for="review-certificate">Certificate / Carnet number<span class="field-help-mark" aria-hidden="true" :data-tip="fieldHelp('Certificate / Carnet number')">?</span></label><div class="number-editor"><input id="review-certificate" :data-tip="fieldHelp('Certificate / Carnet number')" aria-label="Certificate / Carnet number" v-model="f.certificate" :disabled="!reviewable" :aria-invalid="!!app.errors.value.certificate" :aria-describedby="app.errors.value.certificate?'certificate-error':undefined"><CopyValue :value="f.certificate" :kind="isCarnet?'carnet':'certificate'"/></div><small role="alert" v-if="app.errors.value.certificate" id="certificate-error" class="error">{{app.errors.value.certificate}}</small></div><label v-if="ws.settings.workflowEnabled"><span>Workflow step<span class="field-help-mark" aria-hidden="true" :data-tip="fieldHelp('Workflow step')">?</span></span><select v-model="f.workflow" :data-tip="fieldHelp('Workflow step')" :disabled="!reviewable"><option value="">Select</option><option v-for="w in ws.workflows.filter(w=>w.status==='Active')">{{w.name}}</option></select></label><template v-if="certificateReview">
 <label><span>P.O. Number<span class="field-help-mark" aria-hidden="true" :data-tip="fieldHelp('P.O. Number')">?</span></span><input v-model="f.purchaseOrder" :disabled="!reviewable" :data-tip="fieldHelp('P.O. Number')"></label>
 <label><span>Chamber Reference<span class="field-help-mark" aria-hidden="true" :data-tip="fieldHelp('Chamber Reference')">?</span></span><input v-model="f.chamberReference" :disabled="!reviewable" :data-tip="fieldHelp('Chamber Reference')"></label>
 </template><label><span>Chamber signatory<span class="field-help-mark" aria-hidden="true" :data-tip="fieldHelp('Chamber signatory')">?</span></span><select id="review-signatory" :data-tip="fieldHelp('Chamber signatory')" aria-label="Chamber signatory" v-model="f.signatory" :disabled="!reviewable" :aria-invalid="!!app.errors.value.signatory" :aria-describedby="app.errors.value.signatory?'signatory-error':undefined"><option value="">Select</option><option v-for="s in ws.signatures.filter(s=>s.status==='Active')">{{s.name}}</option></select><small role="alert" v-if="app.errors.value.signatory" id="signatory-error" class="error">{{app.errors.value.signatory}}</small></label><template v-if="ws.settings.secondCheck||f.service==='eXpress'&&ws.settings.expressDouble||f.service==='Standard'&&ws.settings.standardDouble"><label><span>Second reviewer<span class="field-help-mark" aria-hidden="true" :data-tip="fieldHelp('Second reviewer')">?</span></span><select id="review-secondChecker" :data-tip="fieldHelp('Second reviewer')" v-model="f.secondChecker" :disabled="!reviewable" :aria-invalid="!!app.errors.value.secondChecker" :aria-describedby="app.errors.value.secondChecker?'second-checker-error':undefined"><option value="">Select</option><option v-for="s in ws.staff.filter(s=>s.status==='Active'&&s.name!==ws.officer)">{{s.name}}</option></select><small role="alert" v-if="app.errors.value.secondChecker" id="second-checker-error" class="error">{{app.errors.value.secondChecker}}</small></label></template></div><label class="checkbox-row"><input type="checkbox" v-model="f.paid" :disabled="!reviewable">Paid</label></section></div></template></template><div :class="{'carnet-summary-grid':tab==='summary'}"><section v-if="tab==='summary'||!showSummaryTab"><h3>{{showSummaryTab?'Application summary':'Shipment details'}}</h3><dl><template v-if="!app.chamber.value"><template v-for="item in documentNumbers" :key="item.type"><template v-if="item.value"><dt><span v-if="documentNumbers.length>1" translate="no">{{({coo:'UK C of O',arab:'Arab C of O',eur:'EUR1'})[item.type]}} · </span>{{item.type==='ata'?'Carnet number':'Certificate number'}}</dt><dd><span class="reference-value"><bdi translate="no">{{item.value}}</bdi><CopyValue :value="item.value" :kind="item.type==='ata'?'carnet':'certificate'"/></span></dd></template></template></template><dt>Your reference</dt><dd translate="no">{{f.yourReference}}</dd><dt>Exporter</dt><dd translate="no">{{f.exporter}}</dd><dt>Destination country</dt><dd>{{f.destination}}</dd><template v-if="!isCarnet"><dt>Consignee</dt><dd translate="no">{{f.consignee}}</dd></template><dt>Submitted</dt><dd>{{formatDate(f.submittedAt)}}</dd><dt>Stamp requested</dt><dd>{{f.stamp==='none'?'No':'Yes'}}</dd><dt>Payment</dt><dd>{{f.paid?'Paid':'Awaiting payment'}}</dd></dl><button class="text-button" @click="details=!details">{{details?'Hide application details':'All application details'}}</button><dl v-if="details" class="full-record-details"><template v-for="(value,key) in f"><template v-if="typeof value==='string'&&!['id','reference','certificate','priority'].includes(key)"><dt>{{key.replace(/([A-Z])/g,' $1')}}</dt><dd translate="no">{{value||'—'}}</dd></template></template></dl></section><section v-if="tab==='application'&&app.chamber.value&&eligiblePrintActions(f).length" class="print-access"><h3>Exporter printing</h3><dl><template v-for="kind in eligiblePrintActions(f)"><dt>{{printActions[kind].label}}</dt><dd>{{f.printAccess?.[kind]?.used?'Used · reset required':'Available'}}</dd></template></dl><button @click="printPreview=true">Preview exporter controls</button></section><section v-if="tab==='summary'||!showSummaryTab"><h3>Fees</h3><dl><dt>Net</dt><dd>{{money(fees.net)}}</dd><dt>VAT</dt><dd>{{money(fees.tax)}}</dd><dt>Total</dt><dd>{{money(fees.total)}}</dd></dl><button v-if="reviewable" class="text-button" @click="recalculate">Recalculate fees</button></section></div></template><template v-else-if="tab==='files'"><SupportingFiles :record="f" :readonly="!reviewable" @busy="busy=$event;app.uploadBusy.value=$event" @preview="openFile($event.id)"/><SupportingFiles v-if="isCarnet&&securityFiles(f).length" :record="f" category="security" :heading="SECURITY_FILES_TITLE" readonly @preview="openFile($event.id)"/></template><template v-else-if="tab==='comments'"><label>Comment<textarea v-model="comment" rows="5" :disabled="!reviewable"></textarea></label><div v-if="reviewable" class="button-row"><button @click="saveComment">Save comment</button><button @click="requestChanges">Request changes</button></div><ol class="history"><li v-for="entry in f.history.filter(h=>/Comment|Changes requested/.test(h.title))"><p translate="no">{{entry.title}}</p><small>{{formatDate(entry.at)}}</small></li></ol></template><template v-else><h3>History</h3><ol class="history"><li v-for="entry in f.history.slice().reverse()"><strong translate="no">{{entry.title}}</strong><small>{{formatDate(entry.at)}} · <span translate="no">{{entry.user||''}}</span></small></li></ol></template></aside></div><footer v-if="!reviewable" class="review-actions"><span>{{app.locked.value?'Assigned to '+f.owner:app.label(f)}}</span><div><button v-if="!app.chamber.value&&f.status==='Rejected'" @click="amend">Copy to new application</button><button v-if="f.status!=='Archive'" @click="app.archive(f)"><Icon name="archive"/>Archive</button><button v-else @click="app.restore(f)">Restore</button><button v-for="item in (app.chamber.value?app.approvedItems(f):[])" @click="app.approvedAction(f,item.id)">{{item.label}}</button></div></footer><ExporterDetailsDialog v-if="exporterDetailsOpen&&app.chamber.value&&f.status==='Pending'" :record="f" @close="exporterDetailsOpen=false"/><Modal v-if="printPreview" title="Exporter print controls" @close="printPreview=false"><p>This simulates an exporter print click in this browser. No document is sent to a printer.</p><div v-for="kind in eligiblePrintActions(f)"><button :disabled="!!f.printAccess?.[kind]?.used" @click="simulatePrint(kind)">{{printActions[kind].label}}</button><p>{{f.printAccess?.[kind]?.used?'Already used. Ask your chamber to reset this print.':'Ready to print once.'}}</p></div></Modal>`};
