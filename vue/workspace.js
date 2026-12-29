import {linkDemoSignatory} from './exporter-signatories.js';
import {createDeferredSave} from './persistence.js?v=2026-11-20-acceptance-r1';
import {reactive,computed,watch,inject,ref} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
import {siteLanguage} from './edition.js';
import {STORAGE} from './model.js?v=2026-11-20-certificate-review-r1';
import {freshWorkspace,clone,now,uid,canManageUsers} from './workspace-model.js?v=2026-11-20-acceptance-r1';
const key=STORAGE+'-workspace';let saved;try{saved=JSON.parse(localStorage.getItem(key))}catch{}
export const ws=reactive(saved?.version===2?saved:freshWorkspace());
linkDemoSignatory(ws);
// Older workspaces stored signatories separately. Only link unique, exact matches.
if (!ws.linkedChamberUsers) {
  for (const signature of ws.signatures) {
    const matches = ws.staff.filter(user => user.name === signature.name);
    if (matches.length !== 1 || signature.status === 'Archived' ||
        ws.signatures.filter(s => s.name === signature.name && s.status !== 'Archived').length !== 1) continue;
    signature.staffId = matches[0].id;
    if (matches[0].status !== 'Active') signature.status = 'Inactive';
  }
  ws.linkedChamberUsers = true;
}
// Only the original demonstration messages have built-in translations.
// Leave edited text and any translations supplied by the Chamber untouched.
const sampleNews={
  welcome:{
    en:['News & events','Export documentation workshop · 22 October\n\nPrepare your documents with confidence. Contact the Chamber team for help with certification.'],
    nl:['Nieuws en evenementen','Workshop exportdocumenten · 22 oktober\n\nBereid uw documenten goed voor. Neem voor hulp bij certificering contact op met de Kamer van Koophandel.'],
    et:['Uudised ja sündmused','Ekspordidokumentide töötuba · 22. oktoober\n\nValmista oma dokumendid aegsasti ette. Sertifitseerimisel aitab sind kaubanduskoja meeskond.'],
    pt:['Notícias e eventos','Oficina de documentação de exportação · 22 de outubro\n\nPrepare os seus documentos com confiança. Contacte a equipa da Câmara para obter ajuda com a certificação.']
  },
  welcome2:{
    en:['Welcome to your chamber','Open Your chamber for contact details, document guides and support.'],
    nl:['Welkom bij uw Kamer van Koophandel','Open Uw Kamer van Koophandel voor contactgegevens, documentgidsen en ondersteuning.'],
    et:['Tere tulemast oma kaubanduskotta','Kontaktandmed, dokumendijuhendid ja abi leiad jaotisest „Teie koda“.'],
    pt:['Boas-vindas à sua Câmara','Abra a secção A sua Câmara para consultar os contactos, os guias de documentos e o apoio disponível.']
  }
};
function localiseSample(block){
  const words=sampleNews[block.id];
  if(!words?.en||block.title!==words.en[0]||block.body!==words.en[1]||!words[siteLanguage]||siteLanguage==='en'||block.translations?.[siteLanguage])return;
  const [title,body]=words[siteLanguage];
  block.translations={...block.translations,[siteLanguage]:{title,body}};
}

for(const list of [ws.content.draft,ws.content.published]){
  const welcome=list?.find(block=>block.id==='welcome2');
  if(welcome?.body==='Find guidance, contact details and announcements in both dashboard views.')welcome.body='Open Your chamber for contact details, document guides and support.';
  list?.forEach(localiseSample);
}
if(!ws.content.publishedAt){ws.content.published=clone(ws.content.draft);ws.content.publishedAt=now();}
export const activeAccount=computed(()=>ws.accounts.find(a=>a.id===ws.activeAccount)||ws.accounts[0]);
export const activeUser=computed(()=>ws.users.find(u=>u.id===ws.activeUser)||ws.users[0]);
export const admin=computed(()=>canManageUsers(ws.users,ws.activeUser));
export function audit(title,detail=''){ws.audit.unshift({id:uid(),at:now(),user:ws.officer,title,detail});ws.audit.splice(1000);}
let storageFailed=false;
export function saveWorkspace(snapshot=ws){try{localStorage.setItem(key,JSON.stringify(snapshot));
if(storageFailed){storageFailed=false;window.dispatchEvent(new Event('vue-save-restored'))}
return true}catch(e){storageFailed=true;window.dispatchEvent(new CustomEvent('vue-save-error',{detail:'This browser could not save changes. Export important records before closing.'}));return false;}}
const workspaceSaver=createDeferredSave(saveWorkspace);
watch(ws,workspaceSaver.schedule,{deep:true,flush:'sync'});
if(typeof window!=='undefined'){window.addEventListener('pagehide',workspaceSaver.flush);
window.addEventListener('beforeunload',workspaceSaver.flush);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')workspaceSaver.flush()});}
export const useApp=()=>inject('app');
export function download(name,content,type='text/csv;charset=utf-8'){const url=URL.createObjectURL(content instanceof Blob?content:new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),15000);}
// Reactive locale avoids dates retaining the previous language after a switch.
export const interfaceLocale=ref('en');
const locale=()=>interfaceLocale.value==='en'?'en-GB':interfaceLocale.value;
export function money(n){return new Intl.NumberFormat(locale(),{style:'currency',currency:'GBP'}).format(Number(n)||0);}
export function formatDate(s){if(!s)return'—';const d=new Date(s);return Number.isNaN(+d)?s:new Intl.DateTimeFormat(locale(),{day:'2-digit',month:'short',year:'numeric'}).format(d);}
export function safeLink(value){try{const url=new URL(value);return ['https:','http:','mailto:','tel:'].includes(url.protocol)?url.href:''}catch{return''}}
