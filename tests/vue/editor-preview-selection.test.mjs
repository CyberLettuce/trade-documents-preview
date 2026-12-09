import test from 'node:test';
import assert from 'node:assert/strict';
import {editorPreviewTarget, uploadedPreviewPdfs} from '../../vue/editor-preview-selection.js';

const preview = (document, step, documents = [document]) => editorPreviewTarget({document,documents}, step);
const page = (document, page) => ({document,page});

test('certificate fields open the printed page where they appear', () => {
  const uk = 'UK Certificate of Origin', arab = 'Arab Certificate of Origin';
  assert.deepEqual(preview(uk,'goods'),page(uk,0));
  assert.deepEqual(preview(uk,'applicant'),page(uk,0));
  for (const step of ['origin','manufacturers']) assert.deepEqual(preview(uk,step),page(uk,1));
  for (const step of ['manufacturers','applicant','foreignEvidence']) assert.deepEqual(preview(arab,step),page(arab,1));
  assert.deepEqual(preview(arab,'originCountry'),page(arab,0));
  assert.deepEqual(preview('EUR1','place'),page('EUR1',0));
  assert.deepEqual(preview('EUR-MED','goods'),page('EUR-MED',0));
  for (const step of ['cumulation','evidence']) assert.deepEqual(preview('EUR-MED',step),page('EUR-MED',1));
  assert.deepEqual(preview('Import certificate','iic'),page('Import certificate',0));
  assert.deepEqual(preview('Commercial invoice','goods'),page('Commercial invoice',0));
});

test('combined packs switch to secondary documents and back to the main certificate', () => {
  const primary = 'UK Certificate of Origin';
  const documents = [primary,'EUR-MED','Commercial invoice'];
  assert.deepEqual(preview(primary,'invoice',documents),page('Commercial invoice',0));
  for (const step of ['eurAdditional','eurRemarks']) assert.deepEqual(preview(primary,step,documents),page('EUR-MED',0));
  assert.deepEqual(preview(primary,'goods',documents),page(primary,0));
  assert.deepEqual(preview('ATA Carnet','evidence',['ATA Carnet','Uploaded document']),page('Uploaded document',0));
  for (const step of ['delivery','order','payment']) assert.deepEqual(preview(primary,step,documents),page('Order details',0));
  assert.equal(preview(primary,undefined),null);
});

test('uploaded document previews select PDF files and exclude Carnet security uploads', () => {
  assert.deepEqual(preview('Uploaded document','evidence'),page('Uploaded document',0));
  const invoice = {id:'invoice', name:'invoice.PDF'};
  const support = {id:'facts', name:'facts', type:'application/pdf'};
  const security = {id:'security', name:'bank.pdf', category:'security'};
  const image = {id:'image', name:'photo.jpg', type:'image/jpeg'};
  assert.deepEqual(uploadedPreviewPdfs({files:[invoice,support,security,image]}),[invoice,support]);
  assert.deepEqual(uploadedPreviewPdfs({}),[]);
});
