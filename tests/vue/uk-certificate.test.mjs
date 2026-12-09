
import test from 'node:test';
import assert from 'node:assert/strict';
import {freshWorkspace} from '../../vue/workspace-model.js';
import {applicationErrors,initialEditorStep,normaliseApplication,sectionFields,sectionsFor,validateSection} from '../../vue/form-model.js';
import {UK_CERTIFICATE,additionalOriginCountries,manufacturerLines} from '../../vue/uk-certificate-fields.js';

const ws=freshWorkspace();
const draft=overrides=>normaliseApplication({id:'uk-test',status:'Draft',document:UK_CERTIFICATE,...overrides},ws);
const evidence=overrides=>validateSection('evidence',draft(overrides),ws);

test('UK supporting evidence is required and validated according to the selected method',()=>{
  assert.ok(evidence().evidence);
  assert.ok(applicationErrors(draft(),ws).some(error=>error.section==='evidence'));
  assert.ok(evidence({evidence:'upload',files:[{category:'security'}]}).evidenceFiles);
  assert.deepEqual(evidence({evidence:'upload',files:[{name:'invoice.pdf'}]}),{});
  assert.ok(evidence({evidence:'invoice'}).evidenceInvoice);
  assert.deepEqual(evidence({evidence:'invoice',documents:[UK_CERTIFICATE,'Commercial invoice']}),{});
  assert.ok(validateSection('invoice',draft({documents:[UK_CERTIFICATE,'Commercial invoice']}),ws).invoiceNumber);
  assert.ok(evidence({evidence:'post'}).evidenceWetStamp);
  for(const response of ['yes','no'])assert.deepEqual(evidence({evidence:'post',evidenceWetStamp:response,files:[]}),{});
  assert.ok(evidence({evidence:'other',evidenceDetails:'  '}).evidenceDetails);
  assert.deepEqual(evidence({evidence:'other',evidenceDetails:'Provided by the carrier'}),{});
  assert.equal(validateSection('evidence',draft({document:'Arab Certificate of Origin',evidence:'post'}),ws).evidenceWetStamp,undefined);
});

test('UK Box 9 follows Box 8 and accepts blank applicant details',()=>{
  const record=draft({editorStep:'applicant'});
  assert.equal(initialEditorStep(record),'applicant');
  const steps=sectionsFor(record).map(([id])=>id);
  assert.deepEqual(steps.slice(steps.indexOf('place'),steps.indexOf('place')+3),['place','applicant','origin']);
  assert.deepEqual(validateSection('applicant',record,ws),{});
  assert.deepEqual(sectionFields('transport',record,ws).map(field=>field.key),['transport']);
  assert.equal(sectionFields('quantities',record,ws).find(field=>field.key==='cube').label,'Total Cube');
  assert.equal(record.cubeUnit,'Cubic metres');
  assert.equal(draft({cubeUnit:'Litres'}).cubeUnit,'Litres');
});

test('new origin and manufacturer fields preserve entered details from existing drafts',()=>{
  assert.deepEqual(additionalOriginCountries({otherOrigins:'France, Spain\nUnited Kingdom'}),['France','Spain','United Kingdom']);
  assert.deepEqual(additionalOriginCountries({otherOrigins:'France',additionalOrigins:[]}),[]);
  const record=draft({manufacturersText:'Existing warehouse',manufacturerEntries:[{name:'Factory',address:'10 Main Street',country:'France'}]});
  assert.deepEqual(manufacturerLines(record),['Existing warehouse','Factory\n10 Main Street\nFrance']);
});
