import {computed,ref} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {activeAccount,activeUser,admin,saveWorkspace,useApp,ws} from './workspace.js?v=2026-11-24-dashboard-image-r1';
import {chamberNames} from './workspace-tools.js?v=2026-11-24-dashboard-image-r1';

export const DashboardActions={
 setup(){
  const app=useApp();
  const canManage=computed(()=>app.chamber.value||admin.value);
  const dark=computed(()=>app.ui.theme==='dark');
  function createUser(){
    if(!canManage.value)return;
    app.ui.quickCreate={kind:app.chamber.value?'staff':'users',nonce:Date.now()};
    app.go(app.chamber.value?'setup/staff':'settings/users');
  }
  return {app,canManage,dark,createUser};
 },
 template:String.raw`<section class="card dashboard-quick" aria-labelledby="quick-actions-title">
   <h2 id="quick-actions-title">Quick Actions</h2>
   <div class="dashboard-tools" :class="{'basic-tools':!canManage}">
     <button v-if="app.chamber.value" type="button" @click="app.go('setup/exporters')"><Icon name="exporters"/><span>Exporters</span></button>
     <button v-else type="button" @click="app.showDialog('new')"><Icon name="new"/><span>New Application</span></button>
     <button type="button" v-if="canManage" @click="createUser"><Icon name="user-plus"/><span>New User / Signatory</span></button>
     <button type="button" @click="app.showDialog('search')"><Icon name="search"/><span>Search</span></button>
     <button type="button" @click="app.ui.theme=dark?'light':'dark'">
       <svg v-if="dark" class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/></svg>
       <Icon v-else name="theme"/><span>{{dark?'Light Mode':'Dark Mode'}}</span>
     </button>
     <button type="button" v-if="canManage" @click="app.go(app.chamber.value?'setup/content':'settings/users')"><Icon name="account"/><span>{{app.chamber.value?'Chamber Setup':'Account Management'}}</span></button>
     <button type="button" @click="app.go('reports')"><Icon name="reports"/><span>Reports</span></button>
   </div>
 </section>`
};

export const WorkspaceLinks={
 emits:['open'],
 setup(props,{emit}){
   const app=useApp(),panel=ref(''),target=ref(''),error=ref('');
   const current=computed(()=>activeAccount.value?.chamber||'demo');
   const choices=computed(()=>Object.entries(chamberNames).filter(([id])=>id!==current.value));
   const pending=computed(()=>ws.chamberChangeRequests?.find(r=>
     r.accountId===activeAccount.value?.id&&r.from===current.value&&r.status==='Pending'));
   function open(key){
     emit('open');target.value='';error.value='';panel.value=key;
   }
   function submit(){
     if(app.chamber.value||pending.value||!activeAccount.value||
        !choices.value.some(([id])=>id===target.value))return;
     const request={id:crypto.randomUUID(),accountId:activeAccount.value.id,
       userId:activeUser.value.id,from:current.value,to:target.value,
       at:new Date().toISOString(),status:'Pending'};
     const chamberChangeRequests=[request,...(ws.chamberChangeRequests||[])];
     if(!saveWorkspace({...ws,chamberChangeRequests})){
       error.value='This request could not be saved. Please try again.';return;
     }
     ws.chamberChangeRequests=chamberChangeRequests;
   }
   return {chamber:app.chamber,open,panel,target,current,choices,chamberNames,pending,submit,error};
 },
 template:String.raw`<div class="workspace-links">
    <button type="button" v-if="!chamber" class="text-button" aria-haspopup="dialog" @click="open('Request a Change of Chamber')"><Icon name="exporters"/><span>Change Chamber</span></button>
    <div class="workspace-policies">
      <button type="button" class="text-button" aria-haspopup="dialog" @click="open('Terms & Conditions')"><Icon name="applications"/><span>Terms &amp; Conditions</span></button>
      <button type="button" class="text-button" aria-haspopup="dialog" @click="open('Privacy & Cookies')"><Icon name="claims"/><span>Privacy &amp; Cookies</span></button>
    </div>
 </div>
 <Teleport to="body"><Modal v-if="panel" :title="panel" @close="panel=''">
   <template v-if="panel==='Request a Change of Chamber'&&!chamber">
     <p><strong>Current Chamber</strong><br><span translate="no">{{chamberNames[current]||current}}</span></p>
     <div v-if="pending" role="status" class="notice"><strong>Request pending</strong><br><span translate="no">{{chamberNames[pending.to]}}</span></div>
     <form v-else class="chamber-change" @submit.prevent="submit">
       <p>Select the Chamber of Commerce you would like to transfer your account to.</p>
       <label>New Chamber of Commerce<select required v-model="target">
         <option value="" disabled>Select a Chamber</option>
         <option v-for="[id,name] in choices" :key="id" :value="id" translate="no">{{name}}</option>
       </select></label>
       <p class="error" v-if="error" role="alert">{{error}}</p>
       <p class="muted">This preview saves the request in your browser. Your current Chamber will stay the same.</p>
       <div class="dialog-actions"><button type="button" @click="panel=''">Cancel</button><button class="primary" type="submit" :disabled="!target">Submit Request</button></div>
     </form>
     <p v-if="pending" class="muted">Saved in this browser only. No request was sent to a Chamber.</p>
   </template>
   <p v-else class="notice">Preview placeholder. The approved policy will be linked here.</p>
 </Modal></Teleport>`
};
