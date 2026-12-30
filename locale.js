/* Locale is a display-only setting. No API calls, no translation of user content. */
(function(){
'use strict';
const dictionary=window.RF_LOCALE_DICT||{},languages=['ru','en','de','fr'],idx={en:0,de:1,fr:2},records=new Set(),textRecords=new WeakMap(),attrRecords=new WeakMap(),formattedRecords=new WeakMap();
let active='ru',account=null,pending=null;
const prefix='dkp.locale.v1.'+(location.pathname.endsWith('/role-preview.html')?'preview.':'');
const selector=document.getElementById('rfLanguage');
const valid=x=>languages.includes(x);
function read(store,key){try{const x=window[store].getItem(prefix+key);return valid(x)?x:null}catch{return null}}
function write(store,key,x){try{window[store].setItem(prefix+key,x)}catch{}}
function remove(store,key){try{window[store].removeItem(prefix+key)}catch{}}
function lookup(raw){const key=String(raw).trim();return Object.prototype.hasOwnProperty.call(dictionary,key)?dictionary[key]:null}
function translate(raw,lang=active){if(typeof raw!=='string'||lang==='ru')return raw;const entry=lookup(raw);if(!entry)return raw;return raw.replace(/^(\s*)([\s\S]*?)(\s*)$/,(all,left,middle,right)=>left+entry[idx[lang]]+right)}
function paint(r){const value=r.read();if(value!==r.last&&value!==r.raw){records.delete(r);return}const next=r.format?format(r.format,r.args):translate(r.raw);if(value!==next)r.write(next);r.last=next}
function add(r){records.add(r);paint(r)}
const tags={ru:'ru-RU',en:'en-GB',de:'de-DE',fr:'fr-FR'};
const msg={
 pendingItems:['{0} предметов ожидают выдачи','{0} items awaiting delivery','{0} Gegenstände warten auf Vergabe','{0} objets en attente d’attribution'],
 unread:['Уведомления: {0} непрочитанных','Notifications: {0} unread','Benachrichtigungen: {0} ungelesen','Notifications : {0} non lues'],
 readHistory:['Прочитанные уведомления ({0})','Read notifications ({0})','Gelesene Benachrichtigungen ({0})','Notifications lues ({0})'],
 deliveryHistory:['Показать все выдачи ({0})','Show all deliveries ({0})','Alle Vergaben anzeigen ({0})','Afficher toutes les attributions ({0})'],
 collapseHistory:['Свернуть историю','Collapse history','Verlauf einklappen','Réduire l’historique'],
 recipient:['Получатель: {0}','Recipient: {0}','Empfänger: {0}','Bénéficiaire : {0}'],
 pendingPrize:['Ваш выигрыш · ожидает выдачи','Your prize · awaiting delivery','Dein Gewinn · Vergabe ausstehend','Votre gain · attribution en attente'],
 pending:['Ожидает выдачи','Awaiting delivery','Vergabe ausstehend','En attente d’attribution'],
 delivered:['Выдан','Delivered','Vergeben','Attribué'],
 openDraw:['К розыгрышу','Open draw','Zur Auslosung','Voir le tirage'],
 openDelivery:['К выдаче','Open delivery','Zur Vergabe','Voir l’attribution'],
 dateMsk:['{0} МСК','{0} MSK','{0} MSK','{0} MSK'],
 lotDetails:['1 предмет · лот {0} · {1}','1 item · lot {0} · {1}','1 Gegenstand · Los {0} · {1}','1 objet · lot {0} · {1}'],
 awardDetails:['Получение №{0} · {1} · {2}','Delivery no. {0} · {1} · {2}','Vergabe Nr. {0} · {1} · {2}','Attribution n° {0} · {1} · {2}'],
 repeatDays:['Повтор: {0} дн.','Repeat: {0} d','Wiederholung: {0} T.','Répétition : {0} j'],
 repeatWeeks:['Повтор: {0} нед.','Repeat: {0} wk','Wiederholung: {0} Wo.','Répétition : {0} sem.'],
 repeatMonths:['Повтор: {0} мес.','Repeat: {0} mo','Wiederholung: {0} Mon.','Répétition : {0} mois'],
 once:['Один раз','Once','Einmal','Une fois'],
 starts:['Начинается','Starting','Beginnt','Commence'],
 scheduled:['{0} · {1} МСК · {2}','{0} · {1} MSK · {2}','{0} · {1} MSK · {2}','{0} · {1} MSK · {2}'],
 report:['{0} · {1}','{0} · {1}','{0} · {1}','{0} · {1}'],
 notifyMore:['{0} · ещё {1}','{0} · {1} more','{0} · weitere {1}','{0} · encore {1}'],
 reviewCount:['Заявок на проверку характеристик: {0}','Stat review requests: {0}','Anträge zur Werteprüfung: {0}','Demandes de vérification des caractéristiques : {0}'],
 reviewOwn:['Ваших заявок: {0}. Проверку выполнит другой офицер или глава.','Your requests: {0}. Another officer or the leader will review them.','Eigene Anträge: {0}. Ein anderer Offizier oder die Leitung übernimmt die Prüfung.','Vos demandes : {0}. Un autre officier ou le chef les vérifiera.'],
 reviewWaiting:['Ожидают подтверждения главы или офицера.','Awaiting confirmation by a leader or officer.','Warten auf Bestätigung durch Leitung oder Offizier.','En attente de confirmation du chef ou d’un officier.'],
 reviewBusy:['Сервер занят, обновление позже. Последнее известное число: {0}.','Server busy; will refresh later. Last known count: {0}.','Server ausgelastet; Aktualisierung später. Zuletzt bekannter Stand: {0}.','Serveur occupé, actualisation plus tard. Dernier nombre connu : {0}.'],
 reviewError:['Не удалось обновить счётчик. Последнее известное число: {0}.','Could not update count. Last known count: {0}.','Zähler nicht aktualisiert. Zuletzt bekannter Stand: {0}.','Impossible d’actualiser le compteur. Dernier nombre connu : {0}.'],
 bidAllowed:['Можно ставить','You can bid','Gebot möglich','Vous pouvez enchérir'],
 finished:['Завершён','Finished','Beendet','Terminé'],
 auctionOpen:['Открыт','Open','Offen','Ouvert'],
 auctionAwait:['Ожидает итогов','Awaiting results','Ergebnis ausstehend','En attente des résultats'],
 auctionClosed:['Ставки закрыты.','Bidding closed.','Gebote geschlossen.','Enchères closes.'],
 auctionDenied:['Нет допуска к ставкам.','Not eligible to bid.','Nicht zum Bieten zugelassen.','Non admissible aux enchères.'],
 auctionNext:['Следующая ставка уже не успеет до окончания.','The next bid cannot be placed before closing.','Das nächste Gebot ist vor Ende nicht mehr möglich.','La prochaine enchère ne pourra pas être placée avant la clôture.'],
 quote:['{0} × {1} = {2} · остаток {3}','{0} × {1} = {2} · remaining {3}','{0} × {1} = {2} · Rest {3}','{0} × {1} = {2} · restant {3}'],
 quoteMin:['Минимум для вашей группы {0} · коэффициент ×{1} · доступно для лота {2}','Minimum for your group {0} · multiplier ×{1} · available for lot {2}','Mindestgebot deiner Gruppe {0} · Faktor ×{1} · für Los verfügbar {2}','Minimum pour votre groupe {0} · coefficient ×{1} · disponible pour le lot {2}'],
 minimum:[' · минимум {0}',' · minimum {0}',' · Minimum {0}',' · minimum {0}'],
 diceRound:['Тур {0}','Round {0}','Runde {0}','Tour {0}'],
 diceReroll:['Тур {0} · переброс лидеров','Round {0} · leaders reroll','Runde {0} · Führende würfeln erneut','Tour {0} · relance des premiers'],
 diceStats:['До {0} · бросили {1} из {2}','Until {0} · {1} of {2} rolled','Bis {0} · {1} von {2} gewürfelt','Jusqu’à {0} · {1} sur {2} ont lancé'],
 diceWinner:['Победитель: {0} · {1}','Winner: {0} · {1}','Gewinner: {0} · {1}','Gagnant : {0} · {1}'],
 diceRecipient:['Фактический получатель: {0} · {1}','Actual recipient: {0} · {1}','Tatsächlicher Empfänger: {0} · {1}','Bénéficiaire réel : {0} · {1}'],

};
const labels={
 pending:['На проверке','Pending review','In Prüfung','En vérification'],
 processing:['Подтверждается','Confirming','Wird bestätigt','Confirmation en cours'],
 approved:['Подтверждён','Confirmed','Bestätigt','Confirmé'],
 rejected:['Отклонён','Rejected','Abgelehnt','Refusé'],
 withdrawn:['Отозван','Withdrawn','Zurückgezogen','Retiré'],
 open:['Идёт розыгрыш','Draw open','Auslosung läuft','Tirage en cours'],
 awaiting_delivery:msg.pending,delivered:msg.delivered,empty:['Без участников','No participants','Keine Teilnehmer','Aucun participant'],cancelled:['Отменён','Canceled','Storniert','Annulé']
};
const notificationPrefixes={
 raidNew:['Новое мероприятие: ','New event: ','Neues Ereignis: ','Nouvel événement : '],
 raidSoon:['Скоро мероприятие: ','Upcoming event: ','Baldiges Ereignis: ','Événement imminent : '],
 raidReminder:['До вашего рейда час: ','Your raid is within an hour: ','Dein Raid beginnt innerhalb einer Stunde: ','Votre raid commence dans moins d’une heure : '],
 outbid:['Вашу ставку перебили: ','You were outbid: ','Du wurdest überboten: ','Votre enchère a été dépassée : '],
 win:['Вы выиграли: ','You won: ','Du hast gewonnen: ','Vous avez gagné : '],
 delivery:['Предмет выдан: ','Item delivered: ','Gegenstand vergeben: ','Objet attribué : '],
};
const reviewTitles=new Set(['Новая заявка: характеристики','Новая заявка: дополнительные характеристики','Новая заявка: рейд','Новая заявка на вступление','Новая заявка: навык','Новая заявка: экипировка']);
const langIndex=()=>active==='ru'?0:idx[active]+1;
function word(x){return x[langIndex()]}
function template(key,a){const row=msg[key];return row?word(row).replace(/\{(\d+)\}/g,(m,i)=>String(a[+i]??'')):''}
function date(ms,compact=false){const n=new Date(ms);if(!Number.isFinite(n.getTime()))return '—';const opts=compact?{timeZone:'Europe/Moscow',day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'}:{timeZone:'Europe/Moscow'};return template('dateMsk',[n.toLocaleString(tags[active],opts)])}
function money(n){return Number.isFinite(Number(n))?Number(n).toLocaleString(tags[active],{maximumFractionDigits:2})+' DKP':'—'}
function repeat(type,interval){return template(({days:'repeatDays',weeks:'repeatWeeks',months:'repeatMonths'})[type]||'once',[interval])}
function notifyEventParts(type,title){const row=notificationPrefixes[type];if(!['raidNew','raidSoon','raidReminder'].includes(type)||!row||typeof title!=='string'||!title.startsWith(row[0])||title.length<=row[0].length)return null;return {name:title.slice(row[0].length)};}
function notifyTitle(type,title){const row=notificationPrefixes[type];if(row&&typeof title==='string'&&title.startsWith(row[0]))return word(row)+title.slice(row[0].length);if(type==='review'&&reviewTitles.has(title)||['skillResult','equipmentResult','profileUpdateReminder'].includes(type))return translate(title);return title}
function format(key,a=[]){
 if(key==='literal')return translate(a[0]);
 if(key==='auctionGearStatus'){const status=a[0];return word(status==='same'?['Тот же слот и тир','Same slot and tier','Gleicher Platz und gleiche Stufe','Même emplacement et palier']:status==='different'?['Другой тир','Different tier','Andere Stufe','Autre palier']:status==='missing'?['Слот пуст','Slot empty','Platz leer','Emplacement vide']:['Не указано','Not specified','Nicht angegeben','Non renseigné'])}
 if(key==='auctionGearCounts')return word(['Тот же тир: {0} · Другой тир или пустой слот: {1} · Не указано: {2}','Same tier: {0} · Different tier or empty slot: {1} · Not specified: {2}','Gleiche Stufe: {0} · Andere Stufe oder leerer Platz: {1} · Nicht angegeben: {2}','Même palier : {0} · Autre palier ou emplacement vide : {1} · Non renseigné : {2}']).replace(/\{(\d+)\}/g,(m,i)=>String(a[+i]??''));
 if(key==='auctionGearRelation'){const tiers={lower:['Ниже целевого тира','Below target tier','Unter der Zielstufe','Palier inférieur à la cible'],equal:['Тот же тир','Same tier','Gleiche Stufe','Même palier'],higher:['Выше целевого тира','Above target tier','Über der Zielstufe','Palier supérieur à la cible'],different_category:['Другая ветка раздела','Different category branch','Andere Kategorie','Autre branche de catégorie'],unknown:['Тир не определён','Tier unknown','Stufe unbekannt','Palier inconnu']},strength={lower:['Цвет слабее','Lower color strength','Schwächere Farbe','Couleur moins forte'],higher:['Цвет сильнее','Higher color strength','Stärkere Farbe','Couleur plus forte'],equal:['Равная сила цвета','Equal color strength','Gleiche Farbstärke','Même force de couleur'],unknown:['Сила цвета не определена','Color strength unknown','Farbstärke unbekannt','Force de couleur inconnue']};return [a[0],word(tiers[a[1]]||tiers.unknown),a[1]==='equal'?word(strength[a[2]]||strength.unknown):''].filter(Boolean).join(' · ')}
 if(key==='auctionGearRules'){const yn=v=>word(v?['да','yes','ja','oui']:['нет','no','nein','non']);return word(['Исключение совпадающего слота/тира: ','Exclude matching slot/tier: ','Gleichen Platz/gleiche Stufe ausschließen: ','Exclure emplacement/palier identique : '])+yn(a[0])+word([' · приоритет: ',' · priority: ',' · Priorität: ',' · priorité : '])+yn(a[1])+word([' · коэффициент: ',' · multiplier: ',' · Multiplikator: ',' · multiplicateur : '])+word(a[2]?['включён','enabled','aktiviert','activé']:['выключен','disabled','deaktiviert','désactivé'])}
 if(key==='gearCompareStatus'){const status=a[0];return word(status==='same'?['Нужный тир','Required tier','Passende Stufe','Palier requis']:status==='different'?['Другой тир','Different tier','Andere Stufe','Autre palier']:status==='missing'?['Пустой слот','Empty slot','Leerer Platz','Emplacement vide']:['Не указано','Not specified','Nicht angegeben','Non renseigné'])}
 if(key==='gearCompareCounts')return word(['Есть нужный тир: {0} · Нет нужного тира: {1} · Не указано: {2}','Required tier: {0} · No required tier: {1} · Unspecified: {2}','Passende Stufe: {0} · Keine passende Stufe: {1} · Nicht angegeben: {2}','Palier requis : {0} · Sans le palier requis : {1} · Non renseigné : {2}']).replace(/\{(\d+)\}/g,(m,i)=>String(a[+i]??''));
 if(key==='uiParts')return a.map(p=>p[0]==='ui'?translate(String(p[1]??'')):String(p[1]??'')).join('');
 if(key==='plainClock')return String(a[0]);
 if(key==='diceStats')return template(key,[date(a[0]),a[1],a[2]]);
 if(key==='auctionQuote'){const [amount,factor,cost,left,min,available,hasInput,invalid]=a,fmt=v=>Number(v).toLocaleString(tags[active],{maximumFractionDigits:2});const base=hasInput&&Number.isFinite(cost)?template('quote',[fmt(amount),fmt(factor),money(cost),money(left)]):template('quoteMin',[money(min),fmt(factor),money(available)]);return base+(invalid?template('minimum',[money(min)]):'')}

 if(key==='rosterTotal'||key==='viewScreenshots'){
 const n=Number(a[0]),p=new Intl.PluralRules(tags[active]).select(n),num=Number.isFinite(n)?n.toLocaleString(tags[active]):String(a[0]);
 if(key==='rosterTotal')return word(['Итоговый состав: ','Final roster: ','Endgültige Aufstellung: ','Composition finale : '])+num;
 if(active==='ru')return 'Посмотреть '+num+' '+(p==='one'?'скриншот':p==='few'?'скриншота':'скриншотов');
 if(active==='en')return 'View '+num+' '+(p==='one'?'screenshot':'screenshots');
 if(active==='de')return num+' '+(p==='one'?'Screenshot':'Screenshots')+' ansehen';
 return 'Voir '+num+' '+(p==='one'?'capture':'captures');
 }
 if(key==='bulkRunning')return word(['Выполняется массовая операция…','Bulk operation in progress…','Massenoperation läuft…','Opération groupée en cours…']);
 if(key==='bulkSelected')return word(['Выбрано: {0} из {1}','Selected: {0} of {1}','Ausgewählt: {0} von {1}','Sélection : {0} sur {1}']).replace(/\{(\d+)\}/g,(m,i)=>String(a[+i]??''));
 if(key==='bulkProcessed')return word(['Обработано: {0} из {1}','Processed: {0} of {1}','Verarbeitet: {0} von {1}','Traité : {0} sur {1}']).replace(/\{(\d+)\}/g,(m,i)=>String(a[+i]??''));
 if(key==='journalWhole')return translate('Выбран весь период.');
 if(key==='journalClearWhole')return translate('Очистить записи за период');
 if(key==='journalSelected')return word(['Отмечено: {0} из 50 возможных.','Selected: {0} of 50.','Markiert: {0} von 50.','Sélection : {0} sur 50.']).replace('{0}',a[0]);
 if(key==='journalPreview')return word(['Очистить выбранные записи ({0})','Clear selected records ({0})','Ausgewählte Einträge bereinigen ({0})','Effacer les entrées sélectionnées ({0})']).replace('{0}',a[0]);
 if(key==='journalCounts'){const text=word(['Записей в фильтре: {0} · Основной: {1} · Архив: {2}','Filtered records: {0} · Main: {1} · Archive: {2}','Gefilterte Einträge: {0} · Hauptbestand: {1} · Archiv: {2}','Entrées filtrées : {0} · Principal : {1} · Archives : {2}']).replace(/\{(\d+)\}/g,(m,i)=>String(a[+i]??''));return text+(Number(a[0])?word([' · Показано ',' · Showing ',' · Angezeigt ',' · Affichées : '])+a[3]+'–'+a[4]:'')}
 if(key==='rankingSummary'){const [n,ok,gear]=a;const row=word(['Участников: {0} · подтверждено: {1}','Members: {0} · confirmed: {1}','Mitglieder: {0} · bestätigt: {1}','Membres : {0} · confirmés : {1}']).replace('{0}',n).replace('{1}',ok);return row+(gear==null?'':word([' · экипировка рассчитана: ',' · equipment rated: ',' · Ausrüstung bewertet: ',' · équipement évalué : '])+gear)}
 if(key==='rankPlace')return word(['Место: ','Rank: ','Rang: ','Rang : '])+a[0];
 if(key==='raidSelected')return word(['Выбрано участников: ','Participants selected: ','Teilnehmer ausgewählt: ','Participants sélectionnés : '])+a[0];
 if(key==='weeklyPeriod'){const day=t=>new Date(t+'T00:00:00Z').toLocaleDateString(tags[active],{timeZone:'UTC'});return word(['Неделя ','Week ','Woche ','Semaine '])+a[0]+' · '+a[1]+' · '+day(a[2])+' — '+day(a[3])+word([' (МСК)',' (MSK)',' (MSK)',' (MSK)'])+(a[4]?word([' · данные по ',' · data through ',' · Daten bis ',' · données jusqu’au '])+day(a[4]):'')}
 if(key==='weeklyStatsContext'){const [baseline,first,last,n]=a;let q=baseline?word(['Начало недели: последнее подтверждение до понедельника, ','Week start: last confirmation before Monday, ','Wochenbeginn: letzte Bestätigung vor Montag, ','Début de semaine : dernière confirmation avant lundi, '])+date(baseline)+'. ':n>=2?word(['До понедельника данных нет. Изменения рассчитаны от первого подтверждения внутри недели, ','No data before Monday. Changes are calculated from the first confirmation during the week, ','Keine Daten vor Montag. Änderungen ab erster Bestätigung in dieser Woche, ','Aucune donnée avant lundi. Changements calculés depuis la première confirmation de la semaine, '])+date(first)+'. ':word(['До понедельника подтверждённых данных нет; прирост за всю неделю не определить. ','No confirmed data before Monday; full-week growth cannot be determined. ','Keine bestätigten Daten vor Montag; Wochenzuwachs nicht bestimmbar. ','Aucune donnée confirmée avant lundi ; la progression de la semaine entière ne peut pas être déterminée. ']);q+=n?word(['Подтверждений за неделю: ','Confirmations this week: ','Bestätigungen diese Woche: ','Confirmations cette semaine : '])+n+word(['. Последнее: ','. Latest: ','. Letzte: ','. Dernière : '])+date(last)+'.':word(['Новых подтверждений за неделю нет.','No new confirmations this week.','Keine neuen Bestätigungen in dieser Woche.','Aucune nouvelle confirmation cette semaine.']);return q+(baseline&&!n?word([' Показатели не менялись в подтверждённой истории.',' No changes in confirmed history.',' Keine Änderungen im bestätigten Verlauf.',' Aucun changement dans l’historique confirmé.']):'')}
 if(key==='weeklyAttendanceContext'){const [n,days,uncertain]=a,day=t=>new Date(t+'T00:00:00Z').toLocaleDateString(tags[active],{timeZone:'UTC'});return (n?word(['Дней с записями о рейдах: ','Days with raid records: ','Tage mit Raid-Einträgen: ','Jours avec des entrées de raid : '])+n+'.':word(['Нет записей о вашем участии в подтверждённых рейдах за эту неделю. Не означает отсутствия в игре.','No confirmed raid participation records this week. This does not imply absence from the game.','Keine bestätigten Raid-Teilnahmeeinträge diese Woche. Das bedeutet keine Abwesenheit im Spiel.','Aucune participation confirmée à un raid cette semaine. Cela ne signifie pas une absence du jeu.']))+(days.length?word([' Дни пропусков: ',' Absent days: ',' Fehltage: ',' Jours d’absence : '])+days.map(day).join(', ')+'.':'')+(uncertain?word([' Не засчитаны дни с пропусками, но также неизвестным статусом участия: ',' Days with absences and unknown attendance were not counted: ',' Tage mit Fehlzeiten und unbekanntem Teilnahmestatus wurden nicht gezählt: ',' Jours mêlant absences et statut de participation inconnu non comptés : '])+uncertain+'.':'')}
 if(key==='localTimestamp'){const n=new Date(a[0]);return Number.isFinite(n.getTime())?n.toLocaleString(tags[active]):'—'}
 if(key==='pendingItems'){
 const n=Number(a[0]),p=new Intl.PluralRules(tags[active]).select(n),num=Number.isFinite(n)?n.toLocaleString(tags[active]):String(a[0]);
 if(active==='ru')return num+' '+(p==='one'?'предмет ожидает выдачи':p==='few'?'предмета ожидают выдачи':'предметов ожидают выдачи');
 if(active==='en')return num+' '+(p==='one'?'item':'items')+' awaiting delivery';
 if(active==='de')return num+' '+(p==='one'?'Gegenstand wartet':'Gegenstände warten')+' auf Vergabe';
 return num+' '+(n===1?'objet':'objets')+' en attente d’attribution'
 }
 if(key==='date')return date(a[0],a[1]);
 if(key==='repeat')return repeat(a[0],a[1]);
 if(key==='managementSchedule')return template('scheduled',[a[0],a[1],repeat(a[2],a[3])]);
 if(key==='scheduleReport')return template('report',[date(a[0],true),labels[a[1]]?word(labels[a[1]]):a[1]]);
 if(key==='awardDetails')return template(key,[a[0],date(a[1]),money(a[2])]);
 if(key==='lotDetails')return template(key,[a[0],money(a[1])]);
 if(key==='status')return labels[a[0]]?word(labels[a[0]]):a[0];
 if(key==='notificationTitle')return notifyTitle(a[0],a[1]);
 if(key==='notificationEventPrefix')return notifyEventParts(a[0],a[1])?word(notificationPrefixes[a[0]]):'';
 if(key==='notificationEventMore')return a[0]>0?template('notifyMore',['',a[0]]):'';
 if(key==='notificationToast'){const title=notifyTitle(a[0],a[1]);return a[2]>0?template('notifyMore',[title,a[2]]):title}
 if(key==='countdown'||key==='diceCountdown'){
  const secs=Math.max(0,Math.ceil(Number(a[0])/1000));if(key==='countdown'&&Number(a[0])<=0)return template('starts',[]);
  const units=word([['д','ч','мин','сек'],['d','h','min','s'],['T','Std.','Min.','Sek.'],['j','h','min','s']]);
  if(key==='diceCountdown')return Math.floor(secs/60)+' '+units[2]+' '+String(secs%60).padStart(2,'0')+' '+units[3];
  const d=Math.floor(secs/86400),h=Math.floor(secs%86400/3600),m=Math.floor(secs%3600/60),s=secs%60;return (d?d+' '+units[0]+' ':'')+(h?h+' '+units[1]+' ':'')+(m?m+' '+units[2]+' ':'')+s+' '+units[3]
 }
 return template(key,a)
}
// Only explicitly UI-owned format keys; values are copied literally and never retranslated.
function bindFormat(node,key,args=[],attr=null){
 const slot=attr||'textContent';let map=formattedRecords.get(node);if(!map){map=new Map();formattedRecords.set(node,map)}
 // Retire any literal binding for this target before taking explicit format ownership.
 if(attr){const old=attrRecords.get(node)?.get(attr);if(old)records.delete(old)}else for(const c of node.childNodes||[]){const old=textRecords.get(c);if(old)records.delete(old)}
 let r=map.get(slot);
 const get=()=>attr?node.getAttribute(attr):node.textContent,put=x=>{if(attr)node.setAttribute(attr,x);else if(node.childNodes?.length===1&&node.childNodes[0].nodeType===3)node.childNodes[0].data=x;else node.textContent=x};
 const value=format(key,args);if(get()!==value)put(value);
 if(r){r.format=key;r.args=Array.from(args);r.raw=value;r.last=value}else{r={node,format:key,args:Array.from(args),raw:value,last:value,read:get,write:put};map.set(slot,r)}records.add(r);return node
}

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
function apply(lang){active=valid(lang)?lang:'ru';document.documentElement.lang=active;document.querySelector?.('meta[name="description"]')?.setAttribute('content',translate('Портал гильдии DKP MMORPG'));if(selector)selector.value=active;for(const r of records){if(!r.node.isConnected){records.delete(r);continue}paint(r)}}
function keyFor(user){return user&&user.role!=='guest'&&typeof user.userId==='string'&&user.userId.length>0?'account.'+encodeURIComponent(user.userId):null}
function setAccount(user){const next=keyFor(user);if(next===account)return;account=next;if(account){const chosen=read('localStorage',account)||pending||'ru';pending=null;remove('sessionStorage','pending');write('localStorage',account,chosen);apply(chosen)}else{pending=null;remove('sessionStorage','pending');apply(read('sessionStorage','guest')||'ru')}}
function choose(lang){if(!valid(lang))return;if(account)write('localStorage',account,lang);else{write('sessionStorage','guest',lang);pending=lang;write('sessionStorage','pending',lang)}apply(lang)}
window.RFLocale=Object.freeze({translate,format,notifyEventParts,bindFormat,trackText,trackTree,trackAttr,setText,setAttr,setHTML,setParts,setAccount,choose,get language(){return active}});
// The defer script precedes application rendering: only initial static HTML is scanned.
pending=read('sessionStorage','pending');trackTree(document.documentElement);apply(read('sessionStorage','guest')||'ru');
if(selector)selector.addEventListener('change',()=>choose(selector.value));
// No generic mutation translation: new UI nodes must be tagged at the source.
// Drop detached render nodes without polling after real DOM mutations.
if(typeof MutationObserver!=='undefined')new MutationObserver(mutations=>{if(!mutations.some(m=>m.removedNodes.length))return;for(const r of records)if(!r.node.isConnected)records.delete(r)}).observe(document.body,{childList:true,subtree:true});
})();
