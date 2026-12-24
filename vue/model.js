import {sampleFields} from './sample-fields.js';
import {portal,siteKey} from './edition.js';
import {certificateTypes,certificateOnRecord,ensureCertificateNumber} from '../assets/certificate-numbering2.js?v=2026-11-20-certificate-review-r1';
export const STORAGE=siteKey('trade-documents-vue-comparison-v1');
export const DOCS={'UK Certificate of Origin':'E','Arab Certificate of Origin':'A',EUR1:'U','EUR-MED':'M','ATA Carnet':'N','Import certificate':'G','Commercial invoice':'I','Uploaded document':'E'};
export const OFFICERS=['Alex Morgan','Taylor Smith','Casey Williams'];
// The application reference is independent of the Chamber's document number.
export const usesAutomaticNumbers=(country=portal.id)=>country==='nl';
export const certificatePlaceholder=usesAutomaticNumbers()?'Assigned on submission':'—';
export function draftReference(country=portal.id){
  return usesAutomaticNumbers(country)?'DRAFT-'+number10():'';
}
// Keep the queue and the application details in sync, including multi-document packs.
export function documentNumbersFor(record){
  if(isDraft(record))return [];
  const types=certificateTypes(record);
  if(types.length){
    const names={coo:'UK C of O',arab:'Arab C of O',eur:'EUR1'};
    return types.map(type=>({type,label:types.length>1?names[type]:'',value:certificateOnRecord(record,type).trim()}));
  }
  const carnet=(record.documents||[record.document]).includes('ATA Carnet');
  return [{type:carnet?'ata':'',label:'',value:String(record.certificate??'').trim()}];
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
// Closed examples supply the three previous calendar months. Keep the live
// queue, drafts and a mix of recent decisions on their original timeline.
const earlierDecisions=new Map([
  // Sample index -> [months ago, day of month, UTC hour]
  [2,[1,24,15]], [4,[1,16,11]], [7,[1,6,14]],
  [10,[2,26,16]], [13,[2,19,12]], [14,[2,12,10]], [16,[2,4,15]],
  [19,[3,22,16]], [20,[3,15,12]], [22,[3,7,11]]
]);
export function earlierSampleDecision(index,asOf){
  const slot=earlierDecisions.get(index);
  if(!slot)return null;
  const [months,day,hour]=slot;
  const date=new Date(Date.UTC(asOf.getUTCFullYear(),asOf.getUTCMonth()-months,day,hour,index*7%60));
  // Use a weekday, staying safely within the intended month.
  const weekday=date.getUTCDay();
  if(weekday===0||weekday===6)date.setUTCDate(day-(weekday===0?2:1));
  return date.toISOString();
}

export function makeSamples(country=portal.id,asOf=new Date()){
  const companies=['Harbour Engineering Ltd','Northshore Exports','Green Fields Trading','Summit Manufacturing'];
  const types=Object.keys(DOCS),automatic=usesAutomaticNumbers(country),used=new Set();
  const statuses=['Pending','Approved','Rejected','Pending',automatic?'Auto Accepted':'Approved','Draft'];
  const ago=minutes=>new Date(asOf.getTime()-minutes*60000).toISOString();
  return Array.from({length:24},(_,i)=>{
    const document=types[i%types.length],service=i%3===0?'eXpress':'Standard';
    const exporterAccount='DEM005320'+(5+i%4),status=i===18?'In Progress':statuses[i%6];
    const draft=status==='Draft',approved=['Approved','Auto Accepted'].includes(status);
    const decided=approved||status==='Rejected',officer=OFFICERS[Math.floor(i/3)%3];
    const owner=draft?'':i===18?'Taylor Smith':i===3?'Casey Williams':status==='Pending'?'':officer;
    const handledMinutes=decided?38+(i%5)*41:null;
    const updatedAt=(decided&&earlierSampleDecision(i,asOf))||ago(15+i*85);
    const created=decided?new Date(Date.parse(updatedAt)-handledMinutes*60000).toISOString():updatedAt;
    const history=[{title:draft?'Draft prepared':'Submitted to chamber',at:created}];
    const decisionBy=status==='Auto Accepted'?'Automatic':owner;
    if(decided)history.push({title:status+' · '+decisionBy,at:updatedAt});
    const reference=draft?draftReference(country):applicationReference({document,service,exporterAccount},used);
    return {...sampleFields(document,String(1047+i),created,!draft),
      id:'sample-'+i,reference,exporterAccount,yourReference:'EXP-'+created.slice(0,4)+'-'+(1047+i),
      exporter:companies[i%4],consignee:['Sample Trading Co.','Alpine Imports AG','Sample Gulf Trading LLC'][i%3],
      service,status,paid:!draft&&(approved||i%5!==0),owner,submittedAt:draft?null:created,updatedAt,
      certificate:approved||(!draft&&automatic)?sampleCertificate(i,document):'',
      signatory:approved?officer:'',checks:[false,false,false],pdf:null,history,handledMinutes,
      ...(decided?{decidedAt:updatedAt,decisionBy}:{}),
      ...(status==='Rejected'?{rejectionReason:'Please check the consignee details against the order and resubmit.'}:{}),
      ...(approved&&document==='ATA Carnet'?{eCarnetId:'DEMO-ATA-'+created.slice(0,4)+'-'+(100+i),eCarnetPin:'482619',eCarnetStatus:'Issued'}:{})
    };
  });
}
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
