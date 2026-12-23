import {signatoryFor,newSignatory,userChange} from './exporter-signatories.js';
import {useColumnSort} from './chamber-sort.js?v=2026-12-15-portal3';
import {ref,reactive,computed,watch,nextTick} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {schemas,clone,uid,validateRecord,importRecords,csvText,preservesAdministrator,defaultRates,documentTypes} from './workspace-model.js?v=2026-11-20-acceptance-r1';
import {ws,useApp,audit,download,admin,saveWorkspace} from './workspace.js?v=2026-11-24-dashboard-image-r1';
import {SignatureUpload} from './signature.js?v=2026-11-20-acceptance-r1';
export const RecordManager={props:{unlinkedOnly:Boolean,kind:String,rows:Array,title:String,readonly:Boolean,accountId:String},components:{SignatureUpload},setup(props){const app=useApp(),query=ref(''),signaturePending=ref(false),draft=ref(null),errors=ref({}),remove=ref(null),csvInput=ref(null),imported=ref(null),importError=ref(''),context=ref(null),printRecord=ref(null),tariffDocument=ref(documentTypes[0]),page=ref(1),pageSize=ref(10);
 const canSign=ref(false),signer=ref({}),linked=ref(false);
 const exporterSignatory=user=>signatoryFor(ws,user);
 const separate=computed(()=>ws.saved.signatories.filter(s=>!s.userId&&s.status!=='Archived'));
 function selectSigner(id){
   const row=ws.saved.signatories.find(s=>s.id===id);
   signer.value=row?clone(row):newSignatory(ws.saved.signatories);
   errors.value.signatory='';
 }
 function editSigner(user){
   const existing=exporterSignatory(user);
   linked.value=!!existing;
   canSign.value=!!existing&&existing.status!=='Inactive';
   selectSigner(existing?.id);
 }
 function saveUser(){
   if(!admin.value)return;
   const change=userChange(ws,draft.value,canSign.value,signer.value);
   if(change.error){errors.value.signatory=change.error;return}
   if(!saveWorkspace({...ws,...change})){
     errors.value.storage='Changes could not be saved. Check your browser storage.';return;
   }
   Object.assign(ws,change);
   audit('Account Management saved',draft.value.name);
   draft.value=null;app.notify('Record saved.');
 }
 const signatureDraft=ref({}), unlinked=computed(()=>ws.signatures.filter(s=>!s.staffId&&s.status!=='Archived'));
 const signatureFor=user=>ws.signatures.find(s=>s.staffId===user.id);
 function selectSignature(id){
   const saved=ws.signatures.find(s=>s.id===id);
   signatureDraft.value=saved?clone(saved):{id:'',image:'',job:'',initials:'',status:'Inactive'};
 }
 function setSignature(image){
   signatureDraft.value.image=image;

 }
 function saveStaff(){
   // Commit both lists together only after browser storage accepts the snapshot.
   const user=clone(draft.value), s=clone(signatureDraft.value);
   const before=props.rows.find(r=>r.id===user.id);
   user.name=user.name.trim();
   if(props.rows.some(r=>r.id!==user.id&&r.name.trim().toLowerCase()===user.name.toLowerCase())||
      ws.signatures.some(r=>r.id!==s.id&&r.status==='Active'&&r.name===user.name)){
     errors.value.name='This name is already in use. Check the user and signature.';return false;
   }
   if(before?.name===ws.officer&&user.status!=='Active'){
     errors.value.status='Switch to another user first.';return false;
   }
   const staff=before?ws.staff.map(u=>u.id===user.id?user:u):[...ws.staff,user];
   const signatures=[...ws.signatures];
   if(s.id||s.image||s.job||s.initials||s.status==='Active'){
     const i=signatures.findIndex(r=>r.id===s.id);
     Object.assign(s,{staffId:user.id,id:s.id||uid(),name:user.name});
     if(user.status!=='Active')s.status='Inactive';
     if(i<0)signatures.push(s);else signatures[i]=s;
   }
   const officer=before?.name===ws.officer?user.name:ws.officer;
   if(!saveWorkspace({...ws,staff,signatures,officer})){
     errors.value.storage='Changes could not be saved. Check your browser storage.';return false;
   }
   Object.assign(ws,{staff,signatures,officer});
   audit('Chamber user saved',user.name);
   draft.value=null;app.notify('Record saved.');return true;
 }
 const columnSort=useColumnSort((record,key)=>key==='chamberSignature'?(signatureFor(record)?.image?1:0):key==='acceptance'?['autoEUR1','autoCOO','autoLegalised'].filter(field=>record[field]).length:key==='image'?(record.image?'Available':''):record[key],()=>page.value=1);
 const rateSort=useColumnSort();
 const importSort=useColumnSort();
 watch(()=>props.kind,()=>columnSort.reset());
 const fields=computed(()=>(schemas[props.kind]||[]).filter(f=>props.kind!=='clients'||app.autoAcceptance||!f.key.startsWith('auto'))),rows=computed(()=>props.rows.filter(r=>r.status!=='Archived'&&(!props.unlinkedOnly||!r.userId)&&(!props.accountId||r.accountId===props.accountId)&&(!query.value||Object.values(r).filter(v=>typeof v==='string').join(' ').toLowerCase().includes(query.value.toLowerCase()))));
 const pageCount=computed(()=>Math.max(1,Math.ceil(rows.value.length/pageSize.value))),paged=computed(()=>(app.chamber.value?columnSort.rows(rows.value):rows.value).slice((page.value-1)*pageSize.value,page.value*pageSize.value));watch([query,pageSize,()=>props.kind],()=>page.value=1);watch(pageCount,n=>page.value=Math.min(page.value,n));
 const columns=computed(()=>props.kind==='payments'?fields.value.map(f=>[f.key,f.label]):['users','staff'].includes(props.kind)?[['name','Name'],['email','Email address'],['role','Access level'],...(props.kind==='staff'?[['chamberSignature','Signature']]:[['exporterSignatory','Signatory']]),['status','Status']]:props.kind==='clients'?[['reference','Reference'],['name','Client'],['address','Address'],...(app.autoAcceptance?[['acceptance','Auto Accept']]:[])]:['signatures','signatories'].includes(props.kind)?[['name','Name'],['job','Job title'],['image','Signature']]:props.kind==='pricing'?[['name','Name'],['description','Description'],['status','Status']]:props.kind==='deliveries'?[['name','Name'],['price','Member fee (£)'],['nonmember','Non-member fee (£)'],['status','Status']]:props.kind==='declarations'?[['reference','Reference'],['name','Name'],['declaration','Declaration']]:props.kind==='workflows'?[['name','Name'],['description','Description'],['status','Status']]:[['reference','Reference'],['name','Name'],['address','Address'],['email','Email address']]);
 function edit(row,copy=false){signaturePending.value=false;if(props.kind==='users')editSigner(copy?null:row);if(props.kind==='staff')selectSignature(row&&!copy?signatureFor(row)?.id:null);errors.value={};draft.value=row?clone(row):Object.fromEntries(fields.value.map(f=>[f.key,f.type==='checkbox'?false:f.type==='number'?0:f.options?.[0]||'']));if(!row)Object.assign(draft.value,{id:uid(),status:'Active',...(props.kind==='pricing'?{rates:defaultRates()}:{}),...(props.kind==='clients'?{accountId:props.accountId||ws.activeAccount}:{})});if(copy){draft.value.id=uid();if(draft.value.reference)draft.value.reference+='-COPY';else draft.value.name+=' (copy)'}}
 function save(){if(props.readonly)return;if(signaturePending.value){app.notify('Use or cancel the signature before saving.');return;}errors.value=validateRecord(props.kind,draft.value,props.rows);if(!preservesAdministrator(props.kind,props.rows,draft.value))errors.value.role='Keep at least one active Administrator.';if(Object.keys(errors.value).length){nextTick(()=>document.querySelector('dialog [aria-invalid=true]')?.focus());return;}if(props.kind==='staff'){saveStaff();return;}if(props.kind==='users'){saveUser();return;}const old=props.rows.findIndex(r=>r.id===draft.value.id);if(old<0)props.rows.push(clone(draft.value));else props.rows.splice(old,1,clone(draft.value));audit(props.title+' saved',draft.value.name);if(!saveWorkspace())return;draft.value=null;app.notify('Record saved.');}
 function deleteRow(){if(props.readonly)return;if(!preservesAdministrator(props.kind,props.rows,remove.value,true)){app.notify('Keep at least one active Administrator.');remove.value=null;return;}if(props.kind==='staff'?remove.value.name===ws.officer:props.kind==='users'&&remove.value.id===ws.activeUser){app.notify('You cannot delete the current user.');remove.value=null;return;}const i=props.rows.findIndex(r=>r.id===remove.value.id);if(i>=0){if(props.kind==='users'){const sign=exporterSignatory(remove.value);if(sign){delete sign.userId;sign.status='Inactive'}}if(props.kind==='staff')ws.signatures=ws.signatures.filter(s=>s.staffId!==remove.value.id);props.rows.splice(i,1);}audit(props.title+' deleted',remove.value.name);remove.value=null;app.notify('Record deleted.');}
 function archive(row){if(props.readonly)return;if(!preservesAdministrator(props.kind,props.rows,row,true)||(props.kind==='staff'?row.name===ws.officer:props.kind==='users'&&row.id===ws.activeUser)){app.notify('Keep at least one active Administrator.');return;}if(props.kind==='staff'){const s=signatureFor(row);if(s){s.beforeArchive=s.status;s.status='Inactive'}}row.previousStatus=row.status;row.status='Archived';audit(props.title+' archived',row.name);app.notify('Record archived. Restore it in Settings.');}
 function exportCSV(){const list=rows.value.map(r=>Object.fromEntries(fields.value.map(f=>[f.label,f.type==='checkbox'?(r[f.key]?'Yes':'No'):r[f.key]??''])));if(!list.length)list.push(Object.fromEntries(fields.value.map(f=>[f.label,''])));download(props.kind+'.csv',csvText(list));}
 function template(){download(props.kind+'-template.csv',csvText([Object.fromEntries(fields.value.map(f=>[f.label,f.type==='checkbox'?'No':f.required?(f.key==='email'?'name@example.com':f.key==='name'?'Sample client':'NEW-001'):'']))]));}
 async function importCSV(event){importError.value='';const file=event.target.files?.[0];event.target.value='';if(!file)return;try{if(file.size>2*1024*1024)throw Error('Choose a CSV smaller than 2 MB.');imported.value=importRecords(props.kind,await file.text(),props.rows,props.accountId||ws.activeAccount)}catch(e){importError.value=e.message}}
 function confirmImport(){props.rows.push(...imported.value);audit(props.title+' imported',imported.value.length+' records');app.notify('CSV records imported.');imported.value=null;}
 function move(row,delta){const i=props.rows.indexOf(row),j=i+delta;if(j<0||j>=props.rows.length)return;[props.rows[i],props.rows[j]]=[props.rows[j],props.rows[i]];audit('Workflow reordered',row.name)}
 function menu(event,row){if(props.readonly)return;event.preventDefault();context.value={x:event.clientX,y:event.clientY,row};}
 function action(id){const row=context.value.row;if(id==='edit')edit(row);if(id==='copy')edit(row,true);if(id==='delete')remove.value=row;if(id==='archive')archive(row);if(id==='print'){printRecord.value=clone(row);nextTick(()=>{document.body.classList.add('printing-record');window.print();document.body.classList.remove('printing-record')})}}
 watch(()=>props.kind,()=>{query.value='';draft.value=null;errors.value={};importError.value=''});watch([()=>props.kind,()=>app.ui.quickCreate],()=>{if(app.ui.quickCreate?.kind!==props.kind)return;app.ui.quickCreate=null;if(!props.readonly)edit();},{immediate:true});return{canSign,signer,linked,separate,selectSigner,exporterSignatory,autoAcceptance:app.autoAcceptance,signatureDraft,unlinked,signatureFor,selectSignature,setSignature,columnSort,rateSort,importSort,chamber:app.chamber,signaturePending,page,pageSize,pageCount,paged,printRecord,query,draft,errors,remove,csvInput,imported,importError,context,fields,rows,columns,edit,save,deleteRow,archive,exportCSV,template,importCSV,confirmImport,move,menu,action,tariffDocument,documentTypes};},template:String.raw`<section><section v-if="printRecord" class="record-print"><h1>{{title}}</h1><dl><template v-for="field in fields"><dt>{{field.label}}</dt><dd translate="no">{{typeof printRecord[field.key]==='boolean'?(printRecord[field.key]?'Yes':'No'):printRecord[field.key]||'—'}}</dd></template></dl></section><ListOptions class="new-first-options" :page="'records-'+kind" :result="rows.length+(rows.length===1?' record':' records')"><template #search="{compact}"><label><span class="visually-hidden">Search {{title.toLowerCase()}}</span><div class="search-input"><Icon name="search"/><input type="search" v-model="query" :placeholder="compact?'Search':'Search '+title.toLowerCase()"></div></label></template><template #leading><button v-if="!readonly" class="primary new-record" @click="edit()"><Icon name="new"/>New</button></template><div class="button-row"><button @click="exportCSV"><Icon name="download"/>Export CSV</button><button v-if="!readonly" @click="csvInput.click()">Upload CSV</button></div><button v-if="!readonly" class="text-button" @click="template">Download CSV template</button></ListOptions><input ref="csvInput" type="file" class="visually-hidden" tabindex="-1" accept=".csv,text/csv" :aria-label="'Upload '+title+' CSV'" @change="importCSV"><p v-if="importError" role="alert" class="error">{{importError}} <button class="text-button" @click="template">Download CSV template</button></p><section class="card table-card"><div class="card-heading"><div><h2>{{title}}</h2></div></div><table class="records-table compact" :class="{'workflow-table':kind==='workflows','staff-table':kind==='staff','users-table':kind==='users','delivery-table':kind==='deliveries','contact-table':['buyers','consignees','exporters','manufacturers','clients'].includes(kind)}"><thead><tr><SortHeading v-for="column in columns" :key="column[0]" :sort="columnSort"  :column="column[0]" :enabled="chamber">{{column[1]}}</SortHeading><th scope="col" data-column-align="center">Actions</th></tr></thead><tbody><tr v-for="row in paged" :key="row.id" @click="edit(row)" @contextmenu="menu($event,row)"><td v-for="(column,i) in columns" :class="{'address-cell':column[0]==='address'}"><button v-if="i===0" class="reference" @click.stop="edit(row)" translate="no">{{row[column[0]]||row.name}}</button><template v-else-if="column[0]==='acceptance'"><span v-for="[key,label] in [['autoEUR1','EUR1'],['autoCOO','C of O'],['autoLegalised','Legalised Documents']]" v-show="row[key]" class="badge approved">{{label}}</span><small v-if="!row.autoEUR1&&!row.autoCOO&&!row.autoLegalised">None</small></template><template v-else-if="column[0]==='exporterSignatory'"><span class="signatory-caption">Signatory </span><span v-if="exporterSignatory(row)&&row.status==='Active'&&exporterSignatory(row).status!=='Inactive'" class="signatory-enabled"><Icon name="signature"/>Yes</span><span v-else class="muted">No</span></template><template v-else-if="column[0]==='chamberSignature'"><span v-if="signatureFor(row)?.image" class="badge" :class="{approved:signatureFor(row).status==='Active'}"><Icon name="signature"/>{{signatureFor(row).status==='Active'?'On file':'Inactive'}}</span><span v-else class="muted">Not uploaded</span></template><template v-else-if="column[0]==='image'"><img v-if="row.image" :src="row.image" class="signature-thumb" :alt="'Signature for '+row.name"><span v-else>Not uploaded</span></template><span v-else :translate="['status','role','gateway'].includes(column[0])?'yes':'no'">{{row[column[0]]??'—'}}</span><small v-if="kind==='staff'&&i===0" class="staff-summary"><span translate="no">{{row.email}}</span><span v-if="signatureFor(row)?.image"><Icon name="signature"/> <span>Signature</span></span></small></td><td @click.stop><div class="row-actions"><button class="icon-button" :aria-label="(readonly?'View':'Edit')+' '+(row.name||row.reference)" :data-tip="readonly?'View':'Edit'" @click="edit(row)"><Icon :name="readonly?'view':'review'"/></button><template v-if="!readonly"><button class="icon-button" :aria-label="'Copy '+row.name" data-tip="Copy" @click="edit(row,true)"><Icon name="copy"/></button><button class="icon-button" :aria-label="'Delete '+row.name" data-tip="Delete" @click="remove=row"><Icon name="delete"/></button><template v-if="kind==='workflows'"><button class="icon-button" :aria-label="'Move '+row.name+' up'" @click="move(row,-1)">↑</button><button class="icon-button" :aria-label="'Move '+row.name+' down'" @click="move(row,1)">↓</button></template></template></div></td></tr></tbody></table><EmptyState v-if="!rows.length"/></section><div class="pagination" v-if="pageCount>1||pageSize!==10"><button aria-label="Previous page" :disabled="page<=1" @click="page--"><Icon name="back"/></button><span>Page {{page}} of {{pageCount}}</span><button aria-label="Next page" :disabled="page>=pageCount" @click="page++"><Icon name="next"/></button><label>Rows per page<select v-model.number="pageSize"><option :value="10">10</option><option :value="25">25</option><option :value="50">50</option></select></label></div><Modal v-if="draft" :title="readonly?'Record details':['staff','users'].includes(kind)?(rows.some(row=>row.id===draft.id)?'Edit user':'New User'):rows.some(row=>row.id===draft.id)?'Edit record':kind==='users'?'New User':kind==='signatories'?'New Signatory':'New record'" :wide="kind==='pricing'||kind==='clients'" @close="draft=null"><form @submit.prevent="save" novalidate><div class="fields-grid"><template v-for="f in fields"><h3 v-if="f.key==='autoEUR1'" class="field-wide">Auto Accept</h3><Field :field="f" v-model="draft[f.key]" :error="errors[f.key]" :disabled="readonly"/></template></div><p v-if="kind==='clients'&&autoAcceptance" class="muted">Auto Accept choices are saved per client. Automatic approval is not enabled in this preview.</p><section v-if="kind==='users'&&!readonly" class="user-signature exporter-signing">
 <label class="checkbox-row"><input type="checkbox" v-model="canSign" :disabled="signaturePending">Can sign documents</label>
 <template v-if="canSign">
  <p v-if="draft.status!=='Active'" class="muted">Only active users can sign documents.</p>
  <label v-if="!linked&&separate.length">Signatory
    <select :value="signer.id" :disabled="signaturePending" @change="selectSigner($event.target.value)">
      <option value="">New Signatory</option>
      <option v-for="s in separate" :key="s.id" :value="s.id" translate="no">{{s.name}} · {{s.reference}}</option>
    </select>
  </label>
  <p v-if="!linked&&signer.id&&signer.name!==draft.name" class="notice">The selected signatory will use this user's name.</p>
  <div class="fields-grid">
   <label>Reference *<input required v-model="signer.reference" :aria-invalid="!!errors.signatory" aria-describedby="signatory-error"></label>
   <label>Job title<input v-model="signer.job"></label>
  </div>
  <p id="signatory-error" v-show="errors.signatory" role="alert" class="error">{{errors.signatory}}</p>
  <SignatureUpload :key="signer.id" v-model="signer.image" @pending="signaturePending=$event"/>
 </template>
 <p v-if="errors.storage" class="error" role="alert">{{errors.storage}}</p>
</section><section v-if="kind==='staff'" class="user-signature">
 <h3>Signature (optional)</h3>
 <label v-if="unlinked.length&&!signatureDraft.staffId">Link an existing signature<select :value="signatureDraft.id" :disabled="signaturePending" @change="selectSignature($event.target.value)"><option value="">None</option><option v-for="s in unlinked" :key="s.id" :value="s.id" translate="no">{{s.name}} {{s.initials}}</option></select></label>
 <label class="checkbox-row"><input type="checkbox" v-model="signatureDraft.status" true-value="Active" false-value="Inactive" :disabled="draft.status!=='Active'">Can sign documents</label>
 <div class="fields-grid" v-if="signatureDraft.status==='Active'||signatureDraft.job||signatureDraft.initials"><label>Job title<input v-model="signatureDraft.job"></label><label>Initials<input v-model="signatureDraft.initials"></label></div>
 <SignatureUpload :key="signatureDraft.id" :model-value="signatureDraft.image" @update:model-value="setSignature" @pending="signaturePending=$event"/>
 <p v-if="errors.storage" class="error" role="alert">{{errors.storage}}</p>
 </section><SignatureUpload v-if="['signatures','signatories'].includes(kind)&&!readonly" v-model="draft.image" @pending="signaturePending=$event"/><p v-if="signaturePending" role="status">Use or cancel the signature before saving.</p><template v-if="kind==='pricing'"><label>Document type<select v-model="tariffDocument"><option v-for="d in documentTypes">{{d}}</option></select></label><table class="rates-table"><thead><tr><SortHeading :sort="rateSort" column="name" :enabled="chamber">Service</SortHeading><SortHeading :sort="rateSort" column="fee" :enabled="chamber">Submission fee (£)</SortHeading><SortHeading :sort="rateSort" column="resubmission" :enabled="chamber">Re-submission fee (£)</SortHeading><SortHeading :sort="rateSort" column="tax" :enabled="chamber">Tax (%)</SortHeading></tr></thead><tbody><tr v-for="rate in rateSort.rows(draft.rates[tariffDocument])" :key="rate.name"><td>{{rate.name}}</td><td v-for="key in ['fee','resubmission','tax']"><input type="number" min="0" step="0.01" :aria-label="rate.name+' '+key" v-model.number="rate[key]" :disabled="readonly"></td></tr></tbody></table><p class="error" v-if="errors.rates">{{errors.rates}}</p></template><div class="dialog-actions"><button type="button" @click="draft=null">{{readonly?'Close':'Cancel'}}</button><button v-if="!readonly" class="primary" :disabled="signaturePending">Save</button></div></form></Modal><Modal v-if="remove" title="Delete record?" @close="remove=null"><p v-if="kind==='users'&&exporterSignatory(remove)">This signatory will be deactivated.</p><p v-if="kind==='staff'&&signatureFor(remove)">This also deletes the user's signature.</p><p>Delete <strong translate="no">{{remove.name}}</strong> from future selections? Existing applications retain their saved details.</p><template #footer><button @click="remove=null">Cancel</button><button class="primary" @click="deleteRow">Delete</button></template></Modal><Modal v-if="imported" title="Preview CSV import" wide @close="imported=null"><p>{{imported.length}} records are ready to add.</p><table class="compact"><thead><tr><SortHeading :sort="importSort" column="reference" :enabled="chamber">Reference</SortHeading><SortHeading :sort="importSort" column="name" :enabled="chamber">Name</SortHeading><SortHeading :sort="importSort" column="country" :enabled="chamber">Country</SortHeading></tr></thead><tbody><tr v-for="r in (chamber?importSort.rows(imported):imported).slice(0,20)" :key="r.id"><td translate="no">{{r.reference}}</td><td translate="no">{{r.name}}</td><td>{{r.country||'—'}}</td></tr></tbody></table><p v-if="imported.length>20">Showing the first 20 records.</p><template #footer><button @click="imported=null">Cancel</button><button class="primary" @click="confirmImport">Import records</button></template></Modal><ContextMenu v-if="context" :position="context" :items="[{id:'edit',label:'Edit',icon:'review'},{id:'copy',label:'Copy',icon:'copy'},{id:'print',label:'Print',icon:'print'},{id:'archive',label:'Archive',icon:'archive'},{id:'delete',label:'Delete',icon:'delete'}]" @close="context=null" @action="action"/></section>`};
