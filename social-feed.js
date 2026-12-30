/* Community achievements. Viewer filter is local. Sharing consent is separately saved for the author. */
(function(){
'use strict';
const scopes=['guild','friends','alliance','following'],prefKeys=['guild','friends','alliance','followers'];
const words={
 heading:['Лента достижений','Achievement feed','Erfolge','Fil des réussites'],
 mine:['Мой персонаж','My character','Mein Charakter','Mon personnage'],
 scope:['Чьи события я вижу','Whose events I see','Wessen Ereignisse ich sehe','Événements que je vois'],
 guild:['Моя гильдия','My guild','Meine Gilde','Ma guilde'],
 friends:['Друзья','Friends','Freunde','Amis'],
 alliance:['Мой альянс','My alliance','Meine Allianz','Mon alliance'],
 following:['Подписки','Following','Abos','Abonnements'],
 noGuild:['Гильдия не выбрана','No guild selected','Keine Gilde ausgewählt','Aucune guilde choisie'],
 directories:['Участники и друзья','Players and friends','Mitglieder und Freunde','Joueurs et amis'],
 search:['Найти игрока','Find a player','Spieler suchen','Trouver un joueur'],
 nick:['Никнейм','Nickname','Spielername','Pseudo'],
 all:['Все доступные игроки','All visible players','Alle sichtbaren Spieler','Tous les joueurs visibles'],
 profile:['Мой профиль','My profile','Mein Profil','Mon profil'],
 streams:['Трансляции','Streams','Streams','Diffusions'],
 settings:['Кому показывать мои достижения','Who can see my achievements','Wer darf meine Erfolge sehen?','Qui peut voir mes réussites ?'],
 settingsHint:['Эти настройки не меняют доступ руководства гильдии к рабочим данным. Лента зависит также от видимости профиля, блокировок и членства.','These settings do not change guild management access to operational records. The feed also respects profile visibility, blocks and membership.','Die Einstellungen ändern den Verwaltungszugriff nicht. Der Feed beachtet Profilsichtbarkeit, Blockierungen und Mitgliedschaft.','Ces réglages ne changent pas les accès de gestion. Le fil respecte aussi la visibilité du profil, les blocages et l’adhésion.'],
 allowGuild:['Участникам моей гильдии','My guild members','Meinen Gildenmitgliedern','Aux membres de ma guilde'],
 allowFriends:['Моим друзьям','My friends','Meinen Freunden','À mes amis'],
 allowAlliance:['Участникам моего альянса','My alliance members','Meinen Allianzmitgliedern','Aux membres de mon alliance'],
 allowFollowers:['Подписчикам моего открытого профиля','Followers of my public profile','Abonnenten meines öffentlichen Profils','Aux abonnés de mon profil public'],
 shareHint:['Друзьям, альянсу и подписчикам показываются новые события после разрешения; подписчикам — только при открытом профиле. Для другой гильдии альянса нужна также разрешённая активность этой гильдии.','Friends, alliance and followers see new events after consent; followers require a public profile. Other alliance guilds also require guild activity sharing.','Freunde, Allianz und Abonnenten sehen neue Ereignisse nach Zustimmung; Abonnenten benötigen ein öffentliches Profil. Andere Allianzgilden benötigen zusätzlich die Freigabe der Gildenaktivität.','Amis, alliance et abonnés voient les nouveaux événements après autorisation ; les abonnés exigent un profil public. Les autres guildes de l’alliance exigent aussi le partage d’activité.'],
 save:['Сохранить настройки ленты','Save feed settings','Feed-Einstellungen speichern','Enregistrer les réglages'],
 saved:['Настройки ленты сохранены.','Feed settings saved.','Feed-Einstellungen gespeichert.','Réglages enregistrés.'],
 saving:['Сохраняем…','Saving…','Speichern…','Enregistrement…'],
 refresh:['Обновить ленту','Refresh feed','Feed aktualisieren','Actualiser le fil'],
 loading:['Загрузка достижений…','Loading achievements…','Erfolge werden geladen…','Chargement des réussites…'],
 privacyLoading:['Загрузка настроек…','Loading settings…','Einstellungen werden geladen…','Chargement des réglages…'],
 empty:['Пока нет доступных подтверждённых достижений.','No visible confirmed achievements yet.','Noch keine sichtbaren bestätigten Erfolge.','Aucune réussite confirmée visible pour le moment.'],
 more:['Прокрутите вниз, чтобы загрузить следующие события','Scroll down for the next events','Nach unten scrollen, um weitere Ereignisse zu laden','Faites défiler vers le bas pour les événements suivants'],
 end:['Все доступные события показаны.','All visible events are shown.','Alle sichtbaren Ereignisse wurden angezeigt.','Tous les événements visibles sont affichés.'],
 error:['Не удалось загрузить ленту.','Could not load the feed.','Feed konnte nicht geladen werden.','Impossible de charger le fil.'],
 settingsError:['Не удалось загрузить или сохранить настройки.','Could not load or save settings.','Einstellungen konnten nicht geladen oder gespeichert werden.','Impossible de charger ou d’enregistrer les réglages.'],
 changed:['Видимость или состав изменились. Старые события скрыты; обновите ленту.','Visibility or membership changed. Cached events were cleared; refresh the feed.','Sichtbarkeit oder Mitgliedschaft hat sich geändert. Alte Ereignisse wurden entfernt; Feed aktualisieren.','La visibilité ou l’adhésion a changé. Les anciens événements ont été masqués ; actualisez le fil.'],
 retry:['Повторить','Retry','Erneut versuchen','Réessayer'],
 rate:['Слишком много запросов. Повторите позже.','Too many requests. Try again later.','Zu viele Anfragen. Später erneut versuchen.','Trop de requêtes. Réessayez plus tard.'],
 unknownGame:['Игра не указана','Game not specified','Spiel nicht angegeben','Jeu non renseigné'],
 auctionAward:['Получил предмет на аукционе','Received an auction item','Auktionsgegenstand erhalten','Objet reçu aux enchères'],
 equipmentChanged:['Подтвердил смену экипировки','Confirmed equipment change','Ausrüstungswechsel bestätigt','Changement d’équipement confirmé'],
 equipmentUpgrade:['Подтвердил улучшение экипировки','Confirmed equipment upgrade','Ausrüstungsverbesserung bestätigt','Amélioration d’équipement confirmée'],
 progress:['Подтвердил рост характеристик','Confirmed stat progress','Wertefortschritt bestätigt','Progression confirmée'],
 level:['Уровень','Level','Stufe','Niveau'],
 combatPower:['Боевая мощь','Combat power','Kampfkraft','Puissance de combat'],
 attack:['Атака','Attack','Angriff','Attaque'],
 defense:['Защита','Defense','Verteidigung','Défense'],
 accuracy:['Меткость','Accuracy','Präzision','Précision'],
 evasion:['Уклонение','Evasion','Ausweichen','Esquive']
};
const labels={guild:'allowGuild',friends:'allowFriends',alliance:'allowAlliance',followers:'allowFollowers'},kinds=new Set(['auctionAward','equipmentChanged','equipmentUpgrade','progress']),stats=new Set(['level','combatPower','attack','defense','accuracy','evasion']);
const language=()=>window.RFLocale?.language||document.documentElement.lang||'ru',tr=k=>words[k]?.[({ru:0,en:1,de:2,fr:3})[language()]??0]||k;
const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=String(text);return n};
const button=(k,fn,cls='compact')=>{const b=make('button',cls,tr(k));b.type='button';b.onclick=fn;return b};
const keyOf=o=>o?JSON.stringify([o.id,o.role,o.gid||null,o.grole||null]):'';
const identity=()=>typeof current!=='undefined'&&current?.userId&&current.role!=='guest'&&typeof token==='function'&&token()?{who:current,id:current.userId,role:current.role,gid:myGuild()?.guildId||null,grole:myGuild()?.role||null}:null;
const validImage=x=>typeof x==='string'&&x.length<=27340&&/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(x);
function picture(uri,name,cls){const host=make('span',cls);if(validImage(uri)){const im=make('img');im.alt='';im.src=uri;im.loading='lazy';im.decoding='async';host.append(im)}else host.textContent=String(name||'◆').slice(0,1).toUpperCase();return host}
const prefValid=p=>p&&typeof p.revision==='string'&&prefKeys.every(k=>typeof p[k]==='boolean');
if(typeof RF_READ_ACTIONS!=='undefined')for(const a of ['socialFeed','socialFeedPrivacyGet'])RF_READ_ACTIONS.add(a);
if(typeof RF_FOREGROUND_READS!=='undefined')for(const a of ['socialFeed','socialFeedPrivacyGet'])RF_FOREGROUND_READS.add(a);
let owner=null,context=null,generation=0,scope='guild',events=[],ids=new Set(),cursor=null,loaded=false,error=null,wantsInitial=false,active=false,flight=null,privacyFlight=null,privacy=null,draft=null,privacyStatus='',privacyOpen=false,scrollArmed=false,renderLang=language();
let root=make('div','rf-feed-layout'),left=make('aside','rf-feed-side'),main=make('section','guild-card rf-feed-main'),right=make('aside','rf-feed-side'),filter=make('div','rf-feed-filter'),cards=make('div','rf-feed-cards'),status=make('div','rf-feed-status'),sentinel=make('div','rf-feed-sentinel'),privacyRoot=make('section','guild-card rf-feed-privacy');
status.setAttribute('role','status');status.setAttribute('aria-live','polite');cards.setAttribute('role','feed');sentinel.tabIndex=-1;
const safe=stamp=>stamp===generation&&owner&&identity()?.who===owner.who&&keyOf(identity())===keyOf(owner);
const onscreen=()=>active&&root.isConnected&&!document.hidden&&context?.visible?.()===true&&safe(generation);
function storeScope(){try{localStorage.setItem('rf-community-feed-scope:'+owner.id,scope)}catch{}}
function readScope(){try{const s=localStorage.getItem('rf-community-feed-scope:'+owner.id);if(scopes.includes(s))return s}catch{}return 'guild'}
function invalidate(clearPrivacy=false){generation++;events=[];ids=new Set();cursor=null;loaded=false;error=null;wantsInitial=false;scrollArmed=false;cards.replaceChildren();if(clearPrivacy){privacy=null;draft=null;privacyStatus=''}}
function reset(){invalidate(true);owner=null;context=null;active=false;privacyOpen=false;root.remove();privacyRoot.remove();left.replaceChildren();main.replaceChildren();right.replaceChildren();privacyRoot.replaceChildren()}
function adopt(ctx){if(!ctx?.owner||!identity())return false;if(!owner||owner.who!==ctx.owner.who||keyOf(owner)!==keyOf(ctx.owner)){reset();owner={...ctx.owner};scope=readScope()}context=ctx;return true}
function navigate(k,d){if(context?.navigate)context.navigate(k,d)}
function setScope(k){if(!scopes.includes(k)||scope===k)return;scope=k;storeScope();invalidate();paint();wantsInitial=true;pump()}
function refresh(){if(!owner||!active)return;invalidate();paint();wantsInitial=true;pump()}
function deactivate(){window.RFCharacterLinks?.clearOpen();if(active){active=false;wantsInitial=false;generation++;events=[];ids=new Set();cursor=null;loaded=false;error=null;scrollArmed=false;cards.replaceChildren()}privacyOpen=false}
function paintSide(){
 const v=context?.view,self=v?.self,g=myGuild()?.name||myGuild()?.guildName||guildData?.guilds?.find(g=>g.id===owner?.gid)?.name;left.replaceChildren();right.replaceChildren();
 const profile=make('section','guild-card rf-feed-profile');profile.append(make('p','eyebrow',tr('mine')),picture(self?.avatar,self?.nickname,'rf-feed-avatar rf-feed-avatar-big'),make('strong','rf-feed-profile-name',self?.nickname||''),make('span','hint',g||tr('noGuild')),button('profile',()=>navigate('mine')));left.append(profile);
 const n=make('section','guild-card rf-feed-side-links');n.append(make('h4','',tr('directories')),button('friends',()=>navigate('friends')),button('following',()=>navigate('friends')));
 const guild=button('guild',()=>navigate('players',{directoryScope:'guild',query:''}));guild.disabled=!v?.directory?.hasGuild;const ally=button('alliance',()=>navigate('players',{directoryScope:'alliance',query:''}));ally.disabled=!v?.directory?.hasAlliance;n.append(guild,ally,button('streams',()=>navigate('streams')));left.append(n);
 // No hidden-profile names, hidden totals or speculative membership game labels in the feed sidebar.
 const people=(v?.friends||[]).filter(f=>f.guildName&&f.friend?.status==='friends').slice(0,4);if(people.length){const previews=make('section','guild-card rf-feed-friends');previews.append(make('h4','',tr('friends')));for(const f of people){const row=make('div','rf-feed-mini-player');row.append(picture(f.avatar,f.nickname,'rf-feed-avatar'),make('span','',f.nickname));previews.append(row)}previews.append(button('friends',()=>navigate('friends')));left.append(previews)}
 const find=make('section','guild-card rf-feed-directory'),form=make('form','rf-feed-search'),input=make('input');input.type='search';input.maxLength=50;input.placeholder=tr('nick');input.setAttribute('aria-label',tr('nick'));const go=button('search',()=>{});go.type='submit';form.append(input,go);form.onsubmit=e=>{e.preventDefault();navigate('players',{directoryScope:'all',query:input.value.trim()})};find.append(make('h4','',tr('search')),form,button('all',()=>navigate('players',{directoryScope:'all',query:''})));right.append(find);
 const prefs=make('section','guild-card rf-feed-settings-link');prefs.append(make('h4','',tr('settings')),make('p','hint',tr('settingsHint')),button('profile',()=>navigate('mine')));right.append(prefs)
}
function renderEvent(e){
 const art=make('article','guild-card rf-feed-event');art.setAttribute('role','article');art.dataset.feedEvent=e.id;
 const header=make('div','rf-feed-event-head'),text=make('div','rf-feed-identity'),line=make('span','rf-feed-event-nick',e.nickname),meta=make('small','hint');meta.textContent=[e.game?.name||tr('unknownGame'),e.guildName].filter(Boolean).join(' · ');
 text.append(line,meta);const time=make('time','hint',new Date(e.at).toLocaleString(language(),{dateStyle:'short',timeStyle:'short'}));time.dateTime=new Date(e.at).toISOString();
 header.append(picture(e.avatar,e.nickname,'rf-feed-avatar'),text,time);art.append(header,make('h4','rf-feed-kind',tr(e.kind)));
 if(e.item){const tile=make('div','rf-feed-item'),desc=make('div','rf-feed-description'),name=make('strong','',e.item.name),info=make('span','hint',[[e.item.tier],e.item.upgrade!==undefined?['+'+String(e.item.upgrade)]:[]].flat().filter(Boolean).join(' · '));desc.append(name,info);tile.append(picture(e.item.icon,'◆','rf-feed-item-icon'),desc);art.append(tile)}
 if(e.kind==='progress'&&Array.isArray(e.changes)){const changes=make('div','rf-feed-stat-grid');for(const c of e.changes){if(!stats.has(c.stat)||!Number.isFinite(c.delta)||c.delta<=0)continue;const cell=make('div','rf-feed-stat');cell.append(make('span','hint',tr(c.stat)),make('strong','rf-feed-delta','+'+c.delta.toLocaleString(language())));changes.append(cell)}art.append(changes)}
 if(e.userId&&window.RFCharacterLinks)art.append(window.RFCharacterLinks.lookup(e.userId));
 return art
}
function renderStatus(){status.replaceChildren();sentinel.hidden=true;sentinel.tabIndex=-1;sentinel.textContent='';
 if(error){status.append(make('span','warning',tr(error)),button('retry',()=>{if(error==='changed'){refresh();return}error=null;renderStatus();pump(loaded)}));return}
 if(flight?.stamp===generation){status.append(make('span','hint',tr('loading')));return}
 if(!loaded)return;
 if(!events.length){status.append(make('p','hint',tr('empty')));return}
 if(cursor){sentinel.hidden=false;sentinel.tabIndex=0;sentinel.textContent=tr('more')}
 else status.append(make('p','hint',tr('end')))
}
function paint(){
 root.className='rf-feed-layout';main.replaceChildren();filter.replaceChildren();const head=make('div','rf-feed-header'),title=make('h3','',tr('heading'));head.append(title,button('refresh',refresh));filter.append(make('span','hint',tr('scope')));
 const toggles=make('div','rf-feed-scopes');for(const k of scopes){const b=button(k,()=>setScope(k));b.dataset.feedScope=k;b.setAttribute('aria-pressed',String(k===scope));toggles.append(b)}filter.append(toggles);cards.replaceChildren();for(const e of events)cards.append(renderEvent(e));main.append(head,filter,cards,status,sentinel);root.replaceChildren(left,main,right);paintSide();renderStatus();
}
function shape(x){return x&&x.scope===scope&&Array.isArray(x.events)&&x.events.length<=10&&(x.nextCursor===null||typeof x.nextCursor==='string'&&x.nextCursor.length<=180)&&prefValid(x.privacy)&&x.events.every(e=>typeof e.id==='string'&&e.id.length<=140&&kinds.has(e.kind)&&Number.isFinite(e.at)&&typeof e.nickname==='string'&&(!e.item||typeof e.item.name==='string'))}
async function pump(append=false){
 if(!onscreen()){return}if(flight){if(!loaded)wantsInitial=true;return}if(loaded&&(!append||!cursor)||error)return;
 const stamp=generation,used=append?cursor:null,requestedScope=scope;
 if(append&&!used)return;wantsInitial=false;scrollArmed=false;
 const task={stamp};flight=task;renderStatus();
 try{const x=await api('socialFeed',{token:token(),scope:requestedScope,cursor:used});if(!safe(stamp)||!active)return;
  if(!shape(x)||used&&x.nextCursor===used)throw Error('FEED_RESPONSE_INVALID');
  const additions=x.events.filter(e=>!ids.has(e.id));if(!additions.length&&x.nextCursor)throw Error('FEED_RESPONSE_INVALID');
  const fragment=document.createDocumentFragment();for(const e of additions){ids.add(e.id);events.push(e);fragment.append(renderEvent(e))}cards.append(fragment);privacy=x.privacy;if(!draft)draft={...privacy};cursor=x.nextCursor;loaded=true;error=null
 }catch(e){if(safe(stamp)&&active){if(e?.code==='FEED_CURSOR_INVALID'){invalidate();error='changed'}else error=['SERVER_BUSY','RATE'].includes(e?.code)?'rate':'error'}}
 finally{if(flight===task)flight=null;if(onscreen()){renderStatus();if(wantsInitial&&!loaded&&!error)pump()}}
}
function reachBottom(){if(!scrollArmed||!onscreen()||!loaded||!cursor||error||flight)return;const rect=sentinel.getBoundingClientRect();if(!sentinel.hidden&&rect.top<=window.innerHeight+100&&rect.bottom>=0){scrollArmed=false;pump(true)}}
let lastTop=0;function scroll(e){if(!onscreen())return;const target=e.target===document?document.scrollingElement:e.target,top=target?.scrollTop??window.scrollY;
 if(top>lastTop+1){scrollArmed=true;reachBottom()}lastTop=top
}
document.addEventListener('scroll',scroll,{passive:true,capture:true});window.addEventListener('scroll',()=>scroll({target:document}),{passive:true});
sentinel.onkeydown=e=>{if(['Enter',' '].includes(e.key)&&onscreen()&&loaded&&cursor&&!error&&!flight){e.preventDefault();pump(true)}};
function mount(ctx){if(!adopt(ctx))return root;const entering=!active;active=true;privacyOpen=false;lastTop=document.scrollingElement?.scrollTop||0;paint();if(entering&&!loaded){wantsInitial=true;queueMicrotask(()=>pump())}return root}
function paintPrivacy(){
 privacyRoot.replaceChildren();privacyRoot.append(make('h4','',tr('settings')),make('p','hint',tr('settingsHint')),make('p','hint',tr('shareHint')));
 if(!privacy){privacyRoot.append(make('p','hint',tr(privacyStatus||'privacyLoading')));if(privacyStatus==='settingsError'||privacyStatus==='rate')privacyRoot.append(button('retry',()=>loadPrivacy()));return}
 if(!draft)draft={...privacy};const form=make('form','rf-feed-privacy-form');for(const k of prefKeys){const label=make('label','rf-feed-check'),input=make('input');input.type='checkbox';input.checked=draft[k];input.dataset.feedPrivacy=k;input.disabled=!!privacyFlight;input.onchange=()=>{draft[k]=input.checked};label.append(input,make('span','',tr(labels[k])));form.append(label)}
 const submit=button('save',()=>{});submit.type='submit';submit.disabled=!!privacyFlight;form.append(submit);form.onsubmit=e=>{e.preventDefault();savePrivacy()};privacyRoot.append(form);
 if(privacyStatus)privacyRoot.append(make('p','hint',tr(privacyStatus)));if(privacyStatus==='settingsError'||privacyStatus==='rate')privacyRoot.append(button('retry',()=>loadPrivacy()))
}
function privacyPanel(ctx){if(!adopt(ctx))return privacyRoot;deactivate();privacyOpen=true;paintPrivacy();if(!privacy&&!privacyFlight)queueMicrotask(()=>loadPrivacy());return privacyRoot}
function validOwner(ref){return owner&&ref.who===owner.who&&keyOf(owner)===keyOf(ref)&&identity()?.who===owner.who&&keyOf(identity())===keyOf(ref)}
async function loadPrivacy(){if(!owner||privacyFlight)return;const ref=owner,task={};privacyFlight=task;privacyStatus='';if(privacyOpen)paintPrivacy();try{const x=await api('socialFeedPrivacyGet',{token:token()});if(validOwner(ref)&&prefValid(x.privacy)){privacy=x.privacy;draft={...privacy};privacyStatus=''}}catch(e){if(validOwner(ref))privacyStatus=['RATE','SERVER_BUSY'].includes(e?.code)?'rate':'settingsError'}finally{if(privacyFlight===task)privacyFlight=null;if(privacyOpen&&validOwner(ref))paintPrivacy();else if(privacyOpen&&owner&&!privacy)queueMicrotask(()=>loadPrivacy())}}
async function savePrivacy(){if(!owner||!privacy||!draft||privacyFlight)return;const ref=owner,task={};privacyFlight=task;privacyStatus='saving';paintPrivacy();try{const payload=Object.fromEntries(prefKeys.map(k=>[k,draft[k]])),x=await api('socialFeedPrivacySave',{token:token(),confirm:true,expectedRevision:privacy.revision,privacy:payload});if(validOwner(ref)&&prefValid(x.privacy)){privacy=x.privacy;draft={...privacy};privacyStatus='saved';invalidate();if(active){paint();wantsInitial=true;pump()}}}catch(e){if(validOwner(ref))privacyStatus=['RATE','SERVER_BUSY'].includes(e?.code)?'rate':'settingsError'}finally{if(privacyFlight===task)privacyFlight=null;if(privacyOpen&&validOwner(ref))paintPrivacy();else if(privacyOpen&&owner&&!privacy)queueMicrotask(()=>loadPrivacy())}}
new MutationObserver(()=>{if(language()!==renderLang){renderLang=language();if(active&&root.isConnected)paint();if(privacyOpen&&privacyRoot.isConnected)paintPrivacy()}}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
window.RFCommunityFeed={mount,privacyPanel,deactivate,reset,refresh};
})();
