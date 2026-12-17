import {visibleContent} from './interface-model.js?v=2026-12-15-portal3';
import {Feedback} from './profile.js?v=2026-11-24-dashboard-image-r1';
import {inChamber} from './workspace-tools.js?v=2026-11-24-dashboard-image-r1';
import {ref,computed,watch,defineAsyncComponent} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {ws,useApp,activeAccount,admin,safeLink,formatDate,audit} from './workspace.js?v=2026-11-24-dashboard-image-r1';
import {STORED_TYPES,SETUP_TYPES,documentTypes} from './workspace-model.js?v=2026-11-20-acceptance-r1';
const RecordManager=defineAsyncComponent(()=>import('./records.js?v=2026-12-15-portal3').then(module=>module.RecordManager));
const ReportsPage=defineAsyncComponent(()=>import('./reports.js?v=2026-12-15-portal3').then(module=>module.ReportsPage));
const SettingsPage=defineAsyncComponent(()=>import('./settings.js?v=2026-12-15-portal3').then(module=>module.SettingsPage));
const ContentManager=defineAsyncComponent(()=>import('./settings.js?v=2026-12-15-portal3').then(module=>module.ContentManager));
const ExportersPage=defineAsyncComponent(()=>import('./accounts-claims.js?v=2026-12-15-portal3').then(module=>module.ExportersPage));
const ClaimsPage=defineAsyncComponent(()=>import('./accounts-claims.js?v=2026-12-15-portal3').then(module=>module.ClaimsPage));
const DocumentGuide=defineAsyncComponent(()=>import('./editor.js?v=2026-12-15-portal3').then(module=>module.DocumentGuide));
export const ChamberContent={props:['compact','hideImageId'],setup(props){const app=useApp(),reading=ref(null),blocks=computed(()=>visibleContent(ws.content.published,app.ui.language).filter(block=>block.id!==props.hideImageId));return{blocks,reading,safeLink}},template:String.raw`<section class="card chamber-content"><div class="card-heading"><h2>From your chamber</h2></div><div class="content-grid" :class="{compact}"><article v-for="block in blocks" :key="block.id" :class="'chamber-block '+block.type"><img v-if="block.image" :src="block.image" :alt="block.alt||block.title" class="content-image"><small v-if="['announcement','notice'].includes(block.type)">{{block.type==='notice'?'Important notice':'Chamber update'}}</small><h3 translate="no">{{block.title}}</h3><p translate="no">{{compact?block.body.slice(0,140):block.body}}</p><button v-if="block.body.length>140&&compact" class="text-button" @click="reading=block">Read announcement <Icon name="next"/></button><a v-if="block.type==='link'&&safeLink(block.url)" :href="safeLink(block.url)" target="_blank" rel="noopener">{{block.linkLabel||'Open link'}} ↗</a></article></div><p v-if="!blocks.length">Your chamber has not published any current updates.</p></section><Modal v-if="reading" :title="reading.title" @close="reading=null"><p class="pre-line" translate="no">{{reading.body}}</p></Modal>`};
export const ChamberHelp={
  props:['initial'],emits:['close'],components:{ChamberContent,DocumentGuide,Feedback},
  setup(props){
    const tab=ref(props.initial),guide=ref('');
    return {ws,tab,guide,documentTypes};
  },
  template:String.raw`<Modal wide title="Your Chamber" @close="$emit('close')">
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
      <template v-else-if="tab==='guides'"><div class="guide-cards"><button v-for="doc in documentTypes" class="card guide-card" @click="guide=doc"><Icon name="applications"/><strong>{{doc}}</strong><Icon name="next"/></button></div></template><section v-else class="card"><h2>Help & support</h2><details open><summary>How do I submit an application?</summary><p>Choose New application, select the destination and documents, then complete the details. Use What's missing? and Live Preview before continuing to checkout.</p></details><details><summary>Can I upload a PDF?</summary><p>Upload it in Supporting Evidence. The original PDF is saved in this browser and can be viewed in the Application document pack.</p></details><details><summary>How do I archive an application?</summary><p>Use the Archive action in the application row, right-click menu or document pack. Applications of every status can be archived and restored.</p></details><details><summary>Where are changes saved?</summary><p>Changes are retained in this browser. This comparison has no shared server database or sign-in service.</p></details><details><summary>How do I contact my chamber?</summary><p><a :href="'mailto:'+ws.settings.email" translate="no">{{ws.settings.email}}</a> · <a :href="'tel:'+ws.settings.phone" translate="no">{{ws.settings.phone}}</a></p></details></section><Feedback v-if="tab==='support'"/><Modal v-if="guide" title="Document guide" wide @close="guide=''"><DocumentGuide :document="guide"/></Modal>
    </div>
  </Modal>`};
export const WorkspacePages={components:{RecordManager,ReportsPage,SettingsPage,ContentManager,ExportersPage,ClaimsPage},setup(){const app=useApp(),stored=ref('buyers'),sections={content:'Chamber Content',exporters:'Exporters',...SETUP_TYPES};
const setup=computed({
  get(){const key=app.route.value.split('/')[3];return Object.hasOwn(sections,key)?key:'content'},
  set(key){app.go('setup/'+key)}
});const types=computed(()=>Object.entries(STORED_TYPES).filter(([key])=>key!=='clients'||(app.clientsEnabled&&activeAccount.value.agent)));watch(app.route,()=>{const part=app.route.value.split('/')[3];if(types.value.some(([id])=>id===part))stored.value=part;else if(part==='clients'){stored.value='buyers';history.replaceState(null,'','#/exporter/stored/buyers')}},{immediate:true});watch(types,choices=>{if(!choices.some(([id])=>id===stored.value))stored.value='buyers'});return{app,ws,stored,setup,sections,types,STORED_TYPES,SETUP_TYPES,activeAccount,admin}},template:String.raw`<template v-if="app.page.value==='stored'"><label class="section-picker">Stored Data<select v-model="stored"><option v-for="[id,name] in types" :value="id">{{name}}</option></select></label><div class="section-tabs"><button v-for="[id,name] in types" :aria-pressed="stored===id" @click="stored=id">{{name}}</button></div><RecordManager :kind="stored" :title="STORED_TYPES[stored]" :rows="ws.saved[stored]" :accountId="stored==='clients'?activeAccount.id:undefined" :readonly="stored==='signatories'&&!admin"/></template><template v-else-if="app.page.value==='setup'"><label class="section-picker">Chamber setup<select v-model="setup"><option v-for="(name,id) in sections" :value="id">{{name}}</option></select></label><div class="section-tabs"><button v-for="(name,id) in sections" :aria-pressed="setup===id" @click="setup=id">{{name}}</button></div><ExportersPage v-if="setup==='exporters'"/><ContentManager v-else-if="setup==='content'"/><p v-if="setup==='staff'" class="muted">Add a signature to a user who signs documents. Other users can leave it blank.</p><RecordManager v-if="setup!=='exporters'&&setup!=='content'" :kind="setup" :title="SETUP_TYPES[setup]" :rows="ws[setup]"/></template><ReportsPage v-else-if="app.page.value==='reports'"/><SettingsPage v-else-if="app.page.value==='settings'"/><ClaimsPage v-else-if="app.page.value==='claims'"/>`};
export const Notifications={emits:['close'],setup(){const app=useApp(),items=app.notifications;function open(item){if(!ws.readNotifications.includes(item.id))ws.readNotifications.push(item.id);app.go(item.target)}return{ws,items,open,markAll:()=>items.value.forEach(i=>{if(!ws.readNotifications.includes(i.id))ws.readNotifications.push(i.id)})}},template:String.raw`<Modal title="Notifications" @close="$emit('close')"><button @click="markAll">Mark all as read</button><ul class="notifications-list"><li v-for="item in items" :class="{unread:!ws.readNotifications.includes(item.id)}"><button class="text-button" @click="open(item);$emit('close')"><strong>{{item.title}}</strong><span translate="no">{{item.detail}}</span></button><button class="icon-button" aria-label="Dismiss notification" data-tip="Dismiss" @click="ws.dismissedNotifications.push(item.id)"><Icon name="close"/></button></li></ul><EmptyState v-if="!items.length" message="No notifications."/></Modal>`};
