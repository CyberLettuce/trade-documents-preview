import {ref,watch,nextTick} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {ws,useApp,saveWorkspace,audit} from './workspace.js?v=2026-11-24-dashboard-image-r1';

export const contactFields=[
  {key:'name',label:'Chamber name',required:true},
  {key:'contact',label:'Contact name'},
  {key:'email',label:'Email address',type:'email'},
  {key:'phone',label:'Telephone',type:'tel'},
  {key:'address',label:'Address',type:'textarea'},
  {key:'opening',label:'Opening hours',type:'textarea'},
  {key:'postage',label:'Postage information',type:'textarea'}
];

function contactSnapshot(){
  return Object.fromEntries(contactFields.map(({key})=>[key,ws.settings[key]??'']));
}

// A pop-out can be opened over Settings. Sync saved fields without dropping unrelated edits.
export function useContactDraft(){
  const app=useApp(),draft=ref(contactSnapshot()),message=ref('');
  watch(contactSnapshot,(saved,previous)=>{
    for(const key of Object.keys(saved)){
      if(draft.value[key]===previous[key])draft.value[key]=saved[key];
    }
  });
  function reset(){draft.value=contactSnapshot();message.value=''}
  function save(){
    if(!app.chamber.value)return false;
    const changes=Object.fromEntries(contactFields.map(({key})=>[key,draft.value[key].trim()]));
    if(!changes.name){message.value='Enter the Chamber name.';return false}
    if(!saveWorkspace({...ws,settings:{...ws.settings,...changes}})){
      message.value='This browser could not save changes. Export important records before closing.';
      return false;
    }
    Object.assign(ws.settings,changes);
    audit('Chamber details updated');
    reset();
    return true;
  }
  return {draft,message,save,reset};
}

const guides=[
  ['UK Certificate of Origin','Compare the countries in Box 3 with the origin declaration and manufacturers on the reverse. Check the evidence, certificate number, issue date and stamp date.'],
  ['Arab Certificate of Origin','Check the destination and exporter details against the evidence. The certificate number takes one or two letters followed by six to nine digits.'],
  ['EUR1','Check the origin and goods against the evidence, then compare the dates in Boxes 11 and 12. Enter one letter followed by seven or eight digits for the certificate number.'],
  ['EUR-MED','Compare the cumulation declaration with the remarks on the certificate. Check the destination and the goods against the invoice.'],
  ['ATA Carnet','Check the holder, representative and intended use. Compare the itinerary with the security arrangement and review the quantities and values on the General List.'],
  ['Import certificate','Compare the importer, supplier and intended use with the application. Check the goods and quantities in the preview.'],
  ['Commercial invoice','Check the invoice reference, parties, currency and totals against the application. Check how many copies the exporter requested.'],
  ['Uploaded document','Open the original file and check each page. If a stamp was requested, check the page and stamp position before printing.']
];
const questions=[
  ['How do I assign an application to myself?','Open a pending application and select Assign to me under Processing. If another officer owns it, check with them before continuing.'],
  ['Why can’t I approve an application?','Look for highlighted fields on the Application tab. Check the certificate or carnet number and the Chamber signatory. If a second reviewer is required, select another active user.'],
  ['How do I print a document or a single carnet section?','In a pending application, use Print beside the document in Application pack. For a single carnet section, use the printer icon beside that section.'],
  ['How do I tell the exporter what needs changing?','Select Reject and enter a reason that identifies the field or document and the correction needed. The exporter can see the reason in the application history.'],
  ['Where are changes saved?','This preview saves changes in this browser for the selected country. Open the Exporter portal here to check what exporters see.']
];
const links=[
  ['Chamber Content','announcement','setup/content'],
  ['Users & Signatures','account','setup/staff'],
  ['Workflow Steps','setup','setup/workflows']
];

export const ChamberDesk={
  props:['initial'],emits:['close'],
  setup(props,{emit}){
    const app=useApp(),tab=ref(props.initial||'contact'),editing=ref(''),saved=ref(false);
    const form=ref(null),panel=ref(null),{draft,message,save,reset}=useContactDraft();
    async function edit(key){
      reset();saved.value=false;editing.value=key;
      await nextTick();
      form.value?.querySelector('[data-field="'+key+'"] input,[data-field="'+key+'"] textarea')?.focus();
    }
    function finish(commit){
      if(commit&&!save())return;
      const key=editing.value;
      saved.value=commit;editing.value='';
      nextTick(()=>panel.value?.querySelector('[data-edit="'+key+'"]')?.focus());
    }
    function close(){if(editing.value)finish(false);else emit('close')}
    function open(path){emit('close');app.go(path)}
    return {ws,tab,guides,questions,links,editing,edit,close,open,finish,form,panel,draft,message,saved,contactFields};
  },
  template:String.raw`<Modal wide :title="editing?'Edit contact details':'Your Chamber'" @close="close">
    <form v-if="editing" ref="form" class="desk-form" @submit.prevent="finish(true)">
      <div class="desk-fields">
        <Field v-for="field in contactFields" :key="field.key" :data-field="field.key" :field="field" v-model="draft[field.key]"/>
      </div>
      <p v-if="message" role="alert" class="error">{{message}}</p>
      <div class="desk-actions">
        <button type="button" @click="finish(false)">Cancel</button>
        <button type="submit" class="primary">Save changes</button>
      </div>
    </form>
    <div v-else ref="panel" class="chamber-help chamber-desk">
      <div class="help-tabs" role="group" aria-label="Your Chamber">
        <button type="button" v-for="[id,label,brief] in [['contact','Contact details','Contact'],['guides','Processing guides','Guides'],['support','Help & support','Support']]" :key="id" :aria-pressed="tab===id" @click="tab=id;saved=false">
          <span class="full-caption">{{label}}</span><span class="brief-caption">{{brief}}</span>
        </button>
      </div>
      <template v-if="tab==='contact'">
        <p class="desk-confirm" role="status" v-if="saved"><Icon name="check"/>Chamber details saved.</p>
        <div class="desk-details">
          <section>
            <div class="desk-heading">
              <h3 translate="no">{{ws.settings.name}}</h3>
              <button type="button" data-edit="name" class="icon-button" aria-label="Edit contact details" data-tip="Edit contact details" @click="edit('name')"><Icon name="review"/></button>
            </div>
            <p v-if="ws.settings.contact" translate="no">{{ws.settings.contact}}</p>
            <div class="desk-contact">
              <a v-if="ws.settings.email" :href="'mailto:'+ws.settings.email" translate="no">{{ws.settings.email}}</a>
              <a v-if="ws.settings.phone" :href="'tel:'+ws.settings.phone.replace(/\s/g,'')" translate="no">{{ws.settings.phone}}</a>
            </div>
            <p v-if="ws.settings.address" class="pre-line" translate="no">{{ws.settings.address}}</p>
          </section>
          <div>
            <section v-for="[key,title,label] in [['opening','Opening hours','Edit opening hours'],['postage','Postage information','Edit postage information']]" :key="key">
              <div class="desk-heading">
                <h3>{{title}}</h3>
                <button type="button" :data-edit="key" class="icon-button" :aria-label="label" :data-tip="label" @click="edit(key)"><Icon name="review"/></button>
              </div>
              <p v-if="ws.settings[key]" class="pre-line" translate="no">{{ws.settings[key]}}</p>
              <p class="muted" v-else>Not provided</p>
            </section>
          </div>
        </div>
        <div class="desk-links">
          <button type="button" v-for="[label,icon,path] in links" :key="path" @click="open(path)">
            <Icon :name="icon"/><span>{{label}}</span><Icon name="next"/>
          </button>
        </div>
      </template>
      <div v-else :key="tab" class="desk-answers">
        <SupportButton v-if="tab==='support'"/>
        <details v-for="[title,answer] in (tab==='guides'?guides:questions)" :key="title" name="chamber-topics">
          <summary>{{title}}</summary>
          <p>{{answer}}</p>
        </details>
      </div>
    </div>
  </Modal>`
};
