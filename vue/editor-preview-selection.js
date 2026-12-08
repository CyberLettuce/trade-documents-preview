import {carnetPreviewTarget} from './carnet-fields.js?v=2026-12-08-vue-carnet-preview';

const reverseSteps = {
  'UK Certificate of Origin': new Set(['origin', 'manufacturers', 'applicant']),
  'Arab Certificate of Origin': new Set(['manufacturers', 'applicant', 'foreignEvidence']),
  'EUR-MED': new Set(['cumulation', 'evidence']),
};
const orderSteps = new Set(['delivery', 'order', 'payment']);
const movementSteps = new Set(['eurAdditional', 'eurRemarks']);

export function editorPreviewTarget(record, step) {
  if (!step) return null;
  const documents = record.documents?.length ? record.documents : [record.document];
  const main = record.document || documents[0];
  if (!main) return null;

  if (step === 'evidence' && documents.includes('Uploaded document')) {
    return {document: 'Uploaded document', page: 0};
  }
  if (main === 'ATA Carnet') return carnetPreviewTarget(record, step);
  if (orderSteps.has(step)) return {document: 'Order details', page: 0};
  if (step === 'invoice' && documents.includes('Commercial invoice')) {
    return {document: 'Commercial invoice', page: 0};
  }
  if (movementSteps.has(step)) {
    const movement = documents.find(document => document === 'EUR1' || document === 'EUR-MED');
    if (movement) return {document: movement, page: 0};
  }
  return {document: main, page: reverseSteps[main]?.has(step) ? 1 : 0};
}

export function uploadedPreviewPdfs(record) {
  return (record.files || []).filter(file =>
    file.category !== 'security' &&
    (file.type === 'application/pdf' || /\.pdf$/i.test(file.name || ''))
  );
}
