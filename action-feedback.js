/* Canonical, accessible action feedback. No extra API, persistence or mutation replay. */
(function(){
'use strict';
const groups={
 auctionOpen:['auctionLotCreate'],priority:['guildAuctionPrioritySave'],auctionBid:['auctionBid'],auctionDeliver:['auctionConfirm'],auctionCancel:['auctionCancel'],
 diceOpen:['diceCreate'],diceRoll:['diceThrow'],diceDeliver:['diceDeliver'],diceCancel:['diceCancel'],
 request:['profileSubmit','raidSubmit','characterStatSubmit','guildToolSubmit','guildApply','guildRecruitmentComplete','guildRecruitmentEdit','allianceInvite','kickRequest'],
 decision:['profileDecide','raidDecide','guildDecide','characterStatDecide','guildToolDecide','guildEquipmentReviewDecide','guildSkillReviewDecide','guildRecruitmentReview','allianceRespond','guildElectionFinalize','adminGuildAdModerationSet'],
 save:['guildItemSave','guildSkillSave','raidTypeSave','guildAuctionControlsSave','guildAuctionSettingsSave','guildEquipmentRatingSave','guildSkillScopeSave','professionSave','guildCategorySave','guildTierColorSave','guildColorSave','guildTierVariantSave','guildContactSave','guildScheduleSave','guildGameConfigSave','guildToolSave','guildInventoryLayoutSave','guildInventorySlotCreate','guildInventorySlotRename','guildTeamSave','guildAbsenceSettingsSave','guildRecruitmentSave','guildRecruitmentRestoreForm','guildBrandingSave','guildCardArtSave','socialProfileSave','socialFeedPrivacySave','siteAdSave','guildAdSave','gameReferenceSave','personalThemeSet','guildUpdateReminderSave','memberDescriptionSave','characterStatSave','guildFreezeSave','adminSiteAccessSet','adminGuildEdit','guildIconSave','allianceEdit','allianceEventSave','guildDmPreference','legacyRecoverySetup'],
 create:['guildCreate','allianceCreate','guildElectionOpen'],vote:['kickVote','guildElectionVote'],
 withdraw:['guildWithdraw','profileWithdraw','raidWithdraw','characterStatWithdraw','guildToolWithdraw','guildAbsenceCancel','guildScheduleCancel','guildEquipmentReviewCancel'],
 archive:['guildCatalogStatus','raidTypeStatus','professionStatus','guildCategoryStatus','guildColorStatus','gameReferenceStatus','guildToolRowArchive','guildInventorySlotStatus','allianceArchive','allianceEventArchive'],
 remove:['raidTypeDelete','guildSkillDelete','guildCategoryDelete','guildColorDelete','guildTierVariantDelete','siteAdDelete','guildAdDelete','diceHistoryDelete','guildFreezeRemove','raidLootRemove'],
 update:['guildOfficer','guildTransferLeadership','guildTeamMemberSet','guildTeamOccurrenceSet','guildTeamRsvp','guildAbsenceDeclare','guildWarehouseChange','allianceShare','allianceLeave','allianceEventRsvp','socialFriendSet','socialFollowSet','guildDmBlock','guildDmDelete','guildDmHide','raidLootAdd','raidLootEdit','adminUserStatus','adminGuildStatus','adminGuildTransfer','adminSiteThemeSet','siteThemeSet'],
 result:['guildBulkApply','gameReferenceCopy','gameReferenceImport','adminLogApply','raidCorrectionApply','auctionCorrectionApply','diceCorrectionApply','guildDirectAwardCreate','guildDirectAwardRetry','guildDirectAward','raidLootDistribute']
};
// Explicit allowlist, not the complement of known reads. Previews, navigation,
// auth, receipt/read acknowledgements, chat sends, autosaves and task-modal
// item deletion are deliberately absent.
const labels=new Map();for(const [k,v] of Object.entries(groups))for(const action of v)labels.set(action,k);
const messages={
 ru:{success:'Готово',error:'Действие не подтверждено',rejected:'Действие отклонено',resultTitle:'Результат получен',close:'Закрыть сообщение',unknown:'Не удалось подтвердить результат. Обновите данные перед повторным действием.',denied:'Сервер отклонил действие. Подробности указаны в разделе.',auctionOpen:'Аукцион открыт.',priority:'Приоритет сохранён.',auctionBid:'Ставка принята.',auctionDeliver:'Выдача подтверждена.',auctionCancel:'Аукцион отменён.',diceOpen:'Розыгрыш открыт.',diceRoll:'Бросок принят.',diceDeliver:'Выдача подтверждена.',diceCancel:'Розыгрыш отменён.',request:'Заявка отправлена.',decision:'Решение подтверждено.',vote:'Голос учтён.',save:'Изменения сохранены.',create:'Создание подтверждено.',withdraw:'Отмена подтверждена.',archive:'Статус изменён.',remove:'Удаление подтверждено.',update:'Действие подтверждено сервером.',result:'Сервер вернул результат. Проверьте итог в разделе.'},
 en:{success:'Done',error:'Action not confirmed',rejected:'Action declined',resultTitle:'Result received',close:'Dismiss message',unknown:'The result could not be confirmed. Refresh the data before repeating the action.',denied:'The server declined this action. See the section for details.',auctionOpen:'Auction opened.',priority:'Priority saved.',auctionBid:'Bid accepted.',auctionDeliver:'Delivery confirmed.',auctionCancel:'Auction cancelled.',diceOpen:'Draw opened.',diceRoll:'Roll accepted.',diceDeliver:'Delivery confirmed.',diceCancel:'Draw cancelled.',request:'Request submitted.',decision:'Decision confirmed.',vote:'Vote recorded.',save:'Changes saved.',create:'Creation confirmed.',withdraw:'Cancellation confirmed.',archive:'Status updated.',remove:'Removal confirmed.',update:'Action confirmed by the server.',result:'The server returned a result. Check the outcome in the section.'},
 de:{success:'Erledigt',error:'Aktion nicht bestätigt',rejected:'Aktion abgelehnt',resultTitle:'Ergebnis erhalten',close:'Meldung schließen',unknown:'Das Ergebnis konnte nicht bestätigt werden. Aktualisiere die Daten, bevor du die Aktion wiederholst.',denied:'Der Server hat die Aktion abgelehnt. Details stehen im jeweiligen Bereich.',auctionOpen:'Auktion eröffnet.',priority:'Priorität gespeichert.',auctionBid:'Gebot angenommen.',auctionDeliver:'Vergabe bestätigt.',auctionCancel:'Auktion abgebrochen.',diceOpen:'Auslosung eröffnet.',diceRoll:'Wurf angenommen.',diceDeliver:'Vergabe bestätigt.',diceCancel:'Auslosung abgebrochen.',request:'Antrag gesendet.',decision:'Entscheidung bestätigt.',vote:'Stimme erfasst.',save:'Änderungen gespeichert.',create:'Erstellung bestätigt.',withdraw:'Stornierung bestätigt.',archive:'Status aktualisiert.',remove:'Entfernung bestätigt.',update:'Aktion vom Server bestätigt.',result:'Der Server hat ein Ergebnis geliefert. Prüfe den Ausgang im jeweiligen Bereich.'},
 fr:{success:'Terminé',error:'Action non confirmée',rejected:'Action refusée',resultTitle:'Résultat reçu',close:'Fermer le message',unknown:'Le résultat n’a pas pu être confirmé. Actualisez les données avant de recommencer.',denied:'Le serveur a refusé cette action. Consultez la section pour les détails.',auctionOpen:'Enchère ouverte.',priority:'Priorité enregistrée.',auctionBid:'Offre acceptée.',auctionDeliver:'Attribution confirmée.',auctionCancel:'Enchère annulée.',diceOpen:'Tirage ouvert.',diceRoll:'Lancer accepté.',diceDeliver:'Attribution confirmée.',diceCancel:'Tirage annulé.',request:'Demande envoyée.',decision:'Décision confirmée.',vote:'Vote enregistré.',save:'Modifications enregistrées.',create:'Création confirmée.',withdraw:'Annulation confirmée.',archive:'Statut mis à jour.',remove:'Suppression confirmée.',update:'Action confirmée par le serveur.',result:'Le serveur a renvoyé un résultat. Vérifiez le bilan dans la section.'}
};
let box=null,title=null,detail=null,icon=null,close=null,live=null,end=0,displayed=null,epoch=0,displayRevision=0;
const lang=()=>messages[window.RFLocale?.language||document.documentElement.lang]||messages.ru;
function make(){
 box=document.createElement('aside');box.id='rfActionFeedback';box.className='rf-action-feedback';box.hidden=true;
 const content=document.createElement('div');content.className='rf-action-feedback-content';
 icon=document.createElement('span');icon.className='rf-action-feedback-icon';icon.setAttribute('aria-hidden','true');
 const text=document.createElement('div');text.className='rf-action-feedback-text';title=document.createElement('strong');detail=document.createElement('p');text.append(title,detail);content.append(icon,text);
 close=document.createElement('button');close.type='button';close.className='rf-action-feedback-close';close.textContent='×';close.addEventListener('click',dismiss);
 box.append(content,close);live=document.createElement('div');live.id='rfActionFeedbackLive';live.className='rf-action-feedback-live';live.setAttribute('role','status');live.setAttribute('aria-live','polite');live.setAttribute('aria-atomic','true');document.body.append(box,live)
}
function dismiss(){displayRevision++;clearTimeout(end);end=0;displayed=null;if(box){box.hidden=true;title.textContent='';detail.textContent='';if(live)live.textContent=''}}
function clear(){epoch++;dismiss()}
function activeAccount(who){return who&&who===current&&who.role!=='guest'&&typeof who.userId==='string'&&who.userId&&!!token()&&!$('dashboard').hidden}
function suppress(){return window.RFDialog?.isOpen?.()===true||typeof rfBulkRunning!=='undefined'&&rfBulkRunning.size>0}
function paint(){
 if(!displayed||!box)return;const t=lang(),state=displayed.state;
 box.dataset.state=state;
 icon.textContent=state==='success'?'✓':state==='result'?'i':'!';
 title.textContent=t[state==='success'?'success':state==='result'?'resultTitle':state==='rejected'?'rejected':'error'];
 detail.textContent=t[displayed.key];
 close.setAttribute('aria-label',t.close);close.title=t.close;if(live)live.textContent=title.textContent+' '+detail.textContent;
}
function begin(action,payload,who){
 if(!labels.has(action)||!activeAccount(who)||payload?.token!==token()||suppress())return null;
 return {action,key:labels.get(action),who,epoch}
}
function show(ticket,state,key){
 if(!ticket||!activeAccount(ticket.who)||suppress()||ticket.epoch!==epoch)return;
 if(!box)make();displayed={state,key};box.hidden=false;paint();clearTimeout(end);const stamp=++displayRevision;
 end=setTimeout(()=>{if(displayed&&stamp===displayRevision)dismiss()},state==='success'?9000:state==='result'?10000:12000);
}
function complete(ticket,result){
 if(!ticket)return;if(result?.ok!==true)return;
 // A canonical result is the only success trigger; multi-outcome operations are neutral.
 show(ticket,ticket.key==='result'?'result':'success',ticket.key)
}
function reject(ticket,error){
 if(!ticket)return;const uncertain=['NETWORK','RATE','SERVER_BUSY','SERVER','EXPIRED','NOT_READY'].includes(error?.code)||!error?.code;
 show(ticket,uncertain?'error':'rejected',uncertain?'unknown':'denied')
}
make();window.RFActionFeedback=Object.freeze({begin,complete,reject,clear});
if(typeof MutationObserver!=='undefined')new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
