import {computed,ref} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {Field} from './components.js?v=2026-11-24-icon-parity-r1';
import {SupportingFiles} from './form-controls.js?v=2026-12-09-uk-certificate';
import {countries,uid} from './workspace-model.js?v=2026-11-20-acceptance-r1';
import {additionalOriginCountries, UK_EVIDENCE_OPTIONS} from './uk-certificate-fields.js?v=2026-12-09-uk-certificate';

export const UKOrigins={
  props:['record','field','errors'],
  components:{Field},
  setup(props){
    const additional=computed(()=>additionalOriginCountries(props.record));
    function change(index,event){
      const next=[...additional.value],value=event.target.value;
      next.splice(index,1,...(value?[value]:[]));
      props.record.additionalOrigins=next;
      if(event.target.matches('[data-new-entry]'))event.target.value='';
    }
    function remove(index){props.record.additionalOrigins=additional.value.filter((_,i)=>i!==index);}
    return{additional,countries,change,remove};
  },
  template:`
    <div class="uk-entry-list">
      <Field :field="field" v-model="record.origin" :error="errors.origin"/>
      <div v-for="(country,i) in additional" :key="i" class="uk-entry-row">
        <label>Country of origin<select :aria-label="'Additional country of origin '+(i+1)" :value="country" @change="change(i,$event)">
          <option v-if="!countries.includes(country)" :value="country">{{country}}</option>
          <option v-for="option in countries" :key="option" :value="option" :disabled="option!==country&&(option===record.origin||additional.includes(option))">{{option}}</option>
        </select></label>
        <button type="button" class="icon-button" :aria-label="'Remove origin country '+(i+1)" data-tip="Remove" @click="remove(i)"><Icon name="delete"/></button>
      </div>
      <label>Country of origin<select aria-label="Add another country of origin" data-new-entry @change="change(additional.length,$event)">
        <option value="">Select another country</option>
        <option v-for="option in countries" :key="option" :value="option" :disabled="option===record.origin||additional.includes(option)">{{option}}</option>
      </select></label>
    </div>`,
};

export const UKManufacturers={
  props:['record','manufacturers'],
  components:{Field},
  setup(props){
    const selected=computed(()=>props.record.manufacturerEntries||[]);
    const available=computed(()=>props.manufacturers.filter(row=>row.status!=='Archived'));
    function change(index,event){
      const entry=available.value.find(row=>row.id===event.target.value);
      if(!entry)return;
      const next=[...selected.value];
      next.splice(index,1,{id:entry.id,name:entry.name,address:entry.address,country:entry.country});
      props.record.manufacturerEntries=next;
      if(event.target.matches('[data-new-entry]'))event.target.value='';
    }
    function remove(index){props.record.manufacturerEntries=selected.value.filter((_,i)=>i!==index);}
    return{selected,available,change,remove};
  },
  template:`
    <div class="uk-entry-list">
      <div v-for="(entry,i) in selected" :key="entry.id" class="uk-entry-row">
        <label>Manufacturer<select :aria-label="'Manufacturer '+(i+1)" :value="entry.id" @change="change(i,$event)">
          <option v-if="!available.some(row=>row.id===entry.id)" :value="entry.id">{{entry.name}}</option>
          <option v-for="row in available" :key="row.id" :value="row.id" :disabled="row.id!==entry.id&&selected.some(existing=>existing.id===row.id)">{{row.name}}</option>
        </select></label>
        <button type="button" class="icon-button" :aria-label="'Remove manufacturer '+(i+1)" data-tip="Remove" @click="remove(i)"><Icon name="delete"/></button>
      </div>
      <label>Manufacturer<select aria-label="Add another manufacturer" data-new-entry @change="change(selected.length,$event)">
        <option value="">Select a stored manufacturer</option>
        <option v-for="row in available" :key="row.id" :value="row.id" :disabled="selected.some(existing=>existing.id===row.id)">{{row.name}}</option>
      </select></label>
      <Field :field="{label:'Other manufacturer details',type:'textarea'}" v-model="record.manufacturersText"/>
      <Field :field="{label:'Print manufacturers on the certificate',type:'checkbox'}" v-model="record.printManufacturers"/>
    </div>`,
};

export const UKInvoiceReferences={
  props:['record'],
  setup(props){
    const fresh=()=>({id:uid(),number:'',date:''});
    const draft=ref(fresh());
    const rows=computed(()=>[...props.record.invoices,draft.value]);
    const blank=item=>item.id===draft.value.id;
    function update(item,field,event){
      if(event.target.composing)return;
      item[field]=event.target.value;
      if(blank(item)&&(item.number.trim()||item.date)){
        props.record.invoices.push(item);
        draft.value=fresh();
      }
    }
    function copy(item,i){props.record.invoices.splice(i+1,0,{...item,id:uid()});}
    return{rows,blank,update,copy};
  },
  template:`
    <section class="uk-invoices">
      <h3>Invoice references</h3>
      <div v-for="(item,i) in rows" :key="item.id" class="repeat-row uk-invoice-row">
        <label>Invoice reference<input :aria-label="blank(item)?'New invoice reference':'Invoice reference '+(i+1)" :value="item.number" @input="update(item,'number',$event)"></label>
        <label>Invoice date<input type="date" :aria-label="blank(item)?'New invoice date':'Invoice date '+(i+1)" :value="item.date" @input="update(item,'date',$event)"></label>
        <div v-if="!blank(item)" class="row-actions">
          <button type="button" class="icon-button" :aria-label="'Copy invoice '+(i+1)" data-tip="Copy" @click="copy(item,i)"><Icon name="copy"/></button>
          <button type="button" class="icon-button" :aria-label="'Delete invoice '+(i+1)" data-tip="Delete" @click="record.invoices.splice(i,1)"><Icon name="delete"/></button>
        </div>
      </div>
    </section>`,
};

export const UKSupportingEvidence={
  props:['record','errors'],
  components:{Field,SupportingFiles},
  emits:['invoice','busy','preview'],
  setup:()=>({UK_EVIDENCE_OPTIONS}),
  template:`
    <fieldset class="editor-choice-list carnet-use-options">
      <legend>How will you provide supporting evidence?</legend>
      <label v-for="(label,key) in UK_EVIDENCE_OPTIONS" :key="key" class="editor-choice-row" :class="{'is-selected':record.evidence===key}">
        <input type="radio" name="uk-evidence-method" :value="key" v-model="record.evidence" :aria-invalid="errors.evidence?'true':undefined">
        <span>{{label}}</span>
      </label>
    </fieldset>
    <button v-if="record.evidence==='invoice'" type="button" class="text-button" @click="$emit('invoice')">
      {{record.documents.includes('Commercial invoice')?'Edit commercial invoice':'Add commercial invoice'}}
    </button>
    <fieldset v-if="record.evidence==='post'" class="editor-choice-list uk-wet-stamp-options">
      <legend>Does your supporting evidence require a wet stamp?</legend>
      <label v-for="value in ['yes','no']" :key="value" class="checkbox-row">
        <input type="radio" name="uk-wet-stamp" :value="value" v-model="record.evidenceWetStamp" :aria-invalid="errors.evidenceWetStamp?'true':undefined">
        <span>{{value==='yes'?'Yes':'No'}}</span>
      </label>
    </fieldset>
    <SupportingFiles v-if="['upload','post'].includes(record.evidence)" :record="record"
      :heading="record.evidence==='post'?'Supporting documents (optional)':'Supporting documents'"
      @busy="$emit('busy',$event)" @preview="$emit('preview',$event)"/>
    <Field v-if="record.evidence==='other'" :field="{label:'Other arrangement details',type:'textarea',required:true}"
      v-model="record.evidenceDetails" :error="errors.evidenceDetails"/>`,
};
