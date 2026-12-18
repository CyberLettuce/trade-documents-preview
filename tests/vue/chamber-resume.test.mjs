import test from 'node:test';
import assert from 'node:assert/strict';
import {pendingCertificateDefaults,certificateDateDefaults} from '../../assets/chamber-certificate-review.js';
import {certificateNumberErrors} from '../../assets/certificate-numbering2.js';

const today=new Date(2026,11,18,12);
const reopen=(saved,automatic=false)=>{
  const record=JSON.parse(JSON.stringify(saved));
  Object.assign(record,pendingCertificateDefaults(record,[],'Sample Reviewer',automatic,today));
  return record;
};
for(const [doc,keys] of [['coo',['issueDate','stampDate']],['eur',['eurBox12Date','eurBox11Date']]]){
  test(doc+' dates default on first review and respect individually cleared dates',()=>{
    const initial=reopen({id:'case',docs:[doc],status:'Pending'});
    for(const key of keys){
      assert.equal(initial[key],'2026-12-18');
      const other=keys.find(k=>k!==key);
      const changed=reopen({...initial,[key]:'',[other]:'2026-10-15'});
      assert.equal(changed[key],'');
      assert.equal(changed[other],'2026-10-15');
      assert.deepEqual(certificateDateDefaults(changed,new Date(2026,11,19)),{});
    }
  });
}
for(const doc of ['arab','eur']){
  test(doc+' manual deletion survives reopening with automatic numbering enabled',()=>{
    const pending={id:'first',status:'Pending',docs:[doc],certificate:''};
    assert.equal(reopen(pending).certificate,'');
    const initial=reopen(pending,true);
    assert.ok(initial.certificate);
    const cleared=reopen({...initial,certificate:''},true);
    assert.equal(cleared.certificate,'');
    assert.equal(certificateNumberErrors(cleared).length,1);
    const typed=doc==='eur'?'T1234567':'AB123456';
    assert.equal(reopen({...cleared,certificate:typed},true).certificate,typed);
    assert.ok(reopen({...cleared,id:'different'},true).certificate);
    const numbered=reopen({...pending,certificate:typed},true);
    assert.equal(reopen({...numbered,certificate:''},true).certificate,'');
  });
}
test('multiple certificates keep the read-only number and an explicitly cleared secondary number',()=>{
  const initial=reopen({id:'pair',status:'Pending',docs:['coo','eur']},true);
  assert.ok(initial.certificate&&initial.certificateNumbers.eur);
  const reopened=reopen({...initial,certificateNumbers:{eur:''},stampDate:''},true);
  assert.equal(reopened.certificate,initial.certificate);
  assert.equal(reopened.certificateNumbers.eur,'');
  assert.equal(reopened.stampDate,'');
  assert.equal(certificateNumberErrors(reopened).length,1);
});
