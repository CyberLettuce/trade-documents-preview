import {avivaContact,carnetGeographicalLimits} from './carnet-fields.js?v=2026-12-08-vue-carnet-release';
import {itemTotals} from './form-model.js?v=2026-12-08-vue-carnet-release';
import {money} from './workspace.js?v=2026-11-24-dashboard-image-r1';

export const AvivaPaper = {
  props: {record: Object},
  setup() { return {avivaContact,carnetGeographicalLimits,itemTotals,money}; },
  template: `
    <article class="sample-document document-paper certificate-form aviva-paper">
      <p class="certificate-sample">DRAFT COPY · SAMPLE GUARANTEE PROPOSAL</p>
      <header>
        <h2>ATA Carnet Guarantee Proposal Form</h2>
        <p>Aviva Guarantee</p>
      </header>
      <dl class="aviva-paper-fields">
        <div class="aviva-paper-contact"><dt>Name &amp; contact details</dt><dd>{{avivaContact(record)||'—'}}</dd></div>
        <div><dt>Itinerary</dt><dd>{{carnetGeographicalLimits(record)||'—'}}</dd></div>
        <div><dt>Duration in months</dt><dd>{{record.avivaDuration||'—'}}</dd></div>
        <div><dt>Goods type/code</dt><dd>{{record.goodsType||'—'}}</dd></div>
        <div><dt>Nature of business</dt><dd>{{record.avivaBusiness||'—'}}</dd></div>
        <div><dt>Total value of goods</dt><dd>{{money(itemTotals(record.items||[]).value)}}</dd></div>
        <div><dt>Guarantee amount</dt><dd>{{record.avivaGuarantee||'—'}}</dd></div>
        <div><dt>Premium</dt><dd>{{record.avivaPremium||'—'}}</dd></div>
        <div class="aviva-paper-insured"><dt>Are the goods insured on ALL RISKS basis?</dt><dd>{{record.avivaInsured?'YES':'NO'}}</dd></div>
      </dl>
    </article>`,
};
