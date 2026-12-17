import {schemas} from './workspace-model.js?v=2026-11-20-acceptance-r1';

export function visibleContent(blocks,locale,now=new Date()) {
  const today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
  return blocks.filter(block=>block.visible&&(!block.expires||block.expires>=today)).map(block=>{
    const local=block.translations?.[locale];
    if(!local)return block;
    return {...block,title:local.title?.trim()||block.title,body:local.body?.trim()||block.body};
  });
}

// Sample exporters share one demo login. The business that issued each reference
// is separate from the login, and is linked by ID once the fixture is recognised.
export function linkSampleExporters(records,accounts) {
  return records.map(record=>{
    const m=/^sample-(\d+)$/.exec(record.id);
    if (!m || record.sampleExporterId || record.status==='Draft' || +m[1]>=24) return record;
    const i=Number(m[1]);
    const source='DEM005320'+(4+i%4)+'/'+String(100000001+i*3751341).padStart(9,'0')+(i%3===0?'X':'')+'/';
    if (!record.reference?.startsWith(source)) return record;
    const account=accounts.find(row=>row.id==='account-'+(2+i%4)&&row.name===record.exporter&&(row.chamber||'demo')===(record.chamber||'demo'));
    if (!account || !account.reference) return record;
    return {...record,sampleExporterId:account.id,exporterAccount:account.reference,
      reference:account.reference+record.reference.slice(record.reference.indexOf('/'))};
  });
}

export function recordContents({updatedAt,editorStep,visited,...fields}) {
  return JSON.stringify(fields);
}

export function priorityOrder(a,b) {
  return Number(!!b.priority)-Number(!!a.priority) || Date.parse(a.submittedAt||a.updatedAt)-Date.parse(b.submittedAt||b.updatedAt);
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
