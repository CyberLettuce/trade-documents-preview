import {clone,uid,validateRecord} from './workspace-model.js?v=2026-11-20-acceptance-r1';

// Existing applications refer to a signatory by id. Link that record in place.
export function linkDemoSignatory(workspace){
  const sign=workspace.saved.signatories.find(s=>s.id==='signatory-1');
  const demo=workspace.users.find(u=>u.id==='self');
  if(!sign||sign.userId||sign.image||sign.status==='Archived'||sign.reference!=='SIG-001'||
     sign.name!=='Alex Morgan'||demo?.name!==sign.name||demo.email!=='exports@example.com')return;
  if(!workspace.saved.signatories.some(s=>s.userId===demo.id))sign.userId=demo.id;
}

export function availableSignatories(workspace){
  return workspace.saved.signatories.filter(s=>
    !['Archived','Inactive'].includes(s.status)&&
    (!s.userId||workspace.users?.some(user=>user.id===s.userId&&user.status==='Active')));
}

export function signatoryFor(workspace,user){
  return user?.id?workspace.saved.signatories.find(s=>s.userId===user.id&&s.status!=='Archived'):undefined;
}

export function newSignatory(signatories){
  const taken=new Set(signatories.map(s=>s.reference?.toUpperCase()));
  let n=1,reference;
  do reference='SIG-'+String(n++).padStart(3,'0');while(taken.has(reference));
  return {id:'',reference,job:'',image:''};
}

// Produce the entire change before updating either list or writing browser storage.
export function userChange(workspace,user,signing,fields){
  const users=workspace.users.slice(),index=users.findIndex(u=>u.id===user.id);
  const record=clone(user);
  record.name=record.name.trim();
  if(index<0)users.push(record);else users[index]=record;
  const list=workspace.saved.signatories;
  const current=signatoryFor(workspace,user);
  if(!signing&&!current)return {users,saved:workspace.saved};
  const source=fields.id?list.find(s=>s.id===fields.id):null;
  if((fields.id&&(!source||source.status==='Archived'||(source.userId&&source.userId!==user.id)))||
     (current&&fields.id!==current.id))return {error:'Signatory unavailable. Reopen this user and try again.'};
  const next=signing?{...source,id:fields.id||uid(),reference:(fields.reference||'').trim(),
    job:(fields.job||'').trim(),image:fields.image||'',name:record.name,userId:user.id,status:'Active'}:
    {...current,status:'Inactive'};
  const errors=signing?validateRecord('signatories',next,list):{};
  if(errors.reference)return {error:errors.reference};
  const signatories=source?list.map(s=>s.id===source.id?next:s):[...list,next];
  return {users,saved:{...workspace.saved,signatories}};
}
