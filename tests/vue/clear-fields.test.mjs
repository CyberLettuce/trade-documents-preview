import test from 'node:test';
import assert from 'node:assert/strict';
import {freshWorkspace} from '../../vue/workspace-model.js';
import {sampleDocumentDrafts} from '../../vue/sample-drafts.js';
import {normaliseApplication, sectionsFor, sectionFields, validateSection} from '../../vue/form-model.js';

const workspace=freshWorkspace();
const reload=draft=>normaliseApplication(JSON.parse(JSON.stringify(draft)),workspace);

for(const sample of sampleDocumentDrafts(workspace.accounts[0])){
  test(sample.document+' keeps cleared fields empty across two saves',()=>{
    const draft=reload(sample);
    for(const [id] of sectionsFor(draft)){
      for(const field of sectionFields(id,draft,workspace)){
        const key=field.key, value=field.type==='checkbox'?false:'';
        const resumed=reload(reload({...draft,visited:[id],editorStep:'setup',[key]:value}));
        assert.equal(resumed[key],value,id+' / '+key);
        if(field.required)assert.ok(validateSection(id,resumed,workspace)[key],key+' should be flagged');
      }
    }
  });
}

test('Box 7 gives new UK certificates a default, never refills a cleared unit',()=>{
  const initial={document:'UK Certificate of Origin',status:'Draft'};
  assert.equal(reload(initial).cubeUnit,'Cubic metres');
  assert.equal(reload({...initial,editorStep:'quantities'}).cubeUnit,'Cubic metres');
  assert.equal(reload({...initial,editorStep:'quantities',cubeUnit:''}).cubeUnit,'');
  assert.equal(reload({...initial,visited:['quantities'],cubeUnit:''}).cubeUnit,'');
  assert.equal(reload({...initial,editorStep:'place',cubeUnit:'Litres'}).cubeUnit,'Litres');
});

test('Cleared nested values and conditional text survive a draft reload',()=>{
  const items=[{description:'',pieces:'',value:'',weight:'',marks:'',packages:'',price:'',commodity:''}];
  const trips=[{country:'',visits:'',transits:''}];
  const invoices=[{number:'',date:''}];
  const extras={items,trips,invoices,additionalOrigins:[],manufacturerEntries:[],files:[],originBasis:[],importStatuses:[],avivaContact:'third-party',avivaThirdParty:'',avivaBusiness:'',avivaGuarantee:'',avivaPremium:'',avivaInsured:false,representative:'',representativePlus:false,exhibition:'',exits:'',bank:'',guaranteeDeliveryDetails:'',evidenceDetails:'',stampReference:'',stampSignatory:'',avivaDuration:'',eurOriginalSerial:'',eurIssueDate:'',eurSubmissionDate:'',eurIssuingCountry:'',eurReplacementReason:'',previousCertificate:'',previousDate:'',replacementChamber:'',remarks:'',foreignEvidenceDetails:'',cumulationCountry:'',ataConfirmed:false};
  for(const sample of sampleDocumentDrafts(workspace.accounts[0])){
    const draft=reload(reload({...sample,...extras}));
    for(const [key,value] of Object.entries(extras))assert.deepEqual(draft[key],value,sample.document+' / '+key);
  }
});
