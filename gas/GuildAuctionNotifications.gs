// Subscription identity is scoped to guild, lot and membership epoch.
function guildAuctionSubscriptions_(){return getSheet('GuildAuctionSubscriptions',['GuildID','AuctionID','Nickname','JoinedAt','Active','UpdatedAt']);}
function guildAuctionSubscriptionRows_(x,allLots){
  const roster=new Set(guildRoster_(x.r[1]).map(n=>n.toLowerCase()));const active=new Map();for(const m of getSheet('GuildMembers').getDataRange().getValues().slice(1)){const key=String(m[1]).toLowerCase(),joined=guildMemberDate_(m[3]);if(m[0]===x.r[1]&&roster.has(key)&&joined)active.set(key,joined);}
  const all=guildAuctionSubscriptions_().getDataRange().getValues();guildHistoryCheckRows_('GuildAuctionSubscriptions',all,r=>r[0]===x.r[1]);const rows=all.slice(1);
  return rows.map((r,i)=>({r,i:i+2})).filter(o=>o.r[0]===x.r[1]&&(allLots||o.r[1]===x.r[0])&&active.get(String(o.r[2]).toLowerCase())===guildMemberDate_(o.r[3])&&active.has(String(o.r[2]).toLowerCase()));
}
function guildAuctionSubscriptionStatus_(x,nick){
  const rows=guildAuctionSubscriptionRows_(x).filter(o=>o.r[4]===true||o.r[4]==='true');const names=new Set(rows.map(o=>String(o.r[2]).toLowerCase()));
  return {subscribed:names.has(String(nick).toLowerCase()),subscribersCount:names.size};
}
function handleGetGuildAuctionSubscription(data){const x=guildAuctionFind_(data.auctionId,data.guildId);return createResponse({success:true,...guildAuctionSubscriptionStatus_(x,data.requester)});}
function handleSetGuildAuctionSubscription(data){
  if(typeof data.subscribed!=='boolean')throw new Error('Некорректная подписка');
  const x=guildAuctionFind_(data.auctionId,data.guildId);if(x.r[6]!=='active'||Date.now()>=Date.parse(x.r[5]))throw new Error('Торги завершены');
  if(data.subscribed&&JSON.parse(x.r[11]).lot?.notifications===false)throw new Error('Подписки отключены для этого лота');
  const m=guildMembership_(data.requester);const joined=m&&guildMemberDate_(m[3]);if(!joined||m[0]!==data.guildId||!guildRoster_(data.guildId).includes(data.requester))throw new Error('Нет активного членства');
  const sh=guildAuctionSubscriptions_(),rows=guildAuctionSubscriptionRows_(x).filter(o=>String(o.r[2]).toLowerCase()===data.requester.toLowerCase());if(rows.length>1)throw new Error('Дублирующая подписка');
  const prev=rows[0],now=new Date().toISOString(),before=guildAuctionSubscriptionStatus_(x,data.requester);if(!prev&&data.subscribed)guildAtomicWrite_([guildAppendRequest_(sh,guildHistoryRecord_(sh,'GuildAuctionSubscriptions',[data.guildId,data.auctionId,data.requester,joined,'true',now]))]);else if(prev&&(prev.r[4]===true||prev.r[4]==='true')!==data.subscribed)guildAtomicWrite_([guildCellUpdate_(sh,prev.i,5,[String(data.subscribed),now])]);
  return createResponse({success:true,subscribed:data.subscribed,subscribersCount:before.subscribersCount+(data.subscribed?1:0)-(before.subscribed?1:0)});
}
// Notifications are appended in the same batch as the financial state transition.
// Subscriber notifications are opt-in; personal financial notifications are sent to active members only.
function guildAuctionNotificationRequests_(x,event,actor,bid,extended){
  const roster=new Map(guildRoster_(x.r[1]).map(n=>[n.toLowerCase(),n]));const targets=new Map();const item=String(x.r[2]);
  const add=(nick,type,msg)=>{const key=String(nick||'').toLowerCase();if(roster.has(key))targets.set(key,{nick:roster.get(key),type,msg});};
  const lot=JSON.parse(x.r[11]).lot;const subscribed=!lot||lot.notifications!==false;
  if(subscribed){for(const o of guildAuctionSubscriptionRows_(x))if((o.r[4]===true||o.r[4]==='true')&&String(o.r[2]).toLowerCase()!==String(actor||'').toLowerCase())add(o.r[2],'guild_auction_update',event==='bid'?`Новая ставка: ${item} — ${bid} DKP${extended?' (торги продлены)':''}`:event==='cancel'?`Торги отменены: ${item}`:`Торги завершены: ${item}`);}
  if(event==='bid'&&x.r[9]&&String(x.r[9]).toLowerCase()!==String(actor).toLowerCase())add(x.r[9],'guild_auction_outbid',`Ваша ставка перебита: ${item}. Резерв возвращён.`);
  if(event==='close'&&x.r[9])add(x.r[9],'guild_auction_won',`Вы выиграли: ${item}. Оплачено ${x.r[10]} DKP.`);
  if(event==='cancel'&&x.r[9])add(x.r[9],'guild_auction_update',`Торги отменены: ${item}. Резерв возвращён.`);
  return guildAuctionNoticeRows_(x,Array.from(targets.values()));
}
function guildAuctionNoticeRows_(x,targets){if(!targets.length)return [];const s=getSheet('Notifications',['ID','Recipient','Type','Message','RelatedId','IsRead','DateCreated']);return targets.map(t=>guildAppendRequest_(s,['GAN_'+Utilities.getUuid(),t.nick,t.type,t.msg,x.r[0],'false',new Date().toISOString()]));}

function guildAuctionSubscriptionMap_(guildId,nick){const map=new Map();for(const o of guildAuctionSubscriptionRows_({r:['',guildId]},true)){if(o.r[4]!==true&&o.r[4]!=='true')continue;const id=o.r[1];if(!map.has(id))map.set(id,new Set());map.get(id).add(String(o.r[2]).toLowerCase());}return id=>{const names=map.get(id)||new Set();return {subscribed:names.has(String(nick).toLowerCase()),subscribersCount:names.size};};}

// A reminder is sent at most once per guild/lot/deadline, including after an extension.
// Must run under the same script lock as bids and closing.
function guildAuctionSendReminder_(x,now){
  const r=x.r,end=Date.parse(r[5]);if(r[6]!=='active'||!Number.isFinite(end)||end<=now||end-now>10*60000)return false;
  if(JSON.parse(r[11]).lot?.notifications===false)return false;
  const deadline=new Date(end).toISOString(),log=getSheet('GuildAuctionReminders',['GuildID','AuctionID','Deadline','SentAt','Recipients']);
  if(log.getDataRange().getValues().slice(1).some(a=>a[0]===r[1]&&a[1]===r[0]&&guildMemberDate_(a[2])===deadline))return false;
  const targets=new Map();for(const o of guildAuctionSubscriptionRows_(x)){if(o.r[4]===true||o.r[4]==='true'){const nick=String(o.r[2]);targets.set(nick.toLowerCase(),{nick,type:'guild_auction_update',msg:`Торги скоро завершатся: ${r[2]}. До окончания не более 10 минут.`});}}
  if(!targets.size)return false;
  const requests=guildAuctionNoticeRows_(x,Array.from(targets.values()));requests.push(guildAppendRequest_(log,[r[1],r[0],deadline,new Date(now).toISOString(),targets.size]));guildAtomicWrite_(requests);return true;
}
function sendGuildAuctionReminders(){
  const lock=LockService.getScriptLock();if(!lock.tryLock(10000))return 0;requestSpreadsheet_=null;
  try{if(guildMigrationPaused_()||!guildRuntimeActivated_())return 0;const now=Date.now();let sent=0;for(const r of guildAuctionRows_().slice(1)){if(r[6]==='active'&&Date.parse(r[5])>now&&Date.parse(r[5])-now<=10*60000){if(guildAuctionSendReminder_(guildAuctionFind_(r[0],r[1]),now))sent++;}}return sent;}finally{requestSpreadsheet_=null;lock.releaseLock();}
}
