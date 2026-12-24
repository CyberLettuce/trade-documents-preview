import {computed} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {Icon} from './components.js?v=2026-11-24-icon-parity-r1';
import {destinationEntry,documentAllowed} from './assets/destinations.js?v=2026-11-20-acceptance-r1';

// The document IDs also identify the form illustrations in document-thumbnails.svg.
const cards=[
 ['coo','UK Certificate of Origin','UK C of O','Certify the origin of your goods'],
 ['eur','EUR1','EUR1','For eligible preferential trade'],
 ['ata','ATA Carnet','ATA Carnet','For temporary export of goods'],
 ['arab','Arab Certificate of Origin','Arab C of O','For trade with Arab League countries'],
 ['eurmed','EUR-MED','EUR-MED','With cumulation details'],
 ['iic','Import certificate','International Import Certificate','Importer and intended-use details'],
 ['invoice','Commercial invoice','Commercial Invoice','Request invoice certification'],
 ['upload','Uploaded document','Upload a Document','Add a document for certification']
].map(([id,value,label,description])=>({id,value,label,description}));

let sequence = 0;
export const DocumentChooser = {
 props: {record: Object},
 emits: ['choose'],
 components: {Icon},
 setup(props) {
  const id = 'vue-document-chooser-' + (++sequence);
  const selected = doc => props.record.documents.includes(doc.value);
  const groups = computed(() => {
    const country = props.record.destination;
    if (!destinationEntry(country)) {
      // No eligibility claim for an unrecognised destination in an older draft.
      return [{key:'all', items:cards, blocked:!country}];
    }
    const available = {key:'available', title:'Available for '+country, items:[]};
    const unavailable = {key:'unavailable', title:'Unavailable for '+country, items:[], blocked:true};
    for (const doc of cards) {
      const group = documentAllowed(country,doc.id) === false ? unavailable : available;
      group.items.push(doc);
    }
    return [available,unavailable].filter(group => group.items.length);
  });
  return {id,groups,selected};
 },
 template: String.raw`
<section class="vue-document-chooser" :aria-labelledby="id+'-title'">
 <h3 :id="id+'-title'">Choose your documents</h3>
 <p v-if="!record.destination" class="document-choice-locked">Choose a destination country above before selecting documents.</p>
 <div class="document-choices">
  <div v-for="group in groups" :key="group.key" class="document-choice-group"
       :class="{'is-blocked':group.blocked}" :style="{'--tile-count':group.items.length}"
       role="group" :aria-labelledby="group.title ? id+'-'+group.key : id+'-title'">
   <h4 v-if="group.title" :id="id+'-'+group.key">{{group.title}}</h4>
   <div class="document-tile-grid">
    <div v-for="doc in group.items" :key="doc.id" class="vue-document-card"
         :class="{'is-selected':selected(doc),'is-unavailable':group.blocked}"
         :data-tip="group.blocked && !selected(doc) ? doc.description : null">
     <button type="button" class="vue-document-select" :data-document="doc.value"
             :aria-pressed="selected(doc)" :aria-labelledby="id+'-'+doc.id+'-name'"
             :aria-describedby="id+'-'+doc.id+'-description'" :data-tip="doc.description"
             :disabled="group.blocked && !selected(doc)" @click="$emit('choose',doc.value)">
      <svg v-if="doc.id!=='upload'" class="document-choice-thumbnail" aria-hidden="true" focusable="false" viewBox="0 0 26 38">
       <use :href="'./assets/document-thumbnails.svg#'+doc.id"/>
      </svg>
      <span v-else class="document-choice-upload" aria-hidden="true"></span>
      <strong class="document-choice-copy" :id="id+'-'+doc.id+'-name'">{{doc.label}}</strong>
      <span class="visually-hidden" :id="id+'-'+doc.id+'-description'">{{doc.description}}</span>
      <span v-if="selected(doc)" class="document-choice-marker" aria-hidden="true"><Icon name="check"/></span>
     </button>
    </div>
   </div>
  </div>
 </div>
</section>`
};
