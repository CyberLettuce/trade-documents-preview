import {computed} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {Icon} from './components.js?v=2026-11-24-icon-parity-r1';
import {documentAllowed} from './assets/destinations.js?v=2026-11-20-acceptance-r1';

// Reuse React's document artwork, labels and descriptions; keep Vue's record values.
const cards=[
 ['coo','UK Certificate of Origin','UK C of O','Certify the origin of your goods',63],
 ['arab','Arab Certificate of Origin','Arab C of O','For trade with Arab League countries',354],
 ['eur','EUR1','EUR1','For eligible preferential trade',645],
 ['eurmed','EUR-MED','EUR-MED','With cumulation details',933],
 ['invoice','Commercial invoice','Commercial invoice','Request invoice certification',1222],
 ['ata','ATA Carnet','ATA Carnet','For temporary export of goods',1515],
 ['iic','Import certificate','International Import Certificate','Importer and intended-use details',1804],
 ['upload','Uploaded document','Upload a document','Add a document for certification',null]
].map(([id,value,label,description,x])=>({id,value,label,description,x}));

let sequence = 0;
export const DocumentChooser = {
 props: {record: Object},
 emits: ['choose','preview'],
 components: {Icon},
 setup(props) {
  const id = 'vue-document-chooser-' + (++sequence);
  const selected = doc => props.record.documents.includes(doc.value);
  const unavailable = doc => !props.record.destination || documentAllowed(props.record.destination,doc.id) === false;
  return {id,cards,selected,unavailable};
 },
 template: String.raw`
<section class="vue-document-chooser" :aria-labelledby="id+'-title'">
 <h3 :id="id+'-title'">Choose your documents</h3>
 <p v-if="!record.destination" class="document-choice-locked">Choose a destination country above before selecting documents.</p>
 <div class="document-choices">
  <div v-for="doc in cards" :key="doc.id" class="vue-document-card" :class="{'is-selected':selected(doc),'is-unavailable':unavailable(doc)}">
   <button type="button" class="vue-document-select" :data-document="doc.value" :aria-pressed="selected(doc)" :aria-labelledby="id+'-'+doc.id+'-name'" :aria-describedby="id+'-'+doc.id+'-description'" :disabled="unavailable(doc)&&!selected(doc)" @click="$emit('choose',doc.value)">
    <span v-if="doc.x!==null" class="document-choice-thumbnail" aria-hidden="true" :style="{'--choice-sprite-x':(-doc.x/5)+'px'}"></span>
    <span v-else class="document-choice-upload" aria-hidden="true"></span>
    <span class="document-choice-copy">
     <strong :id="id+'-'+doc.id+'-name'">{{doc.label}}</strong>
     <span :id="id+'-'+doc.id+'-description'">
      <span class="visually-hidden">{{doc.description}}</span>
      <span v-if="record.destination&&unavailable(doc)" class="document-choice-unavailable">{{'Not available: '+record.destination}}</span>
     </span>
    </span>
    <span class="document-choice-marker" aria-hidden="true"><Icon v-if="selected(doc)" name="check"/></span>
   </button>
   <div class="document-choice-actions">
    <button type="button" class="icon-button document-choice-help field-help-mark" :aria-label="'Help: '+doc.label" :data-tip="doc.description"><span class="document-choice-help-symbol" aria-hidden="true">?</span></button>
    <button v-if="selected(doc)" type="button" class="icon-button document-choice-eye" :aria-label="'Preview: '+doc.label" :data-tip="'Preview: '+doc.label" @click="$emit('preview',doc.value)"><Icon name="eye"/></button>
   </div>
  </div>
 </div>
</section>`
};
