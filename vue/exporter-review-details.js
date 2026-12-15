import {computed,ref} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {pendingExporterDetails} from './interface-model.js?v=2026-12-15-exporter-details';
import {ws,useApp,formatDate,saveWorkspace} from './workspace.js?v=2026-11-24-dashboard-image-r1';

export function saveExporterNotes(account, value) {
  const previous=account.notes;
  account.notes=value.trim();
  if (saveWorkspace()) return true;
  account.notes=previous;
  return false;
}

export const ExporterDetailsDialog={
  props:{record:{type:Object,required:true}},
  emits:['close'],
  setup(props,{emit}) {
    const app=useApp();
    const details=computed(()=>pendingExporterDetails(props.record,ws));
    const notes=ref(details.value.account?.notes??'');
    const error=ref('');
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
    function save() {
      const {account}=details.value;
      if (!app.chamber.value||!account) return;
      if (!saveExporterNotes(account,notes.value)) {
        error.value='The notes could not be saved. Try again.';
        return;
      }
      app.notify('Internal notes saved.');
      emit('close');
    }
    return {details,notes,error,facts,save};
  },
  template:String.raw`<Modal title="Exporter details" @close="$emit('close')">
    <dl class="pending-exporter-facts">
      <div v-for="[label,value,href] in facts" :key="label">
        <dt>{{label}}</dt>
        <dd translate="no"><a v-if="href" :href="href">{{value}}</a><span v-else>{{value}}</span></dd>
      </div>
    </dl>
    <section v-if="details.account" class="pending-exporter-acceptance">
      <h3>Auto Accept</h3>
      <template v-if="details.client">
        <p translate="no">{{details.client.name}}</p>
        <ul v-if="details.autoAccept.length"><li v-for="option in details.autoAccept" :key="option">{{option}}</li></ul>
        <p v-else>No options selected.</p>
      </template>
      <p v-else>No client linked to this application.</p>
    </section>
    <template v-if="details.account">
      <label>Internal notes<textarea v-model="notes" rows="4" translate="no" aria-describedby="pending-exporter-notes-hint"></textarea></label>
      <small id="pending-exporter-notes-hint">Saved on this exporter account for Chamber staff in this browser.</small>
      <p v-if="error" class="error" role="alert">{{error}}</p>
    </template>
    <p v-else>No exporter account is linked to this application.</p>
    <template #footer>
      <button type="button" @click="$emit('close')">{{details.account?'Cancel':'Close'}}</button>
      <button v-if="details.account" type="button" class="primary" :disabled="notes.trim()===(details.account.notes??'')" @click="save">Save notes</button>
    </template>
  </Modal>`
};
