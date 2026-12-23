import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chamberWork,exporterWork,printable,renewalDays,rejectionReason,dateKey} from '../../vue/dashboard-model.js';
import {queueMatches,waitMinutes} from '../../vue/parity-model.js';
import {accountsNeedingAttention} from '../../vue/interface-model.js';

const now=new Date(2026,11,23,12).getTime();
const ago=minutes=>new Date(now-minutes*60000).toISOString();
const row=(id,status,minutes=0,owner='')=>({id,status,submittedAt:ago(minutes),updatedAt:ago(minutes),owner,paid:true,document:'EUR1'});

test('my workload respects ownership, chronological order and the 24-hour queue',()=>{
 const records=[row('other','In Progress',80,'Taylor'),row('mine','In Progress',35,'Alex'),
   row('new','Pending',1439),row('older','Pending',1440),row('oldest','Pending',1920,'Taylor'),
   row('final','Approved',2900),row('paid','Pending',20,'Alex')];
 records[2].paid=false;
 const w=chamberWork(records,[],'Alex',now);
 assert.deepEqual(w.inProgress.map(r=>r.id),['mine']);
 assert.equal(w.next.id,'paid');
 assert.deepEqual(w.unassigned.map(r=>r.id),['older','new']);
 assert.deepEqual(w.waiting.map(r=>r.id),['oldest','older']);
 assert.deepEqual(w.unpaid.map(r=>r.id),['new']);
 assert.deepEqual(records.filter(r=>queueMatches(r,'waiting24','Alex',now)).map(r=>r.id),['older','oldest']);
 assert.equal(chamberWork(records,[],'Casey',now).next.id,'older');
 assert.equal(chamberWork([records[4]],[],'Alex',now).next,undefined);
 assert.equal(waitMinutes({},now),null);
 assert.equal(waitMinutes({submittedAt:ago(-2)},now),0);
});

test('only overdue open actions are highlighted, with the oldest due first',()=>{
 const open={status:'Open'};
 const claims=[{...open,nextDue:'2026-12-23'},{...open,nextDue:'2026-12-15'},
   {...open,nextDue:'2026-12-10'},{status:'Closed',nextDue:'2026-11-10'},{...open,deadline:'2026-11-11'}];
 const result=chamberWork([],claims,'Alex',now);
 assert.deepEqual(result.overdue,[claims[2],claims[1]]);
 assert.equal(result.open.length,4);
});

test('exporter tasks use current records once and leave source order alone',()=>{
 const input=[row('old','Draft',20),row('recent','Pending',1),row('new','Draft',5),
  row('archive','Archive'),row('correction','Rejected',2),row('earlier','Rejected',70)];
 const copy=structuredClone(input);
 const result=exporterWork(input);
 assert.equal(result.draft.id,'new');
 assert.equal(result.rejected[0].id,'correction');
 assert.deepEqual(result.recent.map(r=>r.id),['recent','old','earlier']);
 assert.deepEqual(input,copy);
 assert.deepEqual(exporterWork([]),{recent:[],rejected:[],draft:undefined,print:null});
});

test('approval, file identity and print restrictions determine the print shortcut',()=>{
 const r={...row('c','Approved'),document:'UK Certificate of Origin',service:'eXpress'};
 assert.equal(printable(r).record,r);
 assert.equal(printable({...r,printAccess:{oneTime:{used:true}}}),null);
 assert.equal(printable({...r,status:'Draft'}),null);
 const file={id:'original',stampedId:'stamped'};
 const stamped={...r,status:'Auto Accepted',document:'Uploaded document',files:[file]};
 assert.equal(exporterWork([r,stamped]).print.file,file);
 assert.equal(printable({...stamped,printAccess:{stampOriginal:{used:true}}}),null);
 assert.equal(printable({...stamped,status:'Rejected'}),null);
 assert.equal(printable({...stamped,files:[]}),null);
});

test('renewals share the account queue window and do not show for inactive accounts',()=>{
 const today=dateKey(now);
 assert.equal(today,'2026-12-23');
 for(const [renewal,expected] of [['2027-01-06',14],['2026-12-21',-2],['2026-12-23',0],['2027-01-22',null],['',null]]){
  const account={renewal,status:'Active'};
  assert.equal(renewalDays(account,today),expected);
  assert.equal(!!accountsNeedingAttention([account],today).length,expected!==null);
  assert.equal(renewalDays({...account,status:'Archived'},today),null);
 }
});

test('rejection reasons use the most recent decision before any sample fallback',()=>{
 assert.equal(rejectionReason({history:[{title:'Rejected: first'},{title:'Rejected: revised'}],rejectionReason:'old'}),'revised');
 assert.equal(rejectionReason({rejectionReason:'sample'}),'sample');
 assert.equal(rejectionReason({}),'');
});
