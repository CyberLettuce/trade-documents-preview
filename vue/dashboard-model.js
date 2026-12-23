import {queueMatches} from './parity-model.js?v=dashboard-work-1';
import {eligiblePrintActions} from './approved-actions.js?v=2026-11-20-certificate-review-r1';
import {waitingOrder} from './interface-model.js?v=2026-12-17-samples';

const updated=record=>Date.parse(record.updatedAt)||Date.parse(record.submittedAt)||0;
const newestFirst=(a,b)=>updated(b)-updated(a);
const day=86400000;

export function dateKey(now){
  const d=new Date(now);
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}

export function renewalDays(account,today){
  if(account?.status!=='Active'||!account.renewal)return null;
  const days=(Date.parse(account.renewal)-Date.parse(today))/day;
  return Number.isFinite(days)&&days<30?days:null;
}

export function rejectionReason(record){
  const latest=record.history?.findLast(entry=>entry.title?.startsWith('Rejected: '));
  return latest?.title.slice(10).trim()||record.rejectionReason?.trim()||'';
}

// A stamped attachment must open its saved copy, never the unsigned application.
export function printable(record){
  if(!['Approved','Auto Accepted'].includes(record.status))return null;
  const file=record.files?.find(f=>f.stampedId);
  if(file&&!record.printAccess?.stampOriginal?.used)return {record,file};
  if(record.files?.some(f=>f.stampedId)||record.document==='Uploaded document')return null;
  if(eligiblePrintActions(record).includes('oneTime')&&!record.printAccess?.oneTime?.used)return {record};
  return null;
}

export function exporterWork(visible){
  const records=visible.filter(r=>r.status!=='Archive').sort(newestFirst);
  const rejected=records.filter(r=>r.status==='Rejected');
  const draft=records.find(r=>r.status==='Draft');
  let print=null;
  for(const r of records){
    const item=printable(r);
    if(item?.file){print=item;break}
    if(item&&!print)print=item;
  }
  const featured=new Set([rejected[0],draft,print?.record]);
  return {rejected,draft,print,recent:records.filter(r=>!featured.has(r)).slice(0,5)};
}

export function chamberWork(visible,claims,officer,now){
  const pending=visible.filter(r=>r.status==='Pending').sort(waitingOrder);
  const unassigned=pending.filter(r=>!r.owner);
  const mine=pending.filter(r=>r.owner===officer);
  const inProgress=visible.filter(r=>r.status==='In Progress'&&r.owner===officer).sort(newestFirst);
  const unpaid=pending.filter(r=>queueMatches(r,'unpaid',officer,now));
  const waiting=pending.filter(r=>queueMatches(r,'waiting24',officer,now));
  const open=claims.filter(c=>c.status==='Open');
  const today=dateKey(now);
  const overdue=open.filter(c=>c.nextDue&&c.nextDue<today).sort((a,b)=>a.nextDue.localeCompare(b.nextDue));
  return {pending,unassigned,mine,inProgress,unpaid,waiting,open,overdue,next:mine[0]||unassigned[0]};
}
