import {UK_CERTIFICATE,ukEvidenceErrors} from './uk-certificate-fields.js?v=2026-12-09-uk-certificate';
import {isAtaCarnetCountry} from './assets/ata-countries.js?v=2026-12-08-vue-carnet-release';
import {carnetSecurity,carnetSecurityErrors,carnetUse,CARNET_USES,representativeMode,SECURITY_TYPES,validCarnetExits} from './carnet-fields.js?v=2026-12-08-vue-carnet-preview';
import {carnetTripCounts} from '../assets/carnet-review.js?v=2026-11-20-carnet-r1';
import {EUR1_REMARK_TEMPLATES,eur1RemarkFields,EUR1_REPLACEMENT_REASONS} from './assets/certificateOfOrigin.js?v=2026-11-20-acceptance-r1';
import {documentAllowed} from './assets/destinations.js?v=2026-11-20-acceptance-r1';
import {uid,clone,parseCSV,normalizeOrigin,quoteApplication} from './workspace-model.js?v=2026-11-20-acceptance-r1';
export const UNITS=['Gram','Kilogram','Metric Ton','Litre'];
export const unitCodes={Gram:'g',Kilogram:'kg','Metric Ton':'t',Litre:'L'};
export const unitAliases={g:'Gram',gram:'Gram',grams:'Gram',kg:'Kilogram',kilogram:'Kilogram',kilograms:'Kilogram',t:'Metric Ton',tonne:'Metric Ton',tonnes:'Metric Ton',metricton:'Metric Ton',metrictons:'Metric Ton',metrictonne:'Metric Ton',l:'Litre',litre:'Litre',litres:'Litre',liter:'Litre',liters:'Litre'};
export const DOC_IDS={'UK Certificate of Origin':'coo','Arab Certificate of Origin':'arab',EUR1:'eur','EUR-MED':'eurmed','ATA Carnet':'ata','Import certificate':'iic','Commercial invoice':'invoice','Uploaded document':'upload'};
const CARNET_GOODS_TYPES = Object.freeze([
  "Antiques",
  "Books",
  "Caravans",
  "Carpets and Rugs",
  "Catering Equipment",
  "Clothing",
  "Computer Equipment",
  "Concert and Musical Equipment - Electric/Electronic",
  "Concert and Musical Equipment - non Electric/Electronic",
  "Display Stands",
  "Electric/Electronic and Scientific Video Equipment (excluding Computers)",
  "Engine Machinery",
  "Footwear",
  "Furniture and Furnishings",
  "Hand Tools",
  "Hides, Skins, Furs and Leather Goods",
  "Imitation/Costume Jewellery",
  "Jewellery and Articles of Precious Metal/Stones",
  "Livestock",
  "Loose Precious Stones",
  "Machinery (non electrical)",
  "Original Paintings/Works of Art",
  "Sports Equipment",
  "Stamps",
  "Still Photography (35mm film)",
  "Theatrical Effects",
  "Toys (Electric or not)",
  "Yachts and Boats",
]);
export const STAMP_COUNTRIES=['Algeria','Bahrain','Iraq','Jordan','Kuwait','Lebanon','Oman','Palestine','Qatar','Saudi Arabia','Sudan','Syrian Arab Republic','Syria','United Arab Emirates','Yemen'];
export const stampRequired=f=>(f.documents||[f.document]).includes('Arab Certificate of Origin')&&STAMP_COUNTRIES.includes(normalizeOrigin(f.destination)||f.destination);
const f=(key,label,type='text',required=false,extra={})=>({key,label,type,required,...extra});
export const fields={
 setup:[f('yourReference','Your reference','text',true,{maxLength:23}),f('destination','Destination country','country',true),f('exporterSignatory','Signatory','select',true),f('originals','Certified originals','number',true,{min:1,max:20}),f('copies','Certified copies','number',false,{min:0,max:20}),f('legalised','Legalised originals','number',false,{min:0,max:20}),f('legalCopies','Legalised copies','number',false,{min:0,max:20})],
 parties:[f('exporter','Exporter name','text',true),f('exporterAddress','Exporter address','textarea',true),f('exporterVat','VAT number'),f('exporterPhone','Telephone'),f('applicant','Applicant name'),f('applicantAddress','Applicant address','textarea')],
 holder:[f('exporter','Holder name','text',true),f('exporterAddress','Holder address','textarea',true),f('holderEmail','Email address','email'),f('holderPhone','Telephone'),f('holderRegistration','Company registration number')],
 representative:[],
 consignee:[f('consignee','Consignee name','text',true),f('consigneeAddress','Consignee address','textarea',true),f('consigneeVat','VAT number'),f('deliveryTerms','Delivery terms')],
 originCountry:[f('origin','Country of origin','country',true),f('otherOrigins','Additional origin countries','textarea')],
 transport:[f('transport','Transport','select',false,{options:['Road','Sea','Air','Rail','Other']}),f('vessel','Vessel / flight'),f('portLoading','Port of loading'),f('portDischarge','Port of discharge'),f('placeDelivery','Place of delivery')],
 eurRemarks:[f('eurRemarksType','Remarks template','select',false,{options:EUR1_REMARK_TEMPLATES}),f('eurOriginalSerial','Original certificate serial number'),f('eurIssueDate','Original certificate issue date','date'),f('eurSubmissionDate','Original submission date','date'),f('eurIssuingCountry','Issuing country','country'),f('eurReplacementReason','Replacement reason','select',false,{options:EUR1_REPLACEMENT_REASONS})],
 remarks:[f('remarksTemplate','Remarks template','select',false,{options:['None','Replacement','Enter own text']}),f('previousCertificate','Previous certificate number'),f('previousDate','Previous issue date','date'),f('replacementChamber','Issuing chamber'),f('remarks','Remarks','textarea')],
 quantities:[f('gross','Total gross','number',false,{min:0}),f('net','Total net','number',false,{min:0}),f('weightUnit','Weight unit','select',false,{options:UNITS}),f('cube','Volume','number',false,{min:0}),f('cubeUnit','Volume unit','select',false,{options:['Cubic metres','Litres']}),f('quantity','Other quantity')],
 place:[f('place','Place','text',true)],
 manufacturers:[f('manufacturersText','Manufacturer details','textarea'),f('printManufacturers','Print manufacturers on the certificate','checkbox')],
 applicant:[f('applicant','Applicant name'),f('applicantAddress','Applicant address','textarea')],
 invoice:[f('invoiceNumber','Invoice number','text',true),f('invoiceDate','Invoice date','date',true),f('currency','Currency','select',true,{options:['GBP','EUR','USD','AED','SEK','DKK','NOK']}),f('buyer','Buyer name','text',true),f('buyerAddress','Buyer address','textarea',true),f('paymentTerms','Payment terms'),f('invoiceDeclaration','Invoice declaration','textarea')],
 iic:[f('endUse','End use of goods','textarea',true),f('importValue','Import value','number',true,{min:0}),f('currency','Currency','select',true,{options:['GBP','EUR','USD']}),f('purchaseOrder','Purchase order number'),f('supplier','Supplier name','text',true),f('supplierAddress','Supplier address','textarea'),f('sterling','Sterling equivalent (GBP)','number',true,{min:0}),f('importLicence','Import licence reference'),f('endUser','End user name and address','textarea')],
 intendedUse:[f('goodsType','Goods Type','select',true,{options:CARNET_GOODS_TYPES})],
 security:[f('security','Security Arrangement','select',true,{options:Object.values(SECURITY_TYPES)})],
 delivery:[f('service','Certification service','select',true,{options:['Standard','eXpress']}),f('deliveryId','Return method','select',true),f('priority','Priority','checkbox')],
 payment:[f('payment','Payment method','select',true),f('purchaseOrder','Purchase order number'),f('message','Message to chamber','textarea'),f('emailNotifications','Receive email notifications','checkbox'),f('confirmed','I have reviewed the details and document previews for this sample application.','checkbox',true)]
};
export const newItem=()=>({id:uid(),description:'',pieces:1,unit:'Kilogram',weight:0,value:0,origin:'United Kingdom',marks:'',packages:'',commodity:'',price:0,heading:false});
import {availableSignatories} from './exporter-signatories.js';
export function normaliseApplication(record,workspace){const buyer=workspace.saved.buyers.find(r=>r.id===workspace.defaults.buyers),declaration=workspace.saved.declarations.find(r=>r.id===workspace.defaults.declarations);const account=workspace.accounts.find(a=>a.id===(record.accountId||workspace.activeAccount))||workspace.accounts[0],defaultParty=workspace.saved.exporters.find(r=>r.id===workspace.defaults.exporters),consignee=workspace.saved.consignees.find(r=>r.id===workspace.defaults.consignees);
 // New applications use empty placeholders to request the account defaults.
 // Once editing has started, preserve fields that were deliberately cleared.
 const resumed=record.status==='Draft'&&Boolean(record.editorStep||record.visited?.length);
 const draftDefault=(value,fallback)=>resumed&&value===''?'':value||fallback;
 return{documents:[record.document],accountId:account.id,exporterAddress:defaultParty?.address||account.address,exporterVat:account.vat,consigneeAddress:consignee?.address||'',buyer:buyer?.name||'',buyerAddress:buyer?.address||'',invoiceDeclaration:declaration?.declaration||declaration?.text||declaration?.content||'',representative:'',representativeAddress:'',use:CARNET_USES[0],goodsType:'',trips:[],exits:'0',avivaContact:'',avivaDuration:'',avivaInsured:false,originBasis:[],importStatuses:[],items:[],invoices:[],files:record.pdf?[{...record.pdf,stamp:'none'}]:[],stamp:'none',exporterSignatory:record.status==='Draft'?availableSignatories(workspace)[0]?.id||'':'',originals:1,copies:0,legalised:0,legalCopies:0,weightUnit:'Kilogram',transport:workspace.defaults.transport,remarksTemplate:'None',place:'Bristol',deliveryId:workspace.deliveries.find(d=>d.status==='Active')?.id||'',payment:account.payment||'Account',currency:'GBP',confirmed:false,ataConfirmed:false,visited:[],...clone(record),...(record.document===UK_CERTIFICATE?{cubeUnit:draftDefault(record.cubeUnit,'Cubic metres')}:{}),exporter:draftDefault(record.exporter,defaultParty?.name||account.name),consignee:draftDefault(record.consignee,consignee?.name||''),...(record.document==='ATA Carnet'?{use:carnetUse(record.use??CARNET_USES[0]),security:carnetSecurity(record.security),representativeMode:representativeMode(record)}:{})};}
export function sectionsFor(record){const d=record.document,sections=[['setup','Setup']];if(d==='ATA Carnet')sections.push(['holder','Box A – Holder Details'],['representative','Box B – Representative'],['intendedUse','Box C – Intended Use'],['countries','Box P – Destination and Transit Countries'],['goods','Reverse – General List'],['security','Security']);else if(d==='Uploaded document')sections.push(['parties','Exporter details'],['consignee','Consignee details'],['evidence','Supporting Evidence']);else{sections.push(['parties',d==='EUR1'||d==='EUR-MED'?'Box 1 – Exporter':'Box 1 – Consignor'],['consignee',d==='EUR1'||d==='EUR-MED'?'Box 3 – Consignee':'Box 2 – Consignee']);if(d!=='Commercial invoice')sections.push(['originCountry','Country of origin'],['transport','Transport details'],['remarks','Remarks']);if((record.documents||[d]).includes('Commercial invoice'))sections.push(['invoice','Invoice details']);sections.push(['goods',d==='EUR1'||d==='EUR-MED'?'Box 8 – Goods':d==='Commercial invoice'?'Invoice items':'Box 6 – Goods'],['quantities','Quantity / weight'],['place','Place']);if(d===UK_CERTIFICATE)sections.push(['applicant','Box 9 – Applicant'],['origin','Reverse – Origin declaration'],['manufacturers','Reverse – Manufacturers']);if(d==='Arab Certificate of Origin')sections.push(['manufacturers','Manufacturers'],['applicant','Box 7 – Applicant'],['foreignEvidence','Evidence of origin']);if(d==='EUR-MED')sections.push(['cumulation','Cumulation declaration']);if(d==='Import certificate')sections.push(['iic','Import details']);sections.push(['evidence','Supporting Evidence']);}if(d==='ATA Carnet'&&record.documents?.includes('Uploaded document'))sections.push(['evidence','Supporting Evidence']);if((record.documents||[]).some(v=>['EUR1','EUR-MED'].includes(v))&&!['EUR1','EUR-MED'].includes(d))sections.splice(sections.length-1,0,['eurAdditional','Additional movement certificate details'],['eurRemarks','Movement certificate remarks']);sections.push(['review','Review'],['delivery','Delivery'],['order','Your order'],['payment','Payment & declarations']);return sections;}
export function initialEditorStep(record) {
 const steps=sectionsFor(record);
 if(steps.some(([id])=>id===record.editorStep))return record.editorStep;
 return record.document==='ATA Carnet'&&record.editorStep==='evidence'?'review':'setup';
}
export function sectionFields(section,record,workspace){const movement=['EUR1','EUR-MED'].includes(record.document),eurRemarks=section==='eurRemarks'||section==='remarks'&&movement;let fs=clone(fields[eurRemarks?'eurRemarks':section]||[]);if(section==='intendedUse'&&String(record.goodsType??'').trim()&&!CARNET_GOODS_TYPES.includes(record.goodsType))fs[0].options.unshift(record.goodsType);if(eurRemarks){const need=eur1RemarkFields(record.eurRemarksType||'None');fs=fs.filter(f=>f.key==='eurRemarksType'||need.includes(f.key));fs.forEach(f=>{if(need.includes(f.key))f.required=true})}if(section==='remarks'&&!movement){fs=fs.filter(f=>f.key==='remarksTemplate'||f.key==='remarks'&&record.remarksTemplate==='Enter own text'||record.remarksTemplate==='Replacement'&&['previousCertificate','previousDate','replacementChamber'].includes(f.key));fs.forEach(f=>{if(record.remarksTemplate==='Replacement'&&f.key!=='remarksTemplate')f.required=true})}if(record.document===UK_CERTIFICATE&&section==='transport')fs=fs.filter(f=>f.key==='transport');if(record.document===UK_CERTIFICATE&&section==='parties')fs=fs.filter(f=>!['applicant','applicantAddress'].includes(f.key));if(section==='transport'&&workspace.settings.restrictTransport)fs.find(f=>f.key==='transport').options=['Road','Sea','Air','Rail'];for(const f of fs){if(record.document===UK_CERTIFICATE&&f.key==='cube')f.label='Total Cube';if(record.document===UK_CERTIFICATE&&f.key==='cubeUnit')f.label='Cube unit';if(f.key==='exporterSignatory')f.options=availableSignatories(workspace).map(s=>({value:s.id,label:s.name}));if(f.key==='deliveryId')f.options=workspace.deliveries.filter(s=>s.status==='Active').map(s=>({value:s.id,label:s.name}));if(f.key==='payment')f.options=workspace.payments.filter(s=>s.status==='Active').map(s=>s.name);if(section==='consignee'&&['EUR1','EUR-MED'].includes(record.document))f.required=false;if(section==='delivery'&&record.service==='eXpress'&&f.key==='deliveryId')f.required=false;if(f.key==='purchaseOrder'&&section==='iic')f.required=!!workspace.settings.iicPO;}return fs;}
export function validateSection(section,record,workspace){const errors={};for(const f of sectionFields(section,record,workspace)){const value=record[f.key];if(f.required&&(f.type==='checkbox'?!value:!String(value??'').trim()))errors[f.key]='This field is required.';if(f.type==='email'&&value&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value))errors[f.key]='Enter a valid email address.';if(f.type==='country'&&value&&!normalizeOrigin(value))errors[f.key]='Enter a recognised country name or code.';if(f.type==='number'&&String(value??'').trim()&&(!Number.isFinite(Number(value))||Number(value)<(f.min??-Infinity)||Number(value)>(f.max??Infinity)))errors[f.key]='Enter a valid number in the allowed range.';}
 if(section==='setup'&&record.exporterSignatory&&!availableSignatories(workspace).some(s=>s.id===record.exporterSignatory))errors.exporterSignatory='Choose an active signatory.';
 if(section==='quantities'&&['EUR1','EUR-MED'].includes(record.document)&&!Number(record.gross)&&!Number(record.cube))errors.gross='Enter a gross weight or volume.';if(section==='setup'&&(record.documents||[]).includes('UK Certificate of Origin')&&(record.documents||[]).includes('Arab Certificate of Origin'))errors.documents='Choose either a UK or an Arab Certificate of Origin.';if(section==='setup'&&record.destination&&(record.documents||[record.document]).some(d=>!documentAllowed(record.destination,DOC_IDS[d])))errors.destination='A selected document is unavailable for this destination.';if(section==='setup'&&!(record.documents||[]).length)errors.documents='Select at least one document.';
 if(section==='representative'&&representativeMode(record)==='own'&&!String(record.representative??'').trim())errors.representative='Enter the representative’s details.';
 if(section==='intendedUse'){
   if(!CARNET_USES.includes(carnetUse(record.use)))errors.use='Select the intended use of the goods.';
   if(!String(record.goodsType??'').trim())errors.goodsType='Select a goods type.';
 }
 if(section==='security')Object.assign(errors,carnetSecurityErrors(record));
 if(section==='countries'&&record.trips?.some(trip=>trip.country&&!isAtaCarnetCountry(trip.country)))errors.countryRule='Choose an ATA Carnet country from the list for each itinerary row.';
 if(section==='countries'&&!validCarnetExits(record.exits))errors.exits='Enter the number of exits from the UK. It must be greater than zero.';
 if(section==='countries'&&(!record.trips?.length||record.trips.some(trip=>{
   const {visits,transits}=carnetTripCounts(trip);
   const counts=[Number(visits),Number(transits)];
   return !trip.country||counts.some(count=>!Number.isInteger(count)||count<0)||counts.every(count=>count===0);
 })))errors.trips='Add a country with at least one visit or transit.';
 if(section==='goods'){if(record.items?.length){for(const [i,item]of record.items.entries()){if(!item.description.trim())errors.items='Item '+(i+1)+': enter a description.';if(!item.heading&&(!Number.isInteger(Number(item.pieces))||Number(item.pieces)<=0))errors.items='Item '+(i+1)+': enter a positive whole number of pieces.';if(!item.heading&&['weight','value','price'].some(k=>item[k]!==''&&item[k]!==undefined&&(!Number.isFinite(Number(item[k]))||Number(item[k])<0)))errors.items='Item '+(i+1)+': amounts must be zero or greater.';if(record.document==='ATA Carnet'&&!item.heading&&(!UNITS.includes(item.unit)||!normalizeOrigin(item.origin)))errors.items='Item '+(i+1)+': choose a valid unit and origin country.';}}else if(record.document==='ATA Carnet'||!record.goods?.trim())errors.goods='Add at least one item or a goods description.';}
 if(section==='origin'&&!record.originBasis?.length)errors.originBasis='Select an origin declaration.';
 if(section==='foreignEvidence'&&!record.foreignEvidence)errors.foreignEvidence='Choose evidence of origin.';
 if(section==='cumulation'&&!record.cumulation)errors.cumulation='Choose the cumulation declaration.';
 if(section==='evidence'&&record.document===UK_CERTIFICATE)Object.assign(errors,ukEvidenceErrors(record));
 if(section==='evidence'&&record.document!==UK_CERTIFICATE){if((record.document==='Uploaded document'||record.documents?.includes('Uploaded document'))&&!record.files?.some(file=>file.category!=='security'))errors.files='Upload the document PDF.';if(stampRequired(record)&&!['uploaded','original'].includes(record.stamp))errors.stamp='A stamped supporting document is required for this destination.';if(['uploaded','original'].includes(record.stamp)&&(!record.stampReference?.trim()||!record.stampSignatory))errors.stamp='Enter the stamp reference and select a signature.';}
 if(section==='remarks'&&!['EUR1','EUR-MED'].includes(record.document)&&record.remarksTemplate&&record.remarksTemplate!=='None'&&record.remarksTemplate!=='Enter own text'&&!record.previousCertificate?.trim())errors.previousCertificate='Enter the previous certificate number.';
 if(section==='eurAdditional'&&!Number(record.eurGross)&&!Number(record.gross)&&!Number(record.cube))errors.eurGross='Enter a gross weight or volume for the movement certificate.';
 if(section==='cumulation'&&record.cumulation==='Cumulation applied with'&&!record.cumulationCountry)errors.cumulationCountry='Choose the cumulation country.';
 if(section==='payment'&&record.document==='ATA Carnet'&&!record.ataConfirmed)errors.ataConfirmed='Confirm the carnet details before submission.';
 return errors;}
export function applicationErrors(record,workspace,includeCheckout=true){return sectionsFor(record).filter(([s])=>!['review','order',...(includeCheckout?[]:['delivery','payment'])].includes(s)).flatMap(([section,label])=>Object.entries(validateSection(section,record,workspace)).map(([field,message])=>({section,label,field,message})));}
export function importItems(text){const aliases={description:'description',descriptionofgoods:'description',tradedescription:'description',numberofpieces:'pieces',noofpieces:'pieces',pieces:'pieces',quantity:'pieces',unit:'unit',weightunit:'unit',weight:'weight',value:'value',valuegbp:'value',origin:'origin',countryoforigin:'origin',marks:'marks',shippingmarks:'marks',packages:'packages',numberandtypeofpackages:'packages',commodity:'commodity',commoditycode:'commodity',price:'price',unitprice:'price'};return parseCSV(text).map((row,i)=>{const item=newItem();for(const[k,v]of Object.entries(row)){const key=aliases[k.toLowerCase().replace(/[^a-z]/g,'')];if(key)item[key]=v;}if(!item.description.trim())throw Error('Row '+(i+2)+': enter a description.');if(!Number.isInteger(Number(item.pieces))||Number(item.pieces)<=0)throw Error('Row '+(i+2)+': pieces must be a positive whole number.');for(const key of ['weight','value','price']){if(!Number.isFinite(Number(item[key]))||Number(item[key])<0)throw Error('Row '+(i+2)+': '+key+' must be zero or greater.');item[key]=Number(item[key]);}const unit=unitAliases[item.unit.toLowerCase().replace(/[^a-z]/g,'')];if(!unit)throw Error('Row '+(i+2)+': use Gram, Kilogram, Metric Ton or Litre.');const origin=normalizeOrigin(item.origin);if(!origin)throw Error('Row '+(i+2)+': use a valid country code or name, such as FR or France.');return{...item,pieces:Number(item.pieces),unit,origin};});}
export function itemTotals(items){return items.filter(i=>!i.heading).reduce((sum,i)=>{sum.pieces+=Number(i.pieces)||0;sum.value+=Number(i.value)||Number(i.price||0)*Number(i.pieces||0);sum.weights[i.unit]=(sum.weights[i.unit]||0)+(Number(i.weight)||0);return sum},{pieces:0,value:0,weights:{}});}
export function draftNextTask(record, workspace) {
  const reviewed=record.visited?.includes('review');
  const firstMissing=applicationErrors(record,workspace,reviewed===true)[0];
  if(firstMissing)return {section:firstMissing.section,label:'Complete '+firstMissing.label};
  return reviewed
    ? {section:'payment',label:'Continue to payment'}
    : {section:'review',label:'Review your application'};
}

export function quoteDocuments(record,workspace){const docs=record.documents?.length?record.documents:[record.document],quotes=docs.map(document=>quoteApplication({...record,document,deliveryId:''},workspace));const account=workspace.accounts.find(a=>a.id===(record.accountId||workspace.activeAccount)),method=record.service==='eXpress'?null:workspace.deliveries.find(d=>d.id===record.deliveryId),delivery=Number((account?.member?method?.price:method?.nonmember)??method?.price??0);const net=quotes.reduce((s,q)=>s+q.net,0)+delivery,tax=quotes.reduce((s,q)=>s+q.tax,0)+Math.round(delivery*Number(method?.tax??20))/100;return{net:Math.round(net*100)/100,tax:Math.round(tax*100)/100,total:Math.round((net+tax)*100)/100};}
export const invoiceLineTotal=item=>Number(item.pieces||0)*Number(item.price||0);
export const invoiceTotal=record=>(record.items||[]).filter(item=>!item.heading).reduce((sum,item)=>sum+invoiceLineTotal(item),0);

export function previewSection(record,section,field=''){if(field==='Destination country'||section==='documents')return'setup';if(record.document===UK_CERTIFICATE&&field==='Applicant name')return'applicant';if(record.document==='Import certificate'){if(section==='origin')return'iic';if(field==='Importer name')return'consignee';}if(record.document==='ATA Carnet'&&section==='parties')return'holder';const movement=['EUR1','EUR-MED'].includes(record.document);return({eurInvoices:'goods',eurTransport:movement?'transport':'eurAdditional',eurRemarks:movement?'remarks':'eurRemarks',eurWeight:movement?'quantities':'eurAdditional'})[section]||section;}
