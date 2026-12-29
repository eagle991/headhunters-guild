(function(){
'use strict';
let active=null,dialog=null,title,copy,field,form,cancelBtn,okBtn;
const lang=()=>window.RFLocale?.language||document.documentElement.lang||'ru';
const labels={ru:['Подтверждение действия','Введите данные','Подтвердить','Отмена','Продолжить'],en:['Confirm action','Enter information','Confirm','Cancel','Continue'],de:['Aktion bestätigen','Eingabe erforderlich','Bestätigen','Abbrechen','Weiter'],fr:['Confirmer l’action','Saisir les informations','Confirmer','Annuler','Continuer']};
function t(v){if(typeof v!=='string')return v;const i={en:0,de:1,fr:2}[lang()];return i===undefined?v:window.RF_CONFIRM_TEXT?.[v]?.[i]??window.RFLocale?.translate(v)??v}
function node(tag,id){const n=document.createElement(tag);if(id)n.id=id;return n}
function snapshot(){try{const m=typeof myGuild==='function'?myGuild():null;return {who:typeof current==='undefined'?null:current,uid:typeof current==='undefined'?null:current?.userId,role:typeof current==='undefined'?null:current?.role,gid:m?.guildId||null,grole:m?.role||null,gstatus:m?.status||null}}catch{return null}}
function unchanged(a,b){return !!a&&!!b&&a.who===b.who&&a.uid===b.uid&&a.role===b.role&&a.gid===b.gid&&a.grole===b.grole&&a.gstatus===b.gstatus}
function settle(value){
 const p=active;if(!p)return;active=null;
 const valid=unchanged(p.scope,snapshot())&&(!p.origin||p.origin===document.body||p.origin.isConnected!==false);
 if(dialog.open)dialog.close();
 try{if(p.origin?.isConnected!==false)p.origin?.focus?.({preventScroll:true})}catch{}
 p.resolve(valid?value:p.cancel)
}
function make(){
 dialog=node('dialog','rfConfirmDialog');dialog.className='rf-confirm-dialog';dialog.setAttribute('aria-labelledby','rfConfirmTitle');dialog.setAttribute('aria-describedby','rfConfirmCopy');dialog.setAttribute('aria-modal','true');
 title=node('h3','rfConfirmTitle');copy=node('p','rfConfirmCopy');field=node('textarea','rfConfirmInput');field.rows=3;field.maxLength=2000;field.setAttribute('aria-describedby','rfConfirmCopy');form=node('div');const actions=node('div');actions.className='rf-confirm-actions';
 cancelBtn=node('button');cancelBtn.type='button';cancelBtn.className='compact';okBtn=node('button');okBtn.type='button';okBtn.className='primary';actions.append(cancelBtn,okBtn);form.append(field,actions);dialog.append(title,copy,form);document.body.append(dialog);
 cancelBtn.addEventListener('click',()=>settle(active?.cancel));okBtn.addEventListener('click',()=>{if(active)settle(active.input?field.value:true)});
 dialog.addEventListener('cancel',e=>{e.preventDefault();settle(active?.cancel)});dialog.addEventListener('close',()=>{if(active&&!dialog.open)settle(active.cancel)});
}
function open(message,input=false,value=''){
 const cancel=input?null:false;if(active)return Promise.resolve(cancel);
 if(!dialog)make();
 // Fail closed on old browsers rather than executing an action without consent.
 if(typeof dialog.showModal!=='function')return Promise.resolve(cancel);
 const l=labels[lang()]||labels.ru;
 title.textContent=input?l[1]:l[0];copy.textContent=t(String(message??''));field.hidden=!input;field.disabled=!input;field.value=input?String(value??''):'';field.setAttribute('aria-label',l[1]);cancelBtn.textContent=l[3];okBtn.textContent=input?l[4]:l[2];
 return new Promise(resolve=>{active={resolve,cancel,input,scope:snapshot(),origin:document.activeElement};try{dialog.showModal();if(input){field.focus();field.select?.()}else cancelBtn.focus()}catch{settle(cancel)}})
}
window.RFDialog=Object.freeze({ask:msg=>open(msg),input:(msg,value)=>open(msg,true,value),t,cancel:()=>settle(active?.cancel)});
})();
