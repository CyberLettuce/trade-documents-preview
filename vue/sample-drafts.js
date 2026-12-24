import {applicationReference,draftReference,earlierSampleDecision,makeSamples,number10} from './model.js?v=monthly-samples-3';
import {portal} from './edition.js';
import {sampleFields} from './sample-fields.js';

export const SAMPLE_DRAFTS_VERSION = 4;
const pendingCarnetId='sample-pending-carnet';
const documents = [
  ['coo', 'UK Certificate of Origin'], ['arab', 'Arab Certificate of Origin'],
  ['eur', 'EUR1'], ['eurmed', 'EUR-MED'], ['ata', 'ATA Carnet'],
  ['iic', 'Import certificate'], ['invoice', 'Commercial invoice'], ['upload', 'Uploaded document']
];

function pendingCarnet(ata,used,country) {
  const submittedAt=ata.updatedAt;
  return {...ata,id:pendingCarnetId,reference:applicationReference(ata,used),
    yourReference:'SAMPLE-PENDING-ATA',status:'Pending',paid:true,
    submittedAt,confirmed:true,ataConfirmed:true,certificate:country==='nl'?number10():'',
    files:[{id:'sample',name:'stamp-sample.pdf',type:'application/pdf',stamp:'none'}],
    history:[{title:'Submitted to chamber',at:submittedAt}]};
}

export function sampleDocumentDrafts(account, at=new Date().toISOString(), country=portal.id) {
  return documents.map(([code,document])=>({
    ...sampleFields(document,code,at,false),
    id:'sample-draft-20261117-'+code, exporterAccount:account.reference, accountId:account.id,
    reference:draftReference(country), yourReference:'SAMPLE-'+code.toUpperCase()+'-'+at.slice(0,4),
    status:'Draft',exporter:account.name,exporterAddress:account.address,
    consignee:'Sample Exhibition & Trading Co.',service:'Standard',certificate:'',owner:'',signatory:'',
    submittedAt:null,updatedAt:at,paid:false,visited:[],editorStep:'setup',history:[{title:'Sample draft created',at}]
  }));
}

function completedCarnet(ata,used) {
  const submittedAt=new Date(Date.parse(ata.updatedAt)-75*60000).toISOString();
  return {...ata,id:'sample-completed-carnet-20261117',reference:applicationReference(ata,used),
    yourReference:'SAMPLE-COMPLETED-ATA',status:'Approved',certificate:'sampleata1',paid:true,
    owner:'Alex Morgan',signatory:'Alex Morgan',confirmed:true,ataConfirmed:true,
    submittedAt,decidedAt:ata.updatedAt,decisionBy:'Alex Morgan',handledMinutes:75,
    eCarnetId:'DEMO-ATA-'+ata.updatedAt.slice(0,4)+'-001',eCarnetPin:'482615',eCarnetStatus:'Issued',
    history:[{title:'Submitted to chamber',at:submittedAt},{title:'Sample carnet approved',at:ata.updatedAt}]};
}

// Only the first release's untouched, identifiable fixtures are eligible. An edit
// advances updatedAt, while opening a draft can change just its visited steps.
function originalExample(row,example) {
  if(!example||row.document!==example.document||row.status!==example.status||
     row.history?.length!==1||row.notes||row.comments?.length||row.pdf||
     row.files?.some(f=>f.id!=='sample'||f.stampedId||f.stamps?.length))return false;
  const event=row.history[0], match=/^sample-(\d+)$/.exec(row.id);
  if(match){
    const i=Number(match[1]);
    return row.yourReference==='EXP-2026-'+(1047+i)&&row.exporter===example.exporter&&
      row.updatedAt===new Date(Date.UTC(2026,10,16,12)-i*1200000).toISOString()&&
      event.at===new Date(Date.UTC(2026,10,16,8)-i*1350000).toISOString();
  }
  if(!row.sample||row.accountId!==example.accountId||row.updatedAt!==event.at)return false;
  return row.status==='Draft'?
    event.title==='Sample draft created'&&row.yourReference===example.yourReference.replace(/-\d{4}$/,'-2026'):
    event.title==='Sample carnet approved'&&row.yourReference==='SAMPLE-COMPLETED-ATA'&&row.certificate==='sampleata1';
}

// Version 2 spaced examples 85 minutes apart. Recover the original seed
// date so reopening an older workspace never moves a decision forward.
function spreadOriginalDecision(row,example){
  const match=/^sample-(\d+)$/.exec(row.id);
  if(!match||!row.sample||!example?.decidedAt||row.status!==example.status||
     row.document!==example.document||row.owner!==example.owner||row.decisionBy!==example.decisionBy||
     row.handledMinutes!==example.handledMinutes||row.updatedAt!==row.decidedAt||
     Date.parse(row.updatedAt)-Date.parse(row.submittedAt)!==row.handledMinutes*60000||
     row.history?.length!==2||row.history[0].at!==row.submittedAt||row.history[1].at!==row.decidedAt||
     row.history.some((event,i)=>event.title!==example.history[i].title)||
     row.notes||row.comments?.length||row.pdf||
     row.files?.some(f=>f.id!=='sample'||f.stampedId||f.stamps?.length))return row;

  const index=Number(match[1]),invoice=row.invoices?.[0];
  if(row.yourReference!=='EXP-'+row.submittedAt.slice(0,4)+'-'+(1047+index)||
     row.invoiceDate!==row.submittedAt.slice(0,10)||row.invoices?.length!==1||
     invoice?.id!==example.invoices[0].id||invoice.number!==example.invoiceNumber||
     invoice.date!==row.invoiceDate)return row;
  const seed=new Date(Date.parse(row.updatedAt)+(15+index*85)*60000);
  const updatedAt=earlierSampleDecision(index,seed);
  if(!updatedAt)return row;
  const submittedAt=new Date(Date.parse(updatedAt)-row.handledMinutes*60000).toISOString();
  const invoiceDate=submittedAt.slice(0,10);
  return {...row,submittedAt,updatedAt,decidedAt:updatedAt,invoiceDate,
    invoices:[{...invoice,date:invoiceDate}],
    history:[{...row.history[0],at:submittedAt},{...row.history[1],at:updatedAt}]};
}

export function addDocumentDrafts(saved,account,country=portal.id,asOf=new Date()){
  if(saved.sampleDraftsVersion>=SAMPLE_DRAFTS_VERSION)return saved;
  const records=saved.records||[],ids=new Set(records.map(r=>r.id)),used=new Set(records.map(r=>r.reference));
  const drafts=sampleDocumentDrafts(account,asOf.toISOString(),country);
  const ata=drafts.find(r=>r.document==='ATA Carnet');
  // Append the new example once. A decision or deletion must survive future visits.
  const pending=ids.has(pendingCarnetId)?[]:[pendingCarnet(ata,used,country)];
  if(saved.sampleDraftsVersion===3)return {...saved,records:[...records,...pending],sampleDraftsVersion:SAMPLE_DRAFTS_VERSION};
  const extra=[...drafts,completedCarnet(ata,used)];
  // Version 1 already supplied these records. Never recreate a deleted example.
  const missing=saved.sampleDraftsVersion>=1?[]:extra.filter(r=>!ids.has(r.id));
  const examples=new Map([...makeSamples(country,asOf),...extra].map(r=>[r.id,r]));
  const refreshed=records.map(row=>{
    const example=examples.get(row.id);
    if(saved.sampleDraftsVersion===2)return spreadOriginalDecision(row,example);
    if(!originalExample(row,example))return row;
    return {...row,...example,reference:row.reference, yourReference:row.yourReference,
      ...(row.status==='Draft'?{editorStep:row.editorStep||'setup',visited:row.visited||[]}:
        {certificate:row.certificate||example.certificate})};
  });
  return {...saved,records:[...missing,...refreshed,...pending],sampleDraftsVersion:SAMPLE_DRAFTS_VERSION};
}
