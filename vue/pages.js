import {ChamberDesk} from './chamber-desk.js';
import {visibleContent} from './interface-model.js?v=2026-12-15-portal3';
import {Feedback} from './profile.js?v=2026-11-24-dashboard-image-r1';
import {inChamber} from './workspace-tools.js?v=2026-11-24-dashboard-image-r1';
import {ref,computed,watch,nextTick,defineAsyncComponent} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {ws,useApp,activeAccount,admin,safeLink,formatDate,audit} from './workspace.js?v=2026-11-24-dashboard-image-r1';
import {STORED_TYPES,SETUP_TYPES,documentTypes} from './workspace-model.js?v=2026-11-20-acceptance-r1';
const RecordManager=defineAsyncComponent(()=>import('./records.js?v=2026-12-15-portal3').then(module=>module.RecordManager));
const ReportsPage=defineAsyncComponent(()=>import('./reports.js?v=2026-12-17-outline').then(module=>module.ReportsPage));
const SettingsPage=defineAsyncComponent(()=>import('./settings.js?v=2026-12-15-portal3').then(module=>module.SettingsPage));
const ContentManager=defineAsyncComponent(()=>import('./settings.js?v=2026-12-15-portal3').then(module=>module.ContentManager));
const ExportersPage=defineAsyncComponent(()=>import('./accounts-claims.js?v=2026-12-17-outline').then(module=>module.ExportersPage));
const ClaimsPage=defineAsyncComponent(()=>import('./accounts-claims.js?v=2026-12-17-outline').then(module=>module.ClaimsPage));
const DocumentGuide=defineAsyncComponent(()=>import('./editor.js?v=2026-12-17-outline').then(module=>module.DocumentGuide));
export const ChamberContent={props:['compact','featuredImages'],setup(props){const app=useApp(),reading=ref(null),blocks=computed(()=>visibleContent(ws.content.published,app.ui.language).filter(block=>!props.featuredImages?.some(image=>image.id===block.id)));return{blocks,reading,safeLink}},template:String.raw`<section v-if="blocks.length||!featuredImages?.length" class="card chamber-content"><div class="card-heading"><h2>From your chamber</h2></div><div class="content-grid" :class="{compact}"><article v-for="block in blocks" :key="block.id" :class="'chamber-block '+block.type"><img v-if="block.image" :src="block.image" :alt="block.alt||block.title" class="content-image"><small v-if="['announcement','notice'].includes(block.type)">{{block.type==='notice'?'Important notice':'Chamber update'}}</small><h3 translate="no">{{block.title}}</h3><p translate="no">{{compact?block.body.slice(0,140):block.body}}</p><button v-if="block.body.length>140&&compact" class="text-button" @click="reading=block">Read announcement <Icon name="next"/></button><a v-if="block.type==='link'&&safeLink(block.url)" :href="safeLink(block.url)" target="_blank" rel="noopener">{{block.linkLabel||'Open link'}} ↗</a></article></div><p v-if="!blocks.length">Your chamber has not published any current updates.</p></section><Modal v-if="reading" :title="reading.title" @close="reading=null"><p class="pre-line" translate="no">{{reading.body}}</p></Modal>`};
export const ChamberHelp={
  props:['initial'],emits:['close'],components:{ChamberDesk,ChamberContent,DocumentGuide,Feedback},
  setup(props){
    const tab=ref(props.initial),guide=ref('');
    return {ws,tab,guide,documentTypes,chamber:useApp().chamber};
  },
  template:String.raw`<ChamberDesk v-if="chamber" :initial="initial" @close="$emit('close')"/>
  <Modal v-else wide title="Your Chamber" @close="$emit('close')">
    <div class="chamber-help">
      <div class="help-tabs" role="group" aria-label="Your Chamber">
        <button type="button" :aria-pressed="tab==='contact'" @click="tab='contact'"><span class="full-caption">Contact details</span><span class="brief-caption">Contact</span></button>
        <button type="button" :aria-pressed="tab==='guides'" @click="tab='guides'"><span class="full-caption">Document guides</span><span class="brief-caption">Guides</span></button>
        <button type="button" :aria-pressed="tab==='support'" @click="tab='support'"><span class="full-caption">Help & support</span><span class="brief-caption">Support</span></button>
      </div>
      <template v-if="tab==='contact'">
        <section class="contact-info">
          <div>
            <h2 translate="no">{{ws.settings.name}}</h2>
            <p v-if="ws.settings.contact" translate="no">{{ws.settings.contact}}</p>
            <div class="contact-links">
              <a v-if="ws.settings.email" :href="'mailto:'+ws.settings.email" translate="no">{{ws.settings.email}}</a>
              <a v-if="ws.settings.phone" :href="'tel:'+ws.settings.phone.replace(/\s/g,'')" translate="no">{{ws.settings.phone}}</a>
            </div>
            <p class="pre-line" translate="no">{{ws.settings.address}}</p>
          </div>
          <div>
            <template v-if="ws.settings.opening"><h3>Opening hours</h3><p class="pre-line" translate="no">{{ws.settings.opening}}</p></template>
            <template v-if="ws.settings.postage"><h3>Postage information</h3><p class="pre-line" translate="no">{{ws.settings.postage}}</p></template>
          </div>
        </section>
        <ChamberContent/>
      </template>
      <template v-else-if="tab==='guides'"><div class="guide-cards"><button v-for="doc in documentTypes" class="card guide-card" @click="guide=doc"><Icon name="applications"/><strong>{{doc}}</strong><Icon name="next"/></button></div></template><section v-else class="card"><h2 class="visually-hidden">Help & support</h2><details open><summary>How do I submit an application?</summary><p>Choose New application, select the destination and documents, then complete the details. Use What's missing? and Live Preview before continuing to checkout.</p></details><details><summary>Can I upload a PDF?</summary><p>Upload it in Supporting Evidence. The original PDF is saved in this browser and can be viewed in the Application document pack.</p></details><details><summary>How do I archive an application?</summary><p>Use the Archive action in the application row, right-click menu or document pack. Applications of every status can be archived and restored.</p></details><details><summary>Where are changes saved?</summary><p>Changes are retained in this browser. This comparison has no shared server database or sign-in service.</p></details><details><summary>How do I contact my chamber?</summary><p><a :href="'mailto:'+ws.settings.email" translate="no">{{ws.settings.email}}</a> · <a :href="'tel:'+ws.settings.phone" translate="no">{{ws.settings.phone}}</a></p></details></section><Feedback v-if="tab==='support'"/><Modal v-if="guide" title="Document guide" wide @close="guide=''"><DocumentGuide :document="guide"/></Modal>
    </div>
  </Modal>`};
export const WorkspacePages={components:{RecordManager,ReportsPage,SettingsPage,ContentManager,ExportersPage,ClaimsPage},setup(){const app=useApp(),stored=ref('buyers'),sections={content:'Chamber Content',exporters:'Exporters',...SETUP_TYPES};
app.useTabTitle('stored',()=>STORED_TYPES[stored.value]);
const setup=computed({
  get(){const key=app.route.value.split('?')[0].split('/')[3];return Object.hasOwn(sections,key)?key:'content'},
  set(key){app.go('setup/'+key)}
});
app.useTabTitle('setup',()=>sections[setup.value]);
const types=computed(()=>Object.entries(STORED_TYPES).filter(([key])=>(key!=='signatories'||!admin.value)&&(key!=='clients'||(app.clientsEnabled&&activeAccount.value.agent))));watch(app.route,()=>{const part=app.route.value.split('/')[3];if(app.page.value==='stored'&&part==='signatories'&&admin.value){app.go('settings/users');return}if(types.value.some(([id])=>id===part))stored.value=part;else if(part==='clients'){stored.value='buyers';history.replaceState(null,'','#/exporter/stored/buyers')}},{immediate:true});watch(types,choices=>{if(!choices.some(([id])=>id===stored.value))stored.value='buyers'});return{app,ws,stored,setup,sections,types,STORED_TYPES,SETUP_TYPES,activeAccount,admin}},template:String.raw`<template v-if="app.page.value==='stored'"><label class="section-picker">Stored Data<select v-model="stored"><option v-for="[id,name] in types" :value="id">{{name}}</option></select></label><div class="section-tabs"><button v-for="[id,name] in types" :aria-pressed="stored===id" @click="stored=id">{{name}}</button></div><RecordManager :kind="stored" :title="STORED_TYPES[stored]" :rows="ws.saved[stored]" :accountId="stored==='clients'?activeAccount.id:undefined" :readonly="stored==='signatories'&&!admin"/></template><template v-else-if="app.page.value==='setup'"><label class="section-picker">Chamber setup<select v-model="setup"><option v-for="(name,id) in sections" :value="id">{{name}}</option></select></label><div class="section-tabs"><button v-for="(name,id) in sections" :aria-pressed="setup===id" @click="setup=id">{{name}}</button></div><ExportersPage v-if="setup==='exporters'"/><ContentManager v-else-if="setup==='content'"/><p v-if="setup==='staff'" class="muted">Add a signature to a user who signs documents. Other users can leave it blank.</p><RecordManager v-if="setup!=='exporters'&&setup!=='content'" :kind="setup" :title="SETUP_TYPES[setup]" :rows="ws[setup]"/></template><ReportsPage v-else-if="app.page.value==='reports'"/><SettingsPage v-else-if="app.page.value==='settings'"/><ClaimsPage v-else-if="app.page.value==='claims'"/>`};
export const Notifications={
 emits:['close'],
 setup(_,{emit}){
  const app=useApp(),items=app.notifications,unreadOnly=ref(false),dismissed=ref(null);
  const list=ref(null),allButton=ref(null);
  const isUnread=id=>!ws.readNotifications.includes(id);
  const visible=computed(()=>unreadOnly.value?items.value.filter(i=>isUnread(i.id)):items.value);
  const records=computed(()=>new Map(app.visibleRecords.value.map(record=>['applications/'+record.id,record])));
  function markRead(id){
   if(isUnread(id))ws.readNotifications.push(id);
  }
  function markAll(){
   items.value.forEach(item=>markRead(item.id));
   allButton.value.focus();
  }
  function open(item){
   markRead(item.id);
   emit('close');
   app.go(item.target);
  }
  function filter(unread){
   unreadOnly.value=unread;
   if(list.value)list.value.scrollTop=0;
  }
  // When a row disappears, keep keyboard focus near the user's place.
  async function focusRow(index,selector){
   await nextTick();
   const buttons=list.value?.querySelectorAll(selector);
   (buttons?.[Math.min(index,buttons.length-1)]||allButton.value)?.focus();
  }
  function toggleRead(item,index){
   if(isUnread(item.id)){
    markRead(item.id);
    if(unreadOnly.value)focusRow(index,'.notice-read');
   }else ws.readNotifications.splice(ws.readNotifications.indexOf(item.id),1);
  }
  function dismiss(item,index){
   dismissed.value=item.id;
   ws.dismissedNotifications.push(item.id);
   focusRow(index,'.notice-dismiss');
  }
  function undo(){
   const id=dismissed.value,index=ws.dismissedNotifications.indexOf(id);
   if(index!==-1)ws.dismissedNotifications.splice(index,1);
   dismissed.value=null;
   const row=visible.value.findIndex(item=>item.id===id);
   focusRow(row,'.notice-open');
  }
  return {items,visible,records,chamber:app.chamber,unreadCount:app.unreadCount,unreadOnly,
   list,allButton,dismissed,isUnread,open,filter,markAll,toggleRead,dismiss,undo};
 },
 template:`
 <Modal class="notice-panel" title="Notifications" @close="$emit('close')">
   <div class="notice-tools">
     <div class="notice-filters" role="group" aria-label="Filter notifications">
       <button ref="allButton" type="button" :aria-pressed="!unreadOnly" @click="filter(false)">All <span>{{items.length}}</span></button>
       <button type="button" :aria-pressed="unreadOnly" @click="filter(true)">Unread <span>{{unreadCount}}</span></button>
     </div>
     <button type="button" class="notice-all" :disabled="!unreadCount" @click="markAll"><Icon name="check"/>Mark all as read</button>
   </div>
   <ul v-if="visible.length" class="notice-list" ref="list" aria-label="Notifications">
     <li v-for="(item,index) in visible" :key="item.id" :class="{'is-unread':isUnread(item.id)}">
       <button type="button" class="notice-open" @click="open(item)">
         <span class="notice-copy">
           <span v-if="isUnread(item.id)" class="visually-hidden">Unread</span>
           <template v-if="records.has(item.target)">
             <span class="notice-title" v-if="chamber" translate="no">{{records.get(item.target).exporter}}</span>
             <span class="notice-title" v-else>{{records.get(item.target).document}}</span>
             <span class="notice-detail" translate="no">{{item.detail}}</span>
           </template>
           <span v-else class="notice-title" translate="no">{{item.detail}}</span>
         </span>
         <StatusLabel v-if="records.has(item.target)" :status="item.title==='Application submitted'?'Submitted':item.title"/>
         <span v-else class="notice-event"><Icon :name="item.target.startsWith('claims/')?'claims':'report-clock'"/><span>{{item.title}}</span></span>
       </button>
       <div class="notice-actions">
         <CopyValue v-if="records.has(item.target)" :value="item.detail"/>
         <button type="button" class="icon-button notice-read" :aria-label="isUnread(item.id)?'Mark as read':'Mark as unread'" :data-tip="isUnread(item.id)?'Mark as read':'Mark as unread'" :aria-describedby="'notice-ref-'+index" @click="toggleRead(item,index)">
           <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
             <path v-if="isUnread(item.id)" d="M2 8L10 2l8 6v8a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z M2 8l8 5 8-5"/>
             <path v-else d="M3 4h14a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z M2 5l8 6 8-6"/>
           </svg>
         </button>
         <button type="button" class="icon-button notice-dismiss" aria-label="Dismiss notification" data-tip="Dismiss" :aria-describedby="'notice-ref-'+index" @click="dismiss(item,index)"><Icon name="close"/></button>
         <span hidden translate="no" :id="'notice-ref-'+index">{{item.detail}}</span>
       </div>
     </li>
   </ul>
   <div v-else class="notice-empty" role="status"><Icon name="check"/><strong>{{unreadOnly?'No unread notifications':'No notifications.'}}</strong>
     <button v-if="unreadOnly&&items.length" class="text-button" type="button" @click="filter(false)">View all notifications</button>
   </div>
   <div class="notice-undo" v-if="dismissed"><span role="status">Notification dismissed</span><button type="button" class="text-button" @click="undo">Undo</button></div>
 </Modal>`
};
