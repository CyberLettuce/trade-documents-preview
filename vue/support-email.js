// Only the fields below go into an email. Never serialise an application,
// the current URL, browser storage, raw exceptions or uploaded documents.
const issues={
  help:['SUPPORT','Help with Trade Documents','Request help','Please help me with the question below.','No automatic error was reported.'],
  save:['SAVE','Changes could not be saved','Save changes','Please help me save my changes.','The browser could not save the latest changes.'],
  draft:['DRAFT','Draft not saved','Save draft','Please help me save this draft.','The latest changes are still in the open tab.'],
  approve:['APPROVE','Approval not confirmed','Approve application','Please help me check the application status.','The browser could not save the approval.'],
  reject:['REJECT','Rejection not confirmed','Reject application','Please help me check the application status.','The browser could not save the rejection.'],
  submit:['SUBMIT','Submission not confirmed','Submit application','Please help me check the application status.','The browser could not save the submission.'],
  conflict:['CONFLICT','Application updated in another tab','Save changes','Please help me reconcile these changes.','A newer version was found. This tab did not overwrite it.'],
  pdf:['PDF','Document preview unavailable','Preview a PDF','Please help me open the document preview.','The PDF could not be displayed.'],
  upload:['UPLOAD','PDF upload failed','Upload a PDF','Please help me upload a PDF.','The PDF could not be saved in this browser.'],
  stamp:['STAMP','Stamped copy unavailable','Stamp a PDF','Please help me prepare a stamped copy.','The original file has not been changed.'],
  access:['ACCESS','Access restricted','Open a restricted page','Please help me check my access.','This page requires administrator access.'],
  missing:['PAGE','Page unavailable','Open a page','Please help me find this page.','The page or record could not be found.'],
  service:['LOAD','Page could not open','Open the portal','Please help me open the portal.','The page did not finish loading.']
};

export const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const field=value=>String(value??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,180)||'Unavailable';
function browserInfo(ua){
  const browser=/Edg/.test(ua)?'Microsoft Edge':/Firefox|FxiOS/.test(ua)?'Firefox':/Chrome|CriOS/.test(ua)?'Chrome':/Safari/.test(ua)?'Safari':'Other browser';
  const os=/Android/.test(ua)?'Android':/iPhone|iPod|iPad/.test(ua)?'iOS':/Windows/.test(ua)?'Windows':/Mac/.test(ua)?'macOS':/Linux/.test(ua)?'Linux':'Unknown OS';
  return browser+' on '+os;
}

export function incident(kind='help'){
  const [code,summary,action,ask,known]=issues[kind]||issues.help;
  const id='TD-'+Date.now().toString(36).toUpperCase()+'-'+Math.random().toString(36).slice(2,6).toUpperCase();
  return {code,summary,action,ask,known,id,at:new Date().toISOString().slice(0,19).replace('T',' ')+' UTC'};
}

export function supportMessage(context, report, comment=''){
  const {record,company,chamber,country,role,user,page,language,version,agent}=context;
  const workspace=field(country)+' '+field(role);
  const name=field(user?.name),reply=field(user?.email),note=comment.trim().slice(0,500);
  const reference=record?.reference||(!record?'No application open':record.status==='Draft'?'Not yet assigned (draft)':'Not assigned');
  const account=[['Application reference',field(reference)],['Exporter company',field(company||(!record?'No exporter selected':''))],['Chamber',field(chamber)]];
  const sections=[
    {title:'Account and application',entries:[...account,...(record?.document?[['Document type',field(record.document)]]:[])]},
    {title:'Incident details',entries:[['Date and time',report.at],['Page',field(page)],['Action',report.action],['Summary',report.known]]},
    {title:'Technical details',entries:[['Issue code',report.code],['Request ID','Unavailable'],['Portal version',field(version)],['Language',field(language)],['Browser',browserInfo(agent)]]}
  ];
  const subject='['+workspace+'] '+report.summary+' · '+report.id;
  const body=['Hi Support,','',report.ask,report.known,...(note?['','Note from '+name,note]:[]),
    '','Portal – '+workspace,'Issue reference – '+report.id,
    ...sections.flatMap(g=>['',g.title,...g.entries.map(([label,v])=>label+' – '+v)]),'','Thanks,',name,reply].join('\n');
  const plain=['Subject: '+subject,'',body].join('\n');
  const mailto='mailto:?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body.replace(/\r?\n/g,'\r\n'));
  return {account,sections,note,subject,body,reply,name,plain,report,workspace,mailto};
}

export const emailResponsive=`
@media only screen and (max-width:590px){
 .td-letter .td-section th,.td-letter .td-section td{display:block!important;width:auto!important;height:auto!important;text-align:left!important}
 .td-letter .td-section th{padding:7px 11px 1px!important;font-size:13px!important;background:transparent!important}
 .td-letter .td-section td{border-top:0!important;padding:0 11px 7px!important}
 .td-letter .td-summary{font-size:20px!important}
 .td-letter .td-ticket{float:none!important;display:block!important;margin:2px 0 0!important}
 .td-letter .td-copy{padding:16px!important}
}`;
export const emailDark=`
 .td-letter,.td-letter .td-section,.td-letter .td-section td,.td-letter .td-section th{background:#26282c!important;color:#f6f7fa!important;border-color:#4e545d!important}
 .td-letter .td-section th{background:#303338!important;color:#e2e7ed!important}
 .td-letter .td-secondary,.td-letter .td-ticket{color:#c3cad3!important}
 .td-letter .td-section caption{color:#f6f7fa!important;background:#3c4047!important}
 .td-letter .td-main caption{background:#ffb58a!important;color:#321506!important}
 .td-letter .td-brand{color:#ffb58a!important}
 .td-letter .td-note{background:#34383e!important}
`;
function emailTable(section,main){
 const cells='text-align:left;vertical-align:top;padding:5px 12px;line-height:20px;font-size:14px;height:auto;border:0;border-top:1px solid #e0e4e8;white-space:normal;overflow-wrap:anywhere;word-wrap:break-word;';
 const caption='font-size:14px;line-height:20px;text-align:left;font-weight:700;padding:6px 12px;background:'+(main?'#a74100;color:#fff':'#e9edf1;color:#242c37')+';';
 return '<table width="100%" cellspacing="0" cellpadding="0" border="0" class="td-section'+(main?' td-main':'')+'" style="color:#20262f;background:#fff;table-layout:fixed;border-spacing:0;border-collapse:collapse;width:100%;margin:0;border:1px solid #dce0e5;font-family:inherit">'+
 '<caption style="'+caption+'">'+esc(section.title)+'</caption><tbody>'+
 section.entries.map(([label,v])=>'<tr><th scope="row" width="32%" style="'+cells+'width:32%;color:#485462;font-weight:500;background:#f6f8fa;">'+esc(label)+'</th><td style="'+cells+'width:auto;color:#20262f;background:#fff;font-weight:'+(label==='Application reference'?'700':'400')+';">'+esc(v)+'</td></tr>').join('')+'</tbody></table>';
}
export function formattedEmail(m){
 const r=m.report;
 const note=m.note?'<div class="td-note" style="background:#f6f8fa;padding:10px 12px;margin-top:12px;overflow-wrap:anywhere;word-wrap:break-word"><strong>Note from '+esc(m.name)+'</strong><br>'+esc(m.note).replace(/\r?\n/g,'<br>')+'</div>':'';
 return '<div class="td-letter" style="max-width:720px;margin:0 auto;font-family:DM Sans,Segoe UI,Arial,sans-serif;color:#20262f;background:#fff;text-align:left;font-size:14px;line-height:1.45;overflow-wrap:anywhere;word-wrap:break-word">'+
 '<div style="font-size:13px;line-height:20px;margin-bottom:12px"><span class="td-ticket" style="float:right;color:#485462;">Issue reference &nbsp;<strong>'+esc(r.id)+'</strong></span><span class="td-brand" style="font-weight:bold;color:#a74100">Trade Documents</span> &nbsp;·&nbsp; '+esc(m.workspace)+'</div>'+
 '<h2 class="td-summary" style="font-size:22px;line-height:1.25;margin:0 0 6px;font-weight:700">'+esc(r.summary)+'</h2>'+
 '<p style="font-size:15px;line-height:1.4;margin:0 0 5px">'+esc(r.ask)+'</p><p class="td-secondary" style="color:#485462;margin:0">'+esc(r.known)+'</p>'+note+
 m.sections.map((g,i)=>'<div style="padding-top:14px">'+emailTable(g,i===0)+'</div>').join('')+
 '<div class="td-secondary" style="font-size:13px;color:#485462;padding-top:13px">Reported by <strong>'+esc(m.name)+'</strong> &nbsp;·&nbsp; '+esc(m.reply)+'</div></div>';
}
export function emailDocument(m){
 return '<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(m.subject)+'</title><style>body{margin:0;padding:22px 12px;background:#f5f6f8}.sample{max-width:720px;margin:0 auto;background:white;border:1px solid #dce0e5;border-radius:10px;overflow:hidden;padding:22px 26px} @media(max-width:590px){body{padding:0}.sample{padding:16px;border:0;border-radius:0}}@media(prefers-color-scheme:dark){body{background:#191b1e}.sample{background:#26282c;border-color:#494f59}'+emailDark+'}'+emailResponsive+'</style></head><body><div class="sample">'+formattedEmail(m)+'</div></body></html>';
}
