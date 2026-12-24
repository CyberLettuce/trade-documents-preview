import {siteKey} from './edition.js';
import {ref,watch,onMounted,onUnmounted} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {optionsStorage,optionsStorageKey,readOptionsOpen,writeOptionsOpen} from '../assets/list-options-model.js?v=2026-11-20-acceptance-r1';
let nextId=0;
export const ListOptions={
 emits:['export-csv'],
 props:{hasOptions:{type:Boolean,default:true},page:{type:String,default:'list'},active:{type:[Boolean,Number],default:false},result:{type:String,default:''}},
 setup(props){
  const key=()=>siteKey(optionsStorageKey(location.hash.startsWith('#/chamber')?'vue-chamber':'vue-exporter',props.page));
  const open=ref(readOptionsOpen(optionsStorage(),key())),button=ref(null),id='list-options-'+(++nextId);
  const searchBox=ref(null),compact=ref(false);
  let observer;
  onMounted(()=>{
   if(typeof ResizeObserver==='undefined')return;
   observer=new ResizeObserver(([entry])=>{compact.value=entry.contentRect.width<335});
   observer.observe(searchBox.value);
  });
  onUnmounted(()=>observer?.disconnect());
  watch(()=>props.page,()=>open.value=readOptionsOpen(optionsStorage(),key()));
  function toggle(value=!open.value){open.value=value;writeOptionsOpen(optionsStorage(),key(),value)}
  function escape(event){if(event.key==='Escape'&&open.value&&!event.target.closest('[role="dialog"],dialog,[role="menu"]')){event.stopPropagation();closePanel()}}
  function closePanel(){toggle(false);button.value?.focus()}
  return{open,button,searchBox,compact,id,toggle,escape,closePanel};
 },
 template:String.raw`<section class="list-options" @keydown="escape"><div class="list-options-bar"><slot name="leading"/><div ref="searchBox" class="list-options-search"><slot name="search" :compact="compact"/></div><slot name="summary"/>
  <div class="list-options-tools">
   <button v-if="hasOptions" ref="button" type="button" class="list-options-toggle" :aria-expanded="open" :aria-controls="id" @click="toggle()"><Icon name="filter"/>Options<Icon name="chevron" :style="{transform:open?'rotate(180deg)':undefined}"/></button>
   <button type="button" class="list-options-export" @click="$emit('export-csv')"><Icon name="download"/>Export CSV</button>
  </div>
  <span v-if="active" class="list-options-active">Filters active</span><span v-if="result" class="list-options-count" role="status">{{result}}</span><div v-if="$slots.actions" class="list-options-actions"><slot name="actions"/></div></div><div v-if="hasOptions" :id="id" :hidden="!open" class="list-options-panel"><div class="list-options-content"><slot name="quick" :close="closePanel"/><slot/></div></div></section>`
};
