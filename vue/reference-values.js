import {computed,ref,onUnmounted} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {useApp} from './workspace.js?v=2026-11-24-dashboard-image-r1';
import {referenceLabel} from './model.js?v=2026-12-17-samples';
import {shortApplicationReference} from '../assets/review-site-layout.js?v=2026-11-23-site-review-r1';
import {translate} from './language.js?v=2026-12-17-outline';

export const CopyValue={
 props:{value:String,kind:{type:String,default:'application'}},
 setup(props){
  const app=useApp(),copied=ref(false);
  let timer;
  onUnmounted(()=>clearTimeout(timer));
  const value=computed(()=>String(props.value??'').trim());
  const label=computed(()=>translate(({application:'Copy application reference',personal:'Copy your reference',certificate:'Copy certificate number',carnet:'Copy carnet number'})[props.kind],app.ui.language));
  async function copy(){
   if(!value.value)return;
   try{
    await navigator.clipboard.writeText(value.value);
    copied.value=true;
    clearTimeout(timer);
    timer=setTimeout(()=>copied.value=false,1600);
    app.notify('Copied to clipboard.');
   }catch{app.notify('Clipboard unavailable. Select and copy the value manually.')}
  }
  return{label,value,copied,copy};
 },
 template:`<button v-if="value" type="button" class="icon-button number-copy" :class="{'is-copied':copied}"
    :aria-label="label+' '+value" :data-tip="label" translate="no" @click.stop="copy" @keydown.enter.stop @keydown.space.stop>
    <Icon :name="copied?'check':'copy'"/>
 </button>`
};

export const ReferenceValue={
 props:{record:{type:Object,required:true},onOpen:Function,compact:Boolean},
 setup(props){
  const label=computed(()=>referenceLabel(props.record));
  const short=computed(()=>props.compact&&shortApplicationReference(props.record.reference));
  return{label,short};
 },
 template:`<span class="reference-value">
   <button v-if="onOpen" type="button" class="reference" :class="{'application-reference-link':compact}"
    :title="label" :aria-label="label" :translate="record.reference||record.yourReference?'no':undefined" @click.stop="onOpen()">
     <bdi dir="ltr" class="reference-full" :class="{'has-short':short}">{{label}}</bdi><bdi v-if="short" dir="ltr" class="reference-short" aria-hidden="true">{{short}}</bdi>
   </button>
   <bdi v-else dir="ltr" :translate="record.reference||record.yourReference?'no':undefined">{{label}}</bdi>
   <CopyValue :value="record.reference||record.yourReference" :kind="record.reference?'application':'personal'"/>
 </span>`
};
