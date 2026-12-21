import {addDocumentDrafts} from '../../vue/sample-drafts.js';
import {linkSampleExporters} from '../../vue/interface-model.js';
import {freshWorkspace} from '../../vue/workspace-model.js';
import test from'node:test';import assert from'node:assert/strict';
import{makeSamples,clearLegacySampleNumber,draftReference,prepareDraft,referenceLabel,number10,submitRecord,decisionErrors,OFFICERS,DOCS}from'../../vue/model.js';
import {certificateForPrint,certificateNumberError,certificateNumberErrors,ensureCertificateNumber} from '../../assets/certificate-numbering2.js';
import {certificateDateDefaults} from '../../assets/chamber-certificate-review.js';
test('sample queue covers multiple users, ownership and automatic acceptance',()=>{const rows=makeSamples();assert.equal(new Set(rows.map(r=>r.id)).size,24);for(const state of ['Pending','In Progress','Draft','Approved','Rejected','Auto Accepted'])assert(rows.some(r=>r.status===state));assert(rows.some(r=>r.status==='In Progress'&&r.owner==='Taylor Smith'));for(const user of OFFICERS)assert(rows.some(r=>r.owner===user&&r.status==='Approved'));});
test('certificate numbers contain both lowercase letters and digits, without punctuation',()=>{for(let i=0;i<1000;i++)assert.match(number10(),/^(?=[a-z0-9]{10}$)(?=.*[a-z])(?=.*[0-9])/);});
test('every portal generates the exporter reference, nine digits, eXpress marker and document code',()=>{
 const codes={'UK Certificate of Origin':'E','Arab Certificate of Origin':'A',EUR1:'U','EUR-MED':'M','ATA Carnet':'N','Import certificate':'G','Commercial invoice':'I','Uploaded document':'E'};
 assert.deepEqual(DOCS,codes);
 const existing=makeSamples();
 for(const country of ['en','ca','ie','mt','et','nl','pt']){
  for(const [document,code] of Object.entries(codes)){
   for(const service of ['Standard','eXpress']){
    const source={status:'Draft',exporterAccount:'DEM0053206',yourReference:'CUSTOM-123',document,certificate:'',service};
    const submitted=submitRecord(source,existing,country);
    assert.match(submitted.reference,new RegExp('^DEM0053206/[0-9]{9}'+(service==='eXpress'?'X':'')+'/'+code+'$'));
    assert.equal(submitted.yourReference,'CUSTOM-123');
    assert.equal(submitted.status,'Pending');
    assert(!existing.some(row=>row.reference===submitted.reference));
    existing.push(submitted);
    if(country==='nl')assert.match(submitted.certificate,document==='EUR1'?/^[a-z]\d{7,8}$/:document==='Arab Certificate of Origin'?/^[a-z]{1,2}\d{6,9}$/:/^(?=[a-z0-9]{10}$)(?=.*[a-z])(?=.*[0-9])/);
    else assert.equal(submitted.certificate,'');
    assert.equal(source.status,'Draft');
   }
  }
 }
});
test('only the Netherlands assigns numbers to combined certificates',()=>{
 const record={document:'UK Certificate of Origin',documents:['UK Certificate of Origin','EUR1']};
 const uk=submitRecord(record,[]);
 assert.equal(uk.certificate,'');
 assert.equal(uk.certificateNumbers,undefined);
 assert.equal(submitRecord({...record,certificate:'MANUAL-123'},[],'ie').certificate,'MANUAL-123');
 const nl=submitRecord(record,[],'nl');
 assert.match(nl.certificate,/^[a-z0-9]{10}$/);
 assert.match(nl.certificateNumbers.eur,/^[a-z][0-9]{8}$/);
});
test('open sample numbers may be cleared without changing manual or issued numbers',()=>{
 const seed={...makeSamples()[0],certificate:'a'+(750210).toString(36)+'m'+(21890).toString(36)};
 assert.equal(clearLegacySampleNumber(seed).certificate,'');
 for(const r of [{...seed,certificate:'manual'},{...seed,id:'custom-id'},{...seed,status:'Approved'}])assert.equal(clearLegacySampleNumber(r),r);
});
test('approval requires a number, an active signatory without a review checklist',()=>{assert.deepEqual(Object.keys(decisionErrors({certificate:' ',signatory:'Former reviewer',checks:[true,false,true]})),['certificate','signatory']);assert.deepEqual(decisionErrors({certificate:'ab1234cd56',signatory:'Alex Morgan',checks:[false,false,false]}),{});});
test('EUR1 and Arab C of O enforce their own certificate number formats',()=>{
  for(const valid of ['A1234567','b00000000'])assert.equal(certificateNumberError('eur',valid),'');
  for(const invalid of ['A123456','AB12345678','A123456789','A1234-567',''])assert.match(certificateNumberError('eur',invalid),/1 letter followed by 7 to 8 digits/);
  for(const valid of ['A123456','ab000000000'])assert.equal(certificateNumberError('arab',valid),'');
  for(const invalid of ['A12345','ABC123456','A1234567890','12AB34567',''])assert.match(certificateNumberError('arab',invalid),/1 or 2 letters followed by 6 to 9 digits/);
});
test('combined certificate applications retain and print one number per document',()=>{
  const record={id:'pending',status:'Pending',documents:['Arab Certificate of Origin','EUR1'],certificate:'AB123456'};
  const numbered=ensureCertificateNumber(record,[],undefined,()=> 'e00000001');
  assert.equal(certificateForPrint(numbered,'arab'),'AB123456');
  assert.equal(certificateForPrint(numbered,'eur'),'e00000001');
  assert.deepEqual(certificateNumberErrors(numbered),[]);
  assert.deepEqual(certificateNumberErrors({...numbered,certificate:'bad'}).map(error=>error.key),['certificate-arab']);
});
test('certificate dates default in local time without replacing existing dates',()=>{
  const now=new Date(2026,10,20,23,45);
  const record={docs:['coo','eur'],issueDate:'2026-11-18',eurBox11Date:'2026-11-19'};
  assert.deepEqual(certificateDateDefaults(record,now),{stampDate:'2026-11-20',eurBox12Date:'2026-11-20'});
  assert.deepEqual(certificateDateDefaults({docs:['arab']},now),{});
});
test('only submitted demo records have an application reference',()=>{
 const {accounts}=freshWorkspace();
 const saved=addDocumentDrafts({records:makeSamples()},accounts[0]);
 const rows=linkSampleExporters(saved.records,accounts);
 assert.equal(rows.length,33);
 assert.equal(new Set(rows.filter(r=>r.status!=="Draft").map(r=>r.reference)).size,21);
 assert.equal(rows.filter(r=>r.status==='Draft').length,12);
 for(const row of rows){
  const issuer=accounts.find(account=>account.name===row.exporter);
  const issued=row.status==='Draft'?submitRecord(row,rows):row;
  const [account,digits,code]=issued.reference.split('/');
  assert.equal(account,issuer.reference);
  assert.match(digits,row.service==='eXpress'?/^[0-9]{9}X$/:/^[0-9]{9}$/);
  assert.equal(code,DOCS[row.document]);
  if(row.status==='Draft'){
   assert.equal(row.submittedAt,null);
   assert.equal(row.reference,'');
   assert.equal(referenceLabel(row),row.yourReference);
   assert.equal(row.certificate,'');
   assert.notEqual(submitRecord(row,rows).reference,row.reference);
  }
 }
 assert.deepEqual(linkSampleExporters(rows,accounts),rows);
});
test('repair old sample IDs without changing user drafts, submitted numbers or personal references',()=>{
 const {accounts}=freshWorkspace();
 const [sample]=addDocumentDrafts({},accounts[0]).records;
 const legacy={...sample,reference:'DRAFT-SAMPLE-COO',yourReference:'Order 312',notes:'Do not erase'};
 const other={...legacy,id:'copied-draft',reference:'DRAFT-review'};
 const submitted={...sample,id:'sample-0',reference:'DEM0053205/012345678X/E',exporter:'Harbour Engineering Ltd',exporterAccount:'DEM0053205',status:'Approved',certificate:'ABC',service:'eXpress'};
 const changed={...sample,reference:'DEM0053204/123456789/A',service:'eXpress'};
 const [draft,copy,approved]=linkSampleExporters([legacy,other,submitted],accounts);
 assert.equal(draft.reference,'');
 assert.equal(draft.yourReference,'Order 312');
 assert.equal(draft.notes,legacy.notes);
 assert.equal(copy.reference,'');assert.equal(copy.yourReference,other.yourReference);
 assert.equal(approved.certificate,'ABC');
 assert.equal(approved.reference,submitted.reference);
 assert.equal(linkSampleExporters([changed],accounts)[0].reference,'');
});
test('temporary numbering belongs to NL only and a DEM reference requires submission',()=>{
 for(const country of ['en','ie','mt','ca','et','nl']){
  const provisional=draftReference(country);
  if(country==='nl')assert.match(provisional,/^DRAFT-[a-z0-9]{10}$/);
  else assert.equal(provisional,'');
  for(const status of ['Draft','Archive']){
   const old={id:'copied',status,previousStatus:'Draft',reference:'DEM0053204/001234567X/E',yourReference:'PO-54',document:'UK Certificate of Origin',service:'eXpress'};
   const cleaned=prepareDraft(old,country);
   assert.equal(cleaned.yourReference,'PO-54');
   if(country==='nl')assert.match(cleaned.reference,/^DRAFT-[a-z0-9]{10}$/);
   else assert.equal(cleaned.reference,'');
   assert.equal(prepareDraft(cleaned,country),cleaned);
   const submitted=submitRecord({...cleaned,status:'Draft'},[],country);
   assert.match(submitted.reference,/^DEM0053204\/[0-9]{9}X\/E$/);
   assert.equal(prepareDraft(submitted,country),submitted);
  }
 }
});
