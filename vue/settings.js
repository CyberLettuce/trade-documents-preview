import {contactFields,useContactDraft} from './chamber-desk.js';
import {availableSignatories} from './exporter-signatories.js';
import {visibleContent} from './interface-model.js?v=2026-12-15-portal3';
import {prepareDashboardImage,dashboardImageIsValid,dashboardImageHint,dashboardImageSizes,dashboardImageSize} from '../assets/dashboard-image.js?v=2026-11-24-dashboard-image-size-r1';
import {FeaturedDashboardImage,dashboardImages} from './dashboard-image.js?v=2026-11-24-dashboard-image-size-r1';
import {portal,siteLanguage,siteLink} from './edition.js';
import {useColumnSort} from './chamber-sort.js?v=2026-12-15-portal3';
import {sortableDate} from '../assets/chamber-column-sort.js?v=2026-11-20-chamber-tables-r1';
import {ProfilePage} from './profile.js?v=2026-11-24-dashboard-image-r1';
import {ref,computed,watch,nextTick} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {saveWorkspace,ws,useApp,activeAccount,activeUser,admin,audit,safeLink,formatDate,download} from './workspace.js?v=2026-11-24-dashboard-image-r1';
import {DOCS} from './model.js?v=2026-11-20-certificate-review-r1';
import {countries,clone,configurationGroups,STORED_TYPES,SETUP_TYPES,csvText,now,uid} from './workspace-model.js?v=2026-11-20-acceptance-r1';
import {RecordManager} from './records.js?v=2026-12-15-portal3';
export const ContentManager={
  components:{FeaturedDashboardImage},
  setup(){
    const app=useApp(),draft=ref(clone(ws.content.draft)),preview=ref(false),error=ref(''),busy=ref(false);
    // This portal publishes its own copy. Start with any existing local translation.
    for(const block of draft.value){
      delete block.visible;
      delete block.featured;
      const local=block.translations?.[siteLanguage];
      if(local){
        block.title=local.title?.trim()||block.title;
        block.body=local.body?.trim()||block.body;
        delete block.translations[siteLanguage];
      }
    }
    const available=computed(()=>visibleContent(draft.value,siteLanguage));
    const featured=computed(()=>dashboardImages(available.value));
    const types={announcement:'Announcement',notice:'Important notice',text:'Text',image:'Image',link:'Link'};
    const editing=ref(''),deleting=ref(null),newType=ref('announcement');
    const saved=ref(JSON.stringify(draft.value));
    const dirty=computed(()=>JSON.stringify(draft.value)!==saved.value);
    const isPublished=computed(()=>JSON.stringify(ws.content.draft)===JSON.stringify(ws.content.published));
    function showEditor(block){
      preview.value=false;editing.value=block.id;
      nextTick(()=>document.getElementById('post-'+block.id)?.querySelector('input')?.focus());
    }
    function add(type){
      const block={id:uid(),type,title:'',body:'',url:'',linkLabel:'Open link'};
      draft.value.push(block);showEditor(block);
    }
    function save(publish=false){
      if(busy.value)return;
      error.value='';
      const untitled=draft.value.find(b=>!b.title.trim());
      if(untitled){showEditor(untitled);error.value='Enter a title for each content block.';return}
      const invalidLink=draft.value.find(b=>b.type==='link'&&!safeLink(b.url));
      if(invalidLink){showEditor(invalidLink);error.value='Use a valid http or https link.';return}
      const missingImage=publish&&draft.value.find(b=>b.type==='image'&&!dashboardImageIsValid(b.image));
      if(missingImage){showEditor(missingImage);
        error.value='Upload a valid image for each image block.';return;
      }
      const next={...ws.content,draft:clone(draft.value)};
      if(publish){next.published=clone(draft.value);next.publishedAt=now();}
      if(!saveWorkspace({...ws,content:next})){error.value='Browser storage is full or unavailable. Your saved dashboard is unchanged.';return;}
      ws.content=next;saved.value=JSON.stringify(draft.value);
      if(publish)audit('Chamber content published');
      app.notify(publish?'Announcements published.':'Content draft saved.');
    }
    function move(i,d){const j=i+d;if(j<0||j>=draft.value.length)return;[draft.value[i],draft.value[j]]=[draft.value[j],draft.value[i]]}
    async function image(event,block){
      const file=event.target.files?.[0];
      event.target.value='';
      if(!file||busy.value)return;
      busy.value=true;error.value='';
      try{
        const source=await prepareDashboardImage(file);
        const current=draft.value.find(item=>item.id===block.id);
        if(current)current.image=source;
      } catch(failure){error.value=failure.message;}
      finally{busy.value=false;}
    }
    return{editing,deleting,types,newType,dirty,isPublished,draft,available,preview,error,busy,featured,add,save,move,image,dashboardImageHint,dashboardImageSizes,dashboardImageSize};
  },
  template:String.raw`<section class="chamber-posts">
  <div class="page-heading">
   <div><h2 class="tab-panel-title">Chamber Content</h2><p>Announcements appear on the dashboard and in Your chamber.</p></div>
   <div class="button-row">
    <button class="preview-posts" :aria-pressed="preview" @click="preview=!preview">{{preview?'Edit content':'Preview'}}</button>
    <button :disabled="busy" @click="save()">Save draft</button>
    <button class="primary publish-posts" :disabled="busy" @click="save(true)">Publish content</button>
   </div>
  </div>
  <p v-if="error" class="error" role="alert">{{error}}</p>
  <template v-if="preview"><p v-if="preview&&!available.length">No current announcements.</p><FeaturedDashboardImage v-for="imageBlock in featured" :key="imageBlock.id" :block="imageBlock"/><div v-if="preview" class="content-grid"><article class="card" v-for="block in available.filter(b=>!featured.includes(b))"><img v-if="block.image" :src="block.image" :alt="block.alt||block.title" class="content-image"><h2 translate="no">{{block.title}}</h2><p class="pre-line" translate="no">{{block.body}}</p><span v-if="block.type==='link'">{{block.linkLabel}}</span></article></div></template>
  <template v-else>
   <div class="post-bar">
    <label>Content type<select v-model="newType"><option v-for="(label,type) in types" :key="type" :value="type">{{label}}</option></select></label>
    <button class="primary add-post" :disabled="busy" @click="add(newType)"><Icon name="new"/>Add content</button>
    <span role="status" class="muted">{{dirty?'Unsaved changes':isPublished?'Published':'Draft saved'}}</span>
   </div>
   <p class="muted" v-if="!draft.length">No current announcements.</p>
   <article class="post-item" v-for="(block,i) in draft" :key="block.id">
    <div class="post-row">
     <button type="button" class="post-toggle" :aria-expanded="editing===block.id" :aria-controls="'post-'+block.id" @click="editing=editing===block.id?'':block.id">
      <Icon :name="editing===block.id?'chevron':'next'"/>
      <span class="post-name"><strong v-if="block.title" translate="no">{{block.title}}</strong><strong v-else>Untitled</strong><small>{{types[block.type]||block.type}}</small></span>
      <span class="badge" :class="{approved:available.some(b=>b.id===block.id)}">{{available.some(b=>b.id===block.id)?'Visible':'Expired'}}</span>
     </button>
     <div class="button-row">
      <button class="icon-button" :disabled="i===0" @click="move(i,-1)" aria-label="Move content up">↑</button>
      <button class="icon-button" :disabled="i===draft.length-1" @click="move(i,1)" aria-label="Move content down">↓</button>
      <button class="edit-post" @click="editing=editing===block.id?'':block.id">{{editing===block.id?'Done':'Edit'}}</button>
      <button class="icon-button" aria-label="Delete content block" :disabled="busy" @click="deleting=block"><Icon name="delete"/></button>
     </div>
    </div>
    <div v-show="editing===block.id" :id="'post-'+block.id" class="post-body"><div class="fields-grid"><label>Title<input dir="auto" v-model="block.title"></label><label>Visible until (optional)<input type="date" v-model="block.expires"></label><label class="field-wide">Content<textarea dir="auto" v-model="block.body" rows="5"></textarea></label><template v-if="block.type==='link'"><label>Web address<input type="url" v-model="block.url"></label><label>Button label<input v-model="block.linkLabel"></label></template><template v-if="block.type==='image'"><label>Image<input type="file" accept="image/png,image/jpeg,image/webp" :disabled="busy" @change="image($event,block)"><small>{{dashboardImageHint}}</small></label><label>Image description<input v-model="block.alt"></label><label>Caption (optional)<input v-model="block.caption" maxlength="300"></label><label>Display size<select :value="dashboardImageSize(block)" @change="block.displaySize=$event.target.value"><option v-for="size in dashboardImageSizes" :key="size.value" :value="size.value">{{size.label}}</option></select></label><img v-if="block.image" class="content-image" :src="block.image" :alt="block.alt||''"></template></div></div>
   </article>
   <Modal v-if="deleting" title="Delete content block?" @close="deleting=null"><p translate="no">{{deleting.title}}</p><template #footer><button @click="deleting=null">Cancel</button><button class="danger" @click="draft=draft.filter(b=>b.id!==deleting.id);deleting=null">Delete</button></template></Modal>
  </template>
 </section>`};
export const SettingsPage={components:{RecordManager,ProfilePage},setup(){const app=useApp(),section=ref('profile'),profile=ref(clone(activeAccount.value)),{draft:chamberDetails,save:saveContact,message:contactError}=useContactDraft(),message=ref(''),group=ref('exporter');
 const chamber=app.chamber,ui=app.ui,tabs=computed(()=>chamber.value?[['profile','My Workspace'],['appearance','Language & Display'],['details','Chamber Details'],['configuration','Configuration'],['notifications','Notifications'],['archive','Archived records'],['activity','Activity log'],['samples','Preview data']]:[['profile','My Workspace'],['users','Account Management'],['company','Company Details'],['appearance','Language & Display'],['defaults','Account Defaults'],['notifications','Notifications'],['samples','Preview data']]);
 const otherSignatoriesOpen=ref(false);
 const otherCount=computed(()=>ws.saved.signatories.filter(s=>!s.userId&&s.status!=='Archived').length);
 watch(()=>app.ui.quickCreate,action=>{if(action?.kind==='signatories'&&admin.value)otherSignatoriesOpen.value=true},{immediate:true,flush:'sync'});
 const archiveSort=useColumnSort((item,key)=>key==='name'?item.row.name:item.title);
 const activitySort=useColumnSort((entry,key)=>key==='at'?sortableDate(entry.at):entry[key]);
 const archive=computed(()=>[...Object.entries(ws.saved).filter(([kind])=>kind!=='clients'||app.clientsEnabled).flatMap(([kind,rows])=>rows.filter(r=>r.status==='Archived').map(r=>({kind,title:STORED_TYPES[kind],row:r}))),...[...Object.keys(SETUP_TYPES),'signatures'].flatMap(kind=>ws[kind].filter(r=>r.status==='Archived').map(r=>({kind,title:SETUP_TYPES[kind]||'Signatures',row:r}))) ]);
 app.useTabTitle('settings',()=>tabs.value.find(([id])=>id===section.value)?.[1]);
 function route(){const path=app.route.value.split('/')[3]?.split('?')[0];if(!chamber.value&&path==='signatories'){section.value='users';app.go('settings/users');return}if(tabs.value.some(([id])=>id===path))section.value=path;else section.value='profile'}watch(app.route,route,{immediate:true});watch(chamber,route);
 function saveCompany(){
  if(!admin.value)return;
  if(!profile.value.name.trim()||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.value.email)){message.value='Enter a company name and valid email address.';return}
  // Company edits cannot replace account identifiers or Chamber-managed fields.
  for(const key of ['name','address','country','contact','email','phone']) activeAccount.value[key]=profile.value[key];
  audit('Company details updated',profile.value.name);app.notify('Company details saved.');message.value=''
 }
 function saveChamber(){if(saveContact())app.notify('Chamber details saved.')}
 function saved(){audit('Settings updated',section.value);app.notify('Settings saved.');}
 function restore(item){item.row.status=item.row.previousStatus||'Active';if(item.kind==='staff'){const s=ws.signatures.find(s=>s.staffId===item.row.id);if(s&&s.beforeArchive){s.status=item.row.status==='Active'?s.beforeArchive:'Inactive';delete s.beforeArchive;}}audit('Record restored',item.row.name)}
 function switchLanguage(language){
   if(portal.id==='et'&&language!==siteLanguage)location.assign(siteLink(language==='en'?'et-en':'et'));
 }
 const signatoryChoices=computed(()=>availableSignatories(ws));
 const deliveryChoices=computed(()=>ws.deliveries.filter(d=>d.status==='Active'));
 function initialiseDefaults(){
  const d=ws.defaults;
  if(!Object.hasOwn(DOCS,d.document))d.document='UK Certificate of Origin';
  d.destination??='Germany';d.service??='Standard';d.place??='Bristol';
  if(!signatoryChoices.value.some(s=>s.id===d.signatory))d.signatory='';
  if(!deliveryChoices.value.some(m=>m.id===d.delivery))d.delivery='';
 }
 watch(section,s=>{if(s==='defaults')initialiseDefaults()},{immediate:true});
 return{otherSignatoriesOpen,otherCount,DOCS,countries,signatoryChoices,deliveryChoices,portal,siteLanguage,switchLanguage,archiveSort,activitySort,app,ws,ui,section,chamber,tabs,admin,activeUser,activeAccount,profile,chamberDetails,contactFields,contactError,message,group,configurationGroups,archive,saveCompany,saveChamber,saved,restore,formatDate,exportAudit:()=>download('activity-log.csv',csvText(ws.audit))};},template:String.raw`<label class="section-picker">Settings<select :value="section" @change="app.go('settings/'+$event.target.value)"><option v-for="[id,name] in tabs" :value="id">{{name}}</option></select></label><div class="section-tabs"><button v-for="[id,name] in tabs" :aria-pressed="section===id" @click="app.go('settings/'+id)">{{name}}</button></div><ProfilePage v-if="section==='profile'"/><section v-else-if="section==='appearance'" class="card"><h2 class="tab-panel-title">Language & Display</h2><div class="fields-grid"><div class="portal-setting"><span>Portal</span><div><img :src="'./assets/flag-'+portal.flag+'.svg'" alt=""><strong translate="no">{{portal.name}}</strong><a href="../">Change portal</a></div></div><label v-if="portal.id==='et'"><span>Language</span><select class="estonia-language" :value="siteLanguage" @change="switchLanguage($event.target.value)" translate="no"><option value="et" lang="et">Eesti</option><option value="en" lang="en">English</option></select><small>Each language has its own records and settings.</small></label><label>Theme<select v-model="ui.theme"><option value="light">Light</option><option value="dark">Dark</option></select></label></div></section><section v-else-if="section==='samples'" class="card preview-data"><div><h2 class="tab-panel-title">Preview data</h2><p>Restore the sample applications in this Vue workspace.</p><button @click="app.showDialog('reset')">Reset Vue samples</button></div></section><template v-else-if="section==='defaults'"><section class="card"><h2 class="tab-panel-title">Account Defaults</h2><p>These details are copied into new drafts. Existing applications keep their current values.</p><h3>New applications</h3>
 <div class="fields-grid default-application-fields">
  <label>Default document<select v-model="ws.defaults.document"><option v-for="doc in Object.keys(DOCS)" :key="doc" :value="doc">{{doc}}</option></select></label>
  <label>Default destination country<select v-model="ws.defaults.destination"><option value="">Select on each application</option><option v-for="country in countries" :key="country" :value="country">{{country}}</option></select></label>
  <label>Default service<select v-model="ws.defaults.service"><option value="Standard">Standard</option><option value="eXpress">eXpress</option></select></label>
  <label>Default signatory<select v-model="ws.defaults.signatory"><option value="">First available signatory</option><option v-for="s in signatoryChoices" :key="s.id" :value="s.id">{{s.name}}</option></select></label>
  <label>Default delivery method<select v-model="ws.defaults.delivery"><option value="">First available method</option><option v-for="d in deliveryChoices" :key="d.id" :value="d.id">{{d.name}}</option></select></label>
  <label>Default place<input v-model.trim="ws.defaults.place"></label>
 </div>
 <h3>Stored details</h3>
 <div class="fields-grid"><label v-for="kind in ['buyers','exporters','consignees','declarations']">{{({buyers:'Default buyer',exporters:'Default exporter',consignees:'Default consignee',declarations:'Default invoice declaration'})[kind]}}<select v-model="ws.defaults[kind]"><option value="">None</option><option v-for="row in ws.saved[kind]" :value="row.id">{{row.reference}} · {{row.name}}</option></select></label><label class="field-wide">Transport details<textarea v-model="ws.defaults.transport"></textarea></label></div><label class="checkbox-row"><input type="checkbox" v-model="ws.defaults.statusReport">Include application status in downloadable reports</label><button class="primary" @click="saved">Save defaults</button></section></template><template v-else-if="section==='users'"><p v-if="!chamber&&!admin" class="notice">Only Administrators can manage users.</p><template v-else><p class="notice">Users are managed within this browser preview. Invitations and server sign-in are not connected.</p><RecordManager kind="users" :rows="ws.users" title="Account Management"/>
<details class="account-signatories" :open="otherSignatoriesOpen" @toggle="otherSignatoriesOpen=$event.target.open">
 <summary>Signatories without a user <span class="count">{{otherCount}}</span></summary>
 <RecordManager v-if="otherSignatoriesOpen" kind="signatories" title="Signatories without a user" unlinked-only :rows="ws.saved.signatories"/>
</details></template><section v-if="!chamber" class="card compare-role"><h3>Compare access levels</h3><label>Preview as user<select v-model="ws.activeUser"><option v-for="user in ws.users.filter(u=>u.status==='Active')" :value="user.id">{{user.name}} · {{user.role}}</option></select></label><p>Basic users can use the application workspace. Company details, signatories and user management require an Administrator.</p></section></template><section v-else-if="section==='company'" class="card"><h2 class="tab-panel-title">Company Details</h2><p v-if="!admin" class="notice">Only Administrators can change company details.</p><form @submit.prevent="saveCompany"><div class="fields-grid"><Field v-for="f in [{key:'name',label:'Company name',required:true},{key:'reference',label:'Exporter account reference',readonly:true},{key:'address',label:'Address',type:'textarea'},{key:'country',label:'Country',type:'country'},{key:'contact',label:'Contact name'},{key:'email',label:'Email address',type:'email',required:true},{key:'phone',label:'Telephone'}]" :field="f" v-model="profile[f.key]" :disabled="!admin"/></div><p v-if="message" role="alert" class="error">{{message}}</p><button v-if="admin" class="primary">Save company details</button></form></section><section v-else-if="section==='details'" class="card"><h2 class="tab-panel-title">Chamber Details</h2><form @submit.prevent="saveChamber"><div class="fields-grid"><Field v-for="f in contactFields" :key="f.key" :field="f" v-model="chamberDetails[f.key]"/></div><p v-if="contactError" role="alert" class="error">{{contactError}}</p><button class="primary">Save Chamber Details</button></form></section><section v-else-if="section==='configuration'" class="card"><h2 class="tab-panel-title">Configuration</h2><div class="section-tabs"><button v-for="key in Object.keys(configurationGroups)" :aria-pressed="key===group" @click="group=key">{{key==='ata'?'ATA Carnet':key[0].toUpperCase()+key.slice(1)}}</button></div><div class="fields-grid"><label class="checkbox-row" v-for="[key,label] in configurationGroups[group]"><input type="checkbox" v-model="ws.settings[key]">{{label}}</label></div><div v-if="group==='ata'" class="fields-grid"><label>Indemnity scheme<select v-model="ws.settings.indemnity"><option>None</option><option>Aviva</option><option>Lloyds</option></select></label><label>Aviva commission (%)<input type="number" min="0" max="100" v-model.number="ws.settings.commission"></label><label>eCarnet issuing office<input v-model="ws.settings.issuingOffice"></label></div><p>External services are simulated in this comparison.</p><button class="primary" @click="saved">Save configuration</button></section><section v-else-if="section==='notifications'" class="card"><h2 class="tab-panel-title">Notification preferences</h2><label v-for="[key,label] in [['notifySubmitted','New applications'],['notifyDecisions','Application decisions'],['notifyClaims','Claim updates'],['notifyRenewals','Formal undertaking renewals']]" class="checkbox-row"><input type="checkbox" v-model="ws.preferences[key]">{{label}}</label><button class="primary" @click="saved">Save preferences</button></section><section v-else-if="section==='archive'" class="card"><h2 class="tab-panel-title">Archived records</h2><table><thead><tr><SortHeading :sort="archiveSort" column="name">Name</SortHeading><SortHeading :sort="archiveSort" column="title">Type</SortHeading><th scope="col" data-column-align="center">Actions</th></tr></thead><tbody><tr v-for="item in archiveSort.rows(archive)" :key="item.row.id"><td translate="no">{{item.row.name}}</td><td>{{item.title}}</td><td><button @click="restore(item)">Restore</button></td></tr></tbody></table><EmptyState v-if="!archive.length" message="No archived records."/></section><section v-else-if="section==='activity'" class="card"><div class="card-heading"><h2 class="tab-panel-title">Activity log</h2><button @click="exportAudit"><Icon name="download"/>Export CSV</button></div><table class="mobile-rows activity-table"><thead><tr><SortHeading :sort="activitySort" column="at">Date</SortHeading><SortHeading :sort="activitySort" column="user">User</SortHeading><SortHeading :sort="activitySort" column="title">Action</SortHeading><SortHeading :sort="activitySort" column="detail">Details</SortHeading></tr></thead><tbody><tr v-for="entry in activitySort.rows(ws.audit)" :key="entry.id"><td>{{formatDate(entry.at)}}</td><td translate="no">{{entry.user}}</td><td>{{entry.title}}</td><td translate="no">{{entry.detail}}</td></tr></tbody></table><EmptyState v-if="!ws.audit.length" message="Activity is recorded as you use this preview."/></section>`};
