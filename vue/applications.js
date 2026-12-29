import {ExporterDetailsDialog} from './exporter-review-details.js?v=2026-12-15-portal3';
import {chamberQueueAction} from './interface-model.js?v=2026-12-15-portal3';
import {useColumnSort} from './chamber-sort.js?v=2026-12-15-portal3';
import {sortableDate} from '../assets/chamber-column-sort.js?v=2026-11-20-chamber-tables-r1';
const DocumentPreview=defineAsyncComponent(()=>import('./documents.js?v=2026-12-15-portal3').then(module=>module.DocumentPreview));
const CarnetDialog=defineAsyncComponent(()=>import('./carnet-dialog.js?v=2026-11-20-acceptance-r1').then(module=>module.CarnetDialog));
import {completedCarnet,carnetActions,clearCarnetAccess} from './assets/carnet-actions-model1.js?v=2026-11-20-acceptance-r1';
import {cleanDraftData,queueMatches} from './parity-model.js?v=dashboard-work-1';
import {ref,computed,nextTick,onMounted,watch,toRef,defineAsyncComponent} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {ws,useApp,download,formatDate,audit} from './workspace.js?v=2026-11-24-dashboard-image-r1';
import {clone,uid,now,csvText,documentTypes} from './workspace-model.js?v=2026-11-20-acceptance-r1';
import {normaliseApplication} from './form-model.js?v=2026-12-09-uk-certificate';
import {draftReference,referenceLabel,isDraft,documentNumbersFor} from './model.js?v=2026-11-20-certificate-review-r1';
export const filterFields=[['any','Any application detail'],['reference','Application reference'],['yourReference','Your reference'],['document','Document'],['exporter','Exporter'],['consignee','Consignee'],['destination','Destination country'],['status','Status'],['service','Service'],['owner','Chamber User'],['certificate','Certificate / Carnet number'],['paid','Paid'],['goods','Goods description'],['items','Item details'],['origin','Country of origin'],['files','Supporting documents'],['submittedAt','Submitted'],['updatedAt','Updated'],['clientId','Client'],['payment','Payment method'],['stamp','Stamp requested']];
function assignedNumbers(record){return documentNumbersFor(record).filter(item=>item.value)}
export function matchesConditions(record,conditions){
 return conditions.every(({field,operator,value})=>{
   if(!field||!String(value??'').trim())return true;
   const b=String(value).toLowerCase();
   const matches=a=>operator==='equals'?a===b:operator==='not'?!a.includes(b):operator==='before'?a<b:operator==='after'?a>b:a.includes(b);
   if(field==='certificate'){
     const numbers=assignedNumbers(record).map(item=>item.value.toLowerCase());
     return operator==='not'?numbers.every(matches):numbers.some(matches);
   }
   const source=field==='any'?JSON.stringify(record):typeof record[field]==='object'?JSON.stringify(record[field]):String(record[field]??'');
   return matches(source.toLowerCase());
 });
}
export function copiedDraft(record){const result=cleanDraftData(record);delete result.sampleExporterId;Object.assign(result,{id:uid(),reference:draftReference(),status:'Draft',certificate:'',owner:'',signatory:'',checks:[false,false,false],submittedAt:null,paid:false,handledMinutes:null,updatedAt:now(),confirmed:false,ataConfirmed:false,visited:[],editorStep:'setup',history:[{title:'Copied as draft',at:now()}]});result.yourReference=(record.yourReference||'COPY').slice(0,18)+'-COPY';result.files=(result.files||[]).map(f=>{const copy={...f};delete copy.stampedId;delete copy.stamps;return copy});return result;}
const QueueNumbers={
 props:{items:Array},
 template:`<span class="queue-numbers" v-if="items.length">
   <span class="reference-value" v-for="item in items" :key="item.type">
     <bdi dir="ltr" translate="no"><span v-if="item.label">{{item.label}} · </span>{{item.value}}</bdi>
     <CopyValue :value="item.value" :kind="item.type==='ata'?'carnet':'certificate'"/>
   </span>
 </span>`
};
export const ApplicationList={components:{QueueNumbers,CarnetDialog,DocumentPreview,ExporterDetailsDialog},setup(){const app=useApp(),exporterDetailsRecord=ref(null),ui=app.ui,records=app.records,chamber=app.chamber,selection=ref([]),context=ref(null),carnetDialog=ref(null),printRecord=ref(null),printFileId=ref(''),saveDialog=ref(false),viewName=ref(''),templates=ref(false),deleteDialog=ref(null),bulkError=ref('');ui.pageIndex ||= 1;ui.pageSize ||= 25;
 if(!ui.conditions)ui.conditions=[];
 const pending=computed(()=>chamber.value&&ui.tab==='Pending');
 const showPaid=record=>record.paid&&!isDraft(record);
 const columnSort=useColumnSort((record,key)=>({
  reference:()=>referenceLabel(record),exporter:()=>record.exporter,
  document:()=>record.documents?.join(', ')||record.document,
  certificate:()=>numberText(record),
  submittedAt:()=>sortableDate(record.submittedAt),
  status:()=>app.label(record),
  payment:()=>showPaid(record)?1:0,
 })[key]?.()??record[key],()=>{ui.pageIndex=1;selection.value=[];},toRef(ui,'columnOrder'));
 watch(()=>ui.tab,()=>{columnSort.reset();ui.returnRow=null;ui.queueScroll=0},{flush:'sync'});
 function loadView(view){columnSort.reset();Object.assign(ui,app.portalQueue(clone(view.ui)));ui.pageIndex=1;}
 const rows=computed(()=>app.filtered.value.filter(r=>matchesConditions(r,ui.conditions))),views=computed(()=>ws.savedViews.filter(v=>v.kind==='applications'&&v.workspace===(chamber.value?'chamber':'exporter'))),allSelected=computed(()=>paged.value.length&&paged.value.every(r=>selection.value.includes(r.id))),contextItems=computed(()=>actionsFor(context.value?.row));
 function actionsFor(row){if(!row)return[];if(isCarnet(row))return carnetActions;return[{id:'open',icon:!chamber.value&&row.status==='Draft'?'review':'view',label:chamber.value?chamberQueueAction(row,ws.officer):row.status==='Draft'?'Edit':'View'},...(chamber.value&&row.status==='Pending'&&row.exporter?[{id:'exporter',icon:'exporters',label:'View exporter details'}]:[]),...(!chamber.value?[{id:'copy',icon:'copy',label:'Copy'}]:[]),{id:'print',icon:'print',label:'Print'},row.status==='Archive'?{id:'restore',icon:'archive',label:'Restore'}:{id:'archive',icon:'archive',label:'Archive'},...(chamber.value?app.approvedItems(row):[]),...(!chamber.value&&row.status==='Draft'?[{id:'delete',icon:'delete',label:'Delete'}]:[])]}

 const printFiles=computed(()=>(printRecord.value?.files||[]).filter(file=>file.type==='application/pdf'||/\.pdf$/i.test(file.name||''))),printFile=computed(()=>printFiles.value.find(file=>file.id===printFileId.value)||printFiles.value[0]);
 // Use all matching rows so paging doesn't make the heading appear and disappear.
 const numbers=computed(()=>new Map(rows.value.map(row=>[row,assignedNumbers(row)])));
 const showNumbers=computed(()=>rows.value.some(row=>numbers.value.get(row).length));
 const numberText=row=>numbers.value.get(row).map(item=>item.value).join(', ');
 // The same column order drives the header and Options, including narrow screens
 // where document numbers sit under the document name.
 const sortChoice=computed({
   get(){
     if(!ui.columnOrder)return ui.sort;
     return ui.columnOrder.key==='certificate'?'certificate-'+ui.columnOrder.direction:'column';
   },
   set(value){
     if(value==='certificate-asc'||value==='certificate-desc'){
       ui.columnOrder={key:'certificate',direction:value==='certificate-asc'?'asc':'desc'};
     }else{
       columnSort.reset();
       ui.sort=value;
     }
     ui.pageIndex=1;
     selection.value=[];
   }
 });
 const ordered=computed(()=>columnSort.rows(rows.value));
 const pageCount=computed(()=>Math.max(1,Math.ceil(rows.value.length/ui.pageSize))),paged=computed(()=>ordered.value.slice((ui.pageIndex-1)*ui.pageSize,ui.pageIndex*ui.pageSize));
 watch(()=>[ui.tab,ui.query,ui.document,ui.owner,ui.service,ui.queueView,ui.conditions,ui.pageSize],()=>{ui.pageIndex=1;selection.value=[]},{deep:true});watch(pageCount,n=>ui.pageIndex=Math.min(ui.pageIndex,n),{immediate:true});

 function isCarnet(row){return !chamber.value&&completedCarnet(row)}
 function carnetAction(row,id){if(id==='open')open(row);else if(id==='archive')app.archive(row);else if(id==='replacement'){const draft=clearCarnetAccess(copiedDraft(row));draft.replacementOf=row.reference;draft.yourReference='REPLACE-'+(row.yourReference||'CARNET').slice(0,15);draft.history=[{title:'Replacement draft for '+row.reference,at:now()}];records.value.unshift(draft);audit('Replacement carnet draft created',row.reference);app.notify('Replacement draft created.');open(draft)}else carnetDialog.value={row,mode:id};}
 function returnCarnet(){const row=carnetDialog.value?.row;if(!row||!completedCarnet(row)||row.carnetReturned)return;const at=now();row.carnetReturned=true;row.carnetReturnedAt=at;row.eCarnetStatus='Returned';row.updatedAt=at;row.history ||= [];row.history.push({title:'Carnet return recorded (sample)',at});audit('Carnet return recorded',row.reference);app.notify('Carnet return recorded in this sample workspace.');carnetDialog.value=null;}
 function printRow(row){if(chamber.value){printFileId.value='';printRecord.value=row;return}ui.printOnOpen=true;open(row)}
 const queueViews=[['all','All pending'],['mine','Mine'],['unassigned','Unassigned'],['unpaid','Awaiting payment'],['waiting24','Waiting 24 hours or more']];
 function queueCount(view){return app.visibleRecords.value.filter(r=>app.tabMatches?app.tabMatches(r,ui.tab):r.status===ui.tab).filter(r=>queueMatches(r,view,ws.officer,app.clock.value)).length}
 function open(row){
   ui.queueScroll=window.scrollY;
   const index=ordered.value.findIndex(r=>r.id===row.id);
   ui.returnRow=index<0?null:{id:row.id,index,tab:ui.tab};
   app.go('applications/'+row.id);
 }
 function copy(row){const draft=copiedDraft(row);records.value.unshift(draft);audit('Application copied',row.reference);app.notify('Application copied to Drafts.');return draft;}
 function action(id){runAction(context.value.row,id)}
 function runAction(row,id){if(isCarnet(row)){carnetAction(row,id);return}if(id==='open')open(row);if(id==='exporter')exporterDetailsRecord.value=row;if(id==='copy')copy(row);if(id==='archive')app.archive(row);if(id==='restore')app.restore(row);if(id==='delete')deleteDialog.value=[row];if(id==='print')printRow(row);if(id==='claim'||id.startsWith('reset-'))app.approvedAction(row,id)}
 function menu(event,row){
   event.preventDefault();
   const trigger=event.currentTarget,box=trigger.getBoundingClientRect();
   context.value={x:event.clientX||box.left,y:event.clientY||box.bottom,row,trigger};
 }
 function closeMenu(){const trigger=context.value?.trigger;context.value=null;if(trigger?.isConnected)trigger.focus({preventScroll:true});}
 function remove(){const ids=new Set(deleteDialog.value.filter(r=>r.status==='Draft').map(r=>r.id));records.value=records.value.filter(r=>!ids.has(r.id));selection.value=[];deleteDialog.value=null;audit('Draft applications deleted',String(ids.size));app.notify('Drafts deleted.');}
 function bulk(action){const selected=records.value.filter(r=>selection.value.includes(r.id));if(action==='delete'){if(selected.some(r=>r.status!=='Draft')){bulkError.value='Only Draft applications can be deleted.';return}deleteDialog.value=selected;return}selected.forEach(r=>action==='archive'?app.archive(r):action==='restore'?app.restore(r):copy(r));selection.value=[];}
 function toggleAll(){const ids=new Set(paged.value.map(r=>r.id));selection.value=allSelected.value?selection.value.filter(id=>!ids.has(id)):[...new Set([...selection.value,...ids])]}
 function saveView(){if(!viewName.value.trim())return;ws.savedViews.push({id:uid(),kind:'applications',name:viewName.value.trim(),workspace:chamber.value?'chamber':'exporter',ui:clone({tab:ui.tab,query:ui.query,document:ui.document,owner:ui.owner,sort:ui.sort,columnOrder:ui.columnOrder,service:ui.service,queueView:ui.queueView,conditions:ui.conditions})});saveDialog.value=false;viewName.value='';}
 function exportCSV(){download('applications.csv',csvText(ordered.value.map(r=>({Reference:r.reference,'Your reference':r.yourReference,Document:(r.documents||[r.document]).join(', '),Exporter:r.exporter,Consignee:r.consignee,'Destination country':r.destination,Status:app.label(r),Service:r.service,'Chamber User':r.owner||'Unassigned','Certificate / Carnet number':numberText(r),Submitted:r.submittedAt||'',Updated:r.updatedAt,Paid:r.paid?'Yes':'No'}))));}
 function useTemplate(t){const sample=normaliseApplication({...cleanDraftData(t.data),id:uid(),reference:draftReference(),yourReference:'',status:'Draft',certificate:'',owner:'',signatory:'',checks:[false,false,false],files:[],visited:[],confirmed:false,ataConfirmed:false,submittedAt:null,updatedAt:now(),history:[{title:'Created from template: '+t.name,at:now()}]},ws);records.value.unshift(sample);templates.value=false;open(sample);}
 onMounted(async()=>{
   const target=ui.returnRow;
   ui.returnRow=null;
   if(!target||target.tab!==ui.tab)return;
   const matched=ordered.value.findIndex(r=>r.id===target.id);
   const index=matched>=0?matched:Math.min(target.index,ordered.value.length-1);
   if(index>=0)ui.pageIndex=1+Math.floor(index/ui.pageSize);
   await nextTick();
   window.scrollTo(0,ui.queueScroll||0);
   const focusTarget=index<0?document.querySelector('.application-queue-tabs [aria-selected="true"]'):document.querySelectorAll('.application-table .application-reference-link')[index%ui.pageSize];
   focusTarget?.focus({preventScroll:true});
   const rect=focusTarget?.getBoundingClientRect();
   if(rect&&(rect.top<0||rect.bottom>innerHeight))focusTarget.scrollIntoView({block:'nearest'});
 });
 const compactExporterList=computed(()=>!chamber.value);
 const queueLabel=computed(()=>queueViews.find(([key])=>key===ui.queueView)?.[1]||'All pending');
 const more=ref(false);
 function clearQueue(e){
    const toggle=e.currentTarget.closest('.application-options').querySelector('.list-options-toggle');
    ui.queueView='all';nextTick(()=>toggle?.focus());
 }
 function clearFilters(){
    Object.assign(ui,{query:'',conditions:[],document:'All',owner:'All',service:'All',queueView:'all',pageIndex:1});
    nextTick(()=>document.querySelector('.application-options input[type=search]')?.focus());
  }
  return{clearFilters,referenceLabel,showPaid,numbers,showNumbers,sortChoice,more,queueLabel,clearQueue,pending,loadView,closeMenu,exporterDetailsRecord,compactExporterList,chamberQueueAction,columnSort,printRecord,printFileId,printFiles,printFile,carnetDialog,carnetActions,isCarnet,carnetAction,returnCarnet,paged,pageCount,printRow,actionsFor,runAction,queueViews,queueCount,app,ui,records,chamber,selection,context,saveDialog,viewName,templates,deleteDialog,bulkError,rows,views,allSelected,contextItems,filterFields:filterFields.filter(([key])=>app.clientsEnabled||key!=='clientId'),documentTypes,ws,open,copy,action,menu,remove,bulk,toggleAll,saveView,exportCSV,useTemplate,formatDate};},template:String.raw`<div class="tabs-toolbar"><div class="status-tabs application-queue-tabs" role="tablist" aria-label="Application status"><button v-for="tab in app.tabs.value" role="tab" :aria-selected="ui.tab===tab" @click="ui.tab=tab;selection=[];ui.queueScroll=0;ui.queueView='all';ui.pageIndex=1">{{tab}}<span class="count">{{app.count(tab)}}</span></button></div></div><ListOptions @export-csv="exportCSV" class="application-options" :class="{'compact-exporter-list':compactExporterList,'pending-options':pending}" :page="(chamber?'chamber':'exporter')+'-applications'" :result="rows.length+(rows.length===1?' application':' applications')" :active="ui.conditions.some(c=>String(c.value||'').trim())||ui.document!=='All'||ui.owner!=='All'||ui.service!=='All'"><template v-if="compactExporterList" #leading><button class="primary new-record" aria-label="New application" data-tip="New application" @click="app.showDialog('new')"><Icon name="new"/>New</button></template><template #search><label class="search-field"><span>Search applications</span><div class="search-input"><Icon name="search"/><input type="search" v-model="ui.query" :placeholder="compactExporterList||ui.layout==='horizontal'?'Search':'Search all application details'"></div></label></template>
<template v-if="pending" #quick="{close}"><div class="quick-views"><span class="quick-title">Quick filters</span><div class="queue-shortcuts" role="group" aria-label="Quick queue views"><button v-for="[key,label] in queueViews" :key="key" :aria-pressed="ui.queueView===key" @click="ui.queueView=key;close()"><span>{{label}}</span> <strong>{{queueCount(key)}}</strong></button></div></div></template>
<template v-if="pending&&ui.queueView!=='all'" #summary><button type="button" class="chosen-queue" :aria-label="'Clear filter: '+queueLabel" @click="clearQueue"><span>{{queueLabel}}</span><strong>{{rows.length}}</strong><Icon name="close"/></button></template>
<template v-else-if="compactExporterList" #actions><div class="button-row"><button @click="templates=true"><Icon name="templates"/>Templates</button></div></template>
<div class="quick-settings">
  <label class="sort-field">Sort<select v-model="sortChoice"><option v-if="sortChoice==='column'" value="column" disabled>Table column</option><option value="oldest">Waiting longest</option><option value="newest">Most recently updated</option><option value="reference">Reference (A–Z)</option><option value="document">Document (A–Z)</option><option value="exporter">Exporter (A–Z)</option><template v-if="showNumbers||ui.columnOrder?.key==='certificate'"><option value="certificate-asc">Certificate / Carnet (A–Z)</option><option value="certificate-desc">Certificate / Carnet (Z–A)</option></template></select></label>
  <button v-if="pending" type="button" class="further" :aria-expanded="more" aria-controls="queue-extra" @click="more=!more">More filters<Icon name="chevron" :style="{transform:more?'rotate(180deg)':undefined}"/></button>
</div>
<section id="queue-extra" v-show="!pending||more" class="card advanced-filters"><div class="record-toolbar"><label>Saved views<select @change="v=>{const view=views.find(x=>x.id===v.target.value);if(view)loadView(view)}"><option value="">Choose a saved view</option><option v-for="v in views" :value="v.id">{{v.name}}</option></select></label><button @click="saveDialog=true">Save view</button><label>Service<select v-model="ui.service"><option>All</option><option>Standard</option><option>eXpress</option></select></label><label>Document<select v-model="ui.document"><option>All</option><option v-for="d in documentTypes">{{d}}</option></select></label><label v-if="chamber">Chamber User<select v-model="ui.owner"><option>All</option><option>Unassigned</option><option v-for="u in ws.staff">{{u.name}}</option></select></label><button class="text-button" @click="ui.document='All';ui.owner='All';ui.service='All';ui.queueView='all';ui.conditions=[];ui.query=''">Clear filters</button></div><h3>Filter by application details</h3><p>All completed filters must match.</p><div class="condition-row" v-for="(condition,i) in ui.conditions"><label>Field<select v-model="condition.field"><option v-for="[value,label] in filterFields" :value="value">{{label}}</option></select></label><label>Condition<select v-model="condition.operator"><option value="contains">Contains</option><option value="equals">Equals</option><option value="not">Does not contain</option><option value="before">Before</option><option value="after">After</option></select></label><label>Value<select v-if="condition.field==='status'" v-model="condition.value"><option value="">Select</option><option v-for="s in ['Draft','Pending','In Progress','Approved',...(app.autoAcceptance?['Auto Accepted']:[]),'Rejected','Archive']">{{s}}</option></select><input v-else v-model="condition.value"></label><button class="icon-button" :aria-label="'Remove filter '+(i+1)" @click="ui.conditions.splice(i,1)"><Icon name="delete"/></button></div><button @click="ui.conditions.push({field:'any',operator:'contains',value:''})"><Icon name="new"/>Add filter</button></section></ListOptions>

<div v-if="selection.length" class="list-toolbar"><span role="status">{{selection.length}} selected</span><div class="button-row"><template v-if="selection.length"><button @click="bulk(ui.tab==='Archive'?'restore':'archive')">{{ui.tab==='Archive'?'Restore':'Archive'}} selected</button><button v-if="!chamber" @click="bulk('copy')">Copy selected</button><button v-if="!chamber&&ui.tab==='Drafts'" @click="bulk('delete')">Delete selected</button></template></div></div><p v-if="bulkError" class="error" role="alert">{{bulkError}}</p><div class="queue-layout"><section class="card table-card queue-table-container"><table :class="['application-table','compact',{'chamber-application-table':chamber,'pending-table':pending}]"><caption class="visually-hidden">{{ui.tab}} applications</caption><thead><tr><th class="selection"><input type="checkbox" :checked="allSelected" aria-label="Select all applications on this page" @change="toggleAll"></th><SortHeading class="reference-col" :sort="columnSort" column="reference" :enabled="chamber">{{chamber?'Reference / Exporter':'Reference(s)'}}</SortHeading><SortHeading class="document-col" :sort="columnSort" column="document" :enabled="chamber">Documents</SortHeading><SortHeading v-if="showNumbers" class="number-col" :sort="columnSort" column="certificate">Certificate / Carnet no.</SortHeading><SortHeading class="secondary-col" :sort="columnSort" column="destination" :enabled="chamber">Destination</SortHeading><SortHeading class="secondary-col date-col" data-column-align="center" :sort="columnSort" column="submittedAt" :enabled="chamber">{{chamber?'Submitted':'Updated'}}</SortHeading><SortHeading class="status-col" data-column-align="center" :sort="columnSort" column="status" :enabled="chamber">Status</SortHeading><SortHeading class="secondary-col owner-service-col" data-column-align="center" :sort="columnSort" column="owner" :enabled="chamber">{{chamber?'Owner':'Service'}}</SortHeading><th class="actions-col" data-column-align="center">Actions</th><SortHeading class="secondary-col payment-col" data-column-align="center" :sort="columnSort" column="payment" :enabled="chamber">Paid</SortHeading></tr></thead><tbody><tr v-for="record in paged" :key="record.id" tabindex="0" @keydown.enter.self.prevent="open(record)" @click="open(record)" @contextmenu="menu($event,record)" @keydown.shift.f10="menu($event,record)"><td class="selection" @click.stop><input type="checkbox" v-model="selection" :value="record.id" :aria-label="'Select '+referenceLabel(record)"></td><td class="reference-col"><ReferenceValue :record="record" compact @open="open(record)"/><small v-if="chamber&&record.exporter" class="queue-company" translate="no" @click.stop>{{record.exporter}}</small><small v-else-if="!chamber&&record.reference&&record.yourReference" translate="no">{{record.yourReference}}</small></td><td class="document-col">
  <span class="queue-document-name">{{record.documents?.join(', ')||record.document}}</span>
  <small v-if="chamber">{{record.service}}</small>
  <QueueNumbers v-if="showNumbers" :items="numbers.get(record)"/>
  <small v-if="chamber&&record.owner" class="compact-owner" translate="no">{{record.owner}}</small>
</td>
<td v-if="showNumbers" class="number-col"><QueueNumbers :items="numbers.get(record)"/></td><td class="secondary-col">{{record.destination}}</td><td class="secondary-col">{{formatDate(chamber?record.submittedAt:record.updatedAt)}}</td><td class="status-col"><div class="status-stack"><StatusLabel :status="app.label(record)"/></div></td><td class="secondary-col owner-service-col" :translate="chamber&&record.owner?'no':'yes'">{{chamber?record.owner||'Unassigned':record.service}}</td><td class="actions-col" @click.stop>
<div v-if="chamber" class="chamber-row-tools">
 <button v-for="item in actionsFor(record)" :key="item.id" type="button" class="icon-button"
  :data-action="item.id" :aria-label="item.label+' '+referenceLabel(record)" :data-tip="item.label" @click="runAction(record,item.id)">
  <Icon :name="item.id==='open'&&item.label==='Review'?'review':item.id==='restore'?'restore':item.id.startsWith('reset-')?'resetPrint':item.icon"/>
 </button>
</div>
<template v-else><div class="compact-actions"><button type="button" class="icon-button compact-row-action" :aria-label="(record.status==='Draft'?'Edit':'View')+' '+referenceLabel(record)" :data-tip="record.status==='Draft'?'Edit':'View'" @click="open(record)"><Icon :name="record.status==='Draft'?'review':'view'"/></button><button type="button" class="icon-button" aria-haspopup="menu" :aria-label="'More actions for '+referenceLabel(record)" data-tip="More actions" @click="menu($event,record)"><svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><circle cx="3" cy="8" r="1.4"/><circle cx="8" cy="8" r="1.4"/><circle cx="13" cy="8" r="1.4"/></svg></button></div><div v-if="isCarnet(record)" class="carnet-row-actions"><button v-for="item in carnetActions" :key="item.id" class="icon-button" :aria-label="item.label+' '+referenceLabel(record)" :data-tip="item.label" @click="carnetAction(record,item.id)"><Icon :name="item.icon"/></button></div><template v-else><div class="row-actions"><button class="icon-button" :aria-label="(record.status==='Draft'?'Continue draft ':'View application ')+referenceLabel(record)" :data-tip="record.status==='Draft'?'Continue draft':'View application'" @click="open(record)"><Icon :name="record.status==='Draft'?'review':'view'"/></button><button class="icon-button" :aria-label="'Print '+referenceLabel(record)" data-tip="Print" @click="printRow(record)"><Icon name="print"/></button><button v-if="!chamber" class="icon-button" :aria-label="'Copy '+referenceLabel(record)" data-tip="Copy application" @click="copy(record)"><Icon name="copy"/></button><button class="icon-button" :aria-label="(record.status==='Archive'?'Restore ':'Archive ')+referenceLabel(record)" :data-tip="record.status==='Archive'?'Restore':'Archive'" @click="record.status==='Archive'?app.restore(record):app.archive(record)"><Icon name="archive"/></button><button v-if="!chamber&&record.status==='Draft'" class="icon-button" :aria-label="'Delete '+referenceLabel(record)" data-tip="Delete" @click="deleteDialog=[record]"><Icon name="delete"/></button></div></template></template></td><td class="secondary-col payment-col"><StatusLabel v-if="showPaid(record)" class="payment-status" status="Paid"/></td></tr></tbody></table><div v-if="!rows.length&&(ui.query||ui.document!=='All'||ui.owner!=='All'||ui.service!=='All'||ui.queueView!=='all'||ui.conditions.some(c=>String(c.value||'').trim()))" class="td-problem" translate="no">
    <h3 role="status">{{app.t('empty')}}</h3><p>{{app.t('emptyHelp')}}</p>
    <button type="button" @click="clearFilters">{{app.t('clear')}}</button></div>
    <EmptyState v-else-if="!rows.length"/></section></div><ExporterDetailsDialog v-if="chamber&&exporterDetailsRecord?.status==='Pending'" :record="exporterDetailsRecord" @close="exporterDetailsRecord=null"/><div v-if="pageCount>1||ui.pageSize!==25" class="pagination"><button aria-label="Previous page" :disabled="ui.pageIndex<=1" @click="ui.pageIndex--"><Icon name="back"/></button><span>Page {{ui.pageIndex}} of {{pageCount}}</span><button aria-label="Next page" :disabled="ui.pageIndex>=pageCount" @click="ui.pageIndex++"><Icon name="next"/></button><label>Rows per page<select v-model.number="ui.pageSize"><option :value="10">10</option><option :value="25">25</option><option :value="50">50</option></select></label></div><Modal v-if="saveDialog" title="Save view" @close="saveDialog=false"><form @submit.prevent="saveView"><label>View name<input v-model="viewName" required></label><button class="primary">Save view</button></form></Modal><Modal v-if="templates" title="Application templates" wide @close="templates=false"><p>Save an application as a template from Setup, then reuse it here.</p><table class="templates-table"><thead><tr><th>Name</th><th>Documents</th><th scope="col" data-column-align="center">Actions</th></tr></thead><tbody><tr v-for="t in ws.templates"><td translate="no">{{t.name}}</td><td>{{t.data.document}}</td><td><div class="button-row"><button @click="useTemplate(t)">Use template</button><button class="icon-button" :aria-label="'Delete template '+t.name" @click="ws.templates=ws.templates.filter(x=>x.id!==t.id)"><Icon name="delete"/></button></div></td></tr></tbody></table><EmptyState v-if="!ws.templates.length" message="No saved templates yet."/></Modal><Modal v-if="deleteDialog" title="Delete draft applications?" @close="deleteDialog=null"><p>{{deleteDialog.length}} drafts will be removed from this Vue workspace.</p><template #footer><button @click="deleteDialog=null">Cancel</button><button class="primary" @click="remove">Delete drafts</button></template></Modal><Modal v-if="printRecord" title="Document preview" wide class="queue-print-dialog" @close="printRecord=null"><DocumentPreview v-if="printRecord.document!=='Uploaded document'" :record="printRecord"/><template v-else><label v-if="printFiles.length>1">Uploaded PDF<select v-model="printFileId"><option v-for="file in printFiles" :value="file.id">{{file.name}}</option></select></label><PdfViewer v-if="printFile" :file="printFile"/><p v-else>No PDF is available in this browser.</p></template><template #footer><button @click="printRecord=null">Close</button></template></Modal><CarnetDialog v-if="carnetDialog" :record="carnetDialog.row" :mode="carnetDialog.mode" @close="carnetDialog=null" @return="returnCarnet"/><ContextMenu v-if="context" :position="context" :items="contextItems" @action="action" @close="closeMenu"/>`};
