import {computed,ref} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {activeAccount,ws,useApp,formatDate} from './workspace.js?v=2026-11-24-dashboard-image-r1';
import {draftNextTask} from './form-model.js?v=2026-12-15-workflows';
import {pdfStore} from './model.js?v=monthly-samples-3';
import {waitMinutes} from './parity-model.js?v=dashboard-work-1';
import {chamberWork,dateKey,exporterWork,rejectionReason,renewalDays} from './dashboard-model.js';

const shortName=doc=>({'UK Certificate of Origin':'UK C of O','Arab Certificate of Origin':'Arab C of O'})[doc]||doc;
const personal=r=>r.yourReference?.trim()||r.reference||'Draft';

export const DashboardWork={
 emits:['menu'],
 setup(_, {emit}){
  const app=useApp();
  const {ui,chamber,clock,visibleRecords,attentionAccounts,openQueue,go,referenceLabel}=app;
  const today=computed(()=>dateKey(clock.value));
  const tasks=computed(()=>exporterWork(visibleRecords.value));
  const correction=computed(()=>tasks.value.rejected[0]);
  const draft=computed(()=>tasks.value.draft);
  const step=computed(()=>draft.value&&draftNextTask(draft.value,ws));
  const hint=computed(()=>step.value?.section==='originCountry'&&draft.value.document==='UK Certificate of Origin'
    ?'Box 3 needs a country of origin':step.value?.label);
  const days=computed(()=>renewalDays(activeAccount.value,today.value));
  const showRenewal=ref(false);
  const work=computed(()=>chamberWork(visibleRecords.value,ws.claims.filter(c=>app.inChamber(c)),ws.officer,clock.value));
  const resume=computed(()=>work.value.inProgress[0]);
  const claim=computed(()=>work.value.overdue[0]);
  const account=computed(()=>attentionAccounts.value.length===1?attentionAccounts.value[0]:null);
  const accountDays=computed(()=>renewalDays(account.value,today.value));
  const clear=computed(()=>!work.value.open.length&&!work.value.unpaid.length&&!work.value.waiting.length&&!attentionAccounts.value.length);

  function waiting(r,oldest=false){
    const minutes=waitMinutes(r,clock.value);
    if(minutes===null)return 'Submission date unavailable';
    if(minutes<1)return 'Just submitted';
    const hours=Math.floor(minutes/60);
    return (oldest?'Oldest application waiting ':'Waiting ')+[hours?hours+'h':'',minutes%60?(minutes%60)+'m':''].filter(Boolean).join(' ');
  }
  function updated(r){
    const time=new Date(r.updatedAt||r.submittedAt);
    if(!Number.isFinite(+time))return '';
    const day=dateKey(time);
    const yesterday=new Date(clock.value);
    yesterday.setDate(yesterday.getDate()-1);
    const label=day===today.value?'Today':day===dateKey(yesterday)?'Yesterday':'';
    return label?label+', '+time.toLocaleTimeString(ui.language==='en'?'en-GB':ui.language,{hour:'2-digit',minute:'2-digit'}):formatDate(time);
  }
  function menu(event,row){emit('menu',{row,x:event.clientX,y:event.clientY})}
  function openRecord(r,suffix=''){
    ui.returnRow=null;
    go('applications/'+r.id+suffix);
  }
  function continueDraft(){
    draft.value.editorStep=step.value.section;
    openRecord(draft.value,'?focus=step');
  }
  const printing=ref(false);
  async function printReady(){
    const item=tasks.value.print;
    if(!item||printing.value)return;
    if(!item.file){
      ui.printOnOpen=true;
      openRecord(item.record);
      return;
    }
    // Follow the stamp editor's native PDF print flow, using only the saved rendition.
    printing.value=true;
    try{
      const bytes=await pdfStore('get',item.file.stampedId);
      if(!bytes)throw Error('Missing PDF');
      const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
      window.open(url,'_blank','noopener');
      setTimeout(()=>URL.revokeObjectURL(url),60000);
    }catch{app.notify('The stamped PDF is unavailable in this browser.')}
    finally{printing.value=false}
  }
  return {app,ws,activeAccount,chamber,formatDate,openQueue,go,referenceLabel,shortName,personal,menu,openRecord,waiting,updated,
    tasks,correction,rejectionReason,draft,hint,continueDraft,days,showRenewal,printing,printReady,
    work,resume,claim,attentionAccounts,account,accountDays,clear};
 },
 template:String.raw`
<div class="dashboard-work">
 <template v-if="chamber">
  <div class="work-column">
   <section class="card task-panel" aria-labelledby="work-heading">
    <div class="task-head">
     <div><h2 id="work-heading">My workload</h2><small><span>{{work.pending.length}} pending</span><span v-if="work.next"><span aria-hidden="true"> · </span>{{work.mine.length?'Assigned applications first':'Oldest unassigned first'}}</span></small></div>
     <button v-if="work.next" class="primary task-action" @click="openRecord(work.next)">Review next<Icon name="next"/></button>
     <button v-else class="text-button task-action" @click="openQueue('Pending')">View pending queue<Icon name="next"/></button>
    </div>
    <div v-if="resume" class="task-resume" @contextmenu.prevent="menu($event,resume)">
     <div><div class="task-inline"><span><Icon name="progress"/>My review in progress</span></div>
      <small><strong translate="no">{{resume.exporter}}</strong> · <span>{{shortName(resume.document)}}</span> · <bdi translate="no">{{referenceLabel(resume)}}</bdi></small>
     </div>
     <button class="text-button task-action" @click="openRecord(resume)">Resume<Icon name="next"/></button>
    </div>
    <div v-if="work.mine.length" class="task-group"><strong>Assigned to me</strong>
     <button class="text-button task-action" @click="openQueue('Pending','mine')">Open my queue {{work.mine.length}}<Icon name="next"/></button>
    </div>
    <div v-if="work.unassigned.length" class="task-group">
     <strong>Unassigned applications</strong>
     <button class="text-button task-action" @click="openQueue('Pending','unassigned')">View all {{work.unassigned.length}}<Icon name="next"/></button>
    </div>
    <div v-for="r in work.unassigned.slice(0,4)" :key="r.id" class="task-work" @contextmenu.prevent="menu($event,r)">
     <div><ReferenceValue :record="r" @open="openRecord(r)"/><small><span translate="no">{{r.exporter}}</span> · <span>{{shortName(r.document)}}</span></small></div>
     <div class="task-pay"><StatusLabel :status="r.paid?'Paid':'Awaiting payment'"/><small>{{waiting(r)}}</small></div>
     <button class="text-button task-action" :aria-label="'Review '+referenceLabel(r)" @click="openRecord(r)">Review<Icon name="next"/></button>
    </div>
    <p v-if="!work.unassigned.length" class="empty">{{work.pending.length?'No unassigned applications.':'No applications are waiting for review.'}}</p>
   </section>
  </div>
  <div class="work-column">
   <section class="card task-panel task-attention" aria-labelledby="attention-heading">
    <div class="task-head"><div><h2 id="attention-heading">Needs attention</h2><small v-if="claim">Overdue actions first</small></div></div>
    <p v-if="clear" class="attention-clear" role="status"><Icon name="report-approved"/>All up to date</p>
    <div v-if="claim" class="task-alert">
     <div class="task-inline"><span><Icon name="warning"/>{{work.overdue.length===1?'1 overdue claim action':work.overdue.length+' overdue claim actions'}}</span></div>
     <div class="task-reason">
      <div><strong v-if="claim.nextAction" :translate="claim.id==='claim-1'&&claim.nextAction==='Request re-export evidence'?'yes':'no'">{{claim.nextAction}}</strong><strong v-else>No next action set</strong>
       <small translate="no">{{claim.reference}}{{claim.owner?' · '+claim.owner:''}}</small>
       <small class="task-due">Due {{formatDate(claim.nextDue)}}</small>
      </div>
      <button class="text-button task-action" @click="go('claims/'+claim.id)">Open claim details<Icon name="next"/></button>
     </div>
    </div>
    <div v-if="work.open.length && (!claim || work.open.length>1)" class="task-row">
     <Icon name="claims"/><strong>{{work.open.length}} {{work.open.length===1?'open claim':'open claims'}}</strong>
     <button class="text-button task-action" @click="go('claims')">View claims<Icon name="next"/></button>
    </div>
    <div v-if="work.unpaid.length" class="task-row due">
     <Icon name="inbox"/><div><strong>{{work.unpaid.length}} awaiting payment</strong>
      <small><span translate="no">{{work.unpaid[0].exporter}}</span><span v-if="work.unpaid.length>1">{{work.unpaid.length===2?' and 1 other':' and '+(work.unpaid.length-1)+' others'}}</span></small></div>
     <button class="text-button task-action" @click="openQueue('Pending','unpaid')">View unpaid<Icon name="next"/></button>
    </div>
    <div v-if="work.waiting.length" class="task-row due">
     <Icon name="progress"/><div><strong>{{work.waiting.length}} waiting 24 hours or more</strong><small>{{waiting(work.waiting[0],true)}}</small></div>
     <button class="text-button task-action" @click="openQueue('Pending','waiting24')">View queue<Icon name="next"/></button>
    </div>
    <div v-if="attentionAccounts.length" class="task-row">
     <Icon name="bell"/><div>
      <strong v-if="accountDays!==null">{{accountDays<=0?'Formal undertaking renewal due':'Formal undertaking due soon'}}</strong>
      <strong v-else>{{attentionAccounts.length}} {{account?'exporter account':'exporter accounts'}}</strong>
      <small v-if="account"><span translate="no">{{account.name}}</span> · <span>{{accountDays!==null?formatDate(account.renewal):account.status}}</span></small>
     </div>
     <button class="text-button task-action" @click="go('setup/exporters'+(account?'/'+account.id:'')+'?filter=attention')">{{account?'View account':'View accounts'}}<Icon name="next"/></button>
    </div>
   </section>
  </div>
 </template>
 <template v-else>
  <div class="work-column">
   <section class="card task-panel" aria-labelledby="steps-heading">
    <div class="task-head task-start">
     <button class="primary new-record" @click="app.showDialog('new')"><Icon name="new"/>New application</button>
     <h2 id="steps-heading">Your next steps</h2>
    </div>
    <p v-if="!correction&&!draft&&!tasks.print&&days===null" class="attention-clear" role="status"><Icon name="report-approved"/>All up to date</p>
    <div v-if="correction" class="task-alert">
     <div class="task-inline">
      <span><Icon name="warning"/>{{tasks.rejected.length===1?'1 application needs corrections':tasks.rejected.length+' applications need corrections'}}</span>
      <button class="text-button task-action" @click="openQueue('Rejected')">View all {{tasks.rejected.length}}<Icon name="next"/></button>
     </div>
     <div class="task-reason">
      <div><strong><bdi translate="no">{{personal(correction)}}</bdi> · <span>{{shortName(correction.document)}}</span></strong>
       <small v-if="rejectionReason(correction)" :translate="correction.id.startsWith('sample-')&&correction.rejectionReason===rejectionReason(correction)?'yes':'no'">{{rejectionReason(correction)}}</small>
       <small v-else>Contact your chamber for details.</small>
      </div>
      <button class="text-button task-action" @click="openRecord(correction,'?focus=reason')">View reason<Icon name="next"/></button>
     </div>
    </div>
    <div v-if="draft" class="task-row" @contextmenu.prevent="menu($event,draft)">
     <Icon name="draft"/><div><strong translate="no">{{personal(draft)}}</strong><small><span>{{shortName(draft.document)}}</span> · <span>{{hint}}</span></small></div>
     <button class="text-button task-action" @click="continueDraft">Continue draft<Icon name="next"/></button>
    </div>
    <div v-if="tasks.print" class="task-row good">
     <Icon name="print"/><div><strong>Ready to print</strong><small><bdi translate="no">{{personal(tasks.print.record)}}</bdi> · <span>{{tasks.print.file?'Stamped document':shortName(tasks.print.record.document)}}</span></small></div>
     <button class="text-button task-action" :disabled="printing" @click="printReady">Print<Icon name="next"/></button>
    </div>
    <div v-if="days!==null" class="task-row due">
     <Icon name="bell"/><div><strong>{{days<=0?'Formal undertaking renewal due':days===1?'Formal undertaking expires tomorrow':'Formal undertaking expires in '+days+' days'}}</strong>
      <small>{{days<0?'Expired on '+formatDate(activeAccount.renewal):'Renew by '+formatDate(activeAccount.renewal)}}</small></div>
     <button class="text-button task-action" @click="showRenewal=true">View details<Icon name="next"/></button>
    </div>
    <Modal v-if="showRenewal" title="Formal undertaking" @close="showRenewal=false">
     <strong translate="no">{{activeAccount.name}}</strong>
     <p>Renewal date · {{formatDate(activeAccount.renewal)}}</p>
     <p>Contact your Chamber to renew your formal undertaking.</p>
     <template #footer><button class="primary" @click="showRenewal=false;go('help/contact')">Your Chamber<Icon name="next"/></button></template>
    </Modal>
   </section>
  </div>
  <div class="work-column">
   <section class="card task-panel" aria-labelledby="recent-heading">
    <div class="task-head"><div><h2 id="recent-heading">Recent applications</h2><small>Latest updates first</small></div>
     <button class="text-button task-action" @click="openQueue('All applications')">View applications<Icon name="next"/></button>
    </div>
    <p v-if="!tasks.recent.length" class="empty">No other recent applications.</p>
    <div v-for="r in tasks.recent" :key="r.id" class="task-recent" @contextmenu.prevent="menu($event,r)">
     <div><ReferenceValue :record="r" @open="openRecord(r)"/><small><span>{{shortName(r.document)}}</span> · <span>{{updated(r)}}</span></small></div>
     <StatusLabel :status="app.label(r)"/>
     <button class="icon-button" :aria-label="(r.status==='Draft'?'Edit':'View')+' '+referenceLabel(r)" :data-tip="r.status==='Draft'?'Edit':'View application'" @click="openRecord(r)"><Icon :name="r.status==='Draft'?'review':'view'"/></button>
    </div>
   </section>
  </div>
 </template>
</div>`
};
