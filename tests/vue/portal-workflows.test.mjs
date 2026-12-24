import test from 'node:test';
import assert from 'node:assert/strict';
import {freshWorkspace} from '../../vue/workspace-model.js';
import {makeSamples} from '../../vue/model.js';
import {linkSampleExporters,recordContents,pendingExporterDetails,waitingOrder,visibleContent} from '../../vue/interface-model.js';
import {reportMatches} from '../../vue/parity-model.js';
import {columnAlignment,useColumnSort} from '../../vue/chamber-sort.js';

test('table alignment follows the field even when headings are translated or reordered',()=>{
 for(const field of ['name','reference','document','Documents','title','code']){
  assert.equal(columnAlignment(field),'start',field);
 }
 for(const field of ['at','date','deadline','renewal','Updated','owner','Chamber User','user','status','Status','Payment','processing','nextAction','exporterSignatory']){
  assert.equal(columnAlignment(field),'center',field);
 }
 for(const field of ['documents','time','fee','Net','VAT','Total','Value']){
  assert.equal(columnAlignment(field),'end',field);
 }
});

test('seed references agree with the issuing account without altering custom records',()=>{
 const ws=freshWorkspace(),seeds=makeSamples();
 const list=linkSampleExporters(seeds,ws.accounts);
 for(const record of list.filter(r=>r.status==='Pending')){
  const details=pendingExporterDetails(record,ws);
  assert.equal(details.account.reference,record.reference.split('/')[0]);
  assert.equal(details.account.id,record.sampleExporterId);
 }
 assert.deepEqual(linkSampleExporters(list,ws.accounts),list);
 const custom={...seeds[0],reference:'OTHER/01234567/E'};
 assert.equal(linkSampleExporters([custom],ws.accounts)[0],custom);
});
test('opening or navigating a draft is distinct from an actual edit',()=>{
 const r=makeSamples()[0];
 assert.equal(recordContents(r),recordContents({...r,editorStep:'goods',visited:['setup'],updatedAt:'later'}));
 assert.notEqual(recordContents(r),recordContents({...r,signatory:'New signer'}));
});
test('oldest first regardless of legacy priority is the initial queue order. Column sort persists across remounts',()=>{
 const rows=makeSamples().filter(r=>r.status==='Pending').sort(waitingOrder);
 assert.deepEqual(rows.slice(0,2).map(r=>r.id),['sample-21','sample-15']);
 const state={value:null};
 useColumnSort(undefined,undefined,state).toggle('document');
 const back=useColumnSort(undefined,undefined,state);
 assert.equal(back.state('document'),'ascending');
 back.toggle('document');
 assert.equal(state.value.direction,'desc');
});
test('the manual chart segment excludes automatic decisions while the total includes both',()=>{
 for(const status of ['Approved','Auto Accepted']){
  assert.ok(reportMatches({status},{status:'Approved'}));
  assert.equal(reportMatches({status},{status:'Manual approvals'}),status==='Approved');
 }
});
test('announcements expire after the selected local day and fall back to source copy',()=>{
 const notice={title:'News',body:'Sample',expires:'2026-12-15',visible:true,translations:{nl:{title:'Nieuws'}}};
 const [today]=visibleContent([notice],'nl',new Date(2026,11,15,23));
 assert.equal(today.title,'Nieuws');assert.equal(today.body,notice.body);
 assert.equal(visibleContent([notice],'nl',new Date(2026,11,16)).length,0);
 assert.equal(notice.title,'News');
});
