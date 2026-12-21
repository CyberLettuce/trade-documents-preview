// Shared, fictional shipment details for the dashboard examples and the editor.
const destinations = {
  'UK Certificate of Origin':'Germany',
  'Arab Certificate of Origin':'Saudi Arabia',
  EUR1:'Switzerland',
  'EUR-MED':'Norway',
  'ATA Carnet':'Germany',
  'Import certificate':'United States of America',
  'Commercial invoice':'France',
  'Uploaded document':'Germany'
};

export function sampleFields(document, id, at, submitted) {
  const destination=destinations[document], date=at.slice(0,10);
  const carnet=document==='ATA Carnet', arab=document==='Arab Certificate of Origin';
  const uk=document==='UK Certificate of Origin', invoice=document==='Commercial invoice';
  const reference='INV-'+id.toUpperCase(), consigneeAddress='10 Exhibition Avenue\n'+destination;
  const description=carnet?'Laptop computers for demonstration':'Precision machine components for industrial use';
  const pieces=carnet?4:12, price=carnet?1000:125, weight=carnet?12:120;
  const goods={id:'item-'+id,description,pieces,unit:'Kilogram',weight,value:pieces*price,
    origin:'United Kingdom',packages:pieces+' cartons',marks:'SAMPLE 1–'+pieces,price,heading:false};
  const withPdf=!carnet && (!uk||submitted);
  return {
    sample:true,document,documents:[document],destination,consigneeAddress,
    exporterSignatory:'signatory-1',confirmed:submitted,ataConfirmed:carnet&&submitted,
    origin:'United Kingdom',transport:'Road',place:'Bristol',
    goods:description,packages:goods.packages,gross:weight,net:weight-2,weightUnit:'Kilogram',
    items:[goods],invoices:[{id:'invoice-'+id,number:reference,date}],
    invoiceNumber:reference,invoiceDate:date,currency:'GBP',
    files:withPdf?[{id:'sample',name:'stamp-sample.pdf',type:'application/pdf',stamp:'none'}]:[],
    ...(uk?{evidence:'post',evidenceWetStamp:'no',cubeUnit:'Cubic metres',
      originBasis:['The goods were manufactured by us in the United Kingdom.']}:
      carnet?{}:{evidence:'upload'}),
    ...(uk||arab?{manufacturersText:'Sample Manufacturing Ltd\nBristol, United Kingdom'}:{}),
    ...(arab?{foreignEvidence:'Manufacturer declaration',stamp:'uploaded',
      stampReference:'SAMPLE-STAMP',stampSignatory:'signatory-1'}:{}),
    ...(document==='EUR-MED'?{cumulation:'No cumulation applied'}:{}),
    ...(invoice?{buyer:'Sample Trading Co.',buyerAddress:consigneeAddress}:{}),
    ...(document==='Import certificate'?{endUse:'Industrial production',importValue:goods.value,
      sterling:goods.value,supplier:'Sample Equipment Ltd',supplierAddress:'Bristol, United Kingdom',
      importStatuses:['Authorised Signatory']}:{}),
    ...(carnet?{representative:'Alex Morgan',representativeMode:'own',use:'Professional Equipment',
      goodsType:'Computer Equipment',exits:'1',trips:[{id:'trip-'+id,country:'European Union',visits:1,transits:0}],
      security:'Aviva Guarantee',avivaContact:'holder',avivaDuration:'6',avivaBusiness:'Demonstration equipment',
      securityAmount:goods.value}:{})
  };
}
