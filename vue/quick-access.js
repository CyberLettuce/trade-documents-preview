import {WorkspaceLinks} from './workspace-actions.js';
import {siteLanguage,siteKey,siteLink,portal,portals} from './edition.js';
import {ref,computed,onMounted,onUnmounted,watch} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {useApp,ws,activeUser,admin} from './workspace.js?v=2026-11-24-dashboard-image-r1';
import {shortcutCatalog,shortcutDefaults,shortcutKey,readShortcuts,saveShortcuts} from './assets/quick-access-model1.js?v=2026-11-20-acceptance-r1';
const shortcutLimit=6;
const iconMap={building:'exporters',chat:'chat',search:'search',moon:'theme',bell:'bell','question-circle':'support',globe2:'language',gear:'settings',people:'account',grid:'layout','house-door':'dashboard','file-earmark-text':'applications',inbox:'pending','hourglass-split':'progress','check-circle':'approved','exclamation-triangle':'warning','shield':'claims','bar-chart-line':'reports',pencil:'review',send:'applications',database:'stored',book:'book','plus-lg':'new',pen:'signature','person-plus':'user-plus'};
export const QuickAccess={components:{WorkspaceLinks},emits:['account'],setup(){const app=useApp(),editing=ref(false),overflow=ref(null),draft=ref([]),error=ref(''),revision=ref(0),workspace=computed(()=>app.ui.workspace),key=computed(()=>shortcutKey(siteKey('vue'),workspace.value,app.chamber.value?[ws.activeChamber||'demo',ws.officer]:[ws.activeAccount,activeUser.value.id])),catalog=computed(()=>shortcutCatalog(workspace.value,admin.value)
 .filter(item=>!['layout','help','guides'].includes(item.id)&&(item.id!=='language'||siteLanguage!=='en'))
 .map(item=>item.id==='language'?{...item,label:'Portal'}:item)),selected=computed(()=>{revision.value;return permitted(readShortcuts(localStorage,key.value,workspace.value,admin.value))});
 function permitted(ids){return ids.filter(id=>catalog.value.some(item=>item.id===id)).slice(0,shortcutLimit)}
 const items=computed(()=>selected.value.map(id=>catalog.value.find(x=>x.id===id)).filter(Boolean));
 function open(){draft.value=[...selected.value];error.value='';editing.value=true}function save(){try{saveShortcuts(localStorage,key.value,permitted(draft.value),workspace.value,admin.value);revision.value++;editing.value=false;app.notify('Quick access updated.')}catch{error.value='Your choices could not be saved. Please try again.'}}
 const changed=()=>revision.value++;
 const outside=event=>{if(overflow.value&&!overflow.value.contains(event.target))overflow.value.open=false};
 onMounted(()=>{document.addEventListener('pointerdown',outside);window.addEventListener('storage',changed)});
 onUnmounted(()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('storage',changed)});
 watch(key,()=>editing.value=false);
 function label(item){return item.id==='theme'?(app.ui.theme==='dark'?'Light mode':'Dark mode'):item.label}
 function run(id){app.mobileNav.value=false;switch(id){case 'switch':app.chamberSwitch.value=true;return;case 'chat':app.chatOpen.value=true;return;case 'search':app.showDialog('search');return;case 'theme':app.ui.theme=app.ui.theme==='dark'?'light':'dark';return;case 'notifications':app.notificationsOpen.value=true;return;case 'new-application':app.showDialog('new');return;case 'new-signatory':case 'new-user':if(!admin.value)return;app.ui.quickCreate={kind:id==='new-user'?'users':'signatories',nonce:Date.now()};app.go('settings/users');return;}
 const queues={pending:'Pending',progress:'In Progress',approved:'Approved',rejected:'Rejected',drafts:'Drafts',submitted:'Submitted'};if(queues[id])return app.openQueue(queues[id]);app.go(({exporters:'setup/exporters',users:'settings/users',performance:'reports/users'})[id]||id,{fromMenu:true});}
 const person=computed(()=>app.chamber.value?ws.officer:activeUser.value.name);
 const initials=computed(()=>person.value.split(' ').filter(Boolean).map(n=>n[0]).slice(0,2).join('').toUpperCase());
 const sitesOpen=ref(false);
 function closeLauncher(){sitesOpen.value=false;if(overflow.value){overflow.value.open=false;overflow.value.querySelector('summary')?.focus()}}
 function leaveLauncher(event){if(event.relatedTarget&&!overflow.value?.contains(event.relatedTarget))overflow.value.open=false}
 return{shortcutLimit,person,initials,sitesOpen,siteLink,currentSite:portal,portals,closeLauncher,leaveLauncher,app,workspace,editing,overflow,draft,error,catalog,items,iconMap,open,save,label,run,defaults:()=>draft.value=permitted(shortcutDefaults(workspace.value,admin.value))};
},template:String.raw`<div class="portal-shortcuts">
  <details ref="overflow" class="portal-launcher" @toggle="!$event.target.open&&(sitesOpen=false)" @keydown.esc.stop.prevent="closeLauncher" @focusout="leaveLauncher">
    <summary class="portal-account" aria-label="My Workspace">
      <span class="avatar" translate="no">{{initials}}</span><span class="account-title">My Workspace</span>
      <span v-if="items.some(i=>i.id==='notifications')&&app.unreadCount.value" class="account-unread" aria-hidden="true"></span>
      <Icon name="chevron"/>
    </summary>
    <div class="portal-shortcut-list">
      <div class="portal-who">
        <strong translate="no">{{person}}</strong>
        <button type="button" @click="closeLauncher();$emit('account')">Workspace settings <Icon name="next"/></button>
      </div>
      <template v-if="items.some(i=>i.id==='language')"><button type="button" class="site-change" :aria-expanded="sitesOpen" aria-controls="language-sites" @click="sitesOpen=!sitesOpen">
        <img :src="'./assets/flag-'+currentSite.flag+'.svg'" alt=""><span>Portal</span><span class="site-name" translate="no">{{currentSite.name}}</span><Icon name="chevron"/>
      </button>
      <div id="language-sites" v-show="sitesOpen">
        <small>Each portal has its own records and settings.</small>
        <a v-for="site in portals" :key="site.id" :href="siteLink(site.id)" translate="no" :aria-current="site.id===currentSite.id?'true':undefined" @click="site.id===currentSite.id && ($event.preventDefault(),closeLauncher())"><img :src="'./assets/flag-'+site.flag+'.svg'" alt="">{{site.name}}<Icon v-if="site.id===currentSite.id" name="check"/></a>
      </div></template>
      <div class="shortcut-caption"><strong>Quick access</strong><button type="button" class="edit-tools" @click="closeLauncher();open()" aria-label="Edit Quick access"><Icon name="review"/>Edit</button></div>
      <div class="shortcut-grid">
        <button v-for="item in items.filter(i=>i.id!=='language')" :key="item.id" type="button" @click="closeLauncher();run(item.id)">
          <Icon :name="iconMap[item.icon]"/><span>{{label(item)}}</span>
          <span class="count" v-if="item.id==='notifications'&&app.unreadCount.value">{{app.unreadCount.value}}</span>
        </button>
      </div>
      <WorkspaceLinks @open="closeLauncher"/><button type="button" class="portal-sign-out" @click="closeLauncher();app.ui.signedOut=true">Sign out</button>
    </div>
  </details>
</div><Modal v-if="editing" title="Edit Quick access" @close="editing=false"><div class="quick-access-picker"><div class="shortcut-limit"><span id="shortcut-help">Choose up to six shortcuts. Clear a selection to make room for another.</span><strong role="status" aria-live="polite" aria-atomic="true">{{draft.length}} / {{shortcutLimit}}</strong></div><template v-for="group in ['Workspace','Pages','Create']"><fieldset v-if="catalog.some(item=>item.group===group)"><legend>{{group}}</legend><div class="quick-access-options"><label v-for="item in catalog.filter(item=>item.group===group)" :key="item.id"><input type="checkbox" v-model="draft" :value="item.id" aria-describedby="shortcut-help" :disabled="draft.length>=shortcutLimit&&!draft.includes(item.id)"/><Icon :name="iconMap[item.icon]"/><span>{{item.label}}</span></label></div></fieldset></template><p v-if="error" class="error" role="alert">{{error}}</p></div><template #footer><div class="quick-access-footer"><button @click="defaults">Restore defaults</button><button @click="editing=false">Cancel</button><button class="primary" @click="save">Save shortcuts</button></div></template></Modal>`};
