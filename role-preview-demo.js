// Isolated demo transport. No credentials, real records, persistence or network calls.
(function(){
'use strict';
const query=new URLSearchParams(location.search);
const labels={guest:'Гость',player:'Игрок',officer:'Офицер / модератор',leader:'Глава гильдии'};
const selected=Object.hasOwn(labels,query.get('role'))?query.get('role'):'guest';
const role=selected==='guest'?null:selected==='player'?'member':selected;
const themeChoices=['comic-blue','comic-bright','comic-dark','rf-tech','retro-90','retro-60','win98-lite','rf-arsenal','infernal-pig','rf-titans'];
const theme=themeChoices.includes(query.get('theme'))?query.get('theme'):'comic-blue';
const isGuest=!role,meId='demo-'+selected,me={nickname:'ДЕМО · '+labels[selected],role:isGuest?'guest':'player',userId:meId};
const makeStorage=()=>{const map=new Map();return {getItem:k=>map.get(String(k))??null,setItem:(k,v)=>map.set(String(k),String(v)),removeItem:k=>map.delete(String(k)),clear:()=>map.clear(),key:i=>[...map.keys()][i]??null,get length(){return map.size}}};
const ls=makeStorage(),ss=makeStorage();
Object.defineProperty(window,'localStorage',{configurable:true,value:ls});Object.defineProperty(window,'sessionStorage',{configurable:true,value:ss});
if(isGuest)ss.setItem('rfnext.v2.guest','1');else ss.setItem('rfnext.v2.session','DEMO-NOT-A-SESSION');
window.RF_CONFIG=Object.freeze({apiUrl:'https://script.google.com/macros/s/DEMO_DISABLED/exec',build:'role-preview',iterations:1,demo:true});
const g={id:'demo-guild',name:'ДЕМО ГИЛЬДИЯ',description:'Образец гильдии для просмотра разных прав.',leader:role==='leader'?me.nickname:'ДЕМО · Командир',memberCount:4,status:'active'};
const roster=[{userId:'demo-l',nickname:'ДЕМО · Командир',role:'leader'},{userId:'demo-o',nickname:'ДЕМО · Офицер',role:'officer'},{userId:'demo-p',nickname:'ДЕМО · Страж',role:'member'},{userId:'demo-r',nickname:'ДЕМО · Разведчик',role:'member'}];
if(role){const i=role==='leader'?0:role==='officer'?1:2;roster[i]={userId:meId,nickname:me.nickname,role}}
const at=()=>new Date().toISOString();
const stats=i=>({combatPower:220000-i*17000,level:92-i*4,attack:4600-i*180,defense:4200-i*140,accuracy:3300-i*120,evasion:3100-i*100});
const ranked=roster.map((r,i)=>({...r,stats:stats(i),confirmedAt:at()}));
const profiles=ranked.map(r=>({ ...r,current:{...r.stats,at:at()},description:'Демонстрационный профиль персонажа.',profession:null}));
const own=ranked.find(r=>r.userId===meId)?.stats||stats(2), manager=role==='leader'||role==='officer';
const item={id:'demo-item',name:'Демо-броня',slot:'Торс',tier:'T4',description:'Предмет для примера.',status:'active'};
item.baseDkp=125.5;item.categoryId='demo-cat-torso';item.categoryPath='Броня / Торс';item.categoryStatus='active';item.color=null;
item.interested=roster.slice(0,2).map(m=>({userId:m.userId,nickname:m.nickname}));item.interestedCount=item.interested.length;item.wantedByMe=item.interested.some(m=>m.userId===meId);
const skill={id:'demo-skill',name:'Демо-умение',type:'active',description:'Навык для примера.',status:'active'};
const profession={id:'demo-profession',name:'Гладиатор',status:'active'};
const catalog={guildId:g.id,role,categories:[{id:'demo-cat-armor',name:'Броня',parentId:null,status:'active',effectiveStatus:'active',depth:1,path:'Броня'},{id:'demo-cat-torso',name:'Торс',parentId:'demo-cat-armor',status:'active',effectiveStatus:'active',depth:2,path:'Броня / Торс'}],colors:[],tierColors:[],wishlistMembers:roster.map(m=>({userId:m.userId,nickname:m.nickname,wantedItemIds:item.interested.some(i=>i.userId===m.userId)?[item.id]:[]})),items:[item],skills:[skill],own:role==='leader'?[skill.id]:[],members:roster.map((m,i)=>({...m,have:i % 2===0?[skill.id]:[]})),professions:[profession],ownProfession:profession,
 auction:{mode:'threshold',period:'week',minimum:70},eligibility:{from:'2026-12-01',to:'2026-12-07',events:5,rows:roster.map((m,i)=>({...m,percent:i?80:100,eligible:true,present:i?4:5,absent:i?1:0,unknown:0,notInRoster:0}))},
 equipment:{slots:[{key:'торс',label:'Торс'}],rows:roster.map((m,i)=>({...m,slots:[{key:'торс',label:'Торс',status:i%2?'empty':'equipped',item:i%2?null:item,upgrade:i%2?null:7}]})),controls:{excludeSame:false,priorityEnabled:false,multiplierEnabled:true},reports:[{itemId:item.id,priority:[],rows:roster.map((m,i)=>({...m,status:i%2?'missing':'same',item:i%2?null:item,upgrade:i%2?null:7,tierRelation:i%2?'unknown':'equal',strengthRelation:'unknown',categoryPath:i%2?'':'Броня / Торс',nextMultiplier:1,completedAwards:0}))}]}};
// DEMO ONLY: illustrative scale and rows; real guilds begin disabled.
catalog.equipmentRating={config:{enabled:true,tierPoints:Object.fromEntries(Array.from({length:15},(_,i)=>['T'+(i+1),i===3?100:null])),upgradePoints:2,colorEnabled:false,colorPoints:{}},rows:catalog.equipment.rows.map(r=>{const s=r.slots[0],n=s.status==='equipped'?100+2*s.upgrade:0;return {userId:r.userId,nickname:r.nickname,complete:true,score:n,knownSubtotal:n,rank:n?1:3,unknownSlots:0,slotCount:1,details:[{...s,tierPoints:s.item?100:null,upgradePoints:s.item?2*s.upgrade:null,colorPoints:null,color:null,points:n,knownSubtotal:n,complete:true,missing:[]}]}}).sort((a,b)=>b.score-a.score)};

// Optional synthetic inventory example: no real players, equipment, or game images.
if(query.get('inventory')==='full'){
 const examples=[['head','Голова','ДЕМО · Шлем','Броня / Голова'],['hands','Руки','ДЕМО · Наручи','Броня / Руки'],['legs','Ноги','ДЕМО · Поножи','Броня / Ноги'],['feet','Ботинки','ДЕМО · Сапоги','Броня / Ботинки'],['neck','Шея','ДЕМО · Шейная защита','Броня / Шея'],['weapon','Оружие','ДЕМО · Винтовка','Оружие'],['shield','Щит','ДЕМО · Щит','Оружие'],['bio','Биокостюм','ДЕМО · Биокостюм','Биокостюмы'],['rover','Ровер','ДЕМО · Ровер','Роверы'],['ring','Кольцо','ДЕМО · Кольцо','Бижутерия / Кольцо'],['ear','Серьги','ДЕМО · Серьги','Бижутерия / Серьги'],['module','Модуль','ДЕМО · Модуль','Модули']];
 for(const [id,slot,name,categoryPath] of examples){
  const key=slot.toLowerCase(),i={id:'demo-gear-'+id,name,slot,categoryPath,tier:'T4',status:'active',reference:{colorLabel:'Синий',colorHex:'#3498DB',rarity:'Редкое'},interested:[]};
  catalog.items.push(i);catalog.equipment.slots.push({key,label:slot});
  catalog.equipment.rows.forEach((m,index)=>{const equipped=index===0||index===2;m.slots.push({key,label:slot,status:equipped?'equipped':index===1?'empty':'unknown',item:equipped?i:null,upgrade:equipped?5:null})});
  catalog.equipment.reports.push({itemId:i.id,priority:[],rows:catalog.equipment.rows.map(m=>{const p=m.slots.find(s=>s.key===key);return {...m,slots:undefined,item:p.item,upgrade:p.upgrade,status:p.status==='equipped'?'same':p.status==='empty'?'missing':'unknown',tierRelation:p.item?'equal':'unknown',strengthRelation:'unknown',categoryPath:i.categoryPath,nextMultiplier:1,completedAwards:0}})});
 }
 catalog.equipmentRating={config:catalog.equipmentRating.config,rows:catalog.equipment.rows.map(m=>{const details=m.slots.map(p=>{const known=p.status!=='unknown',n=p.status==='equipped'?100+2*p.upgrade:0;return {...p,tierPoints:p.item?100:null,upgradePoints:p.item?2*p.upgrade:null,colorPoints:null,color:null,points:known?n:null,knownSubtotal:n,complete:known,missing:known?[]:['slot']}}),complete=details.every(x=>x.complete),knownSubtotal=details.reduce((n,x)=>n+x.knownSubtotal,0);return {userId:m.userId,nickname:m.nickname,complete,score:complete?knownSubtotal:null,knownSubtotal,rank:complete?(knownSubtotal?1:3):null,unknownSlots:details.filter(x=>!x.complete).length,slotCount:details.length,details}}).sort((a,b)=>Number(b.complete)-Number(a.complete)||(b.score||0)-(a.score||0))};
}

// DEMO ONLY: sample skills across two distinct classes and explicit unknown.
const demoOtherProfession={id:'demo-profession-other',name:'ДЕМО · другой класс',status:'active'};
catalog.professions.push(demoOtherProfession);
skill.scope={mode:'common',professionIds:[],sourceHint:''};
const demoClassSkill={id:'demo-class-skill',name:'ДЕМО · навык вашего класса',type:'active',status:'active',scope:{mode:'professions',professionIds:[profession.id],sourceHint:''}};
const demoOtherSkill={id:'demo-other-skill',name:'ДЕМО · навык другого класса',type:'passive',status:'active',scope:{mode:'professions',professionIds:[demoOtherProfession.id],sourceHint:''}};
const demoUnknownSkill={id:'demo-unknown-skill',name:'ДЕМО · неизвестный класс',type:'passive',status:'active',scope:{mode:'unconfigured',professionIds:[],sourceHint:'Не проверено'}};
catalog.skills.push(demoClassSkill,demoOtherSkill,demoUnknownSkill);
catalog.ownApplicableSkills=[skill.id,demoClassSkill.id];
catalog.ownUnconfiguredSkills=[demoUnknownSkill.id];
catalog.members.forEach((m,i)=>{m.profession=i%2?demoOtherProfession:profession;m.applicableSkills=[skill.id,i%2?demoOtherSkill.id:demoClassSkill.id]});

const raidType={canDelete:true,hasHistory:true,pendingCount:1,id:'demo-raid',name:'Демо-рейд',dkp:20,status:'active',bmBonus:true};
const sampleBid={id:'demo-bid',userId:roster[0].userId,nickname:roster[0].nickname,amount:20,cost:20,multiplier:1,priority:false,balance:150,currentBalance:150,balanceAtBid:150,balanceNow:150,at:at()};
const end=Date.now()+2*3600000;
const demoDice=()=>{const t=Date.now(),others=roster.filter(m=>m.userId!==meId),throws=others.slice(0,2).map((m,i)=>({userId:m.userId,nickname:m.nickname,value:i?88:67,at:t-60000}));const tie=others.slice(0,1).map(m=>({userId:m.userId,nickname:m.nickname,value:95,at:t-180000}));return {guildId:g.id,role,serverTime:t,contests:[{id:'demo-dice',item,status:'open',createdAt:t-60000,rounds:[{number:1,eligibleCount:roster.length,startsAt:t-60000,endsAt:t+480000,throws}],canThrow:!isGuest,myEligible:!isGuest,canCancel:manager,canDeliver:false},{id:'demo-dice-tie',item,status:'open',createdAt:t-180000,rounds:[{number:1,eligibleCount:roster.length,startsAt:t-180000,endsAt:t-60000,throws:[...tie,{userId:meId,nickname:me.nickname,value:95,at:t-170000}]},{number:2,eligibleCount:2,startsAt:t-60000,endsAt:t+180000,throws:[]}],canThrow:!isGuest,myEligible:!isGuest,canCancel:manager,canDeliver:false},{id:'demo-dice-pending',item,status:'awaiting_delivery',createdAt:t-900000,winner:{userId:meId,nickname:me.nickname,value:43,round:1},rounds:[{number:1,eligibleCount:4,startsAt:t-900000,endsAt:t-600000,throws:[{userId:meId,nickname:me.nickname,value:43,at:t-700000}]}],canThrow:false,canCancel:manager,canDeliver:manager},{id:'demo-dice-won',item,status:'delivered',createdAt:t-86400000,deliveredAt:t-3600000,winner:{userId:meId,nickname:me.nickname,value:92,round:1},rounds:[{number:1,eligibleCount:4,startsAt:t-86400000,endsAt:t-3600000,throws:[{userId:meId,nickname:me.nickname,value:92,at:t-7200000}]}],canThrow:false,canCancel:false,canDeliver:false,canDelete:manager}]}};
const responses={
 guildNotificationList:()=>({guildId:g.id,userId:meId,role,serverTime:Date.now(),events:[],pending:isGuest?[]:[{id:'dice:demo-dice-pending',target:'dice',ref:'demo-dice-pending',own:true,nickname:'',item}],reviewCount:manager?{ok:true,guildId:g.id,role,count:1,ownBlocked:0}:null}),

 diceList:demoDice,
 raidLootList:p=>({guildId:g.id,role,raid:{id:p.eventId,name:'ДЕМО · Пройденный рейд'},drops:[{id:'demo-drop-1',item,status:'available',link:null},{id:'demo-drop-2',item,status:'listed',link:{id:'demo-lot',kind:'auction',delivered:false}}]}),
 health:()=>({ready:true}),
 session:()=>({user:me}),
 siteThemeGet:()=>({theme}),
 personalThemeGet:()=>({theme:null}),
 guildList:p=>({...(p.withDkpSummary===true&&!isGuest?{dkpSummary:responses.guildDkpSummary()}:{}),guilds:[g,{id:'demo-other',name:'ДЕМО ДРУГАЯ ГИЛЬДИЯ',description:'Пример записи в каталоге.',leader:'ДЕМО · Капитан',memberCount:2,status:'active'}],membership:isGuest?null:{guildId:g.id,name:g.name,role,status:'active'},pending:null,applications:role==='leader'?[{userId:'demo-applicant',nickname:'ДЕМО · Новобранец'}]:[],roster:role==='leader'?roster:[]}),
 guildRanking:()=>({guildName:g.name,rows:ranked}),
 profileGet:()=>({guildRole:role,guildName:g.name,profile:own,latest:null}),
 profileReviewList:p=>p.countOnly?{guildId:g.id,role,count:manager?1:0,ownBlocked:0}:({guildId:g.id,role,reviews:manager?[{...stats(3),id:'demo-review',nickname:'ДЕМО · Разведчик',own:false,evidence:'manual',hasScreenshots:false}]:[]}),
 guildCatalog:()=>catalog,
 characterStatHistory:p=>{const c=responses.characterStatCatalog(),earlier=new Date(Date.now()-86400000).toISOString(),later=at(),definitions=[...c.definitions,{id:'demo-archive',label:'ДЕМО · Архив',order:80,status:'archived',builtin:false,revision:'demo'}],points=[{at:earlier,values:{'demo-archive':12},changedIds:['demo-archive']},{at:later,values:{'demo-archive':12,'demo-character-stat':42},changedIds:['demo-character-stat']}],from=p.from?Date.parse(p.from+'T00:00:00+03:00'):-Infinity,to=p.to?Date.parse(p.to+'T23:59:59+03:00'):Infinity;return {guildId:g.id,userId:p.userId,definitions,history:points.filter(x=>Date.parse(x.at)>=from&&Date.parse(x.at)<=to),baseline:points.filter(x=>Date.parse(x.at)<from).at(-1)||null,current:points.at(-1)}},
 characterStatCatalog:()=>{const definitions=[['level','Уровень'],['combatPower','Боевая мощь'],['attack','Атака'],['defense','Защита'],['accuracy','Меткость'],['evasion','Уклонение']].map(([id,label],i)=>({id,label,order:10*(i+1),status:'active',builtin:true,revision:'default'}));definitions.push({id:'demo-character-stat',label:'ДЕМО · Сила',order:70,status:'active',builtin:false,revision:'demo'});const members=ranked.map((r,i)=>({userId:r.userId,nickname:r.nickname,values:{...r.stats,'demo-character-stat':i*20},updatedAt:at()}));return {guildId:g.id,role,definitions,members,own:{...members.find(x=>x.userId===meId),latest:null},pending:manager?[{id:'demo-char-review',userId:roster[3].userId,nickname:roster[3].nickname,status:'pending',submittedAt:at(),fields:[{id:'demo-character-stat',label:'ДЕМО · Сила'}],values:{'demo-character-stat':95}}]:[]}},
 memberDirectory:()=>({members:profiles}),
 memberHistory:p=>({members:profiles.filter(x=>p.memberIds?.includes(x.userId)).map(m=>{const before=new Date(Date.now()-86400000*10).toISOString(),point={...m.current,combatPower:m.current.combatPower-10000,attack:m.current.attack-200,at:before};const from=p.from?Date.parse(p.from+'T00:00:00+03:00'):-Infinity,to=p.to?Date.parse(p.to+'T23:59:59+03:00'):Infinity,all=[point,m.current],t=x=>Date.parse(x.at);return {...m,baseline:all.filter(x=>t(x)<from).at(-1)||null,history:all.filter(x=>t(x)>=from&&t(x)<=to),attendance:[{id:'demo-attendance',at:at(),name:raidType.name,status:'present'}].filter(x=>t(x)>=from&&t(x)<=to)}})}),
 raidAttendanceHistory:()=>({raids:[{at:at(),name:raidType.name,snapshotKnown:true,present:roster.slice(0,3),absent:roster.slice(-1)}]}),
 raidCorrectionPreview:p=>({guildId:g.id,context:{eventId:p.eventId,name:'Демо-пройденный рейд',before:roster.slice(0,2).map(m=>m.userId),original:roster.slice(0,2).map(m=>m.userId),snapshotKnown:true,candidates:roster.map((m,i)=>({userId:m.userId,nickname:m.nickname,creditedDkp:i===0?20.44:0})),pending:null},...(Array.isArray(p.members)?{preview:{digest:'demo-readonly',mode:p.mode,reason:p.reason,deltas:[],funds:[],canApply:false}}:{})}),
 raidList:()=>({guildName:g.name,role,members:roster,balance:150,types:[raidType],completedRaids:[{id:'demo-completed-raid',name:'Демо-пройденный рейд',raidTypeId:raidType.id,raidAt:at(),dateSource:'submission',rosterSource:'approved',bmBonus:true,canCorrect:manager,participants:[{userId:roster[0].userId,nickname:roster[0].nickname,amount:20.44},{userId:roster[1].userId,nickname:roster[1].nickname,amount:null}]}],submissions:[{id:'demo-raid-submission',raidTypeId:raidType.id,name:raidType.name,dkp:20,bmBonus:true,status:'pending',submittedBy:roster[3].nickname,submittedById:roster[3].userId,submittedAt:at(),members:roster.slice(0,3),hasScreenshot:false,screenshotCount:0}],ledger:[{amount:20,reason:'Демонстрационное начисление',at:at()}]}),
 kickList:()=>({role,members:roster.filter(m=>m.role!=='leader'&&m.userId!==meId),requests:[]}),
 guildAbsenceList:()=>{const today=new Date(Date.now()+3*3600000).toISOString().slice(0,10),tomorrow=new Date(Date.now()+3*3600000+86400000).toISOString().slice(0,10),own={id:'demo-absence',userId:meId,nickname:me.nickname,from:today,to:tomorrow,createdAt:at(),cancelledAt:null,canCancel:true};return {guildId:g.id,role,enabled:true,today,own:[own],notices:manager?[own,{...own,id:'demo-absence-other',userId:roster[3].userId,nickname:roster[3].nickname,canCancel:false}]:[]}},
 guildDirectAwardList:()=>({guildId:g.id,role,history:[{id:'demo-direct',source:'direct',status:'completed',userId:meId,nickname:me.nickname,item,cost:0,countForMultiplier:false,confirmedAt:Date.now()-60000,actorName:'ДЕМО · Командир'},{id:'demo-direct-auction',source:'auction',status:'completed',userId:roster[3].userId,nickname:roster[3].nickname,item,cost:20,amount:20,multiplier:1,confirmedAt:Date.now()-120000},{id:'demo-direct-dice',source:'dice',status:'completed',userId:meId,nickname:me.nickname,item,cost:0,rollValue:94,round:1,confirmedAt:Date.now()-180000}],members:manager?roster.map(m=>({userId:m.userId,nickname:m.nickname,balance:150,reserved:25,available:125})):[],items:manager?[{...item,suggestion:{samples:2,median:20,min:10,max:30,medianPaid:25}}]:[],pending:[],receipts:[]}),
 gameReferenceList:()=>({admin:false,canCopy:role==='leader',guildId:g.id,entries:[{id:'demo-ref',name:'ДЕМО · Броня',kind:'armor',slot:'Торс',tier:'T4',rarity:'Редкий',prime:true,colorLabel:'Синий',colorHex:'#38BDF8',skillType:'',source:'Демонстрационные данные',description:'Образец справочника',status:'active'}]}),
 guildScheduleList:()=>{const n=Date.now(),a={id:'demo-schedule',name:'ДЕМО · Вечерний рейд',date:new Date(n+3600000).toISOString().slice(0,10),time:'19:20',repeat:'days',interval:3,nextAt:n+7200000,status:'active',revision:'demo'};return {guildId:g.id,canEdit:role==='leader'||role==='officer',serverTime:n,upcoming:[a],events:role==='leader'||role==='officer'?[a]:[]}},
 guildContactList:()=>({guildId:g.id,role,canEdit:role==='leader',contacts:[{id:'demo-ts',kind:'teamspeak',label:'ДЕМО · Вход 1',address:'demo.example.invalid:9987'},...(query.get('contacts')==='full'?[{id:'demo-ts2',kind:'teamspeak',label:'ДЕМО · Вход 2',address:'second.example.invalid:7220'},{id:'demo-ts3',kind:'teamspeak',label:'ДЕМО · Вход 3',address:'third.example.invalid:5161'},{id:'demo-discord',kind:'discord',label:'ДЕМО · Discord',address:'https://discord.gg/example-demo'}]:[])],updatedAt:null}),
 guildDkpSummary:()=>({guildId:g.id,serverTime:Date.now(),rows:roster.map((m,i)=>({userId:m.userId,nickname:m.nickname,balance:150,reserved:0,available:150,spent:20+i*10,adjustments:0,pendingDebits:0,history:[{kind:'auction',itemId:item.id,itemName:item.name,slot:item.slot,amount:20+i*10,date:at()}]}))}),
 guildElectionList:()=>({serverTime:Date.now(),role,canOpen:role==='officer',activity:{leaderId:roster[0].userId,leaderName:roster[0].nickname,lastSeenAt:Date.now()-35*86400000,inactiveSince:Date.now()-35*86400000,eligible:role==='officer'},candidates:roster,history:[]}),
 auctionList:()=>({serverTime:Date.now(),guildId:g.id,role,balance:150,reserved:0,availableBalance:150,lots:[{id:'demo-lot',status:'open',item,minBid:10,intervalMinutes:10,endsAt:end,nextAllowedAt:0,access:{allowed:true,priority:false,multiplier:1.5},availableBalance:150,bids:[sampleBid],canCancel:manager,minNextBid:20.01},{id:'demo-finished-lot',status:'awaiting_settlement',item,minBid:10,intervalMinutes:10,endsAt:Date.now()-60000,nextAllowedAt:0,access:{allowed:false,priority:false,multiplier:1},availableBalance:150,bids:[],settlement:{userId:meId,nickname:me.nickname,amount:20,cost:20,multiplier:1,remaining:130,awardNumber:1,canConfirm:manager},canCancel:manager,minNextBid:20.01}],history:[{status:'completed',lotId:'demo-older-lot',itemId:item.id,userId:meId,itemName:'Демо-броня',nickname:me.nickname,awardNumber:1,confirmedAt:Date.now()-86400000,cost:12}]}),
 logout:()=>({}),guildElectionSeen:()=>({})
};
function notice(text){const n=document.getElementById('demoNotice');if(n)n.textContent=text}
// Synthetic read-only correction preview. The apply action remains blocked by demo transport.
function demoLootCorrectionList(x,kind){for(const record of kind==='auction'?x.lots:x.contests){const pending=kind==='auction'?record.status==='awaiting_settlement':record.status==='awaiting_delivery',history=kind==='auction'?record.status==='settled':record.status==='delivered';if(!pending&&!history)continue;const w=kind==='auction'?record.settlement||record.leader:record.winner;if(!w)continue;record.correction={canCorrect:manager,mode:history?'history':'pending',participants:[{userId:w.userId,nickname:w.nickname,excluded:false,bidCount:1,throwCount:1}],entries:[],winnerExcluded:false}}return x}
const demoAuctionBase=responses.auctionList,demoDiceBase=responses.diceList;responses.auctionList=p=>demoLootCorrectionList(demoAuctionBase(p),'auction');responses.diceList=p=>demoLootCorrectionList(demoDiceBase(p),'dice');
function demoLootCorrectionPreview(p,kind){const record=(kind==='auction'?responses.auctionList().lots:responses.diceList().contests).find(x=>x.id===p[kind==='auction'?'lotId':'contestId']),c=record?.correction;if(!manager||!c?.canCorrect||!c.participants.some(x=>x.userId===p.userId)||typeof p.reason!=='string'||p.reason.trim().length<2)return {ok:false,code:'FORBIDDEN'};const before=kind==='auction'?record.settlement||record.leader:record.winner;return {[kind==='auction'?'lotId':'contestId']:record.id,guildId:g.id,userId:p.userId,nickname:before.nickname,reason:p.reason.trim(),mode:c.mode,digest:'demo-read-only',beforeWinner:before,afterWinner:c.mode==='history'?before:null,afterStatus:c.mode==='history'?'delivered':'empty',nextRoundEligible:[],excludedBidCount:1,physicalDeliveryUnchanged:true}}
responses.auctionCorrectionPreview=p=>demoLootCorrectionPreview(p,'auction');responses.diceCorrectionPreview=p=>demoLootCorrectionPreview(p,'dice');
window.fetch=async (_url,options={})=>{
 let p={};try{p=JSON.parse(options.body||'{}')}catch{}
 // No fallback to native fetch. Allow only enumerated synthetic responses.
 await new Promise(resolve=>setTimeout(resolve,35));
 if(Object.hasOwn(responses,p.action)){return new Response(JSON.stringify({ok:true,...responses[p.action](p)}),{headers:{'Content-Type':'application/json'}})}
 notice('ДЕМО · Изменения отключены. Реальный аккаунт не затронут.');
 return new Response(JSON.stringify({ok:false,code:'PREVIEW_READONLY'}),{headers:{'Content-Type':'application/json'}});
};
document.addEventListener('DOMContentLoaded',()=>{
 notice('ДЕМО · '+labels[selected]+' · только просмотр, никаких реальных данных и действий.');
 // Avoid credential entry / file access / navigation, retain role controls and navigation.
 for(const e of document.querySelectorAll('input[type="password"],input[type="file"]'))e.disabled=true;
 document.addEventListener('click',e=>{const a=e.target.closest?.('a');if(a){e.preventDefault();notice('ДЕМО · Переход на действующий сайт отключён.')}},true);
 document.addEventListener('submit',e=>{e.preventDefault();e.stopImmediatePropagation();notice('ДЕМО · Действие показано; запись отключена.')},true);
 document.addEventListener('change',e=>{if(e.target.type==='file'){e.stopImmediatePropagation();e.target.value=''}},true);
});
})();
