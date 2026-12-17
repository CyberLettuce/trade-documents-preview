import {computed,nextTick,ref} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {pendingExporterDetails} from './interface-model.js?v=2026-12-15-portal3';
import {ws,useApp,formatDate,saveWorkspace} from './workspace.js?v=2026-11-24-dashboard-image-r1';
import {inChamber} from './workspace-tools.js?v=2026-11-24-dashboard-image-r1';

export const ExporterNotes={
  props:{account:{type:Object,required:true}},
  setup(props) {
    const app=useApp();
    const field=ref(null), editButton=ref(null), error=ref('');
    // A null draft means read-only. An empty string is a deliberate edit.
    const draft=ref(null);
    const saved=computed(()=>props.account.notes??'');
    function edit() {
      draft.value=saved.value;
      nextTick(()=>field.value?.focus());
    }
    function finish() {
      draft.value=null;
      error.value='';
      nextTick(()=>editButton.value?.focus());
    }
    function save() {
      if (draft.value===null||!app.chamber.value) return;
      const account=props.account;
      if (!ws.accounts.includes(account)||!inChamber(account)) {
        error.value='Save the exporter account before adding notes.';
        return;
      }
      const previous=account.notes;
      account.notes=draft.value.trim();
      if (!saveWorkspace()) {
        account.notes=previous;
        error.value='The notes could not be saved. Try again.';
        return;
      }
      finish();
      app.notify('Internal notes saved.');
    }
    return {field,editButton,error,draft,saved,edit,finish,save};
  },
  template:String.raw`<section class="exporter-notes">
    <div class="exporter-notes-heading">
      <label for="exporter-internal-notes">Internal notes</label>
      <button v-if="draft===null" type="button" ref="editButton" class="text-button" @click="edit"><Icon name="review"/>Edit</button>
    </div>
    <textarea v-if="draft===null" id="exporter-internal-notes" readonly :value="saved" rows="3" dir="auto" placeholder="No internal notes yet." aria-describedby="exporter-notes-hint"></textarea>
    <textarea v-else id="exporter-internal-notes" ref="field" v-model="draft" dir="auto" rows="4" translate="no" aria-describedby="exporter-notes-hint"></textarea>
    <small id="exporter-notes-hint">Saved on this exporter account for Chamber staff in this browser.</small>
    <p v-if="error" class="error" role="alert">{{error}}</p>
    <div v-if="draft!==null" class="dialog-actions">
      <button type="button" @click="finish">Cancel</button>
      <button type="button" class="primary" :disabled="draft.trim()===saved" @click="save">Save notes</button>
    </div>
  </section>`
};

export const ExporterDetailsDialog={
  components:{ExporterNotes},
  props:{record:{type:Object,required:true}},
  emits:['close'],
  setup(props) {
    const details=computed(()=>pendingExporterDetails(props.record,ws));
    const facts=computed(()=>{
      const row=details.value.account;
      return [
        ['Company name',row?.name||props.record.exporter],
        ['Address',row?.address||props.record.exporterAddress],
        ['Email address',row?.email,row?.email?'mailto:'+row.email:''],
        ['Account reference',row?.reference||props.record.exporterAccount],
        ['Contact',row?.contact],
        ['Telephone',row?.phone,row?.phone?'tel:'+row.phone:''],
        ['Account status',row?.status],
        ['Formal undertaking renewal',row?.renewal?formatDate(row.renewal):''],
      ].filter(([,value])=>value);
    });
    return {details,facts,autoAcceptance:useApp().autoAcceptance};
  },
  template:String.raw`<Modal title="Exporter details" @close="$emit('close')">
    <dl class="pending-exporter-facts">
      <div v-for="[label,value,href] in facts" :key="label">
        <dt>{{label}}</dt>
        <dd translate="no"><a v-if="href" dir="ltr" :href="href">{{value}}</a><span v-else>{{value}}</span></dd>
      </div>
    </dl>
    <section v-if="details.account&&autoAcceptance" class="pending-exporter-acceptance">
      <h3>Auto Accept</h3>
      <template v-if="details.client">
        <p translate="no">{{details.client.name}}</p>
        <ul v-if="details.autoAccept.length"><li v-for="option in details.autoAccept" :key="option">{{option}}</li></ul>
        <p v-else>No options selected.</p>
      </template>
      <p v-else>No client linked to this application.</p>
    </section>
    <ExporterNotes v-if="details.account" :key="details.account.id" :account="details.account"/>
    <p v-else>No exporter account is linked to this application.</p>
  </Modal>`
};
