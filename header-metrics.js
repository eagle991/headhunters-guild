/* Presentation only: read the confirmed profile, existing DKP callbacks, and guild catalog eligibility.
   No API, storage, timer, or subscription. Unknown is never displayed as zero or as permission. */
(function(){
'use strict';
const root=document.documentElement;
const strings={ru:{dkp:'DKP',level:'Уровень',power:'Боевая мощь',access:'Допуск к аукциону',yes:'Допущен',no:'Не допущен',unknown:'—',frozen:'Ограничен',notGuild:'Нет гильдии',balance:'Общий баланс DKP',rule:'Общий допуск по правилам гильдии; условия конкретного лота проверяются отдельно.'},en:{dkp:'DKP',level:'Level',power:'Combat power',access:'Auction access',yes:'Eligible',no:'Not eligible',unknown:'—',frozen:'Restricted',notGuild:'No guild',balance:'Total DKP balance',rule:'Guild-wide admission; individual lot conditions are validated separately.'},de:{dkp:'DKP',level:'Stufe',power:'Kampfkraft',access:'Auktionszugang',yes:'Zugelassen',no:'Nicht zugelassen',unknown:'—',frozen:'Gesperrt',notGuild:'Keine Gilde',balance:'DKP-Gesamtstand',rule:'Gildenweite Zulassung; Bedingungen einzelner Lose werden separat geprüft.'},fr:{dkp:'DKP',level:'Niveau',power:'Puissance de combat',access:'Accès aux enchères',yes:'Admis',no:'Non admis',unknown:'—',frozen:'Restreint',notGuild:'Sans guilde',balance:'Solde total DKP',rule:'Admission globale de la guilde ; les conditions des lots sont vérifiées séparément.'}};
const locale={ru:'ru-RU',en:'en-US',de:'de-DE',fr:'fr-FR'};
let group=null;
const signed=()=>!!current&&current.role!=='guest'&&!!current.userId;
function numeric(x){return typeof x==='number'&&Number.isFinite(x)?x:typeof x==='string'&&x.trim()!==''&&Number.isFinite(Number(x))?Number(x):null}
function fmt(x,decimals){return x===null?'—':new Intl.NumberFormat(locale[root.lang]||'ru-RU',{maximumFractionDigits:decimals}).format(x)}
function make(identity){group=document.createElement('div');group.id='rfPortalHeaderStats';group.setAttribute('role','group');for(const key of ['dkp','level','power','access']){const card=document.createElement('span'),label=document.createElement('span'),value=document.createElement('strong');card.className='rf-header-stat';card.dataset.stat=key;label.className='rf-header-stat-label';value.className='rf-header-stat-value';card.append(label,value);group.append(card)}identity.append(group)}
function admission(){const m=myGuild();if(!m)return guildData?'notGuild':'unknown';if(window.RFFreeze?.blocked('auction'))return 'frozen';if(!window.RFFreeze?.ready?.())return 'unknown';if(catalogData?.guildId!==m.guildId||catalogData.role!==m.role)return 'unknown';const row=catalogData.eligibility?.rows?.find(r=>r.userId===current?.userId);if(!row)return 'unknown';return catalogData.auction?.mode==='everyone'||row.eligible===true?'yes':row.eligible===false?'no':'unknown'}
let homeStamp='';
function drawHomeCharacter(who){const host=$('rfHomeCharacterStats');if(!host)return;const profile=who&&profileDataOwner===who?profileData?.profile:null,fields=[['combatPower','Боевая мощь'],['level','Уровень'],['attack','Атака'],['defense','Защита'],['accuracy','Меткость'],['evasion','Уклонение']],visible=who?(window.RFCharacterStatBuiltinFields?.(fields)||fields):[],key=JSON.stringify([who?.userId,root.lang,visible,visible.map(([id])=>profile?.[id]??null)]);host.hidden=!who||!visible.length;if(homeStamp===key)return;homeStamp=key;host.replaceChildren();if(!who)return;for(const [id,label] of visible){const card=el('div',undefined,'rf-home-stat'),text=el('span',label),value=el('strong',fmt(numeric(profile?.[id]),0));if(fields.some(([k,v])=>k===id&&v===label))window.RFLocale?.trackText?.(text);card.append(text,value);host.append(card)}}
function draw(){const who=signed()?current:null;drawHomeCharacter(who);const identity=$('rfPortalIdentity');if(!identity)return;if(!group||group.parentNode!==identity)make(identity);group.hidden=!who;if(!who)return;
 const lang=root.lang,txt=strings[lang]||strings.ru,access=admission();
 const profile=profileDataOwner===who?profileData?.profile:null;
 const values={dkp:fmt(numeric(window.RFHeaderBalance?.()),2),level:fmt(numeric(profile?.level),0),power:fmt(numeric(profile?.combatPower),0),access:txt[access]};
 group.setAttribute('aria-label',[txt.dkp,txt.level,txt.power,txt.access].join(', '));
 for(const c of group.children){const key=c.dataset.stat;const [label,value]=c.children;if(label.textContent!==txt[key])label.textContent=txt[key];if(value.textContent!==values[key])value.textContent=values[key];if(key==='dkp')c.title=txt.balance;if(key==='access'){c.dataset.state=access;c.title=txt.rule;c.setAttribute('aria-label',txt.access+': '+txt[access])}}
}
window.RFHeaderMetrics=draw;
const oldCatalog=renderCatalog;renderCatalog=function(...args){const result=oldCatalog(...args);draw();return result};
const oldCatalogClear=catalogClear;catalogClear=function(...args){const result=oldCatalogClear(...args);draw();return result};
const oldGuild=renderGuilds;renderGuilds=function(...args){const result=oldGuild(...args);draw();return result};
const oldAuth=showAuth;showAuth=function(...args){if(group)group.hidden=true;const result=oldAuth(...args);draw();return result};
const oldDashboard=showDashboard;showDashboard=function(user,...args){if(group)group.hidden=true;const result=oldDashboard(user,...args);draw();return result};
document.addEventListener('rf-freeze-changed',draw);
if(typeof MutationObserver!=='undefined')new MutationObserver(draw).observe(root,{attributes:true,attributeFilter:['lang']});
draw();
})();
