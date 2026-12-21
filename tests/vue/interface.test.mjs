import {draftNextTask,normaliseApplication} from '../../vue/form-model.js';
import {freshWorkspace} from '../../vue/workspace-model.js';
import {sampleDocumentDrafts} from '../../vue/sample-drafts.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {accountsNeedingAttention,notificationItems,dashboardQueue,chamberQueueAction,pendingExporterDetails} from '../../vue/interface-model.js';
import {interfaceLocale,formatDate} from '../../vue/workspace.js';
test('date formatting changes immediately when the interface language changes',()=>{
  for(const language of ['pt','ar','nl','et','sv','en']){interfaceLocale.value=language;assert.equal(formatDate('2026-11-17'),new Intl.DateTimeFormat(language==='en'?'en-GB':language,{day:'2-digit',month:'short',year:'numeric'}).format(new Date('2026-11-17')))}
});
test('Needs attention selects pending, suspended and active accounts with overdue or imminent renewals',()=>{
  const accounts=[
    {status:'Pending'}, {status:'Suspended'}, {status:'Active',renewal:'2026-11-16'},
    {status:'Active',renewal:'2026-12-16'}, {status:'Active',renewal:'2026-12-17'},
    {status:'Active',renewal:''}, {status:'Archived',renewal:'2026-11-16'}
  ];
  assert.deepEqual(accountsNeedingAttention(accounts,'2026-11-17'),accounts.slice(0,4));
  assert.deepEqual(accountsNeedingAttention(accounts.slice(4),'2026-11-17'),[]);
});
test('dashboard shortcuts clear stale conditions and preserve the requested queue',()=>{
  const ui={query:'no match',owner:'Taylor',document:'ATA Carnet',service:'Standard',conditions:[{field:'destination',value:'France'}],pageIndex:3,columns:{destination:false}};
  Object.assign(ui,dashboardQueue('Pending','unassigned'));
  assert.equal(ui.owner,'All');assert.equal(ui.query,'');assert.equal(ui.document,'All');assert.equal(ui.service,'All');assert.deepEqual(ui.conditions,[]);assert.equal(ui.pageIndex,1);assert.equal(ui.queueView,'unassigned');assert.deepEqual(ui.columns,{destination:false});
});
test('notification preferences, dismissal and thirty-day renewals share one source',()=>{
  const records=[{id:'pending',status:'Pending',reference:'p'},{id:'auto',status:'Auto Accepted',reference:'a'},{id:'draft',status:'Draft'}];
  const claims=[{id:'open',status:'Open'},{id:'closed',status:'Closed'}];
  const accounts=[{id:'due',status:'Active',renewal:'2026-12-17'},{id:'later',status:'Active',renewal:'2026-12-18'},{id:'gone',status:'Archived',renewal:'2026-11-01'}];
  const prefs={notifySubmitted:true,notifyDecisions:true,notifyClaims:true,notifyRenewals:true};
  assert.deepEqual(notificationItems(records,claims,accounts,prefs,[],'2026-11-17').map(i=>i.id),['pending-submitted','auto-Auto Accepted','open','due-renewal-2026-12-17']);
  assert.deepEqual(notificationItems(records,claims,accounts,{...prefs,notifySubmitted:false},['open'],'2026-11-17').map(i=>i.id),['auto-Auto Accepted','due-renewal-2026-12-17']);
});

test('Chamber queue actions distinguish reviewable work from read-only records',()=>{
  assert.equal(chamberQueueAction({status:'Pending',owner:''},'Alex'),'Review');
  assert.equal(chamberQueueAction({status:'In Progress',owner:'Alex'},'Alex'),'Review');
  assert.equal(chamberQueueAction({status:'Pending',owner:'Jordan'},'Alex'),'View');
  assert.equal(chamberQueueAction({status:'Approved',owner:'Alex'},'Alex'),'View');
});

test('Exporter draft shortcuts target the first missing application section and keep review before checkout',()=>{
  const ws=freshWorkspace();
  const sample=sampleDocumentDrafts(ws.accounts[0]).find(record=>record.document==='UK Certificate of Origin');
  const record=normaliseApplication(sample,ws);
  assert.deepEqual(draftNextTask(record,ws),{section:'review',label:'Review your application'});
  record.evidence='post';
  record.evidenceWetStamp='';
  assert.deepEqual(draftNextTask(record,ws),{section:'evidence',label:'Complete Supporting Evidence'});
  record.origin='';
  assert.equal(draftNextTask(record,ws).section,'originCountry');
  record.origin='United Kingdom';
  record.evidenceWetStamp='no';
  record.visited=['review'];
  record.deliveryId='';
  assert.equal(draftNextTask(record,ws).section,'delivery');
});

test('Pending exporter details resolve only the registered account and its linked client',()=>{
  const ws=freshWorkspace();
  const client=ws.saved.clients[0];
  Object.assign(client,{autoEUR1:true,autoCOO:false,autoLegalised:true});
  const record={id:'app-1',accountId:client.accountId,clientId:client.id,status:'Pending'};
  const details=pendingExporterDetails(record,ws);
  assert.equal(details.account.id,client.accountId);
  assert.equal(details.client,client);
  assert.deepEqual(details.autoAccept,['EUR1','Legalised Documents']);
  assert.equal(pendingExporterDetails({...record,accountId:'account-2'},ws).client,null);
  assert.equal(pendingExporterDetails({...record,status:'Approved'},ws).account,null);
  assert.equal(pendingExporterDetails({...record,chamber:'north'},ws).account,null);
  assert.equal(pendingExporterDetails({...record,id:'sample-2',exporter:ws.accounts[1].name},ws).account,ws.accounts[1]);
});
