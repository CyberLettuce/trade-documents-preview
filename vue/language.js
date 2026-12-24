import {dashboardWords} from './dashboard-words.js';
import {portalWords} from './portal-words.js?v=2026-12-15-portal3';
import {loadLocale} from '../assets/locale-loader.js?v=2026-11-24-danish-density-r1';
import {languageLoadFailure,languageLoadSuccess} from '../assets/language-load-status.js?v=2026-11-20-acceptance-r1';
import {ref,computed,nextTick,onMounted,onUnmounted,watch} from './assets/vue.esm-browser.prod.js?v=2026-11-20-acceptance-r1';
export const LANGUAGES=[{code:'en',name:'English',flag:'gb'},{code:'nl',name:'Dutch',flag:'nl'},{code:'et',name:'Estonian',flag:'ee'},{code:'pt',name:'Portuguese',flag:'pt'}];
const dictionaries={},folded={};
export async function ensureLanguage(language){if(language==='en'||dictionaries[language])return;const words={...await loadLocale(language),...portalWords(language),...dashboardWords(language)};dictionaries[language]=words;folded[language]=Object.fromEntries(Object.entries(words).map(([k,v])=>[k.toLowerCase(),v]));}
const patterns={},escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export function translate(text,language,depth=0){
 if(language==='en'||!text||depth>3)return text;const dictionary=dictionaries[language]||{},trim=text.trim();
 if(dictionary[trim])return text.replace(trim,dictionary[trim]);if(folded[language]?.[trim.toLowerCase()])return text.replace(trim,folded[language][trim.toLowerCase()]);
 if(!patterns[language])patterns[language]=Object.entries(dictionary).filter(([key])=>/\{\d+\}/.test(key)).sort((a,b)=>b[0].length-a[0].length).map(([key,value])=>{const indices=[];const expression=key.split(/(\{\d+\})/).map(part=>/^\{\d+\}$/.test(part)?(indices.push(part.slice(1,-1)),'(.+?)'):escape(part)).join('');return{re:new RegExp('^'+expression+'$'),value,indices}});
 for(const p of patterns[language]){const match=trim.match(p.re);if(match){const output=p.value.replace(/\{(\d+)\}/g,(_,i)=>translate(match[p.indices.indexOf(i)+1]||'',language,depth+1));return text.replace(trim,output)}}
 const parts=trim.split(/( · | — |, |: |\s*\*\s*$)/);if(parts.length>1)return text.replace(trim,parts.map(p=>translate(p,language,depth+1)).join(''));
 const number=trim.match(/^(\d+) (applications|records|documents|files|pages|stamps placed)$/);if(number&&dictionary[number[2]])return number[1]+' '+dictionary[number[2]];
 const countLabel=trim.match(/^(\d+) (approved|rejected|unread)$/i);if(countLabel)return countLabel[1]+' '+translate(countLabel[2].charAt(0).toUpperCase()+countLabel[2].slice(1),language,depth+1);
 const action=trim.match(/^(Open|View|Review|Copy|Delete|Archive|Remove|Download|Search|Updated|Submitted) (.+)$/);if(action&&dictionary[action[1]])return dictionary[action[1]]+' '+translate(action[2],language,depth+1);
 return text;
}
// Translate rendered interface text while preserving original values and user data.
// Vue continues to own the DOM and the data values; the observer never changes a form value.
// Offer natural line breaks for long translated document names on devices
// without a Dutch or Estonian hyphenation dictionary. Display text only.
function cellText(node,language,output){
 if(node.parentElement?.classList.contains('brief-caption') && node.parentElement.closest('.actions-col,th:last-child') && !node.parentElement.closest('.help-tabs'))return {et:'Ava',nl:'Open',pt:'Abrir'}[language]||output;
 if(node.parentElement?.closest('.state-label, .application-table .badge, .overview-grid td:nth-child(5)')){
   if(language==='nl')output=output.replace('Automatisch','Auto\u00admatisch').replace('behandeling','be\u00adhan\u00addeling').replace('Openstaand','Open\u00adstaand').replace('Afgewezen','Afge\u00adwezen').replace('Ingediend','Inge\u00addiend');
   if(language==='et')output=output.replace('Menetluses','Menet\u00adluses');
   return output.replace(/automaticamente/ig,word=>word.slice(0,8)+'\u00ad'+word.slice(8)).replace(/automaatselt/ig,word=>word.slice(0,8)+'\u00ad'+word.slice(8)).replace(/geaccepteerd/g,'geaccep\u00adteerd').replace(/Goedgekeurd/g,'Goed\u00adgekeurd').replace(/aktsepteeritud/g,'aktsep\u00adteeritud');
 }
 if(!['et','nl'].includes(language)||!node.parentElement?.closest('td.document-col, .overview-grid td:nth-child(2), .document-choice-copy'))return output;
 return output.replace(/Invoercertificaat/g,'Invoer\u00adcertificaat').replace(/Importcertificaat/g,'Import\u00adcertificaat').replace(/Importsertifikaat/g,'Import\u00adsertifikaat')
   .replace(/Ühendkuningriigi/g,'Ühend\u00adkuningriigi').replace(/päritolusertifikaat/g,'päritolu\u00adsertifikaat')
   .replace(/invoercertificaat/g,'invoer\u00adcertificaat').replace(/impordisertifikaat/g,'impordi\u00adsertifikaat')
   .replace(/Rahvusvaheline/g,'Rahvus\u00advaheline').replace(/Kaubandusarve/g,'Kaubandus\u00adarve');
}
export function installLanguage(getLanguage,root=document.body){let observer,scheduled=false,generation=0,destroyed=false;const source=new WeakMap(),attributes=new WeakMap();const excluded=node=>node.closest?.('[translate="no"],script,style,svg,canvas,.certificate-sheet,.signature-thumb');
 async function run(){scheduled=false;const ticket=++generation,language=getLanguage()||'en';try{await ensureLanguage(language)}catch{if(destroyed||ticket!==generation||language!==(getLanguage()||'en'))return;observer?.disconnect();languageLoadFailure(run);return}if(destroyed||ticket!==generation||language!==(getLanguage()||'en'))return;languageLoadSuccess();observer?.disconnect();document.documentElement.lang=language;document.documentElement.dir=language==='ar'?'rtl':'ltr';const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let node;while(node=walker.nextNode()){if(excluded(node.parentElement)||!node.nodeValue.trim())continue;const old=source.get(node),original=old&&node.nodeValue===old.output?old.input:node.nodeValue;if(node.parentElement?.tagName==='OPTION'&&!node.parentElement.hasAttribute('value'))node.parentElement.value=original;const output=cellText(node,language,translate(original,language));source.set(node,{input:original,output});if(node.nodeValue!==output)node.nodeValue=output;}
 for(const el of root.querySelectorAll('[aria-label],[placeholder],[title],[data-tip]')){if(excluded(el))continue;const values=attributes.get(el)||{};for(const attr of ['aria-label','placeholder','title','data-tip'])if(el.hasAttribute(attr)){const current=el.getAttribute(attr),old=values[attr],input=old&&old.output===current?old.input:current,output=translate(input,language);values[attr]={input,output};if(current!==output)el.setAttribute(attr,output);}attributes.set(el,values);}observer?.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['aria-label','placeholder','title','data-tip']});}
 function schedule(){if(!scheduled){scheduled=true;queueMicrotask(run)}}observer=new MutationObserver(schedule);run();return{update:run,destroy:()=>{destroyed=true;generation++;observer.disconnect()}};}
let languageMenuId=0;
export const LanguageControl={props:['modelValue'],emits:['update:modelValue'],setup(props,{emit}){
 const trigger=ref(null),menu=ref(null),open=ref(false),position=ref({}),id='language-menu-'+(++languageMenuId),selected=computed(()=>LANGUAGES.find(l=>l.code===props.modelValue)||LANGUAGES[0]);
 function place(){if(!open.value||!trigger.value||!menu.value)return;const anchor=trigger.value.getBoundingClientRect(),dock=trigger.value.closest('.sidebar-bottom'),side=trigger.value.closest('.sidebar'),rail=dock&&side&&side.clientWidth<120,width=Math.min(rail?220:dock&&side?side.clientWidth-16:200,window.innerWidth-24),height=Math.min(menu.value.scrollHeight,window.innerHeight-24),rtl=document.documentElement.dir==='rtl';let left=rail?(rtl?side.getBoundingClientRect().left-width-8:side.getBoundingClientRect().right+8):dock&&side?side.getBoundingClientRect().left+8:rtl?anchor.left:anchor.right-width,top=rail?anchor.top:dock?dock.getBoundingClientRect().top-height+10:anchor.bottom+8;if(!dock&&top+height>window.innerHeight-12)top=anchor.top-height-8;position.value={width:width+'px',left:Math.max(12,Math.min(left,window.innerWidth-width-12))+'px',top:Math.max(12,Math.min(top,window.innerHeight-height-12))+'px',maxHeight:(window.innerHeight-24)+'px'};}
 function close(restore=false){open.value=false;if(restore)nextTick(()=>trigger.value?.focus());}
 async function show(last=false){open.value=true;await nextTick();place();await nextTick();const items=menu.value?.querySelectorAll('button');items?.[last?items.length-1:Math.max(0,LANGUAGES.findIndex(l=>l.code===props.modelValue))]?.focus();}
 function choose(code){emit('update:modelValue',code);close(true)}
 function menuKeys(event){const items=[...menu.value.querySelectorAll('button')],index=items.indexOf(document.activeElement);if(event.key==='Escape'){event.preventDefault();close(true)}else if(event.key==='Tab'){open.value=false;trigger.value?.focus()}else if(['ArrowDown','ArrowUp','Home','End'].includes(event.key)){event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?items.length-1:(index+(event.key==='ArrowDown'?1:-1)+items.length)%items.length;items[next]?.focus();}}
 function triggerKeys(event){if(['ArrowDown','ArrowUp'].includes(event.key)){event.preventDefault();show(event.key==='ArrowUp')}else if(event.key==='Escape')close(true)}
 function outside(event){if(!trigger.value?.contains(event.target)&&!menu.value?.contains(event.target))close()}
 function focusOut(event){if(event.relatedTarget&&!menu.value?.contains(event.relatedTarget)&&!trigger.value?.contains(event.relatedTarget))close()}
 watch(()=>props.modelValue,()=>close());
 onMounted(()=>{document.addEventListener('pointerdown',outside);window.addEventListener('resize',place);window.addEventListener('scroll',place,true)});
 onUnmounted(()=>{document.removeEventListener('pointerdown',outside);window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true)});
 return{LANGUAGES,trigger,menu,open,position,id,selected,show,close,choose,menuKeys,triggerKeys,focusOut};
},template:String.raw`<div class="language-picker"><button ref="trigger" type="button" class="language-control icon-button" data-tip="Language" :aria-label="'Language: '+selected.name" aria-haspopup="menu" :aria-expanded="open" :aria-controls="open?id:undefined" @click="open?close():show()" @keydown="triggerKeys"><img :src="'./assets/flag-'+selected.flag+'.svg'" alt=""></button><Teleport to="body"><div v-if="open" ref="menu" :id="id" class="language-menu" role="menu" aria-label="Language" :style="position" @keydown.stop="menuKeys" @focusout="focusOut"><button v-for="language in LANGUAGES" :key="language.code" type="button" role="menuitemradio" :aria-checked="selected.code===language.code" tabindex="-1" @click="choose(language.code)"><img :src="'./assets/flag-'+language.flag+'.svg'" alt=""><span translate="no" :lang="language.code==='ar'?'ar':'en'">{{language.name}}</span><Icon v-if="selected.code===language.code" name="approved"/></button></div></Teleport></div>`};
