/* Explicit, read-on-click social character linkage; separate from gameplay and achievement privacy. */
(function(){
'use strict';
const text={
 related:['Другие игровые профили','Other game profiles','Weitere Spielprofile','Autres profils de jeu'],
 settings:['Видимость моих игровых профилей','Visibility of my game profiles','Sichtbarkeit meiner Spielprofile','Visibilité de mes profils de jeu'],
 note:['Профили связываются в Сообществе только если вы разрешили показ каждого из них. Каждый профиль сохраняет собственную приватность. Показываются только подтверждённые гильдии с настроенной игрой.','Profiles are linked in Community only if you allow each profile to be shown. Each profile keeps its own privacy. Only confirmed guild memberships with a configured game are shown.','Profile werden in der Community nur verknüpft, wenn du jedes Profil freigibst. Jedes Profil behält seine eigenen Privatsphäre-Einstellungen. Nur bestätigte Gildenmitgliedschaften mit konfiguriertem Spiel erscheinen.','Les profils sont liés dans la communauté seulement si vous autorisez chacun d’eux. Chaque profil conserve sa confidentialité. Seules les appartenances confirmées à une guilde avec un jeu configuré sont affichées.'],
 edit:['Настроить видимость','Manage visibility','Sichtbarkeit einstellen','Gérer la visibilité'],
 close:['Скрыть','Close','Schließen','Fermer'],
 loading:['Загрузка…','Loading…','Laden…','Chargement…'],
 empty:['Нет доступных связанных профилей.','No linked profiles available.','Keine verknüpften Profile verfügbar.','Aucun profil lié disponible.'],
 fail:['Не удалось загрузить. Повторите попытку.','Could not load. Try again.','Laden fehlgeschlagen. Erneut versuchen.','Chargement impossible. Réessayez.'],
 save:['Сохранить видимость','Save visibility','Sichtbarkeit speichern','Enregistrer la visibilité'],
 clear:['Скрыть все профили','Hide all profiles','Alle Profile ausblenden','Masquer tous les profils'],
 saved:['Настройки сохранены.','Settings saved.','Einstellungen gespeichert.','Paramètres enregistrés.'],
 changed:['Настройки изменились. Откройте снова, чтобы не потерять другие изменения.','Settings changed. Reopen to avoid losing other changes.','Einstellungen geändert. Erneut öffnen, um andere Änderungen nicht zu verlieren.','Paramètres modifiés. Rouvrez pour éviter de perdre les autres changements.'],
 noGuild:['Игра гильдии не настроена','Guild game not configured','Gildenspiel nicht eingestellt','Jeu de guilde non configuré'],
 disabled:['Связи сейчас выключены. Вы можете отозвать разрешение.','Links are currently disabled. You may withdraw permission.','Verknüpfungen sind derzeit deaktiviert. Du kannst die Freigabe widerrufen.','Les liens sont désactivés. Vous pouvez retirer votre autorisation.']
};
const lang=()=>({ru:0,en:1,de:2,fr:3})[window.RFLocale?.language||document.documentElement.lang]??0,tr=k=>text[k][lang()],node=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
const button=(key,fn)=>{const b=node('button','compact',tr(key));b.type='button';b.onclick=fn;return b};
const identity=()=>typeof current!=='undefined'&&current?.userId&&current.role!=='guest'&&typeof token==='function'&&token()?{who:current,effective:token(),root:typeof accountToken==='function'?accountToken():null}:null;
const same=s=>{const x=identity();return !!x&&x.who===s?.who&&x.effective===s.effective&&x.root===s.root};
const validImage=x=>typeof x==='string'&&x.length<=27340&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(x);
if(typeof RF_READ_ACTIONS!=='undefined')for(const a of ['accountCharacterSharingGet','socialCharacterLinks'])RF_READ_ACTIONS.add(a);
if(typeof RF_FOREGROUND_READS!=='undefined')for(const a of ['accountCharacterSharingGet','socialCharacterLinks'])RF_FOREGROUND_READS.add(a);
const opened=new Set(),controls=new Set();
function panel(key){
 const outer=node('div','rf-char-links'),toggle=button(key,()=>{}),body=node('div','rf-char-links-body');body.hidden=true;toggle.setAttribute('aria-expanded','false');body.setAttribute('aria-live','polite');outer.append(toggle,body);
 const p={outer,toggle,body,key,epoch:0,close(){this.epoch++;body.hidden=true;body.replaceChildren();toggle.textContent=tr(key);toggle.setAttribute('aria-expanded','false');opened.delete(p)},start(){this.epoch++;body.hidden=false;body.replaceChildren(node('p','hint',tr('loading')));toggle.textContent=tr('close');toggle.setAttribute('aria-expanded','true');opened.add(p);return this.epoch},live(s,e){return outer.isConnected&&!body.hidden&&this.epoch===e&&same(s)&&!document.hidden}};
 controls.add(p);return p
}
function clearOpen(){for(const p of [...opened])p.close();for(const p of controls)if(!p.outer.isConnected)controls.delete(p)}
function lookup(subjectId){
 const p=panel('related');if(typeof subjectId!=='string'||subjectId===identity()?.who?.userId){p.outer.hidden=true;return p.outer}
 p.toggle.onclick=async()=>{if(!p.body.hidden){p.close();return}const s=identity();if(!s)return;const epoch=p.start();try{const x=await api('socialCharacterLinks',{token:s.effective,subjectId});if(!p.live(s,epoch))return;const rows=Array.isArray(x.profiles)&&x.profiles.length<=11?x.profiles.filter(r=>typeof r.nickname==='string'&&typeof r.gameName==='string'&&typeof r.guildName==='string'):[];p.body.replaceChildren();if(rows.length<2){p.body.append(node('p','hint',tr('empty')));return}for(const r of rows){const row=node('div','rf-char-link-row'),icon=node('span','rf-char-link-avatar');if(validImage(r.avatar)){const im=node('img');im.alt='';im.src=r.avatar;im.loading='lazy';icon.append(im)}else icon.textContent=r.nickname.slice(0,1);const labels=node('div');labels.append(node('strong','',r.nickname),node('p','hint',r.gameName+' · '+r.guildName));row.append(icon,labels);p.body.append(row)}}catch{if(p.live(s,epoch))p.body.replaceChildren(node('p','warning',tr('fail')))}};
 return p.outer
}
function settings(){
 const p=panel('edit'),title=node('h4','',tr('settings')),note=node('p','hint',tr('note'));title.dataset.rfCharLinkText='settings';note.dataset.rfCharLinkText='note';const container=node('section','guild-card rf-char-link-settings');container.append(title,note,p.outer);
 if(!identity()?.root){container.hidden=true;return container}
 p.toggle.onclick=async()=>{if(!p.body.hidden){p.close();return}const s=identity();if(!s?.root)return;const epoch=p.start();
  try{const x=await api('accountCharacterSharingGet',{token:s.root});if(!p.live(s,epoch))return;render(x,s,epoch)}catch{if(p.live(s,epoch))p.body.replaceChildren(node('p','warning',tr('fail')))}
 };
 function render(x,s,epoch,message=''){if(!Array.isArray(x.characters)||x.characters.length>11||typeof x.revision!=='string')throw Error('response');p.body.replaceChildren();
  if(!x.enabled)p.body.append(node('p','hint',tr('disabled')));const form=node('form','rf-char-link-form'),checks=[];
  for(const entry of x.characters){if(typeof entry.userId!=='string'||typeof entry.nickname!=='string')continue;const label=node('label','rf-char-link-check'),check=node('input');check.type='checkbox';check.checked=entry.shared===true;check.disabled=entry.status!=='active'||!x.enabled&&!entry.shared;check.dataset.charShared=entry.userId;const labels=node('span');labels.append(node('strong','',entry.nickname),node('small','hint',[entry.gameName||tr('noGuild'),entry.guildName].filter(Boolean).join(' · ')));label.append(check,labels);form.append(label);checks.push(check)}
  const submit=button('save',()=>{});submit.type='submit';const clear=button('clear',()=>{for(const c of checks)c.checked=false});form.append(clear,submit);p.body.append(form);if(message)p.body.append(node('p','hint',tr(message)));
  form.onsubmit=async e=>{e.preventDefault();if(!p.live(s,epoch)||submit.disabled)return;const shared=checks.filter(c=>c.checked&&(!c.disabled||x.enabled&&x.characters.find(r=>r.userId===c.dataset.charShared)?.status==='active')).map(c=>c.dataset.charShared);if(window.RFDialog?.ask&&!await window.RFDialog.ask(tr('note')))return;if(!p.live(s,epoch))return;submit.disabled=true;
   try{const y=await api('accountCharacterSharingSave',{token:s.root,shared,expectedRevision:x.revision,confirm:true});if(p.live(s,epoch)){for(const q of [...opened])if(q!==p)q.close();render(y,s,epoch,'saved')}}catch(err){if(p.live(s,epoch)){submit.disabled=false;p.body.append(node('p','warning',tr(err?.code==='SOCIAL_CHANGED'?'changed':'fail')))}}
  }
 }
 return container
}
document.addEventListener('rf-dm-privacy-changed',clearOpen);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearOpen()});new MutationObserver(()=>{clearOpen();for(const p of controls)p.toggle.textContent=tr(p.key);for(const n of document.querySelectorAll('[data-rf-char-link-text]'))n.textContent=tr(n.dataset.rfCharLinkText)}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
window.RFCharacterLinks={lookup,settings,clearOpen};
})();
