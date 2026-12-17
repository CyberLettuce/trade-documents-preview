// The English-speaking countries share translations only. Keep the existing
// UK, Dutch, Estonian and Portuguese storage keys for returning visitors.
export const portals = [
  {"id":"en","name":"UK","language":"en","flag":"gb"},
  {"id":"ca","name":"Canada","language":"en","flag":"ca"},
  {"id":"et","name":"Estonia","language":"et","flag":"ee"},
  {"id":"ie","name":"Ireland","language":"en","flag":"ie"},
  {"id":"mt","name":"Malta","language":"en","flag":"mt"},
  {"id":"nl","name":"Netherlands","language":"nl","flag":"nl"},
  {"id":"pt","name":"Portugal","language":"pt","flag":"pt"}
];
const root=globalThis.document?.documentElement;
const code=root?.dataset.portal || root?.dataset.siteLanguage || '';
export const portal=portals.find(p=>p.id===code) || portals[0];
export const siteLanguage=portal.id==='et'&&root?.dataset.siteLanguage==='en'?'en':portal.language;
// Keep the pre-portal Vue account, draft and PDF keys for existing UK visitors.
function originalUKWorkspace(){
  try{
    const k='trade-documents-vue-comparison-v1';
    return !!['','-ui','-workspace'].some(s=>localStorage.getItem(k+s)!==null)
      && !['','-ui','-workspace'].some(s=>localStorage.getItem(k+':en'+s)!==null);
  }catch{return false}
}
const workspaceKey=portal.id==='en'&&originalUKWorkspace()?'':portal.id==='et'&&siteLanguage==='en'?'et-en':portal.id;
export const siteKey=key=>workspaceKey?key+':'+workspaceKey:key;
export function siteLink(id) {
  const [,workspace,page] = location.hash.split('/');
  const role=workspace==='exporter'?'exporter':'chamber';
  const area=['applications','stored','claims','reports','settings','setup','dashboard'].includes(page)?page:'dashboard';
  const section=area==='settings'?'/appearance':'';
  return './'+id+'.html#/'+role+'/'+area+section;
}
