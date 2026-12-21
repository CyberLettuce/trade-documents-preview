import {portal,siteKey} from './edition.js';
import {certificateTypes,ensureCertificateNumber} from '../assets/certificate-numbering2.js?v=2026-11-20-certificate-review-r1';
export const STORAGE=siteKey('trade-documents-vue-comparison-v1');
export const DOCS={'UK Certificate of Origin':'E','Arab Certificate of Origin':'A',EUR1:'U','EUR-MED':'M','ATA Carnet':'N','Import certificate':'G','Commercial invoice':'I','Uploaded document':'E'};
export const OFFICERS=['Alex Morgan','Taylor Smith','Casey Williams'];
// The application reference is independent of the Chamber's document number.
export const usesAutomaticNumbers=(country=portal.id)=>country==='nl';
export const certificatePlaceholder=usesAutomaticNumbers()?'Assigned on submission':'—';
export function draftReference(country=portal.id){
  return usesAutomaticNumbers(country)?'DRAFT-'+number10():'';
}
export function isDraft(record){
  return record.status==='Draft'||(record.status==='Archive'&&record.previousStatus==='Draft');
}
// A draft's identity is its internal id. An issued reference only belongs to a submission.
export function prepareDraft(record,country=portal.id){
  if(!isDraft(record))return record;
  const old=record.reference||'';
  if(usesAutomaticNumbers(country)&&/^DRAFT-[a-z0-9]{10}$/.test(old))return record;
  if(old&&!/^(?:DRAFT-|DEM[^/]*\/\d{9}X?\/)/i.test(old))return record;
  const reference=draftReference(country);
  return old===reference?record:{...record,reference};
}
export function referenceLabel(record){
  return record.reference||record.yourReference?.trim()||'Draft';
}
function sampleCertificate(i,document){
  if(document==='EUR1')return 'e'+(10000000+i);
  if(document==='Arab Certificate of Origin')return 'ab'+(10000000+i);
  return ('a'+(750210+i).toString(36)+'m'+(21890+i).toString(36)).slice(0,10);
}
export function clearLegacySampleNumber(record){
  // Older demo queues prefilled these specific samples. Never clear issued or user-entered numbers.
  if(usesAutomaticNumbers()||!['Pending','In Progress'].includes(record.status))return record;
  const seed=/^sample-(\d+)$/.exec(record.id);
  if(!seed||Number(seed[1])>=24||record.certificate!==sampleCertificate(Number(seed[1]),record.document))return record;
  return {...record,certificate:''};
}
export function makeSamples(){
  const companies=['Harbour Engineering Ltd','Northshore Exports','Green Fields Trading','Summit Manufacturing'],destinations=['Germany','France','Saudi Arabia','Canada','United Arab Emirates','Switzerland'],types=Object.keys(DOCS),statuses=['Pending','Approved','Rejected','Pending','Auto Accepted','Draft'];
  const used=new Set();
  return Array.from({length:24},(_,i)=>{
    const document=types[i%types.length],service=i%3===0?'eXpress':'Standard';
    const exporterAccount='DEM005320'+(5+i%4);
    const reference=statuses[i%6]==='Draft'?draftReference():applicationReference({document,service,exporterAccount},used);
    return {id:'sample-'+i,reference,exporterAccount,yourReference:'EXP-2026-'+(1047+i),document,...(types[i%types.length]==='ATA Carnet'?{exporterSignatory:'signatory-1',goodsType:'Machinery (non electrical)'}:['UK Certificate of Origin','Arab Certificate of Origin','EUR1'].includes(types[i%types.length])?{exporterSignatory:'signatory-1'}:{}),exporter:companies[i%4],consignee:['Sample Trading Co.','Alpine Imports AG','Sample Gulf Trading LLC'][i%3],destination:destinations[i%6],service,status:i===18?'In Progress':statuses[i%6],paid:i%5!==0,owner:i===18?'Taylor Smith':i===3?'Casey Williams':statuses[i%6]==='Pending'?'':OFFICERS[Math.floor(i/3)%3],submittedAt:statuses[i%6]==='Draft'?null:new Date(Date.UTC(2026,10,16,8,0)-i*1350000).toISOString(),updatedAt:new Date(Date.UTC(2026,10,16,12)-i*1200000).toISOString(),certificate:statuses[i%6]==='Draft'||(!usesAutomaticNumbers()&&statuses[i%6]==='Pending')?'':sampleCertificate(i,types[i%types.length]),signatory:statuses[i%6]==='Approved'?OFFICERS[i%3]:'',checks:[false,false,false],goods:'Precision machine components for industrial use',packages:'12 cartons',weight:'120 KG',origin:'United Kingdom',pdf:null,files:statuses[i%6]==='Draft'?[]:[{id:'sample',name:'stamp-sample.pdf',type:'application/pdf',stamp:'none'}],history:[{title:statuses[i%6]==='Draft'?'Draft prepared':'Submitted to chamber',at:new Date(Date.UTC(2026,10,16,8)-i*1350000).toISOString()}],handledMinutes:['Approved','Rejected','Auto Accepted'].includes(statuses[i%6])?38+(i%5)*41:null};
  }).map(r=>r.handledMinutes===null?r:{...r,decidedAt:new Date(Date.parse(r.submittedAt)+r.handledMinutes*60000).toISOString(),decisionBy:r.status==='Auto Accepted'?'Automatic':r.owner});}
export function number10(random=crypto.getRandomValues.bind(crypto)){const alpha='abcdefghijklmnopqrstuvwxyz',digit='0123456789',all=alpha+digit,draw=alphabet=>{let bytes=new Uint8Array(1);do{random(bytes);}while(bytes[0]>=256-256%alphabet.length);return alphabet[bytes[0]%alphabet.length];},out=[draw(alpha),draw(digit)];while(out.length<10)out.push(draw(all));for(let i=out.length-1;i>0;i--){let bytes=new Uint8Array(1);do{random(bytes);}while(bytes[0]>=256-256%(i+1));const j=bytes[0]%(i+1);[out[i],out[j]]=[out[j],out[i]];}return out.join('');}
// Sample applications and submitted records use the same account, service and document rules.
export function applicationReference({document,service,exporterAccount},used=new Set(),digits=''){
  const account=exporterAccount?.trim()||'DEM0053204';
  const code=DOCS[document];
  if(!code)throw new Error('Choose a document type before submitting.');
  const format=value=>account+'/'+value+(service==='eXpress'?'X':'')+'/'+code;
  let reference=/^[0-9]{9}$/.test(digits)?format(digits):'';
  while(!reference||used.has(reference)){
    const value=crypto.getRandomValues(new Uint32Array(1))[0];
    reference=format(String(value%1000000000).padStart(9,'0'));
  }
  used.add(reference);
  return reference;
}

export function submitRecord(record,records,country=portal.id){
  const reference=applicationReference(record,new Set(records.map(r=>r.reference)));
  const now=new Date().toISOString();
  const submitted={...record,reference,status:'Pending',submittedAt:now,updatedAt:now,certificate:record.certificate||''};
  if(!usesAutomaticNumbers(country))return submitted;
  return certificateTypes(submitted).length?ensureCertificateNumber(submitted,records):{...submitted,certificate:submitted.certificate||number10()};
}
export function decisionErrors(record){const errors={};if(!record.certificate.trim())errors.certificate='Enter a certificate or carnet number.';if(!OFFICERS.includes(record.signatory))errors.signatory='Choose an active Chamber signatory.';return errors;}
export async function pdfStore(action,id,bytes){return new Promise((resolve,reject)=>{const open=indexedDB.open(STORAGE+'-pdfs',1);open.onupgradeneeded=()=>open.result.createObjectStore('files');open.onerror=()=>reject(open.error);open.onsuccess=()=>{const db=open.result,tx=db.transaction('files',action==='put'?'readwrite':'readonly'),store=tx.objectStore('files'),request=action==='put'?store.put(bytes,id):store.get(id);let result;request.onsuccess=()=>result=request.result;tx.oncomplete=()=>{db.close();resolve(result)};tx.onerror=()=>{db.close();reject(tx.error)};};});}
