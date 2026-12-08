import {ATA_COUNTRY_RULES} from './assets/ata-countries.js?v=2026-12-08-vue-carnet-release';

export const CARNET_USES = Object.freeze([
  'Professional Equipment',
  'Commercial Samples',
  'International Trade Fair / Exhibition',
]);
export const AVIVA_FORM = 'Aviva guarantee form';
export const EXHIBITION_USE = CARNET_USES[2];

export const SECURITY_TYPES = Object.freeze({
  aviva: 'Aviva Guarantee',
  cash: 'Bank Draft / Cash',
  external: 'A Guarantee from Bank or Insurance Company',
  continuing: 'Continuing Guarantee',
  standing: 'Standing Guarantee',
});
export const SECURITY_FILES_TITLE = 'Security - Uploaded Documents';
export const SECURITY_DELIVERY = Object.freeze({
  upload: 'Uploaded as part of the application',
  email: 'Emailed to Chamber',
});
export const GUARANTEE_DELIVERY = Object.freeze({
  'issuing-bank': 'Sent direct from the issuing bank',
  applicant: 'Sent via applicant',
  other: 'Other',
});
export const AVIVA_DURATIONS = Object.freeze(['2', '6', '12']);
export const AUTHORISED_REPRESENTATIVE = 'Any Authorised Representative';
export const PLUS_AUTHORISED_REPRESENTATIVE = 'Plus any Authorised Representative';
export const REPRESENTATIVE_SMALL_TEXT_LIMIT = 117;

const legacySecurity = new Map([
  ['bank guarantee', SECURITY_TYPES.external],
  ['cash deposit', SECURITY_TYPES.cash],
  ['bank draft/ cash', SECURITY_TYPES.cash],
]);
const lookup = value => String(value ?? '').trim().toLowerCase();

export function carnetUse(value) {
  const use = Array.isArray(value) ? value.find(Boolean) : value;
  if (['exhibition and fairs', 'exhibitions and fairs'].includes(lookup(use))) return EXHIBITION_USE;
  return CARNET_USES.find(choice => lookup(choice) === lookup(use)) || use || '';
}

export function carnetSecurity(value) {
  return Object.values(SECURITY_TYPES).find(choice => lookup(choice) === lookup(value)) ||
    legacySecurity.get(lookup(value)) || value || '';
}

export function representativeMode(record) {
  if (['own', 'any'].includes(record.representativeMode)) return record.representativeMode;
  return lookup(record.representative) === lookup(AUTHORISED_REPRESENTATIVE) ? 'any' : 'own';
}

export function representativeForPrint(record) {
  if (representativeMode(record) === 'any') return AUTHORISED_REPRESENTATIVE;
  return [
    String(record.representative ?? '').trim(),
    record.representativePlus ? PLUS_AUTHORISED_REPRESENTATIVE : '',
  ].filter(Boolean).join('\n');
}

export function validCarnetExits(value) {
  const text = String(value ?? '').trim();
  return /^\d+$/.test(text) && Number.isSafeInteger(Number(text)) && Number(text) > 0;
}

export function avivaContact(record) {
  if (record.avivaContact === 'third-party') return record.avivaThirdParty || '';
  if (record.avivaContact !== 'holder') return '';
  return [record.exporter, record.exporterAddress, record.holderEmail, record.holderPhone].filter(Boolean).join('\n');
}

export function carnetPreviewTarget(record, step) {
  if (record.document !== 'ATA Carnet') return null;
  if (step === 'goods') return {document: 'ATA Carnet', page: 1};
  if (['holder', 'representative', 'intendedUse', 'countries'].includes(step)) {
    return {document: 'ATA Carnet', page: 0};
  }
  if (step === 'security' && record.security === SECURITY_TYPES.aviva) {
    return {document: AVIVA_FORM, page: 0};
  }
  return null;
}

export function carnetGeographicalLimits(record) {
  const countries = (record.trips || []).map(trip => trip.country).filter(Boolean);
  if (!countries.length || countries.some(country => !Object.hasOwn(ATA_COUNTRY_RULES, country))) return '';
  return countries.some(country => ATA_COUNTRY_RULES[country] === 2) ? 'Worldwide' : 'Europe';
}

export function securityFiles(record) {
  return (record.files || []).filter(file => file.category === 'security');
}

export function carnetSecurityErrors(record) {
  const errors = {};
  if (!Object.values(SECURITY_TYPES).includes(record.security)) {
    return {security: 'Select a security arrangement.'};
  }
  switch (record.security) {
    case SECURITY_TYPES.aviva:
      if (!['holder', 'third-party'].includes(record.avivaContact)) errors.avivaContact = 'Select Holder or Third Party.';
      if (record.avivaContact === 'third-party' && !String(record.avivaThirdParty ?? '').trim()) errors.avivaThirdParty = 'Enter the third party’s name and contact details.';
      if (!AVIVA_DURATIONS.includes(String(record.avivaDuration))) errors.avivaDuration = 'Select a duration in months.';
      if (!carnetGeographicalLimits(record)) errors.avivaLimits = 'Choose the itinerary countries in Box P to set the geographical limits.';
      if (!String(record.avivaBusiness ?? '').trim()) errors.avivaBusiness = 'Enter the nature of business.';
      break;
    case SECURITY_TYPES.cash:
      if (!Object.hasOwn(SECURITY_DELIVERY, record.securityEvidence)) errors.securityEvidence = 'Choose how the Chamber will receive the document.';
      else if (record.securityEvidence === 'upload' && !securityFiles(record).length) errors.securityFiles = 'Upload a document for the Bank Draft / Cash arrangement.';
      break;
    case SECURITY_TYPES.external:
      if (!String(record.bank ?? '').trim()) errors.bank = 'Enter the bank or insurance company name.';
      if (!Object.hasOwn(GUARANTEE_DELIVERY, record.guaranteeDelivery)) errors.guaranteeDelivery = 'Choose how the original guarantee will be delivered.';
      else if (record.guaranteeDelivery === 'other' && !String(record.guaranteeDeliveryDetails ?? '').trim()) errors.guaranteeDeliveryDetails = 'Describe how the original guarantee will be delivered.';
      break;
  }
  return errors;
}
