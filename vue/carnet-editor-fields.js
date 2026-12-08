import {computed} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {Field} from './components.js?v=2026-11-24-icon-parity-r1';
import {SupportingFiles} from './form-controls.js?v=2026-12-08-vue-carnet-preview';
import {itemTotals} from './form-model.js?v=2026-12-08-vue-carnet-preview';
import {money} from './workspace.js?v=2026-11-24-dashboard-image-r1';
import {uid} from './workspace-model.js?v=2026-11-20-acceptance-r1';
import {ataCountryOptions} from './assets/ata-countries.js?v=2026-12-08-vue-carnet-release';
import {
  AUTHORISED_REPRESENTATIVE, PLUS_AUTHORISED_REPRESENTATIVE, REPRESENTATIVE_SMALL_TEXT_LIMIT,
  CARNET_USES, EXHIBITION_USE, SECURITY_TYPES, SECURITY_DELIVERY, GUARANTEE_DELIVERY, SECURITY_FILES_TITLE,
  AVIVA_DURATIONS, avivaContact, carnetGeographicalLimits,
} from './carnet-fields.js?v=2026-12-08-vue-carnet-preview';

export const CarnetRepresentative = {
  props: {record: Object, errors: Object},
  components: {Field},
  setup: () => ({AUTHORISED_REPRESENTATIVE, PLUS_AUTHORISED_REPRESENTATIVE, REPRESENTATIVE_SMALL_TEXT_LIMIT}),
  template: `
    <fieldset class="editor-choice-list carnet-use-options">
      <legend>Representative</legend>
      <label class="editor-choice-row" :class="{'is-selected':record.representativeMode==='own'}">
        <input type="radio" name="representative-mode" value="own" v-model="record.representativeMode">
        <span>Enter your own text</span>
      </label>
      <label class="editor-choice-row" :class="{'is-selected':record.representativeMode==='any'}">
        <input type="radio" name="representative-mode" value="any" v-model="record.representativeMode">
        <span>{{AUTHORISED_REPRESENTATIVE}}</span>
      </label>
    </fieldset>
    <template v-if="record.representativeMode==='own'">
      <Field :field="{label:'Represented by',type:'textarea',required:true}" v-model="record.representative" :error="errors.representative"/>
      <label class="checkbox-row">
        <input type="checkbox" v-model="record.representativePlus">
        <span>Print “{{PLUS_AUTHORISED_REPRESENTATIVE}}”</span>
      </label>
      <p v-if="(record.representative||'').trim().length>REPRESENTATIVE_SMALL_TEXT_LIMIT" class="carnet-field-note" role="status">
        The representative text will print in a smaller font.
      </p>
    </template>`,
};

export const CarnetUse = {
  props: {record: Object, fields: Array, errors: Object},
  components: {Field},
  setup: () => ({CARNET_USES,EXHIBITION_USE}),
  template: `
    <fieldset class="editor-choice-list carnet-use-options">
      <legend>Intended use of goods</legend>
      <label v-for="use in CARNET_USES" :key="use" class="editor-choice-row" :class="{'is-selected':record.use===use}">
        <input type="radio" name="intended-use" :value="use" v-model="record.use">
        <span>{{use}}</span>
      </label>
    </fieldset>
    <div class="fields-grid">
      <Field v-if="record.use===EXHIBITION_USE" class="field-wide" :field="{label:'Trade fair or exhibition details',type:'textarea'}" v-model="record.exhibition"/>
      <Field v-for="field in fields" :key="field.key" :field="field" v-model="record[field.key]" :error="errors[field.key]"/>
    </div>`,
};

export const CarnetCountries = {
  props: {record: Object, errors: Object, countries: Array},
  components: {Field},
  setup(props) {
    function addCountry(event) {
      const control = event.currentTarget;
      if (!control.value) return;
      props.record.trips.push({id: uid(), country: control.value, visits: 1, transits: 0});
      control.value = '';
    }
    function copyTrip(trip) {
      props.record.trips.splice(props.record.trips.indexOf(trip) + 1, 0, {...trip, id: uid()});
    }
    return {addCountry, copyTrip, carnetGeographicalLimits, ataCountryOptions};
  },
  template: `
    <div class="carnet-itinerary-heading">
      <Field :field="{label:'Exits from UK',type:'text',required:true}" v-model="record.exits" :error="errors.exits"/>
      <label v-if="carnetGeographicalLimits(record)" class="form-field carnet-itinerary-limit">
        <span>Geographical Limits</span>
        <output>{{carnetGeographicalLimits(record)}}</output>
      </label>
    </div>
    <div v-for="(trip,i) in record.trips" :key="trip.id" class="repeat-row carnet-country-row">
      <label>Country<select :aria-label="'Country '+(i+1)" v-model="trip.country"><option value="">Select</option><option v-for="country in ataCountryOptions(trip.country)" :key="country.value" :value="country.value">{{country.label}}</option></select></label>
      <label>Visits<input type="number" min="0" step="1" :aria-label="'Visits '+(i+1)" v-model.number="trip.visits"></label>
      <label>Transits<input type="number" min="0" step="1" :aria-label="'Transits '+(i+1)" v-model.number="trip.transits"></label>
      <div class="row-actions">
        <button class="icon-button" type="button" :aria-label="'Copy country '+(i+1)" data-tip="Copy" @click="copyTrip(trip)"><Icon name="copy"/></button>
        <button class="icon-button" type="button" :aria-label="'Delete country '+(i+1)" data-tip="Delete" @click="record.trips.splice(i,1)"><Icon name="delete"/></button>
      </div>
    </div>
    <div class="repeat-row carnet-country-row carnet-country-new">
      <label>Country<select aria-label="Add another country" @change="addCountry"><option value="">Select a country</option><option v-for="country in countries" :key="country">{{country}}</option></select></label>
    </div>`,
};

export const CarnetSecurity = {
  props: {record: Object, errors: Object, fields: Array},
  components: {Field, SupportingFiles},
  emits: ['busy','preview'],
  setup(props) {
    const holderContact = computed(() => avivaContact(props.record));
    const totalValue = computed(() => money(itemTotals(props.record.items || []).value));
    return {holderContact,totalValue,SECURITY_TYPES,SECURITY_DELIVERY,GUARANTEE_DELIVERY,SECURITY_FILES_TITLE,AVIVA_DURATIONS,carnetGeographicalLimits};
  },
  template: `
    <div class="carnet-security-arrangement">
      <Field :field="fields[0]" v-model="record.security" :error="errors.security"/>
    </div>
    <section v-if="record.security===SECURITY_TYPES.cash" class="carnet-security-options">
      <fieldset class="editor-choice-list carnet-use-options">
        <legend>How will the Chamber receive the document?</legend>
        <label v-for="(label,key) in SECURITY_DELIVERY" :key="key" class="editor-choice-row" :class="{'is-selected':record.securityEvidence===key}">
          <input type="radio" name="security-evidence" :value="key" v-model="record.securityEvidence" :aria-invalid="errors.securityEvidence?'true':undefined">
          <span>{{label}}</span>
        </label>
      </fieldset>
      <SupportingFiles v-if="record.securityEvidence==='upload'" :record="record" category="security"
        :heading="SECURITY_FILES_TITLE" @busy="$emit('busy',$event)" @preview="$emit('preview',$event)"/>
    </section>
    <section v-else-if="record.security===SECURITY_TYPES.external" class="carnet-security-options">
      <Field :field="{label:'Bank / Insurance Company name',type:'text',required:true}" v-model="record.bank" :error="errors.bank"/>
      <fieldset class="editor-choice-list carnet-use-options">
        <legend>Please state how the original copy of the guarantee will be delivered to the Chamber</legend>
        <label v-for="(label,key) in GUARANTEE_DELIVERY" :key="key" class="editor-choice-row" :class="{'is-selected':record.guaranteeDelivery===key}">
          <input type="radio" name="guarantee-delivery" :value="key" v-model="record.guaranteeDelivery" :aria-invalid="errors.guaranteeDelivery?'true':undefined">
          <span>{{label}}</span>
        </label>
      </fieldset>
      <Field v-if="record.guaranteeDelivery==='other'" :field="{label:'Other delivery details',type:'textarea',required:true}"
        v-model="record.guaranteeDeliveryDetails" :error="errors.guaranteeDeliveryDetails"/>
    </section>
    <section v-else-if="record.security===SECURITY_TYPES.aviva" class="carnet-aviva-form" aria-label="Aviva guarantee proposal">
      <h3>Aviva guarantee proposal</h3>
      <section class="editor-field-section">
        <h4>Name and Contact Details</h4>
        <fieldset class="editor-choice-list carnet-use-options">
          <legend class="visually-hidden">Name and Contact Details</legend>
          <label v-for="option in [{value:'holder',label:'Holder'},{value:'third-party',label:'Third Party'}]" :key="option.value" class="editor-choice-row" :class="{'is-selected':record.avivaContact===option.value}">
            <input type="radio" name="aviva-contact" :value="option.value" v-model="record.avivaContact" :aria-invalid="errors.avivaContact?'true':undefined">
            <span>{{option.label}}</span>
          </label>
        </fieldset>
        <address v-if="record.avivaContact==='holder'" class="carnet-holder-contact" translate="no">{{holderContact}}</address>
        <Field v-else-if="record.avivaContact==='third-party'" :field="{label:'Third Party name and contact details',type:'textarea',required:true}"
          v-model="record.avivaThirdParty" :error="errors.avivaThirdParty"/>
      </section>
      <section class="editor-field-section">
        <h4>Itinerary</h4>
        <div class="fields-grid">
          <Field :field="{label:'Duration in Months',type:'select',required:true,options:AVIVA_DURATIONS}"
            v-model="record.avivaDuration" :error="errors.avivaDuration"/>
          <div class="carnet-derived-field"><strong>Geographical Limits</strong><output>{{carnetGeographicalLimits(record)||'—'}}</output></div>
          <div class="carnet-derived-field"><strong>Goods Type</strong><output>{{record.goodsType||'—'}}</output></div>
        </div>
      </section>
      <section class="editor-field-section">
        <h4>Nature of Business</h4>
        <div class="fields-grid">
          <Field :field="{label:'Nature of Business',type:'text',required:true}" v-model="record.avivaBusiness" :error="errors.avivaBusiness"/>
          <div class="carnet-derived-field"><strong>Total Value of Goods</strong><output>{{totalValue}}</output></div>
          <Field :field="{label:'Guarantee Amount',type:'text'}" v-model="record.avivaGuarantee"/>
          <Field :field="{label:'Premium',type:'text'}" v-model="record.avivaPremium"/>
        </div>
        <label class="checkbox-row carnet-insured"><input type="checkbox" v-model="record.avivaInsured"><span>Are the goods insured on an all-risks basis?</span></label>
      </section>
    </section>`,
};
