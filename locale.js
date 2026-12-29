/* Locale is a display-only setting. No API calls, no translation of user content. */
(function(){
'use strict';
const dictionary=window.RF_LOCALE_DICT||{},languages=['ru','en','de','fr'],idx={en:0,de:1,fr:2},records=new Set(),textRecords=new WeakMap(),attrRecords=new WeakMap();
let active='ru',account=null,pending=null;
const prefix='dkp.locale.v1.'+(location.pathname.endsWith('/role-preview.html')?'preview.':'');
const selector=document.getElementById('rfLanguage');
const valid=x=>languages.includes(x);
function read(store,key){try{const x=window[store].getItem(prefix+key);return valid(x)?x:null}catch{return null}}
function write(store,key,x){try{window[store].setItem(prefix+key,x)}catch{}}
function remove(store,key){try{window[store].removeItem(prefix+key)}catch{}}
function lookup(raw){const key=String(raw).trim();return Object.prototype.hasOwnProperty.call(dictionary,key)?dictionary[key]:null}
function translate(raw,lang=active){if(typeof raw!=='string'||lang==='ru')return raw;const entry=lookup(raw);if(!entry)return raw;return raw.replace(/^(\s*)([\s\S]*?)(\s*)$/,(all,left,middle,right)=>left+entry[idx[lang]]+right)}
function paint(r){const value=r.read();if(value!==r.last&&value!==r.raw){records.delete(r);return}const next=translate(r.raw);if(value!==next)r.write(next);r.last=next}
function add(r){records.add(r);paint(r)}
function track(node){if(!node||node.nodeType!==3)return;if(!lookup(node.data))return;let existing=textRecords.get(node);if(existing){if(node.data===existing.raw||node.data===existing.last)return;records.delete(existing)}
const p=node.parentElement;if(!p||p.matches('script,style,textarea,[contenteditable=true]'))return;
// Keep a literal option's machine value even if its display label is translated.
if(p.tagName==='OPTION'&&!p.hasAttribute('value'))p.setAttribute('value',p.value);
const raw=node.data,r={node,raw,last:raw,read:()=>node.data,write:x=>{node.data=x}};textRecords.set(node,r);add(r)}
function trackAttr(node,name){const raw=node?.getAttribute(name);if(!lookup(raw))return;let map=attrRecords.get(node);if(!map){map=new Map();attrRecords.set(node,map)}let old=map.get(name);if(old){if(raw===old.raw||raw===old.last)return;records.delete(old)}const r={node,raw,last:raw,read:()=>node.getAttribute(name),write:x=>node.setAttribute(name,x)};map.set(name,r);add(r)}
function trackText(node){if(node)for(const child of node.childNodes||[])track(child);return node}
function trackTree(root){if(!root)return root;const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);while(w.nextNode())track(w.currentNode);for(const n of [root,...(root.querySelectorAll?.('[title],[aria-label],[placeholder],[alt]')||[])])if(n.nodeType===1)for(const name of ['title','aria-label','placeholder','alt'])if(n.hasAttribute(name))trackAttr(n,name);return root}
function setText(node,raw){node.textContent=raw;trackText(node);return raw}
function setAttr(node,name,raw){node.setAttribute(name,raw);trackAttr(node,name);return raw}
function setHTML(node,raw){node.innerHTML=raw;trackTree(node);return raw}
function setParts(node,raw,suffix){node.textContent='';const a=document.createTextNode(raw),b=document.createTextNode(suffix);node.append(a,b);track(a);return raw+suffix}
function apply(lang){active=valid(lang)?lang:'ru';document.documentElement.lang=active;if(selector)selector.value=active;for(const r of records){if(!r.node.isConnected){records.delete(r);continue}paint(r)}}
function keyFor(user){return user&&user.role!=='guest'&&typeof user.userId==='string'&&user.userId.length>0?'account.'+encodeURIComponent(user.userId):null}
function setAccount(user){const next=keyFor(user);if(next===account)return;account=next;if(account){const chosen=read('localStorage',account)||pending||'ru';pending=null;remove('sessionStorage','pending');write('localStorage',account,chosen);apply(chosen)}else{pending=null;remove('sessionStorage','pending');apply(read('sessionStorage','guest')||'ru')}}
function choose(lang){if(!valid(lang))return;if(account)write('localStorage',account,lang);else{write('sessionStorage','guest',lang);pending=lang;write('sessionStorage','pending',lang)}apply(lang)}
window.RFLocale=Object.freeze({translate,trackText,trackTree,trackAttr,setText,setAttr,setHTML,setParts,setAccount,choose,get language(){return active}});
// The defer script precedes application rendering: only initial static HTML is scanned.
pending=read('sessionStorage','pending');trackTree(document.documentElement);apply(read('sessionStorage','guest')||'ru');
if(selector)selector.addEventListener('change',()=>choose(selector.value));
// No generic mutation translation: new UI nodes must be tagged at the source.
// Drop detached render nodes without polling after real DOM mutations.
if(typeof MutationObserver!=='undefined')new MutationObserver(mutations=>{if(!mutations.some(m=>m.removedNodes.length))return;for(const r of records)if(!r.node.isConnected)records.delete(r)}).observe(document.body,{childList:true,subtree:true});
})();
