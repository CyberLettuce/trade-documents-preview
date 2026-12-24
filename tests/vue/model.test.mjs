import {reportMatches} from '../../vue/parity-model.js';
import {addDocumentDrafts} from '../../vue/sample-drafts.js';
import {linkSampleExporters} from '../../vue/interface-model.js';
import {freshWorkspace} from '../../vue/workspace-model.js';
import test from'node:test';import assert from'node:assert/strict';
import{makeSamples,clearLegacySampleNumber,draftReference,prepareDraft,referenceLabel,number10,submitRecord,decisionErrors,OFFICERS,DOCS}from'../../vue/model.js';
import {certificateForPrint,certificateNumberError,certificateNumberErrors,ensureCertificateNumber} from '../../assets/certificate-numbering2.js';
import {certificateDateDefaults} from '../../assets/chamber-certificate-review.js';
test('sample queue covers multiple users, ownership and automatic acceptance',()=>{const rows=makeSamples('nl');assert.equal(new Set(rows.map(r=>r.id)).size,24);for(const state of ['Pending','In Progress','Draft','Approved','Rejected','Auto Accepted'])assert(rows.some(r=>r.status===state));assert(rows.some(r=>r.status==='In Progress'&&r.owner==='Taylor Smith'));for(const user of OFFICERS)assert(rows.some(r=>r.owner===user&&r.status==='Approved'));});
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
 assert.equal(rows.length,34);
 assert.equal(new Set(rows.filter(r=>r.status!=="Draft").map(r=>r.reference)).size,22);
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

import {applicationErrors,normaliseApplication} from '../../vue/form-model.js';

test('all portal examples meet current document rules without accepting draft declarations',()=>{
 const ws=freshWorkspace(), at=new Date('2027-03-12T11:00:00Z');
 for(const country of ['en','ca','ie','mt','et','nl']){
  const saved=addDocumentDrafts({records:makeSamples(country,at)},ws.accounts[0],country,at);
  assert.equal(saved.records.length,34);
  assert.equal(saved.records.some(r=>r.status==='Auto Accepted'),country==='nl');
  assert.equal(new Set(saved.records.filter(r=>r.status==='Draft').map(r=>r.document)).size,8);
  for(const row of saved.records){
   const r=normaliseApplication(row,ws),draft=r.status==='Draft';
   const expected=draft?(r.document==='ATA Carnet'?['confirmed','ataConfirmed']:['confirmed']):[];
   assert.deepEqual(applicationErrors(r,ws).map(e=>e.field),expected,country+' '+r.id);
   assert.ok(!Object.hasOwn(r,'priority'));
   assert.ok(Date.parse(r.updatedAt)<=at.getTime());
   if(!r.decidedAt)assert.ok(Date.parse(r.updatedAt)>at.getTime()-48*3600000);
   if(draft){
    assert.equal(Boolean(r.reference),country==='nl');
    assert.equal(r.certificate,'');
    assert.equal(r.submittedAt,null);
   }else{
    assert.ok(r.reference.startsWith(r.exporterAccount+'/'));
    assert.ok(r.reference.endsWith('/'+DOCS[r.document]));
    if(['Pending','In Progress'].includes(r.status))assert.equal(Boolean(r.certificate),country==='nl');
    if(['Approved','Auto Accepted'].includes(r.status))assert.ok(r.certificate&&r.signatory);
    if(r.certificate)assert.deepEqual(certificateNumberErrors(r),[]);
   }
  }
 }
});

test('pending carnet is added once without reopening a processed record or replacing user work',()=>{
 const account=freshWorkspace().accounts[0],at=new Date('2027-03-12T11:00:00Z');
 for(const country of ['en','ca','ie','mt','et','nl']){
   const old=makeSamples(country,at).find(r=>r.document==='ATA Carnet'&&r.status==='Pending');
   old.status='Approved';
   old.notes='Keep this record';
   const saved={sampleDraftsVersion:3,records:[old]};
   const updated=addDocumentDrafts(saved,account,country,at);
   assert.equal(updated.records.length,2);
   assert.equal(updated.records[0],old);
   const row=updated.records[1];
   assert.equal(row.document,'ATA Carnet');
   assert.equal(row.status,'Pending');
   assert.equal(row.owner,'');
   assert.equal(row.accountId,account.id);
   assert.equal(row.yourReference,'SAMPLE-PENDING-ATA');
   assert.ok(row.reference.endsWith('/N')&&row.reference!==old.reference);
   assert.equal(row.files[0].type,'application/pdf');
   assert.equal(Boolean(row.certificate),country==='nl');
   row.status='Rejected';
   assert.equal(addDocumentDrafts(updated,account,country,at),updated);
   assert.equal(addDocumentDrafts({...updated,sampleDraftsVersion:3},account,country,at).records.length,2);
   updated.records.pop();
   assert.equal(addDocumentDrafts(updated,account,country,at).records.length,1);
 }
});

test('upgrade refreshes pristine examples only once and keeps submitted references and user work',()=>{
 const ws=freshWorkspace(),at=new Date('2026-12-21T12:00:00Z');
 const original={...makeSamples()[0],yourReference:'EXP-2026-1047',updatedAt:'2026-11-16T12:00:00.000Z',
    history:[{title:'Submitted to chamber',at:'2026-11-16T08:00:00.000Z'}],originBasis:[],evidence:''};
 const draft=addDocumentDrafts({},ws.accounts[0],'en',at).records[0];
 const edited={...draft,exporter:'',visited:['setup'],updatedAt:'2026-12-21T12:10:00.000Z'};
 const submitted={...draft,id:'sample-draft-20261117-invoice',document:'Commercial invoice',status:'Pending'};
 const manual={...original,id:'copy-1',sample:true,notes:'Keep these notes'};
 const saved={sampleDraftsVersion:1,records:[original,edited,submitted,manual]};
 const upgraded=addDocumentDrafts(saved,ws.accounts[0],'en',at);
 assert.equal(upgraded.records.at(-1).id,'sample-pending-carnet');
 const [renewed,...rest]=upgraded.records.slice(0,-1);
 assert.equal(renewed.reference,original.reference);
 assert.equal(renewed.evidence,'post');
 assert.ok(renewed.originBasis.length);
 assert.equal(rest.length,3);
 rest.forEach((r,i)=>assert.equal(r,saved.records[i+1]));
 assert.equal(addDocumentDrafts(upgraded,ws.accounts[0]),upgraded);
});

test('monthly report examples span four calendar months with consistent event and invoice dates',()=>{
 const account=freshWorkspace().accounts[0];
 for(const country of ['en','ca','ie','mt','et','nl']){
  for(const date of ['2027-01-01T00:01:00Z','2028-02-29T16:30:00Z','2027-03-12T11:00:00Z']){
   const at=new Date(date);
   const {records}=addDocumentDrafts({records:makeSamples(country,at)},account,country,at);
   const reported=records.filter(r=>reportMatches(r));
   assert.equal(reported.length,22);
   const counts=[3,2,1,0].map(offset=>{
    const month=at.getUTCMonth()-offset,year=at.getUTCFullYear();
    const from=new Date(Date.UTC(year,month,1)).toISOString().slice(0,10);
    const to=new Date(Date.UTC(year,month+1,0)).toISOString().slice(0,10);
    return reported.filter(r=>reportMatches(r,{from,to})).length;
   });
   assert.equal(counts.reduce((a,b)=>a+b),22);
   assert.ok(counts.every(n=>n>0));
   if(date.startsWith('2027-03'))assert.deepEqual(counts,[3,4,3,12]);
   for(const r of reported.filter(r=>r.decidedAt)){
    assert.equal(Date.parse(r.decidedAt)-Date.parse(r.submittedAt),r.handledMinutes*60000);
    assert.equal(r.updatedAt,r.decidedAt);
    assert.deepEqual(r.history.map(h=>h.at),[r.submittedAt,r.updatedAt]);
    if(r.id.startsWith('sample-completed-'))continue;
    assert.equal(r.invoiceDate,r.submittedAt.slice(0,10));
    assert.equal(r.invoices[0].date,r.invoiceDate);
   }
  }
 }
});

test('version 2 upgrades only original sample decisions, once, anchored to their original workspace',()=>{
 const account=freshWorkspace().accounts[0],at=new Date('2027-01-15T12:00:00Z');
 const samples=makeSamples('nl',at);
 function previous(i){
  const r=samples[i],updatedAt=new Date(at.getTime()-(15+i*85)*60000).toISOString();
  const submittedAt=new Date(Date.parse(updatedAt)-r.handledMinutes*60000).toISOString();
  const invoiceDate=submittedAt.slice(0,10);
  return {...r,updatedAt,submittedAt,decidedAt:updatedAt,invoiceDate,
   yourReference:'EXP-2027-'+(1047+i),invoices:[{...r.invoices[0],date:invoiceDate}],
   history:[{...r.history[0],at:submittedAt},{...r.history[1],at:updatedAt}]};
 }
 const original=previous(4);
 const keep=[samples[0],samples[5],{...previous(2),notes:'Chamber note'},
   {...previous(7),updatedAt:at.toISOString()},{...previous(10),id:'copy-1'},
   {...previous(13),sample:false},{...previous(14),invoiceDate:'2026-12-30'},
   {...previous(16),files:[{id:'upload-1'}]},{...previous(19),yourReference:'My order'}];
 const saved={sampleDraftsVersion:2,records:[original,...keep]};
 const upgraded=addDocumentDrafts(saved,account,'nl',new Date('2027-04-23T11:00:00Z'));
 assert.equal(upgraded.records.at(-1).id,'sample-pending-carnet');
 const [moved,...rest]=upgraded.records.slice(0,-1);
 assert.equal(moved.updatedAt,samples[4].updatedAt);
 assert.equal(moved.submittedAt,samples[4].submittedAt);
 assert.equal(moved.invoiceDate,samples[4].invoiceDate);
 assert.deepEqual(moved.invoices,samples[4].invoices);
 assert.deepEqual(moved.history,samples[4].history);
 for(const key of ['reference','yourReference','certificate','status'])assert.equal(moved[key],original[key]);
 assert.equal(rest.length,keep.length);
 rest.forEach((row,i)=>assert.equal(row,keep[i]));
 assert.equal(addDocumentDrafts(upgraded,account,'nl'),upgraded);
});
