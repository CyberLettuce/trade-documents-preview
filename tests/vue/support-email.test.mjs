import test from 'node:test';
import assert from 'node:assert/strict';
import {incident,supportMessage,formattedEmail,emailDocument} from '../../vue/support-email.js';

const context={
  country:'Estonia',role:'Chamber',language:'et',company:'Example & Co',chamber:'Example Chamber',
  user:{name:'Officer',email:'officer@example.test'},agent:'Mozilla Windows Chrome/123 Edg/123',page:'Applications',version:'test',
  record:{reference:'DEM0053206/178778162X/G',document:'Import certificate',pin:'secret-pin',files:[{name:'secret.pdf'}],history:[{title:'private message'}]}
};

test('support drafts have no recipient and the three sections contain only the approved context',()=>{
  const entry=incident('approve');
  const mail=supportMessage(context,entry,'First line\nSecond line');
  const url=new URL(mail.mailto);
  assert.equal(url.protocol,'mailto:');
  assert.equal(url.pathname,'');
  assert.deepEqual([...url.searchParams.keys()],['subject','body']);
  assert.equal(url.searchParams.get('subject'),mail.subject);
  assert.equal(url.searchParams.get('body').replaceAll('\r',''),mail.body);
  const html=formattedEmail(mail);
  assert.equal(html.match(/<table /g).length,3);
  for(const field of [entry.id,context.record.reference,'Example Chamber','Technical details','Microsoft Edge on Windows','Application reference','Incident details','Officer']){
    assert.ok(html.includes(field));assert.ok(mail.body.includes(field));
  }
  assert.ok(mail.body.includes(context.company));
  assert.doesNotMatch(html+mail.plain,/secret-pin|secret.pdf|private message|Mozilla/);
});

test('notes and company names are text in HTML and cannot add email headers',()=>{
  const mail=supportMessage({...context,company:'<img src=x>',user:{name:'<script>x</script>'}},incident('draft'),'& <img src=x>\r\nBcc: other@example.test');
  const html=emailDocument(mail);
  assert.doesNotMatch(html,/<script|<img/i);
  assert.match(html,/&lt;img src=x&gt;/);
  assert.equal(new URL(mail.mailto).searchParams.get('bcc'),null);
});

test('application context is explicit when no reference has been assigned',()=>{
  const message=record=>supportMessage({...context,record},incident()).body;
  assert.match(message(null),/No application open/);
  assert.match(message({status:'Draft',yourReference:'personal note'}),/Not yet assigned/);
  assert.doesNotMatch(message({status:'Draft',yourReference:'personal note'}),/personal note/);
});
