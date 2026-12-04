// Live ratings are advisory; optional equal-bid priority uses a separate frozen snapshot.
function guildRatingPolicy_(cfg){return {enabled:cfg.guild_rating_enabled,days:cfg.guild_rating_days,armorSections:cfg.guild_rating_armor_sections.slice()};}
function guildRatingValidPolicy_(p){return !!p&&typeof p.enabled==='boolean'&&validSettingNumber_(p.days,1,365,true)&&validGuildSetting_('guild_rating_armor_sections',p.armorSections);}
function guildRatingEquipment_(records,items,armor){
  const empty={enhancement:null,armorTier:null,equipmentSlots:0,armorSlots:0,armorExpected:armor.length,equipmentStatus:'missing'};
  if(records.length!==1||records[0][2]!=='approved')return empty;
  let raw;try{raw=JSON.parse(records[0][1]);}catch(e){return {...empty,equipmentStatus:'invalid'};}
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return {...empty,equipmentStatus:'invalid'};
  let enh=0,tier=0,count=0,armorCount=0,invalid=0,armorInvalid=0;
  for(const [section,entry] of Object.entries(raw)){
    if(entry===null||entry===undefined||entry===''||section.toLowerCase()==='материал')continue;
    const isArmor=armor.includes(section);const id=catalogReferenceRow_(items,entry,section);const item=Number.isInteger(id)&&id>0?items[id]:null;
    if(!item||String(item[1])!==section){invalid++;if(isArmor)armorInvalid++;continue;}
    const e=Number(typeof entry==='object'&&entry.enh!==undefined?entry.enh:item[3]||0);
    if(!validSettingNumber_(e,0,15,true)){invalid++;}else{enh+=e;count++;}
    if(isArmor){const match=String(item[5]).trim().match(/^(?:т|t)?\s*(\d+)$/i);const t=match?Number(match[1]):NaN;if(!validSettingNumber_(t,0,100,true)){armorInvalid++;}else{tier+=t;armorCount++;}}
  }
  return {enhancement:count&&!invalid?enh:null,armorTier:armorCount&&!armorInvalid?tier:null,equipmentSlots:count,armorSlots:armorCount,armorExpected:armor.length,equipmentStatus:invalid||armorInvalid?'invalid':count?'approved':'empty'};
}
function guildRatingRanks_(rows,key,rank){
  const sorted=rows.filter(r=>typeof r[key]==='number'&&Number.isFinite(r[key])).sort((a,b)=>b[key]-a[key]||a.nickname.localeCompare(b.nickname));
  sorted.forEach((r,i)=>{r[rank]=i&&r[key]===sorted[i-1][key]?sorted[i-1][rank]:i+1;});
}
function guildRatingRows_(id,policy,now){
  if(!guildRatingValidPolicy_(policy))throw new Error('Некорректные правила рейтинга');
  if(!policy.enabled)return [];
  const roster=guildRoster_(id),members=getSheet('GuildMembers').getDataRange().getValues().slice(1),attendance=guildAttendanceRows_(id),equipment=getSheet('PlayerItems',['Никнейм','Выборы','Статус','Дата']).getDataRange().getValues().slice(1),items=getSheet('Items',['Название','Раздел','Прайм','Заточка','Босс','Тир','Цвет','Создан админом']).getDataRange().getValues(),players=getSheet('PlayerData',['Никнейм','БМ','Уровень','Атака','Защита','Меткость','Уклонение','Закрытые коллекции','Профессия','Статус','Дата обновления']).getDataRange().getValues().slice(1),balances=getSheet('GuildDKP',['Nickname','GuildID','Balance','History']).getDataRange().getValues().slice(1),auctions=guildAuctionRows_(id).slice(1).filter(r=>r[1]===id&&r[6]==='active');
  const cutoff=now-policy.days*86400000;const legacyCutoff=now-30*86400000;
  const rows=roster.map(nick=>{
    const eq=n=>String(n).toLowerCase()===nick.toLowerCase();const member=members.find(r=>r[0]===id&&eq(r[1]));const joined=member&&guildMemberDate_(member[3]);
    const own=joined?attendance.filter(r=>eq(r[6])&&guildMemberDate_(r[7])===joined):[];
    function attendanceSince(start){const events=own.filter(r=>{const t=Date.parse(r[4]);return t>=Math.max(start,Date.parse(joined))&&t<=now;});const valid=events.every(r=>['attended','missed','excused'].includes(r[8]))&&new Set(events.map(r=>r[1])).size===events.length;const attended=events.filter(r=>r[8]==='attended').length,missed=events.filter(r=>r[8]==='missed').length,excused=events.filter(r=>r[8]==='excused').length;return {attended,missed,excused,rate:valid&&attended+missed>0?Math.round(attended*100/(attended+missed)):null,valid};}
    const a=attendanceSince(cutoff),legacy=attendanceSince(legacyCutoff);const eqp=guildRatingEquipment_(equipment.filter(r=>eq(r[0])),items,policy.armorSections);
    const p=players.filter(r=>eq(r[0]));const bm=p.length===1&&p[0][9]==='approved'&&p[0][1]!==''&&Number.isFinite(Number(p[0][1]))?Math.max(0,Number(p[0][1])):null;
    const b=balances.filter(r=>r[1]===id&&eq(r[0]));const balance=b.length===1&&b[0][2]!==''&&Number.isFinite(Number(b[0][2]))?Number(b[0][2]):null;
    const holds=auctions.filter(r=>eq(r[9])).map(r=>Number(r[10]));const totalBalance=balance!==null&&holds.every(v=>Number.isFinite(v)&&v>0)?balance+holds.reduce((s,v)=>s+v,0):null;
    const legacyScore=bm!==null&&totalBalance!==null&&legacy.valid?Math.round(Math.min(100,bm/1000)*.5+(legacy.rate??0)*.3+Math.min(100,totalBalance/100)*.2):null;
    return {nickname:nick,attendanceRate:a.rate,attended:a.attended,missed:a.missed,excused:a.excused,attendanceValid:a.valid,...eqp,bm,balance,totalBalance,legacyScore,attendanceRank:null,enhancementRank:null,armorRank:null,legacyRank:null};
  });
  guildRatingRanks_(rows,'attendanceRate','attendanceRank');guildRatingRanks_(rows,'enhancement','enhancementRank');guildRatingRanks_(rows,'armorTier','armorRank');guildRatingRanks_(rows,'legacyScore','legacyRank');
  return rows.sort((a,b)=>(a.legacyRank??Infinity)-(b.legacyRank??Infinity)||a.nickname.localeCompare(b.nickname));
}
function handleGetGuildAuctionRating(data){
  const lot=data.auctionId?guildAuctionFind_(data.auctionId,data.guildId).r:null;
  const rules=lot?JSON.parse(lot[11]):{};
  const policy=lot?rules.ratingPolicy:guildRatingPolicy_(getGuildSettingsData(data.guildId));
  const priority=lot&&rules.priority&&rules.priority.mode!=='bid_only'?{mode:rules.priority.mode,createdAt:rules.priority.createdAt,entries:guildRoster_(data.guildId).map(nickname=>({nickname,score:guildAuctionPriorityFor_(lot,nickname)}))}:null;
  if(!policy)return createResponse({success:true,enabled:false,rating:[],priority,message:'Лот создан до появления рейтингов'});
  if(!guildRatingValidPolicy_(policy))throw new Error('Некорректные правила рейтинга');
  return createResponse({success:true,enabled:policy.enabled,policy,rating:guildRatingRows_(data.guildId,policy,Date.now()),priority,advisory:!priority});
}

// Priority is opt-in. A strictly larger nominal bid always wins; only equal bids can use this snapshot.
function guildAuctionPrioritySnapshot_(id,cfg,now){
  const mode=cfg.guild_auction_priority_mode||'bid_only';
  if(!validGuildSetting_('guild_auction_priority_mode',mode))throw new Error('Некорректный приоритет');
  if(mode==='bid_only')return {mode};
  const policy={...guildRatingPolicy_(cfg),enabled:true};
  const rows=guildRatingRows_(id,policy,now);
  const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
  const complete=r=>r.equipmentStatus==='approved'&&r.armorSlots===r.armorExpected&&r.armorExpected>0;
  const combined=mode.startsWith('combined_');
  const gear=r=>complete(r)&&valid(r.enhancement)&&valid(r.armorTier);
  const eligible=rows.filter(r=>gear(r)&&valid(r.attendanceRate));
  const maxEnh=Math.max(1,...eligible.map(r=>r.enhancement));
  const maxArmor=Math.max(1,...eligible.map(r=>r.armorTier));
  const entries=[];
  for(const r of rows){
    const m=guildMembership_(r.nickname),joined=m&&guildMemberDate_(m[3]);
    if(!joined||m[0]!==id)continue;
    let score=null;
    if(mode==='attendance'&&valid(r.attendanceRate))score=r.attendanceRate;
    if(mode.startsWith('enhancement_')&&gear(r))score=mode.endsWith('_low')?-r.enhancement:r.enhancement;
    if(mode.startsWith('armor_')&&gear(r))score=mode.endsWith('_low')?-r.armorTier:r.armorTier;
    if(combined&&gear(r)&&valid(r.attendanceRate)){
      const e=r.enhancement/maxEnh,a=r.armorTier/maxArmor,low=mode.endsWith('_low');
      score=Math.round((.4*r.attendanceRate/100+.3*(low?1-e:e)+.3*(low?1-a:a))*1000000)/10000;
    }
    if(score!==null)entries.push({nickname:r.nickname,joined,score});
  }
  return {mode,createdAt:new Date(now).toISOString(),entries};
}
function guildAuctionPriorityFor_(r,nick){
  const p=JSON.parse(r[11]||'{}').priority;
  if(!p||p.mode==='bid_only'||!validGuildSetting_('guild_auction_priority_mode',p.mode)||!Array.isArray(p.entries))return null;
  const m=guildMembership_(nick),joined=m&&guildMemberDate_(m[3]);
  if(!joined||m[0]!==r[1])return null;
  const matches=p.entries.filter(e=>e.nickname===nick&&e.joined===joined&&typeof e.score==='number'&&Number.isFinite(e.score));
  return matches.length===1?matches[0].score:null;
}
function guildAuctionEqualBidAllowed_(r,nick){
  if(!r[9]||r[9]===nick)return false;
  const a=guildAuctionPriorityFor_(r,nick),b=guildAuctionPriorityFor_(r,String(r[9]));
  return a!==null&&b!==null&&a>b;
}
