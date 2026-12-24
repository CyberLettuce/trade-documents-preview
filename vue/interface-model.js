import {applicationReference, isDraft, prepareDraft, DOCS} from './model.js?v=2026-12-17-samples';
import {schemas} from './workspace-model.js?v=2026-11-20-acceptance-r1';

export function visibleContent(blocks,locale,now=new Date()) {
  const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
  return blocks.filter(block=>!block.expires||block.expires>=today).map(block=>{
    const local=block.translations?.[locale];
    if(!local)return block;
    return {...block,title:local.title?.trim()||block.title,body:local.body?.trim()||block.body};
  });
}

// Only the original fixtures are eligible. Copies have their own IDs and may
// still carry the sample flag, so leave those and other user records alone.
function sampleIdentity(record,accounts) {
  const match=/^sample-(\d+)$/.exec(record.id);
  if(match && Number(match[1])<24){
    // Respect custom reference prefixes on imported or edited records.
    if(record.reference && !/^(?:DEM|DRAFT-|SAMPLE-|EXP-)/i.test(record.reference))return null;
    const id=record.sampleExporterId||accounts.find(a=>a.reference===record.exporterAccount)?.id||'account-'+(2+Number(match[1])%4);
    return accounts.find(a=>a.id===id&&(a.chamber||'demo')===(record.chamber||'demo'))||null;
  }
  if(!/^sample-(?:draft-20261117-(?:coo|arab|eur|eurmed|ata|iic|invoice|upload)|completed-carnet-20261117|pending-carnet)$/.test(record.id))return null;
  return accounts.find(a=>a.id===record.accountId)||null;
}

export function linkSampleExporters(records,accounts) {
  records=records.map(record=>prepareDraft(record));
  const issuers=records.map(record=>sampleIdentity(record,accounts));
  const used=new Set(records.filter((_,i)=>!issuers[i]).map(r=>r.reference));
  return records.map((record,i)=>{
    const account=issuers[i];
    if(!account?.reference||!Object.hasOwn(DOCS,record.document))return record;
    // Reuse the existing digits, even if only the service or document has changed.
    const digits=record.reference?.match(/\/(\d{9})X?\//i)?.[1];
    const reference=isDraft(record)?record.reference:applicationReference({...record,exporterAccount:account.reference},used,digits);
    if(record.reference===reference&&record.sampleExporterId===account.id&&record.exporterAccount===account.reference)return record;
    return {...record,sampleExporterId:account.id,exporterAccount:account.reference,reference};
  });
}

export function recordContents({updatedAt,editorStep,visited,...fields}) {
  return JSON.stringify(fields);
}

export function waitingOrder(a,b) {
  return Date.parse(a.submittedAt||a.updatedAt)-Date.parse(b.submittedAt||b.updatedAt);
}

// Shared by the notification drawer and its badge so read/dismiss preferences agree.
export function notificationItems(records, claims, accounts, preferences, dismissed = [], today = new Date().toISOString().slice(0, 10)) {
  const items = [];
  if (preferences.notifySubmitted) for (const r of records.filter(r => ['Pending', 'In Progress'].includes(r.status))) items.push({id:r.id+'-submitted',title:'Application submitted',detail:r.reference,target:'applications/'+r.id});
  if (preferences.notifyDecisions) for (const r of records.filter(r => ['Approved', 'Rejected', 'Auto Accepted'].includes(r.status))) items.push({id:r.id+'-'+r.status,title:r.status,detail:r.reference,target:'applications/'+r.id});
  if (preferences.notifyClaims) for (const c of claims.filter(c => c.status==='Open')) items.push({id:c.id,title:'Open claim',detail:c.reference,target:'claims/'+c.id});
  const cutoff = new Date(Date.parse(today)+30*86400000).toISOString().slice(0,10);
  if (preferences.notifyRenewals) for (const a of accounts.filter(a => a.renewal && a.renewal<=cutoff && a.status!=='Archived')) items.push({id:a.id+'-renewal-'+a.renewal,title:'Formal undertaking renewal due',detail:a.name,target:'exporters/'+a.id});
  return items.filter(i => !dismissed.includes(i.id));
}

export function chamberQueueAction(record, officer) {
  return ['Pending','In Progress'].includes(record.status) && (!record.owner || record.owner===officer) ? 'Review' : 'View';
}

// The dashboard count and its destination must always use the same accounts.
export function accountsNeedingAttention(accounts, today = new Date().toISOString().slice(0,10)) {
  const cutoff = new Date(Date.parse(today) + 30 * 86400000).toISOString().slice(0,10);
  return accounts.filter(a => a.status === 'Pending' || a.status === 'Suspended' ||
    (a.status === 'Active' && a.renewal && a.renewal < cutoff));
}

// Dashboard totals describe the entire queue, independent of earlier list filters.
export function dashboardQueue(tab, queueView = 'all') {
  return {tab,queueView,query:'',document:'All',service:'All',owner:'All',conditions:[],pageIndex:1,queueScroll:0};
}

export function pendingExporterDetails(record, workspace) {
  const empty={account:null,client:null,autoAccept:[]};
  if (record.status!=='Pending') return empty;
  const chamber=record.chamber||'demo';
  if (!workspace.allChambers&&chamber!==(workspace.activeChamber||'demo')) return empty;
  const accounts=workspace.accounts.filter(account=>(account.chamber||'demo')===chamber);
  // Seeded applications predate the account links and carry the sample company name.
  const account=(record.sampleExporterId ? accounts.find(row=>row.id===record.sampleExporterId) : /^sample-\d+$/.test(record.id)
    ? accounts.find(row=>row.name===record.exporter)
    : accounts.find(row=>row.id===record.accountId))??null;
  if (!account) return empty;
  const client=workspace.saved?.clients?.find(row=>row.id===record.clientId&&row.accountId===account.id)??null;
  const autoAccept=client
    ? schemas.clients.filter(field=>field.type==='checkbox'&&client[field.key]===true).map(field=>field.label)
    : [];
  return {account,client,autoAccept};
}
