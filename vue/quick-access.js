import {WorkspaceLinks} from './workspace-actions.js';
import {siteLanguage,siteLink,portal,portals} from './edition.js';
import {ref,computed,onMounted,onUnmounted} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {useApp,ws,activeAccount,activeUser} from './workspace.js?v=2026-11-24-dashboard-image-r1';

export const WorkspaceMenu={
 components:{WorkspaceLinks},
 setup(){
 const app=useApp(),overflow=ref(null);
 const outside=event=>{if(overflow.value&&!overflow.value.contains(event.target))overflow.value.open=false};
 onMounted(()=>document.addEventListener('pointerdown',outside));
 onUnmounted(()=>document.removeEventListener('pointerdown',outside));
 const person=computed(()=>app.chamber.value?ws.officer:activeUser.value.name);
 const initials=computed(()=>person.value.split(' ').filter(Boolean).map(n=>n[0]).slice(0,2).join('').toUpperCase());
 const sitesOpen=ref(false);
 function closeLauncher(){sitesOpen.value=false;if(overflow.value){overflow.value.open=false;overflow.value.querySelector('summary')?.focus()}}
 function leaveLauncher(event){if(event.relatedTarget&&!overflow.value?.contains(event.relatedTarget))overflow.value.open=false}
 return {activeAccount,person,initials,unread:app.unreadCount,sitesOpen,siteLink,currentSite:portal,portals,showPortals:siteLanguage!=='en',closeLauncher,leaveLauncher,app,overflow};
 },
 template:`<details ref="overflow" class="portal-launcher" @toggle="!$event.target.open&&(sitesOpen=false)" @keydown.esc.stop.prevent="closeLauncher" @focusout="leaveLauncher">
    <summary class="portal-account" aria-label="My Workspace" :aria-describedby="unread?'portal-unread-count':undefined">
      <span class="workspace-avatar">
        <span class="avatar" translate="no">{{initials}}</span>
        <span v-if="unread" aria-hidden="true" class="unread-badge">{{unread>99?'99+':unread}}</span>
      </span>
      <span v-if="unread" id="portal-unread-count" class="visually-hidden"><span>Notifications</span> · <span>Unread</span> {{unread}}</span>
      <span class="account-title">My Workspace</span>
      <Icon name="chevron"/>
    </summary>
    <div class="portal-shortcut-list">
      <div class="portal-who">
        <div class="workspace-identity">
          <div class="workspace-name">
            <strong translate="no">{{person}}</strong>
            <button type="button" class="workspace-notifications" aria-label="Notifications" data-tip="Notifications" aria-haspopup="dialog"
                    :aria-describedby="unread?'portal-unread-count':undefined" @click="closeLauncher();app.notificationsOpen.value=true">
              <Icon name="bell"/>
            </button>
          </div>
          <small v-if="!app.chamber.value" translate="no">{{activeAccount.name}}</small>
        </div>
        <button type="button" @click="closeLauncher();app.go('settings')">Workspace settings <Icon name="next"/></button>
      </div>
      <template v-if="showPortals"><button type="button" class="site-change" :aria-expanded="sitesOpen" aria-controls="language-sites" @click="sitesOpen=!sitesOpen">
        <img :src="'./assets/flag-'+currentSite.flag+'.svg'" alt=""><span>Portal</span><span class="site-name" translate="no">{{currentSite.name}}</span><Icon name="chevron"/>
      </button>
      <div id="language-sites" v-show="sitesOpen">
        <small>Each portal has its own records and settings.</small>
        <a v-for="site in portals" :key="site.id" :href="siteLink(site.id)" translate="no" :aria-current="site.id===currentSite.id?'true':undefined" @click="site.id===currentSite.id && ($event.preventDefault(),closeLauncher())"><img :src="'./assets/flag-'+site.flag+'.svg'" alt="">{{site.name}}<Icon v-if="site.id===currentSite.id" name="check"/></a>
      </div></template>
      <button type="button" v-if="app.chamber.value" aria-haspopup="dialog" @click="closeLauncher();app.chamberSwitch.value=true">
        <Icon name="exporters"/><span>Switch chamber</span>
      </button>
      <WorkspaceLinks @open="closeLauncher"/>
      <button type="button" class="portal-sign-out" @click="closeLauncher();app.ui.signedOut=true">Sign out</button>
    </div>
  </details>`
};
