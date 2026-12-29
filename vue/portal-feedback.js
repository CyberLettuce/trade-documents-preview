import {ref,computed,inject,defineAsyncComponent} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {esc,incident,formattedEmail,emailDocument,emailResponsive,emailDark,supportMessage} from './support-email.js';
import {t} from './feedback-text.js';

const issue=ref(null);
export function contact(context, kind='help', report=incident(kind)){
  issue.value={context,report,kind};
}
export const SupportButton={
  props:{kind:{type:String,default:'help'}},
  setup(){return {app:inject('app'),t}},
  template:`<button type="button" class="td-support" translate="no" @click="app.support(kind)"><span aria-hidden="true">✉</span> {{t('help')}}</button>`
};

// Keep the email's inline table styles independent of the portal's table rules.
function renderLetter(el,{value}){
  const root=el.shadowRoot||el.attachShadow({mode:'open'});
  root.innerHTML='<style>'+emailResponsive+(document.documentElement.dataset.theme==='dark'?emailDark:'')+'</style>'+formattedEmail(value);
}
export const SupportPanel={
  directives:{letter:{mounted:renderLetter,updated:renderLetter}},
  setup(){
    const note=ref(''),preview=ref(false),result=ref('');
    const mail=computed(()=>issue.value&&supportMessage(issue.value.context,issue.value.report,note.value));
    function close(){issue.value=null;note.value='';preview.value=false;result.value=''}
    async function copy(){
      const m=mail.value;
      try{
        await navigator.clipboard.write([new ClipboardItem({
          'text/plain':new Blob([m.plain],{type:'text/plain'}),
          'text/html':new Blob(['<p><strong>Subject</strong> '+esc(m.subject)+'</p>'+formattedEmail(m)],{type:'text/html'})
        })]);
        result.value=t('copied');
      }catch{
        try{await navigator.clipboard.writeText(m.plain);result.value=t('plain')}
        catch{result.value=t('failed')}
      }
    }
    function download(html){
      const m=mail.value,a=document.createElement('a');
      a.href=URL.createObjectURL(new Blob([html?emailDocument(m):m.plain],{type:(html?'text/html':'text/plain')+';charset=utf-8'}));
      a.download=m.report.id+(html?'.html':'.txt');a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    }
    return {issue,mail,note,t,preview,close,copy,download,result};
  },
  template:`<Modal v-if="issue" :key="preview" :title="t(preview?'email':'help')" wide @close="close">
    <div class="td-support-panel" translate="no">
      <template v-if="!preview">
        <h3>{{t('tell')}}</h3>
        <p>{{t('intro')}}</p>
        <section class="td-report">
          <div class="td-report-heading"><strong>{{issue.kind==='help'?mail.workspace:t(issue.kind)}}</strong><small>{{mail.report.id}}</small></div>
          <small>{{issue.kind==='help'?'':mail.workspace+' · '}}{{issue.context.page}} · {{mail.report.at}}</small>
          <dl><div v-for="([label,value],i) in mail.account" :key="label"><dt>{{t(['reference','exporter','chamber'][i])}}</dt><dd>{{value}}</dd></div></dl>
          <div class="td-tech"><strong>{{t('tech')}}.</strong> {{t('techInfo')}}</div>
        </section>
        <label>{{t('note')}}<textarea v-model="note" rows="3" maxlength="500" aria-describedby="td-privacy"/></label>
        <small id="td-privacy">{{t('privacy')}}</small>
      </template>
      <template v-else>
        <dl class="td-envelope">
          <dt>{{t('to')}}</dt><dd>{{t('destination')}}</dd>
          <dt>{{t('reply')}}</dt><dd>{{mail.reply}}</dd>
          <dt>{{t('subject')}}</dt><dd><strong>{{mail.subject}}</strong></dd>
        </dl>
        <div v-letter="mail" class="td-mail-body" lang="en"></div>
      </template>
    </div>
    <template #footer>
      <div class="td-mail-actions" translate="no">
        <small role="status">{{result || (preview?t('tips'):t('unsent'))}}</small>
        <div>
          <template v-if="!preview"><button type="button" @click="close">{{t('cancel')}}</button>
            <button type="button" class="primary" @click="preview=true">{{t('preview')}}</button>
          </template>
          <template v-else>
            <button type="button" @click="preview=false;result=''">{{t('amend')}}</button>
            <button type="button" @click="download(false)">{{t('text')}}</button>
            <button type="button" @click="download(true)">{{t('html')}}</button>
            <button type="button" @click="copy">{{t('copy')}}</button>
            <a class="primary" :href="mail.mailto">{{t('open')}}</a>
          </template>
        </div>
      </div>
    </template>
  </Modal>`
};

export const PageProblem={
  props:{kind:{type:String,default:'service'}},
  setup(){return {app:inject('app'),t,reload:()=>location.reload()}},
  template:`<section class="card td-problem" translate="no" role="alert">
    <h2>{{t(kind)}}</h2><p>{{t(kind+'Help')}}</p>
    <div class="button-row">
      <button type="button" v-if="kind==='service'" class="primary" @click="reload">{{t('retry')}}</button>
      <button type="button" @click="app.go(kind==='access'?'applications':'dashboard')">{{t(kind==='access'?'back':'home')}}</button>
      <SupportButton :kind="kind"/>
    </div>
  </section>`
};
const Waiting={setup(){return {t}},template:`<div class="td-wait" role="status" translate="no">{{t('pageLoading')}}</div>`};
const QueueWaiting={
  setup(){return {ui:inject('app').ui,t}},
  template:`<section translate="no" class="td-loading-list">
    <label>{{t('search')}}<input v-model="ui.query" type="search" :placeholder="t('search')"/></label>
    <div class="td-wait" role="status">{{t('loading')}}</div>
    <div class="card" aria-hidden="true"><div class="td-skeleton" v-for="i in 6"><span v-for="j in 5"/></div></div>
  </section>`
};
export function loadPage(loader,queue=false){
  return defineAsyncComponent({loader,delay:150,timeout:30000,
    loadingComponent:queue?QueueWaiting:Waiting,errorComponent:PageProblem});
}
