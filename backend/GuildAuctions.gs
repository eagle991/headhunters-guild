// Independent guild auctions: bid hold, outbid refund, completion and cancellation.
// All mutation handlers are called only under the doPost script lock.
function guildAuctionSheet_(){return getSheet('GuildAuctions',['ID','GuildID','Item','Quantity','StartBid','EndAt','Status','Creator','Bid','Bidder','HeldDKP','Rules','Delivered','CreatedAt','ClosedAt']);}
function guildAuctionRows_(guildId){const rows=guildAuctionSheet_().getDataRange().getValues();guildHistoryCheckRows_('GuildAuctions',rows,r=>guildId===undefined?!!r[0]:r[1]===guildId);return guildId===undefined?rows:[rows[0],...rows.slice(1).filter(r=>r[1]===guildId)];}
function guildAuctionFind_(id,guildId){const s=guildAuctionSheet_();const rows=s.getDataRange().getValues();const matches=rows.map((r,i)=>({r,i})).slice(1).filter(x=>x.r[0]===id&&x.r[1]===guildId);if(matches.length!==1)throw new Error('Аукцион не найден');guildHistoryCheckRows_('GuildAuctions',rows,r=>r[0]===id&&r[1]===guildId);return {s,r:matches[0].r,i:matches[0].i+1};}
// New snapshots distinguish catalog variants without depending on a mutable sheet row number.
function guildAuctionCatalogIdentity_(c){
  return JSON.stringify(['catalog',String(c.name),String(c.section),String(c.tier||''),String(c.color||'Белый'),Number(c.enhancement)||0,c.isPrime===undefined?null:!!c.isPrime,c.isBoss===undefined?null:!!c.isBoss]);
}
function guildAuctionItemIdentity_(r){
  const lot=JSON.parse(r[11]||'{}').lot||{};
  if(lot.catalog)return {key:guildAuctionCatalogIdentity_(lot.catalog),catalog:lot.catalog,label:[r[2],lot.catalog.section,lot.catalog.tier,lot.catalog.color,'+'+(Number(lot.catalog.enhancement)||0),lot.catalog.isPrime?'Prime':'',lot.catalog.isBoss?'Boss':''].filter(Boolean).join(' · ')};
  if(lot.type==='skill'&&lot.targetSkill)return {key:JSON.stringify(['skill',lot.targetSkill]),label:r[2]+' · Навык',skill:lot.targetSkill};
  return {key:JSON.stringify(['name',String(r[2])]),label:String(r[2])};
}
function guildAuctionSameItem_(a,b){
  if(String(a[2])!==String(b[2]))return false;
  const x=guildAuctionItemIdentity_(a),y=guildAuctionItemIdentity_(b);
  // Legacy/manual name-only history cannot be resolved safely: preserve the old restriction.
  if(!x.catalog&&!x.skill||!y.catalog&&!y.skill)return true;
  if(x.skill||y.skill)return !!x.skill&&x.skill===y.skill;
  const c=x.catalog,d=y.catalog;
  return ['name','section','tier','color','enhancement'].every(k=>String(k==='enhancement'?Number(c[k])||0:k==='color'?c[k]||'Белый':c[k]||'')===String(k==='enhancement'?Number(d[k])||0:k==='color'?d[k]||'Белый':d[k]||''))&&['isPrime','isBoss'].every(k=>c[k]===undefined||d[k]===undefined||c[k]===d[k]);
}
function guildAuctionCost_(rows,r,nick,bid){
  const rules=JSON.parse(r[11]);const count=rows.slice(1).filter(x=>x[1]===r[1]&&guildAuctionSameItem_(x,r)&&x[6]==='completed'&&String(x[9]).toLowerCase()===nick.toLowerCase()).length;
  const coefficient=rules.enabled?calculateRepeatPurchaseCoef(count,rules.base,rules.max):1;
  const cost=Math.ceil(bid*coefficient);if(!Number.isSafeInteger(cost)||cost<1||cost>1000000000)throw new Error('Недопустимая стоимость');return {cost,coefficient,count};
}
function guildAuctionBalanceUpdates_(guildId,changes,auctionId){
  const sh=getSheet('GuildDKP',['Nickname','GuildID','Balance','History']);const rows=sh.getDataRange().getValues();guildCheckBoundBalances_(rows,guildId);const map=new Map();
  for(const c of changes){const key=c.nick.toLowerCase();if(!map.has(key))map.set(key,[]);map.get(key).push(c);}
  const requests=[];
  for(const [nick,list] of map){const found=rows.map((r,i)=>({r,i})).slice(1).filter(x=>x.r[1]===guildId&&String(x.r[0]).toLowerCase()===nick);if(found.length!==1)throw new Error('Неоднозначный баланс DKP');const {r,i}=found[0];let bal=Number(r[2]);const history=guildDkpHistoryRead_(r);if(!Number.isFinite(bal)||!Array.isArray(history))throw new Error('Поврежденный баланс');
    for(const c of list){bal+=c.amount;if(!Number.isFinite(bal)||c.amount<0&&bal<0)throw new Error('Недостаточно DKP');history.push({type:c.type,amount:c.amount,auctionId,date:new Date().toISOString()});}
    requests.push(...guildDkpHistoryRequests_(sh,i+1,r,bal,history,requests));
  }return requests;
}
function guildAppendRequest_(sheet,values){return {appendCells:{sheetId:sheet.getSheetId(),rows:[{values:values.map(v=>({userEnteredValue:typeof v==='number'?{numberValue:v}:{stringValue:String(v)}}))}],fields:'userEnteredValue'}};}
function handleListGuildAuctions(data){const rows=guildAuctionRows_(data.guildId);const m=guildMembership_(data.requester);const sub=guildAuctionSubscriptionMap_(data.guildId,data.requester);return createResponse({success:true,canManage:m[2]==='leader'||m[2]==='officer'&&guildOfficerPermissions_(m).includes('auctions'),auctions:rows.slice(1).filter(r=>r[1]===data.guildId).map(r=>({id:r[0],item:r[2],quantity:r[3],startBid:r[4],endAt:r[5],status:r[6],bid:r[8],bidder:r[9],cost:r[10],delivered:r[12]===true||r[12]==='true',closedAt:r[14],...guildAuctionPublicRules_(r),...sub(r[0])}))});}
// Keep the receipt independent of mutable catalog, current price and auction status.
function guildAuctionOperationActor_(data){
  const m=guildMembership_(data.requester);
  if(!m||m[0]!==data.guildId)throw new Error('Доступ только к своей гильдии');
  return m;
}
function handleCreateGuildAuction(data){
  const actor=guildAuctionOperationActor_(data);
  if(actor[2]!=='leader'&&(actor[2]!=='officer'||!guildOfficerPermissions_(actor).includes('auctions')))throw new Error('Нет права создавать лоты');
  if(typeof data.item!=='string'||!data.item.trim()||data.item.length>200||/^\s*=/.test(data.item)||!validSettingNumber_(data.quantity,1,1000000,true)||!validSettingNumber_(data.startBid,1,1000000000,true)||!validSettingNumber_(data.hours,1,168,true))return createResponse({success:false,message:'Некорректный лот'});
  const fields=['item','quantity','startBid','hours','auctionType','allowedPlayers','minAttendance','targetSkill','itemId','expectedItemIdentity','craftItems','expectedCraftIdentities'];
  const intent=fields.map(k=>data[k]===undefined?[k]:[k,data[k]]);
  // Use the existing SHA-256 helper; the receipt contains no roster or catalog payload.
  const op=guildFinancialOperation_(data,'createGuildAuction',actor,actor,data.startBid,'lot:'+guildLegacyImportDigest_(intent));
  const id='GA_'+op.id;
  if(op.replayed)return createResponse({success:true,id,operationId:op.id,replayed:true});
  const cfg=getGuildSettingsData(data.guildId);if(!cfg.guild_auction_enabled)return createResponse({success:false,message:'Аукционы отключены'});
  const lot=guildAuctionLotRules_(data,cfg);
  const now=new Date();const rules={enabled:cfg.repeat_purchase_enabled,base:cfg.repeat_purchase_base,max:cfg.repeat_purchase_max,ratingPolicy:guildRatingPolicy_(cfg),priority:guildAuctionPrioritySnapshot_(data.guildId,cfg,now.getTime()),lot};
  if(JSON.stringify(rules).length>45000)throw new Error('Слишком большой набор правил');
  const sheet=guildAuctionSheet_();
  if(sheet.getDataRange().getValues().slice(1).some(r=>r[0]===id))throw new Error('Лот с таким идентификатором уже существует без квитанции операции');
  guildAtomicWrite_([guildAppendRequest_(sheet,guildHistoryRecord_(sheet,'GuildAuctions',[id,data.guildId,lot.name,data.quantity,data.startBid,new Date(now.getTime()+data.hours*3600000).toISOString(),'active',data.requester,0,'',0,JSON.stringify(rules),false,now.toISOString(),''])),op.request]);
  return createResponse({success:true,id,operationId:op.id,replayed:false});
}
function guildAuctionQuote_(data){const x=guildAuctionFind_(data.auctionId,data.guildId);if(x.r[6]!=='active'||Date.now()>=new Date(x.r[5]).getTime())throw new Error('Торги завершены');if(!guildRoster_(data.guildId).includes(data.requester))throw new Error('Нет права на ставку');const current=Number(x.r[8]);if(!validSettingNumber_(data.bid,current||Number(x.r[4]),1000000000,true)||current&&data.bid===current&&!guildAuctionEqualBidAllowed_(x.r,data.requester))throw new Error('Ставка слишком мала или недостаточный приоритет при равной ставке');const rows=guildAuctionRows_(data.guildId);guildAuctionCheckLot_(x.r,data.requester,rows,Date.now());return {x,quote:guildAuctionCost_(rows,x.r,data.requester,data.bid)};}
function handleQuoteGuildAuction(data){return createResponse({success:true,...guildAuctionQuote_(data).quote});}
function handleBidGuildAuction(data){
  const actor=guildAuctionOperationActor_(data);
  if(typeof data.auctionId!=='string'||!data.auctionId||data.auctionId.length>200||!validSettingNumber_(data.bid,1,1000000000,true)||!validSettingNumber_(data.expectedCost,1,1000000000,true))throw new Error('Некорректная ставка');
  const op=guildFinancialOperation_(data,'bidGuildAuction',actor,actor,data.bid,JSON.stringify([data.auctionId,data.expectedCost]));
  // A committed bid is acknowledged even after it was outbid or the lot closed.
  if(op.replayed)return createResponse({success:true,cost:data.expectedCost,operationId:op.id,replayed:true});
  const {x,quote}=guildAuctionQuote_(data);if(data.expectedCost!==quote.cost)return createResponse({success:false,message:'Цена изменилась. Проверьте новую стоимость'});
  const changes=[];if(x.r[9]){if(!validSettingNumber_(Number(x.r[10]),1,1000000000,true))throw new Error('Некорректный резерв');changes.push({nick:String(x.r[9]),amount:Number(x.r[10]),type:'guild_auction_refund'});}changes.push({nick:data.requester,amount:-quote.cost,type:'guild_auction_hold'});
  const req=guildAuctionBalanceUpdates_(data.guildId,changes,data.auctionId);req.push(guildCellUpdate_(x.s,x.i,9,[data.bid,data.requester,quote.cost]),...guildLedgerAuctionBidder_(x,data.requester));
  const rules=JSON.parse(x.r[11]);const lot=rules.lot;let extended=false;if(lot&&lot.autoExtend&&lot.extensions<5&&Date.parse(x.r[5])-Date.now()<=120000){extended=true;lot.extensions++;req.push(guildCellUpdate_(x.s,x.i,6,[new Date(Date.parse(x.r[5])+180000).toISOString()]),guildCellUpdate_(x.s,x.i,12,[JSON.stringify(rules)]));}
  const bidSheet=getSheet('GuildAuctionBids',guildHistorySpec_('GuildAuctionBids').headers);req.push(guildAppendRequest_(bidSheet,guildHistoryRecord_(bidSheet,'GuildAuctionBids',[data.auctionId,data.guildId,data.requester,data.bid,quote.cost,new Date().toISOString()])));req.push(...guildAuctionNotificationRequests_(x,'bid',data.requester,data.bid,extended),op.request);guildAtomicWrite_(req);return createResponse({success:true,cost:quote.cost,operationId:op.id,replayed:false});
}
function closeGuildAuction_(x,cancel){
  if(x.r[6]!=='active')return false;if(!cancel&&Date.now()<new Date(x.r[5]).getTime())throw new Error('Срок торгов не истек');
  const req=[];const status=cancel?'cancelled':x.r[9]?'completed':'no_bids';if(cancel&&x.r[9]){if(!validSettingNumber_(Number(x.r[10]),1,1000000000,true))throw new Error('Некорректный резерв');req.push(...guildAuctionBalanceUpdates_(x.r[1],[{nick:String(x.r[9]),amount:Number(x.r[10]),type:'guild_auction_refund'}],x.r[0]));}
  req.push(guildCellUpdate_(x.s,x.i,7,[status]),guildCellUpdate_(x.s,x.i,15,[new Date().toISOString()]));req.push(...guildAuctionNotificationRequests_(x,cancel?'cancel':'close'));guildAtomicWrite_(req);return true;
}
function handleCloseGuildAuction(data){return createResponse({success:closeGuildAuction_(guildAuctionFind_(data.auctionId,data.guildId),false),message:'Аукцион обработан'});}
function handleCancelGuildAuction(data){return createResponse({success:closeGuildAuction_(guildAuctionFind_(data.auctionId,data.guildId),true),message:'Аукцион обработан'});}
function handleDeliverGuildAuction(data){const x=guildAuctionFind_(data.auctionId,data.guildId);if(x.r[6]!=='completed')return createResponse({success:false,message:'Нет победителя'});x.s.getRange(x.i,13).setValue(true);return createResponse({success:true});}
function autoCloseGuildAuctions(){const lock=LockService.getScriptLock();if(!lock.tryLock(10000))return 0;requestSpreadsheet_=null;try{if(guildMigrationPaused_()||!guildRuntimeActivated_())return 0;const rows=guildAuctionRows_();let n=0;for(const r of rows.slice(1))if(r[6]==='active'&&Date.now()>=new Date(r[5]).getTime()){if(closeGuildAuction_(guildAuctionFind_(r[0],r[1]),false))n++;}return n;}finally{requestSpreadsheet_=null;lock.releaseLock();}}
function guildAuctionHasHold_(guildId,nick){return guildAuctionRows_(guildId).slice(1).some(r=>r[1]===guildId&&r[6]==='active'&&(!nick||String(r[9]).toLowerCase()===String(nick).toLowerCase()));}
// Dossier is read-only. All dates use UTC, as in guild analytics.
function guildDossierPeriod_(data){
  const from=data.startDate===undefined||data.startDate===''?null:data.startDate;
  const to=data.endDate===undefined||data.endDate===''?null:data.endDate;
  if(from!==null&&!guildAnalyticsDate_(from)||to!==null&&!guildAnalyticsDate_(to)||from&&to&&from>to)throw new Error('Некорректный период досье');
  return {from,to};
}
function guildDossierWithin_(date,period){const iso=guildMemberDate_(date);return iso?(!period.from||iso.slice(0,10)>=period.from)&&(!period.to||iso.slice(0,10)<=period.to):!period.from&&!period.to;}
function guildDossierPlayer_(id,nick,period,scope,source){
  const eq=n=>String(n).toLowerCase()===nick.toLowerCase(),within=d=>guildDossierWithin_(d,period);
  const membership=guildMembership_(nick),joined=membership&&guildMemberDate_(membership[3]);
  const own=source.balances.filter(r=>eq(r[0]));if(own.length!==1||own[0][2]===''||!Number.isFinite(Number(own[0][2])))throw new Error('Неоднозначный баланс');
  const rawHistory=guildDkpHistoryRead_(own[0]);if(!Array.isArray(rawHistory))throw new Error('Повреждена история DKP');
  const history=rawHistory.filter(h=>h&&within(h.date)).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  const wins=source.auctions.filter(r=>r[6]==='completed'&&eq(r[9])&&within(r[14])).map(r=>{const identity=guildAuctionItemIdentity_(r);return {id:r[0],item:r[2],itemKey:identity.key,itemLabel:identity.label,quantity:Number(r[3]),cost:Number(r[10]),date:r[14],delivered:r[12]===true||r[12]==='true'};}).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  const bids=source.bids.filter(r=>eq(r[2])&&within(r[5])).map(r=>{const lot=source.lots.get(r[0]);return {auctionId:r[0],item:lot?guildAuctionItemIdentity_(lot).label:'Лот не найден',status:lot?lot[6]:'unknown',result:!lot?'unknown':lot[6]==='completed'?(eq(lot[9])?'won':'lost'):lot[6],bid:r[3],cost:r[4],date:r[5]};}).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  const queueLoot=source.queue.filter(r=>r[10]==='given'&&eq(r[9])&&within(r[13])).map(r=>({...guildQueueView_(r),type:'queue',quantity:1,amount:0,date:r[13]})).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  const attendance=source.attendance.filter(r=>eq(r.nickname)&&r.joinedAt&&r.approvedAt>=r.joinedAt&&(scope==='all'||joined&&r.joinedAt===joined)).map(r=>({submissionId:r.submissionId,eventId:r.eventId,event:r.eventName,date:r.approvedAt,status:r.status,joinedAt:r.joinedAt,currentMembership:r.joinedAt===joined,dkpEarned:r.dkpEarned})).sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  const counts=guildAnalyticsCounts_(attendance);const loot=Object.create(null);
  for(const w of wins){if(!validSettingNumber_(w.quantity,1,1000000,true)||!validSettingNumber_(w.cost,0,1000000000,false))throw new Error('Повреждена история лута');const x=loot[w.itemKey]||{item:w.item,itemLabel:w.itemLabel,wins:0,quantity:0,cost:0,deliveredQuantity:0};x.wins++;x.quantity+=w.quantity;x.cost+=w.cost;if(w.delivered)x.deliveredQuantity+=w.quantity;loot[w.itemKey]=x;}
  // Win/loss outcomes are counted by close date; individual bid history by bid date.
  const allBidIds=new Set(source.bids.filter(r=>eq(r[2])).map(r=>r[0]));
  const losses=source.auctions.filter(r=>r[6]==='completed'&&!eq(r[9])&&within(r[14])&&allBidIds.has(r[0])).length;
  const summary={wins:wins.length,losses,items:wins.reduce((n,w)=>n+w.quantity,0),deliveredItems:wins.reduce((n,w)=>n+(w.delivered?w.quantity:0),0),queueItems:queueLoot.length,spent:wins.reduce((n,w)=>n+w.cost,0),bidCount:bids.length,...counts,attendanceRate:counts.total?counts.attendanceRate:null};
  const held=source.auctions.filter(r=>r[6]==='active'&&eq(r[9])).map(r=>Number(r[10]));if(held.some(n=>!validSettingNumber_(n,1,1000000000,true)))throw new Error('Поврежден резерв DKP');
  const balance=Number(own[0][2]),reserved=held.reduce((a,b)=>a+b,0);
  return {nick,joinedAt:joined,balance,reserved,totalBalance:balance+reserved,wins,bids,history,loot,attendance,queueLoot,summary};
}
function handleGuildPlayerDossier(data){
  const id=data.guildId,roster=guildRoster_(id),canonical=n=>typeof n==='string'?roster.find(r=>r.toLowerCase()===n.toLowerCase()):null;
  const nick=canonical(data.targetPlayer===undefined?data.requester:data.targetPlayer),compare=data.comparePlayer===undefined||data.comparePlayer===''?null:canonical(data.comparePlayer);
  if(!nick||data.comparePlayer!==undefined&&data.comparePlayer!==''&&!compare||compare===nick)return createResponse({success:false,message:'Выберите разных игроков из актуального состава'});
  const period=guildDossierPeriod_(data),scope=data.attendanceScope===undefined?'current':data.attendanceScope;
  if(!['current','all'].includes(scope))throw new Error('Некорректный период членства');
  const auctions=guildAuctionRows_(id).slice(1).filter(r=>r[1]===id),lots=new Map();for(const r of auctions){if(lots.has(r[0]))throw new Error('Дублирование лота');lots.set(r[0],r);}
  const source={auctions,lots,bids:guildHistoryRead_('GuildAuctionBids',id),balances:getSheet('GuildDKP').getDataRange().getValues().slice(1).filter(r=>r[1]===id),queue:guildQueueRows_(id),attendance:guildAnalyticsRecords_(id,period.from,period.to)};
  const primary=guildDossierPlayer_(id,nick,period,scope,source);
  let comparison=null;if(compare){const other=guildDossierPlayer_(id,compare,period,scope,source);comparison={nick:other.nick,joinedAt:other.joinedAt,balance:other.balance,reserved:other.reserved,totalBalance:other.totalBalance,summary:other.summary};}
  return createResponse({success:true,...primary,period,attendanceScope:scope,comparison});
}

// Snapshot catalog identity and optional restrictions. Old lots retain their original rules.
function guildAuctionCatalogItem_(rows,id){
  if(!Number.isSafeInteger(id)||id<1||!rows[id]||!String(rows[id][0]||'').trim())throw new Error('Предмет не найден в каталоге');
  const r=rows[id];const name=String(r[0]).trim(),section=String(r[1]||'');
  if(name.length>200||/^\s*=/.test(name))throw new Error('Некорректное название');
  const flag=v=>v===true||v==='true'||v==='Да';
  return {id,...(permanentUuidValid_(r[8])?{uuid:r[8]}:{}),name,section,tier:String(r[5]||''),color:String(r[6]||'Белый'),enhancement:Number(r[3])||0,isPrime:flag(r[2]),isBoss:flag(r[4])};
}
function guildAuctionLotRules_(data,cfg){
  const type=data.auctionType===undefined?'standard':data.auctionType;
  if(!['standard','equipment','craft','skill'].includes(type))throw new Error('Неизвестный тип лота');
  const lot={type,name:data.item.trim(),allowed:[],minAttendance:0,attendanceDays:cfg.guild_rating_days,repeatBanDays:cfg.guild_auction_repeat_ban_days,allowRepeatSkill:cfg.guild_auction_allow_repeat_skill,autoExtend:cfg.guild_auction_auto_extend,notifications:cfg.guild_auction_notifications_enabled,extensions:0};
  if(data.allowedPlayers!==undefined){
    const list=data.allowedPlayers;if(!Array.isArray(list)||list.some(n=>typeof n!=='string')||new Set(list).size!==list.length)throw new Error('Некорректный список участников');
    if(list.length){const roster=guildRoster_(data.guildId);if(list.some(n=>!roster.includes(n)))throw new Error('Участник вне гильдии');lot.allowed=list.slice();}
  }
  if(data.minAttendance!==undefined){if(!validSettingNumber_(data.minAttendance,0,100,false))throw new Error('Некорректная посещаемость');lot.minAttendance=data.minAttendance;}
  if(type==='skill'){
    const skills=getSheet('Skills',['Название','Создан админом','Редкость','Цвет']).getDataRange().getValues().slice(1).filter(r=>r[0]===data.targetSkill);
    if(skills.length!==1||typeof data.targetSkill!=='string'||!data.targetSkill.trim()||data.targetSkill.length>200||/^\s*=/.test(data.targetSkill))throw new Error('Навык не найден');
    lot.name=data.targetSkill;lot.targetSkill=data.targetSkill;
  }else if(data.itemId!==undefined||type!=='standard'){
    const rows=getSheet('Items',['Название','Раздел','Прайм','Заточка','Босс','Тир','Цвет','Создан админом']).getDataRange().getValues();
    lot.catalog=guildAuctionCatalogItem_(rows,data.itemId);if(data.expectedItemIdentity!==undefined&&data.expectedItemIdentity!==guildAuctionCatalogIdentity_(lot.catalog))throw new Error('Каталог изменился; выберите предмет снова');if(data.item.trim()!==lot.catalog.name)throw new Error('Каталог изменился; выберите предмет снова');lot.name=lot.catalog.name;
    if(type==='equipment'&&(lot.catalog.section==='Материал'||!guildAuctionTier_(lot.catalog.tier)))throw new Error('Для экипировки нужен предмет с тиром');
    if(type==='craft'){
      if(lot.catalog.section!=='Материал'||!Array.isArray(data.craftItems)||!data.craftItems.length||data.craftItems.length>50||new Set(data.craftItems).size!==data.craftItems.length)throw new Error('Выберите ресурс и предметы крафта');
      lot.craftItems=data.craftItems.map(id=>guildAuctionCatalogItem_(rows,id));if(data.expectedCraftIdentities!==undefined&&JSON.stringify(data.expectedCraftIdentities)!==JSON.stringify(lot.craftItems.map(guildAuctionCatalogIdentity_)))throw new Error('Каталог крафта изменился');if(lot.craftItems.some(i=>i.section==='Материал'))throw new Error('Цель крафта должна быть экипировкой');
    }
  }
  return lot;
}
function guildAuctionTier_(v){const m=String(v).trim().match(/^(?:т|t)?\s*(\d+)$/i);return m?Number(m[1]):0;}
function guildAuctionPublicRules_(r){const rules=JSON.parse(r[11]),lot=rules.lot,priorityMode=rules.priority?.mode||'bid_only';return lot?{priorityMode,auctionType:lot.type,catalog:lot.catalog||null,targetSkill:lot.targetSkill||'',minAttendance:lot.minAttendance,restricted:lot.allowed.length>0,notificationsEnabled:lot.notifications!==false,extensions:lot.extensions,repeatBanDays:lot.repeatBanDays}:{auctionType:'standard',priorityMode};}
function guildAuctionEquipment_(nick){
  const records=getSheet('PlayerItems',['Никнейм','Выборы','Статус','Дата']).getDataRange().getValues().slice(1).filter(r=>String(r[0]).toLowerCase()===nick.toLowerCase());
  if(records.length!==1||records[0][2]!=='approved')throw new Error('Требуется подтвержденная экипировка');
  const selected=JSON.parse(records[0][1]);if(!selected||typeof selected!=='object'||Array.isArray(selected))throw new Error('Поврежденная экипировка');
  const rows=getSheet('Items').getDataRange().getValues();return Object.entries(selected).filter(([,v])=>v!==null&&v!==undefined&&v!=='').map(([section,v])=>{const i=guildAuctionCatalogItem_(rows,catalogReferenceRow_(rows,v,section));if(i.section!==section)throw new Error('Устаревшая запись экипировки');return i;});
}
function guildAuctionCheckLot_(r,nick,rows,now){
  const lot=JSON.parse(r[11]).lot;if(!lot)return;
  if(lot.allowed.length&&!lot.allowed.includes(nick))throw new Error('Вы не включены в список участников лота');
  if(lot.repeatBanDays>0&&rows.slice(1).some(x=>x[1]===r[1]&&guildAuctionSameItem_(x,r)&&x[6]==='completed'&&String(x[9]).toLowerCase()===nick.toLowerCase()&&Date.parse(x[14])>=now-lot.repeatBanDays*86400000))throw new Error('Повторная покупка временно запрещена');
  if(lot.minAttendance>0){
    const member=guildMembership_(nick),joined=member&&guildMemberDate_(member[3]);
    if(!joined)throw new Error('Неизвестная дата вступления');
    const events=guildAttendanceRows_(r[1]).filter(x=>String(x[6]).toLowerCase()===nick.toLowerCase()&&guildMemberDate_(x[7])===joined&&Date.parse(x[4])>=Math.max(Date.parse(joined),now-lot.attendanceDays*86400000)&&Date.parse(x[4])<=now);
    const a=events.filter(x=>x[8]==='attended').length,m=events.filter(x=>x[8]==='missed').length;
    if(!a&&!m||new Set(events.map(x=>x[1])).size!==events.length||events.some(x=>!['attended','missed','excused'].includes(x[8]))||a*100/(a+m)<lot.minAttendance)throw new Error('Недостаточная подтвержденная посещаемость');
  }
  if(lot.type==='equipment'||lot.type==='craft'){
    const equipment=guildAuctionEquipment_(nick);
    if(lot.type==='equipment'&&equipment.some(i=>i.section===lot.catalog.section&&guildAuctionTier_(i.tier)>=guildAuctionTier_(lot.catalog.tier)))throw new Error('Уже есть экипировка такого или более высокого тира');
    if(lot.type==='craft'&&equipment.some(i=>lot.craftItems.some(c=>c.name===i.name&&c.section===i.section&&c.tier===i.tier)))throw new Error('Уже есть целевой предмет крафта');
  }
  if(lot.type==='skill'&&!lot.allowRepeatSkill&&(checkIfPlayerHasSkill(nick,lot.targetSkill)||rows.slice(1).some(x=>x[1]===r[1]&&x[6]==='completed'&&String(x[9]).toLowerCase()===nick.toLowerCase()&&JSON.parse(x[11]).lot?.targetSkill===lot.targetSkill)))throw new Error('Повторная покупка навыка запрещена');
}
