// TEST 26: explicitly acknowledge archived legacy data before reopening the test site.
// This is an operator-only read operation. It does NOT copy, delete or protect sheets.
function guildLegacySheetNames_(){return ['DKP','DKP_Archive','Auctions','AuctionBids','AuctionWins','AuctionHistory','Attendance','DKPSubmissions','QueueItems','UnifiedLootHistory','Events','EventIcons','Screenshots','AuctionSubscriptions','AuctionDeletionRequests','NotifLastCheck','AuctionSettings','PenaltySettings','PlayerPenaltySettings','EventCoefficientSettings','PlayerEventCoefficientSettings'];}
function guildLegacyDispositionPlan_(ss,triggerNames,properties){
  const result={version:'18-test26',readOnly:true,productionApproved:false,policy:'PRESERVE_LEGACY_WITHOUT_AUTOMATIC_GUILD_ASSIGNMENT',sheets:[],blockers:[],pendingDeliveries:0,pendingQueue:0,importedBalances:0,unimportedBalances:0,legacyJournalCount:0,confirmation:null,requiresConfirmation:false};
  const snapshots=[],sourceBalances=new Map(),receipts=new Set();
  const block=(sheet,row,code)=>result.blockers.push({sheet,row,code});
  const statuses={Auctions:{col:13,header:'Status',allowed:['completed','cancelled','no_bids'],pending:'active'},AuctionBids:{col:5,header:'Status',allowed:['won','outbid','cancelled'],pending:'active'},DKPSubmissions:{col:7,header:'Статус',allowed:['approved','rejected'],pending:'pending'},AuctionDeletionRequests:{col:3,header:'Status',allowed:['approved','rejected'],pending:'pending'}};
  const nonempty=r=>r.some(v=>v!==''&&v!==null&&v!==undefined);
  const digest=guildLegacyImportDigest_;
  const normalize=v=>typeof v==='string'?v.trim().toLowerCase():'';
  try{
    if(!Array.isArray(triggerNames)||triggerNames.length)block('Triggers',0,'STOP_ALL_PROJECT_TRIGGERS');
    for(const name of [...guildLegacySheetNames_(),'GuildLegacyDkpImports']){
      const sheet=ss.getSheetByName(name);if(!sheet){snapshots.push([name,'absent']);continue;}
      const height=sheet.getLastRow(),width=sheet.getLastColumn();
      if(!Number.isSafeInteger(height)||!Number.isSafeInteger(width)||height<0||width<0)throw new Error('Invalid dimensions');
      const hashes=[];let count=0;
      if(height&&width){
        const header=sheet.getRange(1,1,1,width).getValues()[0];
        const s=statuses[name];
        if(height>1&&s&&header[s.col]!==s.header)block(name,1,'INVALID_LEGACY_STATUS_HEADER');
        if(height>1&&name==='DKP'&&['Никнейм','Баланс','История'].some((h,i)=>header[i]!==h))block(name,1,'INVALID_LEGACY_BALANCE_HEADER');
        if(height>1&&name==='GuildLegacyDkpImports'&&guildLegacyImportHeaders_().some((h,i)=>header[i]!==h))block(name,1,'INVALID_IMPORT_HEADER');
        // Chunk wide/base64-heavy sheets to avoid retaining full histories in memory or logs.
        const chunk=Math.max(1,Math.min(20,Math.floor(2000/width)));
        for(let start=1;start<=height;start+=chunk){
          const range=sheet.getRange(start,1,Math.min(chunk,height-start+1),width),rows=range.getValues();
          const formulas=typeof range.getFormulas==='function'?range.getFormulas():null;
          hashes.push(digest([start,rows,formulas]));
          rows.forEach((r,i)=>{
            const row=start+i;if(row===1||!nonempty(r))return;count++;
            if(s){const status=normalize(r[s.col]);if(status===s.pending)block(name,row,'UNRESOLVED_LEGACY_OPERATION');else if(!s.allowed.includes(status))block(name,row,'UNKNOWN_LEGACY_STATUS');}
            if(name==='DKP'){
              const nick=normalize(r[0]);if(!nick||sourceBalances.has(nick)||typeof r[1]!=='number'||!Number.isFinite(r[1]))block(name,row,'INVALID_OR_DUPLICATE_SOURCE_BALANCE');
              else sourceBalances.set(nick,{digest:digest(r.slice(0,3)),amount:r[1]});
            }
            if(name==='GuildLegacyDkpImports'){
              const nick=normalize(r[0]),source=sourceBalances.get(nick);
              if(!nick||receipts.has(nick)||!source||source.digest!==r[1]||source.amount!==r[4]||!permanentUuidValid_(r[2]))block(name,row,'IMPORT_RECEIPT_SOURCE_MISMATCH');
              else receipts.add(nick);
            }
            if(name==='AuctionHistory'&&r[10]&&!(r[13]===true||r[13]==='true'))result.pendingDeliveries++;
            if(name==='QueueItems'&&normalize(r[9])==='pending')result.pendingQueue++;
          });
        }
      }
      snapshots.push([name,sheet.getSheetId(),height,width,hashes]);
      result.sheets.push({sheet:name,records:count});
      if(count&&name!=='GuildLegacyDkpImports')result.requiresConfirmation=true;
    }
    result.importedBalances=receipts.size;result.unimportedBalances=sourceBalances.size-receipts.size;
    // Old financial edit intents may have been left executing or prepared by the v17 operator.
    const journalHashes=[];
    for(const key of Object.keys(properties||{}).filter(k=>k.startsWith('RF_AUCTION_EDIT_')||k.startsWith('RF_AUCTION_ARCHIVE_')).sort()){
      result.legacyJournalCount++;result.requiresConfirmation=true;
      const raw=properties[key];let record;try{record=JSON.parse(raw);}catch(e){}
      if(!record||record.status!=='completed')block('LegacyAuctionJournal',0,'UNRESOLVED_LEGACY_EDIT_JOURNAL');
      journalHashes.push(digest([key,raw]));
    }
    snapshots.push(['journals',journalHashes]);
    if(receipts.size)result.requiresConfirmation=true;
    result.canResume=result.blockers.length===0;
    if(result.canResume&&result.requiresConfirmation)result.confirmation=ss.getId()+':ARCHIVE:'+digest(snapshots);
  }catch(e){block('LegacyArchive',0,'SNAPSHOT_READ_FAILED');result.canResume=false;result.confirmation=null;}
  return result;
}
function previewGuildLegacyDispositionV18(){
  const lock=LockService.getScriptLock();if(!lock.tryLock(10000))throw new Error('Server busy');requestSpreadsheet_=null;
  try{const ss=getSpreadsheet_();requireGuildMigrationPause_(ss);const report=guildLegacyDispositionPlan_(ss,ScriptApp.getProjectTriggers().map(t=>t.getHandlerFunction()),PropertiesService.getScriptProperties().getProperties());console.log(JSON.stringify(report));return report;}
  finally{requestSpreadsheet_=null;lock.releaseLock();}
}
