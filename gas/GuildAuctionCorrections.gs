// Corrections are atomic, scoped to an undelivered completed lot.
function guildAuctionCorrectionSheet_(){return getSheet('GuildAuctionCorrections',['ID','GuildID','AuctionID','Actor','Winner','OldCost','NewCost','Reason','Date']);}
function guildAuctionWinnerCorrectionSheet_(){return getSheet('GuildAuctionWinnerCorrections',['ID','GuildID','AuctionID','Actor','OldWinner','NewWinner','OldBid','NewBid','OldCost','NewCost','Reason','Date']);}
function guildAuctionCorrectionState_(x){
  const filter=(sheet,name)=>guildLedgerRows_(sheet,name,x.r[1]).filter(r=>r[2]===x.r[0]);
  const prices=filter(guildAuctionCorrectionSheet_(),'GuildAuctionCorrections'),winners=filter(guildAuctionWinnerCorrectionSheet_(),'GuildAuctionWinnerCorrections');
  return {prices,winners,revision:JSON.stringify([prices.length,prices.length?prices[prices.length-1][0]:'',winners.length,winners.length?winners[winners.length-1][0]:''])};
}
function guildAuctionCorrectionGuard_(x,data){
  const r=x.r;if(r[6]!=='completed'||r[12]===true||r[12]==='true'||!r[9])throw new Error('Можно исправить только завершённый невыданный лот');
  const old=Number(r[10]);if(!validSettingNumber_(old,1,1000000000,true)||data.expectedCost!==old||data.expectedWinner!==r[9]||data.expectedRevision!==guildAuctionCorrectionState_(x).revision)throw new Error('Лот изменился. Обновите данные');
  if(typeof data.reason!=='string'||!data.reason.trim()||data.reason.length>500)throw new Error('Укажите причину (до 500 символов)');return old;
}
function handleCorrectGuildAuctionPrice(data){
  const x=guildAuctionFind_(data.auctionId,data.guildId),r=x.r,old=guildAuctionCorrectionGuard_(x,data),next=data.newCost;
  if(!validSettingNumber_(next,1,1000000000,true))throw new Error('Некорректная цена');
  if(next===old)return createResponse({success:true,unchanged:true,cost:old});
  const delta=old-next,id='GAC_'+Utilities.getUuid(),now=new Date().toISOString();
  const req=guildAuctionBalanceUpdates_(data.guildId,[{nick:String(r[9]),amount:delta,type:delta>0?'guild_auction_price_refund':'guild_auction_price_debit'}],r[0]);
  req.push(guildCellUpdate_(x.s,x.i,11,[next]),guildLedgerAppend_(guildAuctionCorrectionSheet_(),'GuildAuctionCorrections',[id,data.guildId,r[0],data.requester,r[9],old,next,data.reason.trim(),now]));
  if(guildRoster_(data.guildId).includes(String(r[9])))req.push(...guildAuctionNoticeRows_(x,[{nick:String(r[9]),type:'guild_auction_update',msg:`Исправлена стоимость лота ${r[2]}: ${old} → ${next} DKP.`}]));
  guildAtomicWrite_(req);return createResponse({success:true,cost:next,correctionId:id});
}
// Use the actual accepted historical bid, never a client-supplied price.
// Reject corrections with potentially dependent later purchases or active reservations.
function guildAuctionWinnerCandidates_(x){
  const r=x.r,closed=Date.parse(r[14]);if(r[6]!=='completed'||r[12]===true||r[12]==='true'||!r[9]||!Number.isFinite(closed))throw new Error('Лот недоступен для смены победителя');
  const dependent=guildAuctionRows_(r[1]).slice(1).some(a=>a[0]!==r[0]&&a[1]===r[1]&&guildAuctionSameItem_(a,r)&&((a[6]==='active'&&a[9])||(a[6]==='completed'&&(!Number.isFinite(Date.parse(a[14]))||Date.parse(a[14])>=closed))));
  if(dependent)throw new Error('Есть зависимые торги этого предмета; смена победителя заблокирована');
  const roster=new Set(guildRoster_(r[1])),latest=new Map();
  const bids=guildHistoryRead_('GuildAuctionBids',r[1]);
  for(const b of bids){if(b[0]!==r[0]||b[1]!==r[1]||!roster.has(b[2]))continue;const m=guildMembership_(b[2]),joined=m&&guildMemberDate_(m[3]),t=Date.parse(b[5]);if(!joined||m[0]!==r[1]||!Number.isFinite(t)||t<Date.parse(joined)||t>closed||!validSettingNumber_(b[3],1,1000000000,true)||!validSettingNumber_(b[4],1,1000000000,true))continue;const prev=latest.get(b[2]);if(!prev||b[3]>prev.bid)latest.set(b[2],{nickname:b[2],bid:b[3],cost:b[4]});}
  if(!latest.has(r[9]))throw new Error('Нельзя подтвердить членство и исходную ставку текущего победителя');
  return Array.from(latest.values()).filter(b=>b.nickname!==r[9]).sort((a,b)=>b.bid-a.bid);
}
function handleGetGuildAuctionWinnerCandidates(data){const x=guildAuctionFind_(data.auctionId,data.guildId);return createResponse({success:true,winner:x.r[9],cost:Number(x.r[10]),revision:guildAuctionCorrectionState_(x).revision,candidates:guildAuctionWinnerCandidates_(x)});}
function handleCorrectGuildAuctionWinner(data){
  const x=guildAuctionFind_(data.auctionId,data.guildId),r=x.r,old=guildAuctionCorrectionGuard_(x,data);
  const candidate=guildAuctionWinnerCandidates_(x).find(b=>b.nickname===data.newWinner);if(!candidate)throw new Error('Игрок не является допустимым участником прежних торгов');
  const id='GAW_'+Utilities.getUuid(),now=new Date().toISOString();
  const req=guildAuctionBalanceUpdates_(data.guildId,[{nick:String(r[9]),amount:old,type:'guild_auction_winner_refund'},{nick:candidate.nickname,amount:-candidate.cost,type:'guild_auction_winner_debit'}],r[0]);
  req.push(guildCellUpdate_(x.s,x.i,9,[candidate.bid,candidate.nickname,candidate.cost]),...guildLedgerAuctionBidder_(x,candidate.nickname),guildLedgerAppend_(guildAuctionWinnerCorrectionSheet_(),'GuildAuctionWinnerCorrections',[id,r[1],r[0],data.requester,r[9],candidate.nickname,r[8],candidate.bid,old,candidate.cost,data.reason.trim(),now]));
  req.push(...guildAuctionNoticeRows_(x,[{nick:r[9],type:'guild_auction_update',msg:`Победитель лота ${r[2]} изменён. Возвращено ${old} DKP.`},{nick:candidate.nickname,type:'guild_auction_won',msg:`Вы назначены победителем: ${r[2]}. Оплачено ${candidate.cost} DKP.`}]));
  guildAtomicWrite_(req);return createResponse({success:true,winner:candidate.nickname,cost:candidate.cost,correctionId:id});
}
function handleGetGuildAuctionCorrections(data){const x=guildAuctionFind_(data.auctionId,data.guildId),s=guildAuctionCorrectionState_(x);return createResponse({success:true,revision:s.revision,winner:x.r[9],cost:Number(x.r[10]),corrections:s.prices.map(r=>({id:r[0],actor:r[3],winner:r[4],oldCost:r[5],newCost:r[6],reason:r[7],date:r[8]})),winnerCorrections:s.winners.map(r=>({id:r[0],actor:r[3],oldWinner:r[4],newWinner:r[5],oldBid:r[6],newBid:r[7],oldCost:r[8],newCost:r[9],reason:r[10],date:r[11]}))});}
