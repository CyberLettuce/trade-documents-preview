import {portal} from './edition.js';
import {ref, nextTick, onMounted, onUnmounted, watch} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {useApp} from './workspace.js?v=2026-11-24-dashboard-image-r1';
import {WorkspaceMenu} from './quick-access.js?v=workspace-menu';

export const TopNavigation = {
  props: {items: Array},
  emits: ['account'],
  components: {WorkspaceMenu},
  setup(){
    const app = useApp(), header = ref(null), menu = ref(null), expanded = ref(false);
    const phone = matchMedia('(max-width: 760px)');
    const root = document.documentElement;
    let observer, hideTimer, touchPress=false;
    const servicesOpen=ref(false),home=ref(null),switcher=ref(null);
    const services=[
      {label:'Customs Declarations',href:null},
      {label:'Shipping Documents',href:null}
    ];
    function hideServices(restore=false){
      clearTimeout(hideTimer);
      if(restore&&servicesOpen.value)home.value?.focus();
      servicesOpen.value=false;
    }
    function showServices(){
      clearTimeout(hideTimer);
      close();
      header.value.querySelector('details[open]')?.removeAttribute('open');
      servicesOpen.value=true;
    }
    function hover(event){
      if(event.pointerType==='mouse'){touchPress=false;showServices()}
    }
    function leave(event){
      if(event.pointerType==='mouse')hideTimer=setTimeout(()=>{
        if(!switcher.value?.querySelector(':focus-visible'))hideServices();
      },150);
    }
    function homeClick(event){
      if((touchPress||event.pointerType==='touch')&&event.detail>0){
        event.preventDefault();
        if(servicesOpen.value)hideServices();else showServices();
      }else{
        follow(event,'dashboard');
      }
      touchPress=false;
    }
    function homeFocus(event){
      if(!touchPress&&event.target.matches(':focus-visible'))showServices();
    }
    function close(restore = false){
      if (!expanded.value) return;
      expanded.value = false;
      if(restore) menu.value?.focus();
    }
    function toggle(){
      if(expanded.value) return close(true);
      header.value.querySelector('details[open]')?.removeAttribute('open');
      expanded.value = true;
      nextTick(() => header.value.querySelector('nav a[aria-current]')?.focus());
    }
    function dismiss(event){
      if(!switcher.value?.contains(event.target)){touchPress=false;hideServices()}
      if(!event.target.closest?.('#portal-links,.navigation-trigger')) close();
    }
    function dismissHover(event){
      if(event.key==='Escape'&&servicesOpen.value)hideServices();
    }
    function onResize(){
      if(!phone.matches) close();
      root.style.setProperty('--portal-header', header.value.offsetHeight + 'px');
    }
    function follow(event,id){
      if(event.metaKey || event.altKey || event.ctrlKey || event.shiftKey || event.button>0) return;
      event.preventDefault();
      close();
      hideServices();
      app.go(id,{fromMenu:true});
      if(phone.matches) nextTick(app.focusMain);
    }
    watch(()=>app.route.value,()=>{close();hideServices()});
    onMounted(()=>{
      delete root.dataset.sidebarCollapsed;
      observer = new ResizeObserver(onResize);
      observer.observe(header.value);
      onResize();
      document.addEventListener('pointerdown',dismiss);
      document.addEventListener('focusin',dismiss);
      document.addEventListener('keydown',dismissHover);
    });
    onUnmounted(()=>{
      clearTimeout(hideTimer);
      observer?.disconnect();
      root.style.removeProperty('--portal-header');
      document.removeEventListener('pointerdown',dismiss);
      document.removeEventListener('focusin',dismiss);
      document.removeEventListener('keydown',dismissHover);
    });
    return {app,portal,header,menu,expanded,close,toggle,follow,services,servicesOpen,home,switcher,hover,leave,homeFocus,homeClick,showServices,hideServices,press:event=>{touchPress=event.pointerType==='touch'}};
  },
  template: `
    <header class="portal-top" ref="header" @keydown.esc="close(true)">
      <button type="button" ref="menu" class="navigation-trigger" aria-controls="portal-links" :aria-expanded="expanded" :aria-label="expanded?'Close navigation':'Open navigation'" @click="toggle"><Icon :name="expanded?'close':'menu'"/></button>
      <div ref="switcher" class="platform-switch" @pointerenter="hover" @pointerleave="leave" @keydown.esc.stop.prevent="hideServices(true)">
      <a ref="home" class="brand portal-home" :href="'#/'+app.ui.workspace+'/dashboard'" @pointerdown="press" @focus="homeFocus" @keydown.down.prevent="showServices" @click="homeClick" aria-controls="platform-list" :aria-expanded="servicesOpen" aria-label="Trade Documents dashboard">
        <Icon name="applications"/><span><b translate="no">Trade Documents</b><small><span>{{app.chamber.value?'Chamber':'Exporter'}}</span><span class="portal-country"> · <span>{{portal.name}}</span></span></small></span>
      </a>
      <div v-show="servicesOpen" id="platform-list" class="platform-list" role="group" aria-label="Platforms">
        <a class="platform-active" :href="'#/'+app.ui.workspace+'/dashboard'" @click="follow($event,'dashboard')">
          <span translate="no">Trade Documents</span><Icon name="check"/>
        </a>
        <template v-for="service in services" :key="service.label">
          <a v-if="service.href" :href="service.href" target="_blank" rel="noopener noreferrer" @click="hideServices()">{{service.label}}</a>
          <button v-else type="button" disabled>{{service.label}}</button>
        </template>
        <small v-if="services.some(service=>!service.href)">Links to other platforms are not connected in this preview.</small>
      </div>
      </div>
      <nav aria-label="Main navigation" id="portal-links" :class="{expanded}">
        <a v-for="[id,label,icon] in items" :key="id" :href="'#/'+app.ui.workspace+'/'+id"
           :aria-current="app.page.value===id?'page':undefined" @click="follow($event,id)">
          <Icon :name="icon||id"/><span>{{id==='setup'?'Chamber Setup':label}}</span>
          <span class="count" v-if="id==='applications'&&app.chamber.value">{{app.count('Pending')}}</span>
          <span class="count" v-if="id==='claims'&&app.openClaims.value">{{app.openClaims.value}}</span>
        </a>
      </nav>
      <div class="portal-tools">
        <button type="button" class="chamber-button live-chat-button" aria-label="Live Chat" data-tip="Live Chat" aria-haspopup="dialog" @click="close();app.chatOpen.value=true">
          <Icon name="chat"/><span>Live Chat</span>
        </button>
        <span class="portal-tools-divider" aria-hidden="true"></span>
        <button type="button" class="chamber-button" aria-label="Your Chamber" data-tip="Your Chamber" aria-haspopup="dialog" @click="close();app.go('help')">
          <Icon name="exporters"/><span>Your Chamber</span>
        </button>
        <span class="portal-tools-divider" aria-hidden="true"></span>
        <button type="button" class="portal-notifications" aria-label="Notifications" data-tip="Notifications" aria-haspopup="dialog"
                :aria-describedby="app.unreadCount.value?'portal-unread-count':undefined" @click="close();app.notificationsOpen.value=true">
          <Icon name="bell"/>
          <span v-if="app.unreadCount.value" id="portal-unread-count">
            <span class="visually-hidden">Unread</span>
            <span class="visually-hidden">{{app.unreadCount.value}}</span>
            <span aria-hidden="true" class="unread-badge">{{app.unreadCount.value>99?'99+':app.unreadCount.value}}</span>
          </span>
        </button>
        <WorkspaceMenu @account="$emit('account')"/>
      </div>
    </header>`
};
