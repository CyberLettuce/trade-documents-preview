export const UK_CERTIFICATE = 'UK Certificate of Origin';
export const UK_EVIDENCE_OPTIONS = Object.freeze({
  upload: 'Uploaded as part of application',
  invoice: 'Invoice created in application',
  post: 'Sent by post/courier or manually delivered',
  other: 'Other Arrangement, please specify:',
});

export function additionalOriginCountries(record) {
  return record.additionalOrigins ?? String(record.otherOrigins || '').split(/[,\n]/).map(value=>value.trim()).filter(Boolean);
}

export function manufacturerLines(record) {
  return [
    record.manufacturersText,
    ...(record.manufacturerEntries || []).map(entry=>[entry.name,entry.address,entry.country].filter(Boolean).join('\n')),
  ].filter(Boolean);
}

export function ukEvidenceErrors(record) {
  switch (record.evidence) {
    case 'upload':
      return record.files?.some(file=>!file.category)
        ? {} : {evidenceFiles:'Upload your supporting evidence.'};
    case 'invoice':
      return record.documents?.includes('Commercial invoice')
        ? {} : {evidenceInvoice:'Add a commercial invoice to this application.'};
    case 'post':
      return ['yes','no'].includes(record.evidenceWetStamp)
        ? {} : {evidenceWetStamp:'Choose whether your supporting evidence needs a wet stamp.'};
    case 'other':
      return String(record.evidenceDetails??'').trim()
        ? {} : {evidenceDetails:'Describe the other supporting evidence arrangement.'};
    default:
      return {evidence:'Choose how you will provide supporting evidence.'};
  }
}
