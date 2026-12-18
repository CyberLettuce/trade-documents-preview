import test from 'node:test';
import assert from 'node:assert/strict';
import {freshWorkspace} from '../../vue/workspace-model.js';
import {availableSignatories,signatoryFor,newSignatory,userChange,linkDemoSignatory} from '../../vue/exporter-signatories.js';

test('Only the original, unsigned demo record is linked automatically',()=>{
  const ws=freshWorkspace(),s=ws.saved.signatories[0];
  delete s.userId;
  s.image='existing';
  linkDemoSignatory(ws);
  assert.equal(s.userId,undefined);
  s.image='';
  linkDemoSignatory(ws);
  assert.equal(s.userId,'self');
  assert.equal(signatoryFor(ws,ws.users[0]),s);
});

test('An administrator can add a signatory with a distinct reference without mutating the saved workspace',()=>{
  const ws=freshWorkspace(),user=ws.users[1],fields=newSignatory(ws.saved.signatories);
  assert.equal(fields.reference,'SIG-002');
  const invalid=userChange(ws,user,true,{...fields,reference:'SIG-001'});
  assert.ok(invalid.error);
  const changed=userChange(ws,user,true,{...fields,job:'Sales',image:'my-signature'});
  assert.equal(ws.saved.signatories.length,1);
  assert.equal(changed.saved.signatories.length,2);
  assert.equal(signatoryFor(changed,user).image,'my-signature');
  assert.equal(signatoryFor(changed,user).name,user.name);
  assert.equal(signatoryFor(changed,{id:'new-user'}),undefined);
});
test('Existing applications keep the same signatory ID when the user changes their details',()=>{
  const ws=freshWorkspace(),user=ws.users[0],s=ws.saved.signatories[0];
  const changed=userChange(ws,{...user,name:'Changed name'},true,{...s,job:'New job'});
  assert.equal(changed.saved.signatories[0].id,s.id);
  assert.equal(changed.saved.signatories[0].name,'Changed name');
  assert.equal(changed.saved.signatories.length,1);
  assert.equal(s.name,'Alex Morgan');
});
test('Inactive signers are unavailable for new applications but retained for historical records',()=>{
  const ws=freshWorkspace(),user=ws.users[0],s=ws.saved.signatories[0];
  s.image='stored signature';
  const disabled=userChange(ws,user,false,s);
  assert.equal(availableSignatories(disabled).length,0);
  assert.equal(signatoryFor(disabled,user).image,s.image);
  const restored=userChange(disabled,user,true,signatoryFor(disabled,user));
  assert.equal(availableSignatories(restored)[0].id,s.id);
  for(const status of ['Archived','Inactive']){
    const blocked=userChange(ws,{...user,status},true,s);
    assert.equal(availableSignatories(blocked).length,0);
  }
});
test('Unlinked signatories can be linked only once and retain their image and reference',()=>{
  const ws=freshWorkspace(),user=ws.users[1],s={id:'existing',reference:'SIG-003',name:user.name,image:'sample'};
  ws.saved.signatories.push(s);
  const linked=userChange(ws,user,true,s);
  assert.equal(linked.saved.signatories.length,2);
  assert.equal(signatoryFor(linked,user).image,s.image);
  assert.ok(userChange(linked,{id:'third',name:'Third user'},true,s).error);
  assert.ok(userChange(linked,user,true,newSignatory(linked.saved.signatories)).error);
});
