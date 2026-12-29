import {mergeRecords} from './merge-records.js';
import {ref,computed,onMounted,onUnmounted} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {incident} from './support-email.js';
import {contact} from './portal-feedback.js';
import {t} from './feedback-text.js';
import {createDeferredSave} from './persistence.js?v=2026-11-20-acceptance-r1';

// An application decision and its history entry must be saved together.
// If storage fails, restore the editable record and require a status check.
export function useRecovery({key,initial,records,edit,route,ui,serialise,saveEdit,saveWorkspace,notify,context}){
  const recordError=ref(''),workspaceError=ref(false),preferencesError=ref(false);
  const decision=ref(''),checked=ref(''),latest=ref(null),compare=ref(false);
  const lastSaved=ref(''),leaving=ref(''),uploadError=ref(false),session=ref(null);
  const saveIssue=computed(()=>recordError.value==='conflict'?'conflict':decision.value||recordError.value||((workspaceError.value||preferencesError.value)?'save':''));
  const problem=computed(()=>saveIssue.value||(uploadError.value?'upload':''));
  let previous=initial,discarding=false,transaction=false,problemReport;
  function support(kind='help'){
    const report=kind===problem.value?(problemReport??=incident(kind)):incident(kind);
    contact(context(),kind,report);
  }
  function latestRecord(data){
    return JSON.parse(data||'null')?.records?.find(r=>r.id===edit.value?.id);
  }
  function checkVersion(){
    const data=localStorage.getItem(key);
    if(data===previous)return true;
    const remote=JSON.parse(data||'null')?.records;
    if(Array.isArray(remote)){
      const merged=mergeRecords(JSON.parse(previous||'null')?.records||[],records.value,remote,edit.value?.id);
      if(merged){
        previous=data;
        const old=transaction;
        transaction=true;
        try{records.value=merged}finally{transaction=old}
        return true;
      }
    }
    latest.value=latestRecord(data)||null;
    recordError.value='conflict';
    return false;
  }
  function writeRecords(){
    if(discarding||recordError.value==='conflict')return false;
    try{
      if(!checkVersion())return false;
      const json=serialise();
      if(json!==previous){
        localStorage.setItem(key,json);
        previous=json;
        if(edit.value)lastSaved.value=new Date().toLocaleTimeString();
      }
      recordError.value='';
      return true;
    }catch{
      recordError.value=edit.value?.status==='Draft'?'draft':'save';
      return false;
    }
  }
  const saver=createDeferredSave(writeRecords);
  function schedule(){if(!transaction&&!discarding)saver.schedule()}
  function flushRecords(event){
    if(discarding)return;
    if(edit.value)saveEdit();
    saver.flush();
    if(event?.type==='beforeunload'&&saveIssue.value){
      event.preventDefault();
      event.returnValue='';
    }
  }
  function persistUi(){
    try{localStorage.setItem(key+'-ui',JSON.stringify(ui));preferencesError.value=false}
    catch{preferencesError.value=true}
  }
  function commit(kind,change,message){
    if(decision.value||recordError.value==='conflict')return false;
    flushRecords();
    if(recordError.value==='conflict')return false;
    const prior=edit.value;
    const index=records.value.findIndex(r=>r.id===prior?.id);
    if(index<0)return false;
    const snapshot=records.value[index];
    transaction=true;
    try{
      edit.value=JSON.parse(JSON.stringify(prior));
      change();
      records.value[index]={...JSON.parse(JSON.stringify(edit.value)),updatedAt:new Date().toISOString()};
      if(writeRecords()){notify(message);return true}
      if(recordError.value!=='conflict'){
        decision.value=kind;
        checked.value='';
      }
      edit.value=prior;
      const restoreIndex=records.value.findIndex(r=>r.id===snapshot.id);
      if(restoreIndex>=0)records.value[restoreIndex]=snapshot;
      return false;
    }finally{transaction=false}
  }
  function checkStatus(){
    try{
      if(!checkVersion())return;
      const stored=latestRecord(previous);
      checked.value=stored?.status||'—';
      decision.value='';
      retrySave(false);
    }catch{checked.value='—'}
  }
  function retrySave(announce=true){
    flushRecords();
    if(workspaceError.value)workspaceError.value=!saveWorkspace();
    if(preferencesError.value)persistUi();
    if(writeRecords()&&!saveIssue.value&&announce)notify(t('saved'));
  }
  function preventLeaving(){
    if(!(recordError.value||decision.value)||discarding||!edit.value||location.hash===route.value)return false;
    leaving.value=location.hash||'#/chamber/dashboard';
    history.replaceState(history.state,'',route.value);
    return true;
  }
  function discard(){
    discarding=true;
    if(leaving.value)history.replaceState(history.state,'',leaving.value);
    location.reload();
  }
  function externalChange(e){
    if(e.key!==key||!e.newValue||e.newValue===previous)return;
    try{checkVersion()}catch{recordError.value='save'}
  }
  function failed(){workspaceError.value=true}
  function saved(){workspaceError.value=false}
  // No synthetic timeouts in the local preview. An authentication provider
  // can raise this event when it has a real renewal and sign-out action.
  function sessionEnding({detail}){
    if(typeof detail?.renew==='function'&&typeof detail?.signOut==='function')session.value=detail;
  }
  async function resolveSession(stay){
    if(!stay){flushRecords();if(saveIssue.value)return}
    try{await (stay?session.value.renew():session.value.signOut());session.value=null}
    catch{session.value.failed=true}
  }
  const listeners={'vue-save-error':failed,'vue-save-restored':saved,storage:externalChange,'portal-session-ending':sessionEnding};
  onMounted(()=>{for(const [event,listener] of Object.entries(listeners))window.addEventListener(event,listener)});
  onUnmounted(()=>{for(const [event,listener] of Object.entries(listeners))window.removeEventListener(event,listener)});
  return {schedule,writeRecords,persistUi,flushRecords,preventLeaving,commit,decision,checked,recordError,
    saveIssue,problem,uploadError,support,resetReport:()=>{problemReport=problem.value?incident(problem.value):null},t,checkStatus,retrySave,
    lastSaved,leaving,discard,latest,compare,session,resolveSession};
}
