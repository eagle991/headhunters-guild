// v18 attendance: immutable eligibility snapshot at submission, journal at approval.
function guildMemberDate_(v){if(!v)return null;const t=new Date(v).getTime();return Number.isFinite(t)?new Date(t).toISOString():null;}
function guildAttendanceSnapshot_(guildId){
  const active=new Set(guildRoster_(guildId)),users=getSheet('Users').getDataRange().getValues(),index=users[0]&&users[0][7]==='AccountUUID'?guildAccountIndex_(users):null;
  return getSheet('GuildMembers',['GuildID','PlayerName','Role','JoinedAt']).getDataRange().getValues().slice(1).filter(r=>r[0]===guildId&&active.has(String(r[1]))&&guildMemberDate_(r[3])).map(r=>{const entry=[String(r[1]),guildMemberDate_(r[3])];if(index)entry.push(guildHistoryAccount_(index,entry,{nick:0,date:1}));return entry;});
}
function guildAttendanceSheet_(){return getSheet('GuildAttendance',['GuildID','SubmissionID','EventID','EventName','ApprovedAt','SubmittedAt','Nickname','JoinedAt','Status']);}
function guildAttendanceRows_(guildId){return guildHistoryRead_('GuildAttendance',guildId);}
function guildAttendanceApprovalRequest_(sub,nicks,now){
  // Older submissions have no snapshot: never invent absences.
  const sh=guildAttendanceSheet_(),all=sh.getDataRange().getValues(),spec=guildHistorySpec_('GuildAttendance'),bound=guildHistoryBound_(all,spec);
  if(!sub[10]){if(bound)throw new Error('Legacy roster requires review');return null;}
  const index=bound?guildAccountIndex_(getSheet('Users').getDataRange().getValues()):null;
  const snapshot=JSON.parse(sub[10]);if(!Array.isArray(snapshot))throw new Error('Поврежден состав рейда');
  const submitted=guildMemberDate_(sub[9]);if(!submitted)throw new Error('Повреждена дата заявки');
  const seen=new Set(),attended=new Set(nicks.map(n=>n.toLowerCase()));const rows=[];
  for(const entry of snapshot){if(!Array.isArray(entry)||typeof entry[0]!=='string'||!guildMemberDate_(entry[1])||entry[1]>submitted||seen.has(entry[0].toLowerCase()))throw new Error('Поврежден состав рейда');seen.add(entry[0].toLowerCase());const row=[sub[1],sub[0],sub[3],sub[4],now,submitted,entry[0],entry[1],attended.has(entry[0].toLowerCase())?'attended':'missed'];if(bound){const id=guildHistoryAccount_(index,row,spec.refs[0]);if(!permanentUuidValid_(entry[2])||entry[2].toLowerCase()!==id.toLowerCase())throw new Error('Invalid roster account binding');row.push(id);}rows.push(row);}
  if(!rows.length)return null;
  if(bound){
    if([...attended].some(n=>!seen.has(n)))throw new Error('Participant outside historical roster');
    const current=new Map(guildAttendanceSnapshot_(sub[1]).map(e=>[e[0].toLowerCase(),e]));
    for(const e of snapshot)if(attended.has(e[0].toLowerCase())){const m=current.get(e[0].toLowerCase());if(!m||m[1]!==guildMemberDate_(e[1])||m[2]!==e[2])throw new Error('Participant membership changed after submission');}
  }
  if(guildAttendanceRows_(sub[1]).some(r=>r[1]===sub[0]))throw new Error('Рейд уже записан');
  return {appendCells:{sheetId:sh.getSheetId(),rows:rows.map(r=>({values:r.map(v=>({userEnteredValue:{stringValue:String(v)}}))})),fields:'userEnteredValue'}};
}
function guildPlayerAttendance_(guildId,nick){const key=nick.toLowerCase();return guildAttendanceRows_(guildId).filter(r=>String(r[6]).toLowerCase()===key).map(r=>({submissionId:r[1],eventId:r[2],event:r[3],date:r[4],submittedAt:r[5],status:r[8]}));}
function guildPenaltyJournal_(){return getSheet('GuildPenaltyRuns',['GuildID','Nickname','JoinedAt','PeriodStart','PeriodEnd','Eligible','Missed','Amount','AppliedAt','RunID','Actor']);}
function guildPenaltyPlan_(guildId,now){
  const cfg=getGuildSettingsData(guildId);if(!cfg.penalty_enabled)return {enabled:false,results:[]};
  const ms=cfg.penalty_period_days*86400000;const end=Math.floor(now/ms)*ms;const start=end-ms;
  const since=Date.parse(cfg.penalty_enabled_since||'');if(!Number.isFinite(since))throw new Error('Сохраните настройки штрафов повторно');
  const roster=guildAttendanceSnapshot_(guildId),attendance=guildAttendanceRows_(guildId),journal=guildLedgerRows_(guildPenaltyJournal_(),'GuildPenaltyRuns',guildId);
  const overrides=guildPenaltyOverrides_(guildId);
  const balances=getSheet('GuildDKP',['Nickname','GuildID','Balance','History']).getDataRange().getValues();guildCheckBoundBalances_(balances,guildId);const results=[];
  for(const [nick,joined] of roster){const eq=n=>String(n).toLowerCase()===nick.toLowerCase();const prior=journal.filter(r=>eq(r[1])&&guildMemberDate_(r[2])===joined);let last=0;for(const r of prior){const t=Date.parse(r[4]);if(!Number.isFinite(t))throw new Error('Поврежден журнал штрафов');last=Math.max(last,t);}
    const lower=Math.max(start,last,since,Date.parse(joined));if(lower>=end)continue;
    const events=attendance.filter(r=>eq(r[6])&&guildMemberDate_(r[7])===joined&&Date.parse(r[4])>=lower&&Date.parse(r[4])<end);
    if(!events.length)continue;const unique=new Set(events.map(r=>r[1]));if(unique.size!==events.length||events.some(r=>!['attended','missed','excused'].includes(r[8])))throw new Error('Поврежден журнал посещаемости');
    const eligible=events.filter(r=>r[8]!=='excused').length,missed=events.filter(r=>r[8]==='missed').length;
    const matches=balances.map((r,i)=>({r,i})).slice(1).filter(x=>x.r[1]===guildId&&eq(x.r[0]));if(matches.length!==1)throw new Error('Неоднозначный баланс: '+nick);
    const balance=Number(matches[0].r[2]);if(!Number.isFinite(balance))throw new Error('Поврежден баланс');
    const policy=overrides.get(guildPenaltyMemberKey_(nick,joined))||{mode:cfg.penalty_mode,amount:cfg.penalty_mode==='fixed'?cfg.penalty_fixed_amount:cfg.penalty_percent,threshold:cfg.penalty_miss_percent};
    const qualifies=policy.mode!=='disabled'&&eligible>0&&missed>0&&missed*100>=eligible*policy.threshold;
    const raw=qualifies?(policy.mode==='fixed'?policy.amount:Math.max(0,balance)*policy.amount/100):0;
    const amount=Math.min(Math.max(0,balance),Math.floor(raw*100+1e-8)/100);if(!Number.isFinite(amount))throw new Error('Некорректный штраф');
    results.push({nick,joined,start:new Date(lower).toISOString(),end:new Date(end).toISOString(),eligible,missed,balance,amount,row:matches[0].i+1,policy,events:events.map(r=>[r[1],r[8]])});
  }
  return {enabled:true,results};
}
function guildPenaltySignature_(plan){return JSON.stringify(plan);}
function handlePreviewGuildPenalties(data){const plan=guildPenaltyPlan_(data.guildId,Date.now());return createResponse({success:true,enabled:plan.enabled,results:plan.results,signature:guildPenaltySignature_(plan)});}
function guildApplyPenalties_(guildId,actor,now,expected){
  const plan=guildPenaltyPlan_(guildId,now);if(!plan.enabled)return {success:false,message:'Штрафы отключены'};
  if(expected!==undefined&&expected!==guildPenaltySignature_(plan))return {success:false,message:'Данные изменились. Обновите предварительный расчет'};
  if(!plan.results.length)return {success:true,results:[]};
  const sh=getSheet('GuildDKP',['Nickname','GuildID','Balance','History']),rows=sh.getDataRange().getValues(),journal=guildPenaltyJournal_(),run='GP_'+Utilities.getUuid(),date=new Date(now).toISOString(),requests=[];
  for(const p of plan.results){if(p.amount>0){const r=rows[p.row-1];const history=guildDkpHistoryRead_(r);if(!Array.isArray(history))throw new Error('Повреждена история DKP');history.push({type:'guild_penalty',amount:-p.amount,reason:'Пропуски: '+p.missed+'/'+p.eligible,runId:run,date});requests.push(...guildDkpHistoryRequests_(sh,p.row,r,p.balance-p.amount,history,requests));}
    requests.push(guildLedgerAppend_(journal,'GuildPenaltyRuns',[guildId,p.nick,p.joined,p.start,p.end,p.eligible,p.missed,p.amount,date,run,actor]));}
  guildAtomicWrite_(requests);return {success:true,results:plan.results,runId:run};
}
function handleApplyGuildPenalties(data){if(typeof data.signature!=='string')return createResponse({success:false,message:'Сначала выполните предварительный расчет'});return createResponse(guildApplyPenalties_(data.guildId,data.requester,Date.now(),data.signature));}
function autoApplyGuildPenalties(){const lock=LockService.getScriptLock();if(!lock.tryLock(10000))return [];requestSpreadsheet_=null;try{if(guildMigrationPaused_()||!guildRuntimeActivated_())return [];const ids=[...new Set(getSheet('Guilds').getDataRange().getValues().slice(1).filter(guildActiveRow_).map(r=>r[0]))];const results=[];for(const id of ids){try{const cfg=getGuildSettingsData(id);if(cfg.penalty_enabled&&cfg.penalty_automatic)results.push({guildId:id,...guildApplyPenalties_(id,'AUTO',Date.now())});}catch(e){results.push({guildId:id,success:false,message:String(e.message)});}}return results;}finally{requestSpreadsheet_=null;lock.releaseLock();}}
