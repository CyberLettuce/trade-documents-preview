import test from 'node:test';
import assert from 'node:assert/strict';
import {freshWorkspace} from '../../vue/workspace-model.js';
import {normaliseApplication,validateSection} from '../../vue/form-model.js';
import {sampleDocumentDrafts} from '../../vue/sample-drafts.js';

const ws=freshWorkspace();
const restore=record=>normaliseApplication(JSON.parse(JSON.stringify(record)),ws);

for(const draft of sampleDocumentDrafts(ws.accounts[0])){
  test(draft.document+' keeps cleared and corrected fields when resumed',()=>{
    const section=draft.document==='ATA Carnet'?'holder':'parties';
    const visited=['setup',section];
    const incomplete=restore({...draft,visited,exporter:''});
    assert.equal(incomplete.exporter,'');
    assert.ok(validateSection(section,incomplete,ws).exporter);
    const corrected=restore({...incomplete,exporter:'Test Exporter'});
    assert.equal(corrected.exporter,'Test Exporter');
    assert.deepEqual(corrected.visited,visited);
    assert.deepEqual(validateSection(section,corrected,ws),{});
  });
}

test('new drafts get defaults while reopened drafts keep deliberate blanks',()=>{
  const model=freshWorkspace();
  model.defaults.consignees='preferred';
  model.saved.consignees=[{id:'preferred',name:'Example Consignee'}];
  const draft=normaliseApplication({status:'Draft',document:'UK Certificate of Origin',exporter:'',consignee:''},model);
  assert.equal(draft.exporter,model.accounts[0].name);
  assert.equal(draft.consignee,'Example Consignee');
  const reopened=normaliseApplication({...draft,editorStep:'consignee',consignee:''},model);
  assert.equal(reopened.consignee,'');
  assert.ok(validateSection('consignee',reopened,model).consignee);
});
