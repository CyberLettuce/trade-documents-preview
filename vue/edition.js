// Language editions use separate browser workspaces and PDF databases.
const edition = globalThis.document?.documentElement?.dataset.siteLanguage;
export const siteLanguage = ['en','nl','et','ar','sv','pt','da'].includes(edition) ? edition : '';
export const siteKey = key => siteLanguage ? key + ':' + siteLanguage : key;
export function siteLink(code) {
  const [,workspace,page] = location.hash.split('/');
  const portal = workspace==='exporter' ? 'exporter' : 'chamber';
  const area = ['applications','stored','exporters','claims','reports','settings','help','setup','dashboard'].includes(page) ? page : 'dashboard';
  return './' + code + '.html#/' + portal + '/' + area;
}
