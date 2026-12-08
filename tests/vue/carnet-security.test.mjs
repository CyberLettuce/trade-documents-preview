import test from 'node:test';
import assert from 'node:assert/strict';
import {freshWorkspace} from '../../vue/workspace-model.js';
import {applicationErrors,initialEditorStep,normaliseApplication,sectionsFor,validateSection} from '../../vue/form-model.js';
import {sampleDocumentDrafts} from '../../vue/sample-drafts.js';
import {
  avivaContact, AVIVA_FORM, carnetGeographicalLimits, carnetPreviewTarget, EXHIBITION_USE, representativeForPrint, SECURITY_TYPES,
} from '../../vue/carnet-fields.js';
import {ATA_COUNTRY_RULES} from '../../vue/assets/ata-countries.js';

const workspace = freshWorkspace();
const sample = () => normaliseApplication(sampleDocumentDrafts(workspace.accounts[0]).find(record => record.document === 'ATA Carnet'), workspace);
const section = (id, record) => validateSection(id, record, workspace);

test('Box P requires a positive whole number of UK exits and a country from the supplied list', () => {
  const record = sample();
  for (const exits of ['0', '', '-1', '1.5', 'two']) assert.ok(section('countries', {...record, exits}).exits);
  assert.deepEqual(section('countries', {...record, exits: '2'}), {});
  assert.ok(section('countries', {...record, trips: [{country: 'Unknown', visits: 1, transits: 0}]}).countryRule);
});

test('Aviva coverage is based on all Box P countries including transit-only rows', () => {
  const europe = {country: 'European Union', visits: 1, transits: 0};
  const other = {country: 'Faroe Islands', visits: 0, transits: 1};
  assert.equal(Object.keys(ATA_COUNTRY_RULES).length, 83);
  assert.equal(ATA_COUNTRY_RULES['Northern Ireland'], 1);
  assert.equal(ATA_COUNTRY_RULES.Brazil, 2);
  assert.equal(carnetGeographicalLimits({trips: [europe]}), 'Europe');
  assert.equal(carnetGeographicalLimits({trips: [europe, other]}), 'Worldwide');
  assert.equal(carnetGeographicalLimits({trips: []}), '');
});

test('Bank Draft / Cash accepts email or needs a document in the security category', () => {
  assert.ok(section('security', {...sample(), security: 'Other'}).security);
  const record = normaliseApplication({...sample(), security: 'Bank Draft/ Cash'}, workspace);
  assert.equal(record.security, SECURITY_TYPES.cash);
  assert.ok(section('security', record).securityEvidence);
  record.securityEvidence = 'upload';
  record.files = [{id: 'support', name: 'invoice.pdf'}];
  assert.ok(section('security', record).securityFiles);
  record.files.push({id: 'security', name: 'draft.pdf', category: 'security'});
  assert.deepEqual(section('security', record), {});
  assert.deepEqual(section('security', {...record, files: [], securityEvidence: 'email'}), {});
});

test('bank and insurer guarantees require the name and original delivery route', () => {
  const record = {...sample(), security: SECURITY_TYPES.external, securityEvidence: 'upload', files: []};
  assert.ok(section('security', record).bank);
  assert.ok(section('security', record).guaranteeDelivery);
  record.bank = 'Sample Bank';
  for (const guaranteeDelivery of ['issuing-bank', 'applicant']) {
    assert.deepEqual(section('security', {...record, guaranteeDelivery}), {});
  }
  assert.ok(section('security', {...record, guaranteeDelivery: 'other'}).guaranteeDeliveryDetails);
  assert.deepEqual(section('security', {...record, guaranteeDelivery: 'other', guaranteeDeliveryDetails: 'Courier'}), {});
  for (const security of [SECURITY_TYPES.continuing, SECURITY_TYPES.standing]) {
    assert.deepEqual(section('security', {...record, security, bank: '', guaranteeDelivery: ''}), {});
  }
});

test('Aviva pulls the holder and requires third-party details only for that contact mode', () => {
  const record = sample();
  assert.deepEqual(section('security', record), {});
  assert.ok(avivaContact(record).startsWith(record.exporter));
  record.avivaContact = 'third-party';
  assert.ok(applicationErrors(record, workspace).some(error => error.field === 'avivaThirdParty'));
  record.avivaThirdParty = 'Third-party contact';
  assert.equal(avivaContact(record), 'Third-party contact');
  assert.deepEqual(section('security', record), {});
});

test('saved representatives and intended use apply the new choices without losing text', () => {
  const old = normaliseApplication({...sample(), use: 'Exhibition and fairs', representative: 'Any authorised representative', representativeMode: undefined}, workspace);
  assert.equal(old.use, EXHIBITION_USE);
  assert.equal(old.representativeMode, 'any');
  assert.equal(representativeForPrint(old), 'Any Authorised Representative');
  assert.equal(representativeForPrint({...old, representativeMode: 'own', representative: 'Jane Smith', representativePlus: true}), 'Jane Smith\nPlus any Authorised Representative');
});

test('standalone Carnets skip Supporting Evidence and safely resume older drafts at Review', () => {
  const record = {...sample(), editorStep: 'evidence', stamp: 'original'};
  assert.deepEqual(sectionsFor(record).filter(([key])=>key==='evidence'), []);
  assert.ok(!applicationErrors(record,workspace).some(error=>error.section==='evidence'));
  assert.equal(initialEditorStep(record), 'review');
  assert.equal(sectionsFor(record).find(([key])=>key==='intendedUse')?.[1], 'Box C – Intended Use');
});

test('a separately selected uploaded document still needs its own file', () => {
  const record = {...sample(), documents: ['ATA Carnet','Uploaded document'], editorStep:'evidence'};
  assert.ok(sectionsFor(record).some(([key])=>key==='evidence'));
  assert.equal(initialEditorStep(record),'evidence');
  assert.ok(section('evidence', {...record, files:[{category:'security', id:'guarantee'}]}).files);
  assert.deepEqual(section('evidence', {...record, files:[{id:'document', name:'document.pdf'}]}), {});
});

test('Carnet editor steps open their corresponding preview page', () => {
  const record = sample();
  for (const step of ['holder','representative','intendedUse','countries']) {
    assert.deepEqual(carnetPreviewTarget(record,step),{document:'ATA Carnet',page:0});
  }
  assert.deepEqual(carnetPreviewTarget(record,'goods'),{document:'ATA Carnet',page:1});
  assert.deepEqual(carnetPreviewTarget(record,'security'),{document:AVIVA_FORM,page:0});
  assert.equal(carnetPreviewTarget({...record,security:SECURITY_TYPES.standing},'security'),null);
  assert.equal(carnetPreviewTarget({document:'EUR1'},'goods'),null);
});
