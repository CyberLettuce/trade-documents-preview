import {portal} from './edition.js';
import {ref, nextTick, onMounted, onUnmounted, watch} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {useApp} from './workspace.js?v=2026-11-24-dashboard-image-r1';
import {QuickAccess} from './quick-access.js?v=top-navigation';

export const TopNavigation = {
  props: {items: Array},
  emits: ['account'],
  components: {QuickAccess},
  setup(){
    const app = useApp(), header = ref(null), menu = ref(null), expanded = ref(false);
    const phone = matchMedia('(max-width: 760px)');
    const root = document.documentElement;
    let observer;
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
      if(!event.target.closest?.('#portal-links,.navigation-trigger')) close();
    }
    function onResize(){
      if(!phone.matches) close();
      root.style.setProperty('--portal-header', header.value.offsetHeight + 'px');
    }
    function follow(event,id){
      if(event.metaKey || event.altKey || event.ctrlKey || event.shiftKey || event.button>0) return;
      event.preventDefault();
      close();
      app.go(id);
      if(phone.matches) nextTick(app.focusMain);
    }
    watch(()=>app.route.value,()=>close());
    onMounted(()=>{
      delete root.dataset.sidebarCollapsed;
      observer = new ResizeObserver(onResize);
      observer.observe(header.value);
      onResize();
      document.addEventListener('pointerdown',dismiss);
      document.addEventListener('focusin',dismiss);
    });
    onUnmounted(()=>{
      observer?.disconnect();
      root.style.removeProperty('--portal-header');
      document.removeEventListener('pointerdown',dismiss);
      document.removeEventListener('focusin',dismiss);
    });
    return {app,portal,header,menu,expanded,close,toggle,follow};
  },
  template: `
    <header class="portal-top" ref="header" @keydown.esc="close(true)">
      <button type="button" ref="menu" class="navigation-trigger" aria-controls="portal-links" :aria-expanded="expanded" :aria-label="expanded?'Close navigation':'Open navigation'" @click="toggle"><Icon :name="expanded?'close':'menu'"/></button>
      <a class="brand portal-home" :href="'#/'+app.ui.workspace+'/dashboard'" @click="follow($event,'dashboard')" aria-label="Trade Documents dashboard">
        <Icon name="applications"/><span><b translate="no">Trade Documents</b><small><span>{{app.chamber.value?'Chamber':'Exporter'}}</span><span class="portal-country" translate="no"> · {{portal.name}}</span></small></span>
      </a>
      <nav aria-label="Main navigation" id="portal-links" :class="{expanded}">
        <a v-for="[id,label,icon] in items" :key="id" :href="'#/'+app.ui.workspace+'/'+id"
           :aria-current="app.page.value===id?'page':undefined" @click="follow($event,id)">
          <Icon :name="icon||id"/><span>{{id==='setup'?'Chamber Setup':label}}</span>
          <span class="count" v-if="id==='applications'&&app.chamber.value">{{app.count('Pending')}}</span>
          <span class="count" v-if="id==='claims'&&app.openClaims.value">{{app.openClaims.value}}</span>
        </a>
      </nav>
      <div class="portal-tools">
        <button type="button" class="chamber-button" aria-label="Your chamber" data-tip="Your chamber" aria-haspopup="dialog" @click="close();app.go('help')">
          <Icon name="exporters"/><span>Your chamber</span>
        </button>
        <QuickAccess @account="$emit('account')"/>
      </div>
    </header>`
};