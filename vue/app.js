import {siteLanguage,portal} from './edition.js';
import {TopNavigation} from './top-navigation.js?v=top-navigation';
import {FeaturedDashboardImage,dashboardImages} from './dashboard-image.js?v=2026-11-24-dashboard-image-size-r1';
import {daysWaiting} from "../assets/review-site-layout.js?v=2026-11-23-site-review-r1";
import {certificateNumberErrors} from '../assets/certificate-numbering2.js?v=2026-11-20-certificate-review-r1';
import {carnetApplicant} from '../assets/chamber-carnet-details.js?v=2026-11-24-danish-density-r1';
import {SortHeading} from './chamber-sort.js?v=2026-12-15-portal3';
const PdfViewer=defineAsyncComponent(()=>import('./pdf-viewer.js?v=2026-11-24-icon-parity-r1').then(module=>module.PdfViewer));
import {createDeferredSave} from './persistence.js?v=2026-11-20-acceptance-r1';
import {DashboardActions} from './workspace-actions.js';
import {DashboardPerformance} from './dashboard-performance.js?v=2026-11-24-dashboard-image-r1';
import {ListOptions} from "./list-options.js?v=2026-11-20-chamber-tables-r1";
import {addDocumentDrafts,SAMPLE_DRAFTS_VERSION} from './sample-drafts.js?v=2026-12-17-samples';
import {StatusIcon,StatusLabel} from './status-icons.js?v=2026-12-17-priority';
import {installTooltips} from './tooltips.js?v=2026-11-20-vertical-review-r2';
import {visibleContent,linkSampleExporters,recordContents,priorityOrder,notificationItems,dashboardQueue,chamberQueueAction} from './interface-model.js?v=2026-12-17-samples';
import {ChamberSwitcher,LiveChat,inChamber} from './workspace-tools.js?v=2026-11-24-dashboard-image-r1';
import {eligiblePrintActions,changePrintAccess,printActions,canCreateClaim} from './approved-actions.js?v=2026-11-20-certificate-review-r1';
import {documentNames,decisionUser,isDecision,decisionDate,performanceSummary,duration,queueMatches} from './parity-model.js?v=2026-12-15-portal3';
import {Icon,Field,Modal,ContextMenu,EmptyState,dialogBackdrop} from './components.js?v=2026-12-15-portal3';
import {interfaceLocale,ws,activeAccount,activeUser,admin,audit} from './workspace.js?v=2026-11-24-dashboard-image-r1';
import {normaliseApplication,applicationErrors,draftNextTask} from './form-model.js?v=2026-12-15-workflows';
import {WorkspacePages,ChamberContent,ChamberHelp,Notifications} from './pages.js?v=2026-12-17-outline';
const loadApplications=()=>import('./applications.js?v=2026-12-17-samples');
const ApplicationList=defineAsyncComponent(()=>loadApplications().then(module=>module.ApplicationList));
const ApplicationEditor=defineAsyncComponent(()=>import('./editor.js?v=2026-12-17-outline').then(module=>module.ApplicationEditor));
const ReviewPage=defineAsyncComponent(()=>import('./review.js?v=2026-12-17-numbering').then(module=>module.ReviewPage));
import {availableSignatories} from './exporter-signatories.js';
import {installLanguage,ensureLanguage,translate} from './language.js?v=2026-12-17-outline';
import{createApp,defineAsyncComponent,ref,reactive,computed,watch,nextTick,onMounted,onBeforeUnmount,onUnmounted,provide}from'./assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import{STORAGE,DOCS,applicationReference,OFFICERS,makeSamples,clearLegacySampleNumber,number10,submitRecord,decisionErrors,pdfStore}from'./model.js?v=2026-12-17-samples';

const clone=value=>JSON.parse(JSON.stringify(value));

const vueApp=createApp({components:{DashboardActions,TopNavigation,FeaturedDashboardImage,ChamberHelp,ChamberSwitcher,LiveChat,Icon,PdfViewer,WorkspacePages,ChamberContent,Notifications,ApplicationList,ApplicationEditor,ReviewPage},setup(){
let stored;try{stored=JSON.parse(localStorage.getItem(STORAGE));}catch{}
let savedUi;try{savedUi=JSON.parse(localStorage.getItem(STORAGE+'-ui'))}catch{}
const autoAcceptance=portal.id==='nl',clientsEnabled=portal.id==='nl';
// The Netherlands keeps a separate queue. Elsewhere retain completed work,
// including archived applications and saved views from the earlier sample.
function portalRecord(record){
 const result=normaliseApplication(clearLegacySampleNumber(record),ws);
 if(!autoAcceptance){
   for(const key of ['status','previousStatus'])if(result[key]==='Auto Accepted')result[key]='Approved';
 }
 return result;
}
function portalQueue(state){
 // Old local preferences must not hide columns or reopen the removed details pane.
 if(state){delete state.columns;delete state.density;delete state.showDetails;}
 if(!clientsEnabled&&state?.conditions)state.conditions=state.conditions.filter(filter=>filter.field!=='clientId');
 if(!autoAcceptance&&state){
   if(state.tab==='Auto Accepted')state.tab='Approved';
   for(const filter of state.conditions||[])if(filter.field==='status'&&filter.value==='Auto Accepted')filter.value='Approved';
 }
 return state;
}
const seeded=addDocumentDrafts(stored||{records:makeSamples()},ws.accounts[0]);
let baseline;
const records=ref(linkSampleExporters(seeded.records,ws.accounts).map(portalRecord)),ui=reactive({language:'en',workspace:'chamber',theme:'light',tab:'Pending',query:'',sort:'priority',document:'All',owner:'All',filters:false,service:'All',queueView:'all',queues:{},...stored?.ui,...savedUi,layout:'horizontal',...(siteLanguage?{language:siteLanguage}:{})}),route=ref(location.hash||'#/chamber/dashboard'),selected=ref([]),toast=ref(''),mobileNav=ref(false),activeFile=ref('application'),rightTab=ref('application'),showPreview=ref(true),edit=ref(null),errors=ref({}),rejectReason=ref(''),dialogError=ref(''),dialog=ref(null),dialogType=ref(''),searchQuery=ref(''),fileInput=ref(null),uploadBusy=ref(false),newRecord=reactive({document:'UK Certificate of Origin',destination:'Germany',yourReference:'',service:'Standard'});
portalQueue(ui);portalQueue(ui.queues?.chamber);portalQueue(ui.queues?.exporter);
const chamberSwitch=ref(false),chatOpen=ref(false),notificationsOpen=ref(false),accountOpen=ref(false),helpTab=ref(''),dashboardMenu=ref(null);let toastTimer;const chamber=computed(()=>ui.workspace==='chamber'),page=computed(()=>route.value.split('/')[2]?.split('?')[0]||'dashboard'),recordId=computed(()=>route.value.split('/')[3]),current=computed(()=>visibleRecords.value.find(r=>r.id===recordId.value?.split('?')[0])),locked=computed(()=>!!edit.value?.owner&&edit.value.owner!==ws.officer&&!['Approved','Rejected','Auto Accepted'].includes(edit.value.status)),canReview=computed(()=>chamber.value&&edit.value&&!locked.value&&['Pending','In Progress'].includes(edit.value.status));
const canUpload=computed(()=>edit.value&&!locked.value&&(chamber.value?['Pending','In Progress']:['Draft']).includes(edit.value.status));
const tabs=computed(()=>chamber.value?['Pending','In Progress','Approved',...(autoAcceptance?['Auto Accepted']:[]),'Rejected','Archive']:['All applications','Drafts','Submitted','Rejected','Completed','Archive']);
function effective(r){if(chamber.value)return r.status;return['Pending','In Progress'].includes(r.status)?'Submitted':['Approved','Auto Accepted'].includes(r.status)?'Completed':r.status==='Draft'?'Drafts':r.status;}
function tabMatches(r,tab){return tab==='All applications'?r.status!=='Archive':tab==='Approved'?['Approved','Auto Accepted'].includes(r.status):effective(r)===tab;}
const visibleRecords=computed(()=>chamber.value?records.value.filter(r=>inChamber(r)&&r.status!=='Draft'&&(r.status!=='Archive'||r.previousStatus!=='Draft')):records.value.filter(r=>r.accountId===ws.activeAccount));
const filtered=computed(()=>{const q=ui.query.toLowerCase().trim();return visibleRecords.value.filter(r=>tabMatches(r,ui.tab)&&(ui.document==='All'||documentNames(r).includes(ui.document))&&(ui.service==='All'||!ui.service||r.service===ui.service)&&(!chamber.value||ui.tab!='Pending'||queueMatches(r,ui.queueView,ws.officer))&&(ui.owner==='All'||(r.owner||'Unassigned')===ui.owner)&&(!q||JSON.stringify(r).toLowerCase().includes(q))).sort((a,b)=>ui.sort==='priority'&&chamber.value&&ui.tab==='Pending'?priorityOrder(a,b):ui.sort==='document'?a.document.localeCompare(b.document):ui.sort==='exporter'?a.exporter.localeCompare(b.exporter):ui.sort==='reference'?a.reference.localeCompare(b.reference):ui.sort==='newest'?new Date(b.updatedAt)-new Date(a.updatedAt):new Date(a.submittedAt||a.updatedAt)-new Date(b.submittedAt||b.updatedAt));});
const pendingQueue=computed(()=>visibleRecords.value.filter(r=>r.status==='Pending').sort(priorityOrder)),queue=computed(()=>pendingQueue.value.slice(0,3)),recent=computed(()=>visibleRecords.value.filter(r=>r.status!=='Archive').slice(0,4)),drafts=computed(()=>visibleRecords.value.filter(r=>r.status==='Draft').slice(0,2));
const dashboardStatuses=computed(()=>chamber.value
  ? ['Pending','In Progress','Rejected','Approved']
  : ['Drafts','Submitted','Rejected','Completed']);
const dashboardLabel=siteLanguage==='nl'?'het dashboard':'Dashboard';
const myQueueCount=computed(()=>pendingQueue.value.filter(record=>queueMatches(record,'mine',ws.officer)).length);
function waitingLabel(record){const days=daysWaiting(record.submittedAt);return days===null?'Submission date unavailable':days===0?'Submitted today':days===1?'Waiting 1 day':'Waiting '+days+' days';}
const unassignedQueueCount=computed(()=>pendingQueue.value.filter(record=>!record.owner).length);
const draftTasks=computed(()=>new Map(drafts.value.map(record=>[record.id,draftNextTask(record,ws)])));
function openDraftTask(record){ui.returnRow=null;record.editorStep=draftTasks.value.get(record.id).section;go('applications/'+record.id+'?focus=step');}
const performanceUser=ref('All users'),performanceRange=ref('month'),performanceUsers=computed(()=>[...new Set([...ws.staff.map(u=>u.name),...records.value.filter(isDecision).map(decisionUser)])].sort()),performance=computed(()=>{const month=new Date().toISOString().slice(0,7);return performanceSummary(visibleRecords.value.filter(r=>isDecision(r)&&(performanceRange.value!=='month'||String(decisionDate(r)||'').startsWith(month))&&(performanceUser.value==='All users'||decisionUser(r)===(performanceUser.value==='My performance'?ws.officer:performanceUser.value))))});
const searchResults=computed(()=>{const query=searchQuery.value.toLowerCase().trim();return[{title:dashboardLabel,description:'Overview and next work',to:'dashboard'},{title:'Applications',description:'Find and manage applications',to:'applications'},{title:'Settings',description:'Appearance, accounts and preferences',to:'settings'},...[...(!chamber.value?[{title:'Stored Data',description:clientsEnabled?'Buyers, consignees, manufacturers and clients':'Buyers, consignees and manufacturers',to:'stored'}]:[]),{title:'Reports',description:'Reports and User Performance',to:'reports'},{title:'Your Chamber',description:'Contact information and document guides',to:'help'},...(chamber.value?[{title:'Exporters',description:clientsEnabled?'Exporter and Agent Accounts':'Exporter accounts',to:'setup/exporters'},{title:'Claims',description:'Carnet claims and evidence',to:'claims'},{title:'Chamber setup',description:'Exporters, users, signatures, pricing and Chamber Content',to:'setup'}]:[])],...visibleRecords.value.filter(r=>r.status!=='Archive').map(r=>({title:r.reference,description:r.exporter+' · '+r.document,to:'applications/'+r.id}))].filter(r=>!query||(r.title+' '+r.description).toLowerCase().includes(query));});
// Save progress even when the exporter leaves via the portal menu or browser Back.
function markDraftSection(reviewConfirmed=false){
  const draft=edit.value;
  if(chamber.value||draft?.status!=='Draft'||!draft.editorStep)return;
  if(draft.editorStep==='review'&&!reviewConfirmed)return;
  const visited=draft.visited??=[];
  if(!visited.includes(draft.editorStep))visited.push(draft.editorStep);
}
function syncRoute(){
  markDraftSection();
  flushRecords();
  const original=location.hash||'#/chamber/dashboard';
  let path=original.replace(/^#\/chamber\/(settings\/(staff|users)|setup\/signatures)\/?$/,'#/chamber/setup/staff')
    .replace(/^#\/chamber\/exporters(?=\/|$)/,'#/chamber/setup/exporters')
    .replace(/^#\/(exporter|chamber)\/settings\/dashboard$/, '#/$1/settings');
  const oldHelp=path.match(/^#\/(exporter|chamber)\/help(?:\/(support|guides))?$/);
  helpTab.value=oldHelp?(oldHelp[2]||'contact'):'';
  if(oldHelp)path='#/'+oldHelp[1]+'/dashboard';
  if(path!==original)history.replaceState(history.state,'',path);
  route.value=path;activateWorkspace(route.value.startsWith('#/exporter')?'exporter':'chamber');mobileNav.value=false;if(!tabs.value.includes(ui.tab))ui.tab=chamber.value?'Pending':'All applications';activeFile.value='application';rightTab.value='application';errors.value={};edit.value=current.value?normaliseApplication(current.value,ws):null;captureDefaults();nextTick(()=>{
 if(page.value!=='applications'||current.value)window.scrollTo({top:0,left:0,behavior:'instant'});
 if(chamber.value||edit.value?.status!=='Draft'||new URLSearchParams(route.value.split('?')[1]).get('focus')!=='step')return;
 const title=document.getElementById('editor-step-title');
 if(!title)return;
 title.focus({preventScroll:true});
 if(title.getBoundingClientRect().top>window.innerHeight/3)title.scrollIntoView({block:'start',behavior:'instant'});
});}
function focusMain(){document.getElementById('main')?.focus();}
function go(to,{fromMenu=false}={}){
  // Menu links start a fresh list. Back to Applications keeps the record's queue.
  if(fromMenu&&to==='applications'&&!chamber.value)return openQueue('All applications');
  if(to==='help'||to.startsWith('help/')){helpTab.value=to.split('/')[1]||'contact';return}
  flushRecords();location.hash='#/'+ui.workspace+'/'+to;
}
function activateWorkspace(value){if(value===ui.workspace)return;ui.queues ||= {};const keys=['tab','query','sort','columnOrder','document','owner','service','queueView','conditions','queueScroll','pageIndex','pageSize'];ui.queues[ui.workspace]=Object.fromEntries(keys.filter(k=>ui[k]!==undefined).map(k=>[k,clone(ui[k])]));ui.workspace=value;Object.assign(ui,{tab:value==='chamber'?'Pending':'All applications',query:'',sort:value==='chamber'?'priority':'newest',columnOrder:null,returnRow:null,document:'All',owner:'All',service:'All',queueView:'all',conditions:[],queueScroll:0,pageIndex:1,pageSize:25},ui.queues[value]||{});}
function switchWorkspace(value){location.hash='#/'+value+'/dashboard';}
const notifications=computed(()=>notificationItems(visibleRecords.value,chamber.value?ws.claims.filter(c=>inChamber(c)):[],chamber.value?ws.accounts.filter(a=>inChamber(a)):[],ws.preferences,ws.dismissedNotifications));const unreadCount=computed(()=>notifications.value.filter(i=>!ws.readNotifications.includes(i.id)).length);const openClaims=computed(()=>ws.claims.filter(c=>inChamber(c)&&c.status==='Open').length);
function openPerformance(){ui.performanceReport={user:performanceUser.value==='All users'?'':performanceUser.value==='My performance'?ws.officer:performanceUser.value,month:performanceRange.value==='month'};go('reports/users')}
function openQueue(tab,view='all'){Object.assign(ui,dashboardQueue(tab,view),{returnRow:null,columnOrder:null,sort:chamber.value?'priority':'newest'});go('applications')}
const attentionAccounts=computed(()=>ws.accounts.filter(a=>inChamber(a)&&(['Pending','Suspended'].includes(a.status)||a.status==='Active'&&a.renewal&&a.renewal<new Date(Date.now()+30*86400000).toISOString().slice(0,10))).length);
function count(tab){return visibleRecords.value.filter(r=>tabMatches(r,tab)).length;}
function label(r){return r.status==='Auto Accepted'?'Auto Accepted':chamber.value?r.status:effective(r).replace('Drafts','Draft');}
function notify(message){toast.value=message;clearTimeout(toastTimer);toastTimer=setTimeout(()=>toast.value='',5000);}
function captureDefaults(){baseline=edit.value?recordContents(edit.value):null;}
function saveEdit(message){
  const draft=edit.value;
  if(!draft)return;
  const index=records.value.findIndex(r=>r.id===draft.id);
  if(index<0)return;
  const prior=records.value[index];
  if(draft.status==='Draft'&&draft.id.startsWith('sample-')&&draft.sampleExporterId&&Object.hasOwn(DOCS,draft.document)
     &&(draft.service!==prior.service||draft.document!==prior.document)){
    const otherReferences=new Set(records.value.filter(r=>r.id!==draft.id).map(r=>r.reference));
    draft.reference=applicationReference(draft,otherReferences,draft.reference.split('/')[1]?.slice(0,9));
  }
  const content=recordContents(draft);
  if(content!==baseline){
    records.value[index]={...clone(draft),updatedAt:new Date().toISOString()};
    baseline=content;
  }else if(draft.status==='Draft'&&(prior.editorStep!==draft.editorStep||JSON.stringify(prior.visited)!==JSON.stringify(draft.visited))){
    prior.editorStep=draft.editorStep;
    prior.visited=clone(draft.visited||[]);
  }
  if(message)notify(message);
}
function approve(){if(!canReview.value)return;const f=edit.value,requirements=Object.fromEntries(certificateNumberErrors(f).map(({key,message})=>[key,message]));if(ws.settings.mandatoryCertificate&&!f.certificate?.trim())requirements.certificate='Enter a certificate or carnet number.';if(!ws.signatures.some(s=>s.status==='Active'&&s.name===f.signatory))requirements.signatory='Choose an active Chamber signatory.';if((ws.settings.secondCheck||f.service==='eXpress'&&ws.settings.expressDouble||f.service==='Standard'&&ws.settings.standardDouble)&&(!f.secondChecker||f.secondChecker===ws.officer||!ws.staff.some(u=>u.name===f.secondChecker&&u.status==='Active')))requirements.secondChecker='Choose a different second reviewer.';errors.value=requirements;if(Object.keys(errors.value).length){rightTab.value='application';return;}edit.value.status='Approved';edit.value.owner=ws.officer;edit.value.decidedAt=new Date().toISOString();edit.value.decisionBy=ws.officer;const elapsed=(Date.parse(edit.value.decidedAt)-Date.parse(edit.value.submittedAt))/60000;edit.value.handledMinutes=Number.isFinite(elapsed)&&elapsed>=0?elapsed:null;edit.value.history.push({title:'Approved by '+ws.officer,at:new Date().toISOString()});saveEdit('Application approved.');}
async function showDialog(type){
 if(type==='new'){
  const d=ws.defaults;
  Object.assign(newRecord,{accountId:'',document:Object.hasOwn(DOCS,d.document)?d.document:'UK Certificate of Origin',destination:d.destination??'Germany',service:d.service==='eXpress'?'eXpress':'Standard',yourReference:''});
 }
 dialogType.value=type;dialogError.value='';rejectReason.value='';searchQuery.value='';await nextTick();dialog.value.showModal();}
function closeDialog(){dialog.value.close();dialogType.value='';}
function reject(){if(!canReview.value)return;if(!rejectReason.value.trim()){dialogError.value='Enter a rejection reason.';nextTick(()=>document.getElementById('reject-reason')?.focus());return;}edit.value.status='Rejected';edit.value.decidedAt=new Date().toISOString();edit.value.decisionBy=ws.officer;const elapsed=(Date.parse(edit.value.decidedAt)-Date.parse(edit.value.submittedAt))/60000;edit.value.handledMinutes=Number.isFinite(elapsed)&&elapsed>=0?elapsed:null;edit.value.owner=ws.officer;edit.value.history.push({title:'Rejected: '+rejectReason.value.trim(),at:new Date().toISOString()});saveEdit('Application rejected.');closeDialog();}
function archive(r){const target=records.value.find(v=>v.id===r.id);target.previousStatus=target.status;target.status='Archive';target.history.push({title:'Archived',at:new Date().toISOString()});if(edit.value?.id===r.id)edit.value=clone(target);notify('Application archived. It remains available in Archive.');selected.value=selected.value.filter(id=>id!==r.id);}
function restore(r){const target=records.value.find(v=>v.id===r.id);if(!target)return;target.status=target.previousStatus||'Draft';if(edit.value?.id===r.id)edit.value=clone(target);notify('Application restored.');}
function approvedItems(r){return [...eligiblePrintActions(r).map(kind=>({id:'reset-'+kind,icon:'print',label:printActions[kind].reset})),...(canCreateClaim(r)?[{id:'claim',icon:'claims',label:'Create Claim'}]:[])];}
function approvedAction(r,kind){const target=records.value.find(x=>x.id===r.id);if(!chamber.value||!target)return;try{if(kind==='claim'){if(!canCreateClaim(target))return;const existing=ws.claims.find(c=>c.applicationId===target.id&&c.status==='Open');const id=existing?.id||crypto.randomUUID();if(!existing)ws.claims.push({id,chamber:target.chamber||'demo',reference:'CLM-'+new Date().getFullYear()+'-'+id.slice(0,8).toUpperCase(),applicationId:target.id,carnet:target.certificate,holder:target.exporter,country:target.destination,status:'Open',owner:ws.officer,amount:0,currency:'GBP',received:new Date().toISOString().slice(0,10),deadline:'',nextAction:'',nextDue:'',notes:'',letters:{},files:[],history:[{at:new Date().toISOString(),title:'Claim created from approved carnet',user:ws.officer}]});go('claims/'+id);notify(existing?'Existing open claim opened.':'Claim created.');return}changePrintAccess(target,kind.replace('reset-',''),false,ws.officer);if(edit.value?.id===target.id)edit.value=clone(target);audit('Exporter print access reset',target.reference);notify('Exporter print access restored.');}catch(e){notify(e.message)}}
function bulkArchive(){records.value.filter(r=>selected.value.includes(r.id)).forEach(archive);}
const draftExporters=computed(()=>ws.accounts.filter(a=>inChamber(a)&&a.status==='Active'));
function createDraft(){
 if(chamber.value&&!draftExporters.value.some(a=>a.id===newRecord.accountId)){
   dialogError.value='Choose an active exporter.';return;
 }
 if(!newRecord.yourReference.trim()){dialogError.value='Enter your reference.';return;}const r={priority:false,paid:false,id:crypto.randomUUID(),reference:'DRAFT-'+number10(),yourReference:newRecord.yourReference.trim(),document:newRecord.document,destination:newRecord.destination,service:newRecord.service,exporter:'',goods:'',packages:'',weight:'',origin:'',consignee:'',submittedAt:null,handledMinutes:null,status:'Draft',certificate:'',owner:'',signatory:'',checks:[false,false,false],pdf:null,history:[{title:'Draft prepared',at:new Date().toISOString()}],updatedAt:new Date().toISOString()};// Apply personal preferences only to a new application, never a reopened draft.
 const d=ws.defaults;
 if(typeof d.place==='string')r.place=d.place.trim();
 if(availableSignatories(ws).some(s=>s.id===d.signatory))r.exporterSignatory=d.signatory;
 if(ws.deliveries.some(m=>m.id===d.delivery&&m.status==='Active'))r.deliveryId=d.delivery;
 if(chamber.value)ws.activeAccount=newRecord.accountId;
 records.value.unshift(normaliseApplication({...r,accountId:ws.activeAccount,chamber:activeAccount.value.chamber||'demo',exporterAccount:activeAccount.value.reference,exporter:''},ws));
 closeDialog();
 if(chamber.value){flushRecords();location.hash='#/exporter/applications/'+r.id}
 else go('applications/'+r.id);
 notify('Draft created.');
}
function submit(){const missing=applicationErrors(edit.value,ws,true);if(missing.length){notify(missing[0].label+': '+missing[0].message);return;}edit.value=submitRecord({...edit.value,applicantSignatory:carnetApplicant({exporterSignatory:edit.value.exporterSignatory},ws.saved.signatories),exporterAccount:ws.accounts.find(a=>a.id===(edit.value.id.startsWith('sample-')&&edit.value.sampleExporterId||edit.value.accountId))?.reference||activeAccount.value.reference},records.value);edit.value.history.push({title:'Submitted to chamber',at:new Date().toISOString()});saveEdit('Application submitted in this Vue preview.');}
async function upload(event){if(!canUpload.value)return;const file=event.target.files?.[0];if(!file)return;event.target.value='';if(!/\.pdf$/i.test(file.name)||file.type&&file.type!=='application/pdf'){notify('Choose a PDF file.');return;}if(file.size>10*1024*1024){notify('Choose a PDF smaller than 10 MB.');return;}uploadBusy.value=true;try{const bytes=await file.arrayBuffer();if(!new TextDecoder().decode(bytes.slice(0,1024)).includes('%PDF-'))throw Error('This file does not contain a PDF header.');const id=crypto.randomUUID();await pdfStore('put',id,bytes);edit.value.pdf={id,name:file.name};saveEdit();activeFile.value='uploaded';notify('PDF saved in this browser.');}catch(e){notify(e.message||'The PDF could not be saved.');}finally{uploadBusy.value=false;}}
function date(value){return value?new Intl.DateTimeFormat(ui.language==='en'?'en-GB':ui.language,{day:'2-digit',month:'short',year:'numeric'}).format(new Date(value)):'—';}
function csv(){const headers=['Reference','Document','Exporter','Destination','Status'],rows=filtered.value.map(r=>[r.reference,r.document,r.exporter,r.destination,label(r)]),cell=v=>'"'+String(v).replaceAll('"','""')+'"',url=URL.createObjectURL(new Blob(['\uFEFF'+[headers,...rows].map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='vue-applications.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function reset(){records.value=linkSampleExporters(addDocumentDrafts({records:makeSamples()},ws.accounts[0]).records,ws.accounts).map(portalRecord);ui.query='';ui.owner='All';ui.document='All';ui.tab=chamber.value?'Pending':'All applications';selected.value=[];closeDialog();go('dashboard');notify('Vue sample records restored.');}
watch(()=>ui.language,value=>{
 if(value!==siteLanguage){ui.language=siteLanguage;return}
 interfaceLocale.value=value
},{immediate:true,flush:'sync'});
// Keep browser tabs in sync with the selected section, including mobile pickers.
const pageTabs=reactive({});
function useTabTitle(key,label){
  pageTabs[key]=computed(label);
  onBeforeUnmount(()=>{delete pageTabs[key]});
}
function writeRecords(){try{localStorage.setItem(STORAGE,JSON.stringify({records:records.value,sampleDraftsVersion:SAMPLE_DRAFTS_VERSION}));}catch{notify('This browser could not save changes. Export important records before closing.');}}
const recordSaver=createDeferredSave(writeRecords);
watch(records,recordSaver.schedule,{deep:true,flush:'sync'});writeRecords();
watch(ui,()=>{try{localStorage.setItem(STORAGE+'-ui',JSON.stringify(ui))}catch{notify('This browser could not save display preferences.');}},{deep:true,immediate:true,flush:'sync'});
function flushRecords(){if(edit.value)saveEdit();recordSaver.flush();}
function flushWhenHidden(){if(document.visibilityState==='hidden')flushRecords();}
onMounted(()=>{window.addEventListener('pagehide',flushRecords);window.addEventListener('beforeunload',flushRecords);document.addEventListener('visibilitychange',flushWhenHidden)});
onUnmounted(()=>{flushRecords();window.removeEventListener('pagehide',flushRecords);window.removeEventListener('beforeunload',flushRecords);document.removeEventListener('visibilitychange',flushWhenHidden)});
watch(()=>ui.theme,v=>document.documentElement.dataset.theme=v,{immediate:true});document.documentElement.dataset.layout='horizontal';onMounted(()=>{syncRoute();window.addEventListener('hashchange',syncRoute)});onUnmounted(()=>{window.removeEventListener('hashchange',syncRoute);clearTimeout(toastTimer)});

const featuredImages=computed(()=>chamber.value?[]:dashboardImages(visibleContent(ws.content.published,ui.language)));
const api={useTabTitle,autoAcceptance,clientsEnabled,portal,portalQueue,featuredImages,helpTab,chamberSwitch,chatOpen,notificationsOpen,openPerformance,notifications,unreadCount,openClaims,openQueue,inChamber,attentionAccounts,approvedItems,approvedAction,records,visibleRecords,ui,chamber,page,current,edit,route,selected,filtered,pendingQueue,queue,recent,drafts,tabs,tabMatches,count,label,go,focusMain,switchWorkspace,notify,toast,mobileNav,activeFile,rightTab,showPreview,errors,canReview,canUpload,locked,approve,saveEdit,markDraftSection,captureDefaults,dialog,dialogType,showDialog,closeDialog,backdrop:dialogBackdrop(closeDialog),reject,rejectReason,dialogError,searchQuery,searchResults,newRecord,draftExporters,createDraft,submit,archive,restore,bulkArchive,date,csv,reset,upload,fileInput,uploadBusy,performanceUser,performanceRange,performanceUsers,performance,duration,OFFICERS,DOCS};provide('app',api);let languageRuntime,removeTooltips;onMounted(()=>{removeTooltips=installTooltips();languageRuntime=installLanguage(()=>ui.language);window.addEventListener('vue-save-error',e=>notify(e.detail))});watch(()=>ui.language,()=>nextTick(()=>languageRuntime?.update()));onUnmounted(()=>{languageRuntime?.destroy();removeTooltips?.()});const nav=computed(()=>chamber.value?[['dashboard',dashboardLabel,'chamber-dashboard'],['applications','Applications','chamber-applications'],['reports','Reports'],['claims','Claims'],['setup','Chamber setup'],['settings','Settings']]:[['dashboard',dashboardLabel],['applications','Applications'],['stored','Stored Data'],['reports','Reports'],['settings','Settings']]);
const activeTab=computed(()=>page.value==='applications'?(current.value?'':ui.tab):pageTabs[page.value]);
const pageLabel=computed(()=>nav.value.find(([id])=>id===page.value)?.[1]||page.value.charAt(0).toUpperCase()+page.value.slice(1));
watch([pageLabel,activeTab,()=>ui.language],async ([section,tab,language],previous,onCleanup)=>{
  let stale=false;
  onCleanup(()=>{stale=true});
  // Use the same catalogue as the visible controls, including the portal's fallback.
  try{await ensureLanguage(language)}catch{language='en'}
  if(stale)return;
  const labels=[tab,section].filter(Boolean).map(label=>translate(label,language));
  document.title=labels.join(' · ')+' | Trade Documents · '+portal.name;
},{immediate:true});
async function dashboardAction(id){const row=dashboardMenu.value.row;if(id==='open')go('applications/'+row.id);if(id==='archive')archive(row);if(id==='copy'){const {copiedDraft}=await loadApplications();records.value.unshift(copiedDraft(row));notify('Copied to Drafts.')}if(id==='print'){ui.printOnOpen=true;go('applications/'+row.id)}}return{...api,myQueueCount,unassignedQueueCount,dashboardStatuses,waitingLabel,draftTasks,openDraftTask,chamberQueueAction,chamberSwitch,chatOpen,ws,activeAccount,activeUser,admin,nav,notificationsOpen,accountOpen,dashboardMenu,dashboardAction};
},template:String.raw`<section v-if="ui.signedOut" class="card signed-out"><h1>Trade Documents workspace</h1><p>You have signed out of the local preview.</p><button class="primary" @click="ui.signedOut=false;go('dashboard')">Continue as {{chamber?ws.officer:activeUser.name}}</button></section><template v-else>
<a class="skip" href="#main" @click.prevent="focusMain">Skip to main content</a>
<TopNavigation :items="nav" @account="accountOpen=true"/>
<ChamberHelp v-if="helpTab" :initial="helpTab" @close="helpTab=''"/>
<main id="main" tabindex="-1" :inert="mobileNav||undefined" :class="{'application-editor-page':!chamber&&current&&edit?.status==='Draft'}"><h1 v-if="page!=='dashboard'&&!current" class="visually-hidden">{{({applications:'Applications',stored:'Stored Data',reports:'Reports',claims:'Claims',settings:'Settings',setup:'Chamber setup',account:'My Workspace'})[page]}}</h1>
<template v-if="page==='dashboard'"><h1 class="visually-hidden">{{chamber?'Chamber':'Exporter'}} dashboard</h1>
<section class="metrics dashboard-totals" aria-label="Application totals">
  <button v-for="status in dashboardStatuses" :key="status" @click="openQueue(status)">
    <Icon :class="{'metric-icon-danger':status==='Rejected','metric-icon-success':status==='Approved'||status==='Completed'}" :name="({Pending:'inbox','In Progress':'progress',Rejected:'warning',Approved:'approved',Drafts:'draft',Submitted:'send',Completed:'approved'})[status]"/><span>{{status}}</span><strong>{{count(status)}}</strong>
  </button>
</section>
<FeaturedDashboardImage v-for="image in featuredImages" :key="image.id" :block="image"/>
<div class="dashboard-grid" :class="chamber?'chamber-dashboard':'exporter-dashboard'"><div class="dashboard-work"><div class="work-column"><section class="card"><div class="card-heading"><button v-if="!chamber" class="primary new-record" @click="showDialog('new')"><Icon name="new"/>New application</button><div><h2>{{chamber?'Applications to review':'Your next steps'}}</h2><small>{{chamber?pendingQueue.length+' pending · priority first, then waiting longest':'Follow up or continue a draft'}}</small></div><div v-if="chamber" class="button-row chamber-dashboard-actions"><button v-if="myQueueCount" class="primary" @click="openQueue('Pending','mine')">Open my queue <span class="ch-dashboard-count">{{myQueueCount}}</span> <Icon name="next"/></button><button v-else-if="unassignedQueueCount" class="primary" @click="openQueue('Pending','unassigned')">Review unassigned <span class="ch-dashboard-count">{{unassignedQueueCount}}</span> <Icon name="next"/></button><button v-else class="primary" @click="openQueue('Pending')">View pending queue <Icon name="next"/></button><button v-if="myQueueCount||unassignedQueueCount" class="text-button" @click="openQueue('Pending')">View all pending <Icon name="next"/></button></div></div><div v-if="!chamber&&count('Rejected')" class="rejection-followup"><div><strong>{{count('Rejected')}} {{count('Rejected')===1?'rejected application':'rejected applications'}}</strong><small>Read the Chamber’s reasons before making corrections.</small></div><button @click="openQueue('Rejected')">View rejected</button></div><div v-for="record in (chamber?queue:drafts)" class="work-row" :class="chamber?'chamber-work-item':'exporter-work-item'" @contextmenu.prevent="dashboardMenu={x:$event.clientX,y:$event.clientY,row:record}"><div><button class="reference" translate="no" @click="go('applications/'+record.id)">{{chamber?record.reference:record.yourReference}}</button><small v-if="chamber" class="queue-company"><span translate="no">{{record.exporter}}</span> · {{record.document}}</small><small v-else>{{record.document}}</small><small v-if="chamber"><strong class="queue-wait">{{waitingLabel(record)}}</strong> · {{record.service}}</small><template v-else><small>Updated {{date(record.updatedAt)}}</small></template></div><template v-if="!chamber"><button class="text-button dashboard-draft-action" :aria-label="draftTasks.get(record.id).label+' for '+record.yourReference" @click="openDraftTask(record)">{{draftTasks.get(record.id).label}}</button></template><div v-else class="status-stack"><StatusLabel :status="label(record)"/><StatusLabel v-if="record.priority" status="Priority"/></div><button v-if="chamber" class="text-button queue-action" :aria-label="chamberQueueAction(record,ws.officer)+' application '+record.reference" @click="go('applications/'+record.id)">{{chamberQueueAction(record,ws.officer)}}</button></div><p v-if="chamber&&queue.length" class="dashboard-queue-summary">Showing {{queue.length}} of {{pendingQueue.length}} pending applications</p><p v-if="!(chamber?queue:drafts).length" class="empty">{{chamber?'No applications are waiting for review.':'No drafts to continue.'}}</p></section>
</div><div class="work-column"><section class="card" :class="{'attention-panel':chamber}">
  <div class="card-heading"><h2>{{chamber?'Needs attention':'Recent applications'}}</h2><button class="text-button" @click="openQueue(chamber?'Pending':'All applications')">View applications <Icon name="next"/></button></div>
  <template v-if="chamber">
    <button class="attention" :class="{'is-empty':!unassignedQueueCount}" @click="openQueue('Pending','unassigned')">
      <span>Unassigned applications</span><strong>{{unassignedQueueCount}}</strong><Icon name="next"/>
    </button>
    <a class="attention" :class="{'is-empty':!openClaims}" href="#/chamber/claims">
      <span>Open claims</span><strong>{{openClaims}}</strong><Icon name="next"/>
    </a>
    <a class="attention" :class="{'is-empty':!attentionAccounts}" href="#/chamber/setup/exporters">
      <span>Exporter accounts</span><strong>{{attentionAccounts}}</strong><Icon name="next"/>
    </a>
  </template>
  <div v-else v-for="record in recent" class="recent-row" @contextmenu.prevent="dashboardMenu={x:$event.clientX,y:$event.clientY,row:record}"><button class="reference" translate="no" @click="go('applications/'+record.id)">{{record.reference}}</button><span>{{record.document}}</span><StatusLabel :status="label(record)"/><button class="icon-button" :aria-label="(record.status==='Draft'?'Edit':'View')+' '+record.reference" :data-tip="record.status==='Draft'?'Edit':'View application'" @click="go('applications/'+record.id)"><Icon :name="record.status==='Draft'?'review':'view'"/></button></div></section></div>
</div><aside class="chamber-column"><DashboardActions/><ChamberContent :featured-images="featuredImages" :compact="chamber"/></aside></div>
<DashboardPerformance v-if="chamber"/>
</template>
<ApplicationList v-else-if="page==='applications'&&!current"/>
<ApplicationEditor v-else-if="page==='applications'&&current&&edit&&!chamber&&edit.status==='Draft'" :key="edit.id" :record="edit"/><ReviewPage v-else-if="page==='applications'&&current&&edit" :key="edit.id" :record="edit"/>
<WorkspacePages v-else-if="['settings','stored','reports','claims','setup','account'].includes(page)" :key="page"/>
<template v-else><section class="card"><h1>Page not found</h1><button @click="go('dashboard')">Open dashboard</button></section></template>
<footer v-if="!current" class="page-footer">Trade Documents · Vue · Sample data saved in this browser</footer></main>
<ChamberSwitcher v-if="chamberSwitch" @close="chamberSwitch=false"/><LiveChat v-if="chatOpen" @close="chatOpen=false"/><Notifications v-if="notificationsOpen" @close="notificationsOpen=false"/><Modal v-if="accountOpen" title="My Workspace" @close="accountOpen=false"><div class="account-preferences"><label>Workspace<select :value="ui.workspace" @change="switchWorkspace($event.target.value);accountOpen=false"><option value="exporter">Exporter</option><option value="chamber">Chamber</option></select></label></div><template v-if="chamber"><label>Chamber User<select v-model="ws.officer"><option v-for="u in ws.staff.filter(u=>u.status==='Active')">{{u.name}}</option></select></label><button @click="go('settings/details');accountOpen=false">Chamber Settings</button></template><template v-else><label>Exporter account<select v-model="ws.activeAccount"><option v-for="a in ws.accounts.filter(a=>a.status==='Active')" :value="a.id">{{a.name}}</option></select></label><p>{{activeUser.name}} · {{activeUser.role}}</p><button @click="go('settings/company');accountOpen=false">Company Details</button><button v-if="admin" @click="go('settings/users');accountOpen=false">Account Management</button></template><button @click="go('settings/profile');accountOpen=false">My Workspace</button><button @click="ui.signedOut=true;accountOpen=false">Sign out</button></Modal><ContextMenu v-if="dashboardMenu" :position="dashboardMenu" :items="[{id:'open',label:!chamber&&dashboardMenu.row.status==='Draft'?'Edit':'View',icon:!chamber&&dashboardMenu.row.status==='Draft'?'review':'view'},...(!chamber?[{id:'copy',label:'Copy',icon:'copy'}]:[]),{id:'print',label:'Print',icon:'print'},{id:'archive',label:'Archive',icon:'archive'}]" @close="dashboardMenu=null" @action="dashboardAction"/><div class="toast" v-if="toast" role="status">{{toast}}</div><dialog ref="dialog" aria-labelledby="dialog-title" @close="dialogType=''" @pointerdown.capture="backdrop.start" @pointercancel="backdrop.cancel" @click="backdrop.click"><div class="dialog-heading"><h2 id="dialog-title">{{({reject:'Reject application',new:'New application',search:'Search',reset:'Reset Vue samples',announcement:'Chamber update'})[dialogType]}}</h2><button class="icon-button" aria-label="Close dialog" data-tip="Close" @click="closeDialog"><Icon name="close"/></button></div><form v-if="dialogType==='reject'" @submit.prevent="reject"><p>A reason is required and will appear in the application history.</p><label>Rejection reason<textarea id="reject-reason" v-model="rejectReason" :aria-invalid="!!dialogError" :aria-describedby="dialogError?'dialog-error':undefined" autofocus></textarea></label><p v-if="dialogError" id="dialog-error" class="error" role="alert">{{dialogError}}</p><div class="dialog-actions"><button type="button" @click="closeDialog">Cancel</button><button class="primary" type="submit">Confirm rejection</button></div></form><form v-else-if="dialogType==='new'" @submit.prevent="createDraft">
 <template v-if="chamber">
  <label>Exporter<select v-model="newRecord.accountId" required>
    <option value="" disabled>Select an exporter</option>
    <option v-for="account in draftExporters" :key="account.id" :value="account.id" translate="no">{{account.name}} · {{account.reference}}</option>
  </select></label>
  <p v-if="!draftExporters.length" class="notice">No active exporters are available.</p>
  <p v-else class="muted">The draft will open in the selected exporter's workspace.</p>
 </template>
 <label>Document<select v-model="newRecord.document"><option v-for="doc in Object.keys(DOCS)" :value="doc">{{doc}}</option></select></label><label>Your reference<input v-model="newRecord.yourReference" required autofocus></label><label>Destination country<input v-model="newRecord.destination" required></label><label>Service<select v-model="newRecord.service"><option value="Standard">Standard</option><option value="eXpress">eXpress</option></select></label><p v-if="dialogError" class="error" role="alert">{{dialogError}}</p><div class="dialog-actions"><button type="button" @click="closeDialog">Cancel</button><button class="primary" :disabled="chamber&&!newRecord.accountId">Create draft</button></div></form><template v-else-if="dialogType==='search'"><label>Search<input v-model="searchQuery" type="search" placeholder="Page, reference, company or document" autofocus></label><div class="search-results"><button v-for="result in searchResults" @click="closeDialog();go(result.to,{fromMenu:true})"><span><strong>{{result.title}}</strong><small>{{result.description}}</small></span><Icon name="next"/></button><p v-if="!searchResults.length">No results found.</p></div></template><template v-else-if="dialogType==='reset'"><p>Restore the Vue sample records? Existing Vue sample edits will be replaced.</p><div class="dialog-actions"><button @click="closeDialog">Cancel</button><button class="primary" @click="reset">Reset Vue samples</button></div></template><template v-else-if="dialogType==='announcement'"><h3>Preparing documents for certification</h3><p>Check exporter and consignee details, destination and the goods description. Include the supporting evidence your Chamber needs, then use the document preview before submission.</p><p>This is sample Chamber content in the Vue comparison.</p></template></dialog>
</template>`});for(const [name,component]of Object.entries({ListOptions,SortHeading,StatusIcon,StatusLabel,Icon,Field,Modal,ContextMenu,EmptyState,PdfViewer}))vueApp.component(name,component);vueApp.mount('#app');
