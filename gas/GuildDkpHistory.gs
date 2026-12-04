// TEST 35: bounded DKP history cells. Older entries are moved atomically into
// ordered chunks, keyed by guild and the immutable balance account UUID.
// The existing History field remains a JSON array; a reserved first record
// describes the number of archived entries. It is never returned to clients.
function guildDkpArchiveHeaders_(){return ['GuildID','AccountUUID','Nickname','Offset','Entries'];}
function guildDkpHistoryTail_(row){
  const list=JSON.parse(row[3]||'[]');
  if(!Array.isArray(list))throw new Error('Повреждена история DKP');
  let count=0;
  if(list[0]&&list[0].type==='__dkp_archive_v18'){
    count=list.shift().count;
    if(!Number.isSafeInteger(count)||count<1||!permanentUuidValid_(row[4])||!list.length)throw new Error('Повреждена ссылка на архив DKP');
  }
  if(list.some(h=>!h||typeof h!=='object'||Array.isArray(h)||h.type==='__dkp_archive_v18'))throw new Error('Повреждена запись DKP');
  return {count,list};
}
function guildDkpArchiveSheet_(){
  const sheet=getSpreadsheet_().getSheetByName('GuildDkpHistoryArchive');
  if(!sheet)throw new Error('Подготовьте таблицу архива DKP');
  return sheet;
}
function guildDkpArchiveRows_(sheet){
  const rows=sheet.getDataRange().getValues(),headers=guildDkpArchiveHeaders_();
  if(!rows[0]||rows[0].length!==headers.length||headers.some((h,i)=>rows[0][i]!==h))throw new Error('Повреждена схема архива DKP');
  return rows.slice(1).filter(r=>r.some(v=>v!==''&&v!==null&&v!==undefined));
}
function guildDkpArchiveMetadata_(sheet){
  const headers=guildDkpArchiveHeaders_();
  // Compatibility for legacy unit-test adapters; Apps Script Sheets use the bounded range path below.
  if(typeof sheet.getLastRow!=='function'||typeof sheet.getLastColumn!=='function'||typeof sheet.getRange!=='function')return guildDkpArchiveRows_(sheet).map((r,i)=>({guildId:r[0],uuid:r[1],nickname:r[2],offset:r[3],rowNumber:i+2,fallbackEntries:r[4]}));
  const height=sheet.getLastRow(),width=sheet.getLastColumn();
  if(height<1||width!==headers.length)throw new Error('Повреждена схема архива DKP');
  const head=sheet.getRange(1,1,1,width).getValues()[0];
  if(headers.some((h,i)=>head[i]!==h))throw new Error('Повреждена схема архива DKP');
  if(height===1)return [];
  // Read only owner and offset columns. Large JSON payload cells are fetched on demand.
  return sheet.getRange(2,1,height-1,4).getValues().map((r,i)=>({guildId:r[0],uuid:r[1],nickname:r[2],offset:r[3],rowNumber:i+2})).filter(x=>x.guildId!==''||x.uuid!==''||x.nickname!==''||x.offset!=='');
}
function guildDkpArchiveFindOwnerMetadata_(sheet,guildId,uuid){
  const headers=guildDkpArchiveHeaders_(),last=sheet.getLastRow();
  if(last<1||sheet.getLastColumn()!==headers.length)throw new Error('Повреждена схема архива DKP');
  const head=sheet.getRange(1,1,1,headers.length).getValues()[0];
  if(headers.some((h,i)=>head[i]!==h))throw new Error('Повреждена схема архива DKP');
  if(last<=1)return [];
  const uuidKey=String(uuid||'').toLowerCase(),column=sheet.getRange(2,2,last-1,1);
  let rows=[];
  if(typeof column.createTextFinder==='function'){
    let finder=column.createTextFinder(uuidKey);
    if(finder.matchEntireCell)finder=finder.matchEntireCell(true);
    if(finder.matchCase)finder=finder.matchCase(false);
    if(finder.useRegularExpression)finder=finder.useRegularExpression(false);
    rows=(finder.findAll()||[]).map(x=>x.getRow());
  }else rows=column.getValues().map((r,i)=>String(r[0]||'').toLowerCase()===uuidKey?i+2:null).filter(Boolean);
  rows.sort((a,b)=>a-b);
  const out=[];
  for(let i=0;i<rows.length;){
    let j=i+1;while(j<rows.length&&rows[j]===rows[j-1]+1)j++;
    const values=sheet.getRange(rows[i],1,j-i,4).getValues();
    for(let k=0;k<values.length;k++){
      const r=values[k];
      if(r[0]===guildId&&String(r[1]).toLowerCase()===uuidKey)out.push({guildId:r[0],uuid:r[1],nickname:r[2],offset:r[3],rowNumber:rows[i]+k});
    }
    i=j;
  }
  return out.sort((a,b)=>a.offset-b.offset);
}
function guildDkpArchiveValidateLastChunk_(sheet,row,chunks,tailCount){
  if(!chunks.length)throw new Error('Неполный архив DKP');
  const c=chunks[chunks.length-1],r=sheet.getRange(c.rowNumber,1,1,4).getValues()[0];
  if(r[0]!==row[1]||String(r[1]).toLowerCase()!==String(row[4]).toLowerCase()||String(r[2]).toLowerCase()!==String(row[0]).toLowerCase()||r[3]!==c.offset||c.endOffset!==tailCount)throw new Error('Последний фрагмент архива DKP не совпадает с индексом');
}
function guildDkpArchiveOwnMetadata_(sheet,row,tail){
  const uuid=String(row[4]||'').toLowerCase(),guildId=row[1],nickname=String(row[0]||'').toLowerCase();
  if(!permanentUuidValid_(uuid)||!guildId||!nickname)throw new Error('Для архива DKP не подготовлен UUID владельца');
  const indexed=guildDkpArchiveIndexChunks_(sheet,row,tail);
  if(indexed&&indexed.length){guildDkpArchiveValidateLastChunk_(sheet,row,indexed,tail.count);return indexed;}
  const chunks=guildDkpArchiveFindOwnerMetadata_(sheet,guildId,uuid);
  if(!chunks.length)throw new Error('Неполный архив DKP');
  let expected=0;
  for(let i=0;i<chunks.length;i++){
    const c=chunks[i],end=i+1<chunks.length?chunks[i+1].offset:tail.count;
    if(String(c.nickname).toLowerCase()!==nickname||!Number.isSafeInteger(c.offset)||c.offset!==expected||!Number.isSafeInteger(end)||end<=c.offset||end>tail.count)throw new Error('Нарушена последовательность архива DKP');
    c.endOffset=end;expected=end;
  }
  if(expected!==tail.count)throw new Error('Неполный архив DKP');
  guildDkpArchiveValidateLastChunk_(sheet,row,chunks,tail.count);
  return chunks;
}
function guildDkpArchiveParseChunk_(cell,chunk){
  if(typeof cell!=='string'||cell.length>49000)throw new Error('Повреждены записи архива DKP');
  const items=JSON.parse(cell);
  if(!Array.isArray(items)||!items.length||items.length!==chunk.endOffset-chunk.offset||items.some(h=>!h||typeof h!=='object'||Array.isArray(h)||h.type==='__dkp_archive_v18'))throw new Error('Повреждены записи архива DKP');
  return items;
}
function guildDkpArchiveChunkEntriesMany_(sheet,chunks){
  const result=new Map(),direct=chunks.filter(c=>c.fallbackEntries!==undefined),normal=chunks.filter(c=>c.fallbackEntries===undefined).slice().sort((a,b)=>a.rowNumber-b.rowNumber);
  for(const c of direct)result.set(c.rowNumber,guildDkpArchiveParseChunk_(c.fallbackEntries,c));
  for(let i=0;i<normal.length;){
    let j=i+1;while(j<normal.length&&normal[j].rowNumber===normal[j-1].rowNumber+1&&!!normal[j].indexed===!!normal[i].indexed)j++;
    const group=normal.slice(i,j),indexed=!!group[0].indexed;
    const values=indexed?sheet.getRange(group[0].rowNumber,1,group.length,5).getValues():sheet.getRange(group[0].rowNumber,5,group.length,1).getValues();
    if(!Array.isArray(values)||values.length!==group.length)throw new Error('Не удалось прочитать архив DKP');
    for(let k=0;k<group.length;k++){
      if(indexed){const r=values[k],c=group[k];if(r[0]!==c.guildId||String(r[1]).toLowerCase()!==String(c.uuid).toLowerCase()||String(r[2]).toLowerCase()!==String(c.nickname).toLowerCase()||r[3]!==c.offset)throw new Error('Указатель индекса DKP устарел');result.set(c.rowNumber,guildDkpArchiveParseChunk_(r[4],c));}
      else result.set(group[k].rowNumber,guildDkpArchiveParseChunk_(values[k][0],group[k]));
    }
    i=j;
  }
  return result;
}
function guildDkpArchiveChunkEntries_(sheet,chunk){return guildDkpArchiveChunkEntriesMany_(sheet,[chunk]).get(chunk.rowNumber);}
function guildDkpHistoryRead_(row,archiveRows){
  const tail=guildDkpHistoryTail_(row);
  if(!tail.count)return tail.list;
  let out=[];
  if(archiveRows!==undefined){
    const chunks=archiveRows.filter(r=>r[0]===row[1]&&String(r[1]).toLowerCase()===String(row[4]).toLowerCase()).sort((a,b)=>a[3]-b[3]);
    for(const r of chunks){
      if(String(r[2]).toLowerCase()!==String(row[0]).toLowerCase()||r[3]!==out.length||typeof r[4]!=='string'||r[4].length>49000)throw new Error('Нарушена последовательность архива DKP');
      const items=JSON.parse(r[4]);
      if(!Array.isArray(items)||!items.length||items.some(h=>!h||typeof h!=='object'||Array.isArray(h)||h.type==='__dkp_archive_v18')||out.length+items.length>tail.count)throw new Error('Повреждены записи архива DKP');
      for(const h of items)out.push(h);
    }
  } else {
    const sheet=guildDkpArchiveSheet_(),chunks=guildDkpArchiveOwnMetadata_(sheet,row,tail),entries=guildDkpArchiveChunkEntriesMany_(sheet,chunks);
    for(const chunk of chunks)out.push(...entries.get(chunk.rowNumber));
  }
  if(out.length!==tail.count)throw new Error('Неполный архив DKP');
  return out.concat(tail.list);
}
// Newest-first history page. Metadata is scanned, but only the chunk payloads
// intersecting the requested page are fetched from Google Sheets.
function guildDkpHistoryPageRead_(row,limit,before){
  const tail=guildDkpHistoryTail_(row),total=tail.count+tail.list.length;
  const size=limit===undefined||limit===null||limit===''?50:Number(limit);
  if(!Number.isSafeInteger(size)||size<1||size>100)throw new Error('Некорректный размер страницы истории DKP');
  const end=before===undefined||before===null||before===''?total:Number(before);
  if(!Number.isSafeInteger(end)||end<0||end>total)throw new Error('Некорректный курсор истории DKP');
  const start=Math.max(0,end-size),indexed=[];
  const archiveEnd=Math.min(end,tail.count);
  if(start<archiveEnd){
    const sheet=guildDkpArchiveSheet_(),chunks=guildDkpArchiveOwnMetadata_(sheet,row,tail),selected=chunks.filter(chunk=>chunk.offset<archiveEnd&&chunk.endOffset>start),entries=guildDkpArchiveChunkEntriesMany_(sheet,selected);
    for(const chunk of selected){
      const items=entries.get(chunk.rowNumber);
      const from=Math.max(start,chunk.offset)-chunk.offset,to=Math.min(archiveEnd,chunk.endOffset)-chunk.offset;
      for(let i=from;i<to;i++)indexed.push({index:chunk.offset+i,entry:items[i]});
    }
  }
  const tailFrom=Math.max(start,tail.count),tailTo=Math.min(end,total);
  for(let i=tailFrom;i<tailTo;i++)indexed.push({index:i,entry:tail.list[i-tail.count]});
  indexed.sort((a,b)=>b.index-a.index);
  if(indexed.length!==end-start)throw new Error('Неполная страница истории DKP');
  return {history:indexed.map(x=>x.entry),total,cursor:start>0?String(start):null,hasMore:start>0};
}
// The caller has read and appended to the full history under the shared lock.
// All chunks and the balance update MUST be committed in the same batch.
function guildDkpHistoryAppendRequestsFromTail_(sheet,rowNumber,row,balance,previous,entries,priorRequests=[]){
  const count=previous.count;
  if(!Array.isArray(entries)||!entries.length||entries.some(h=>!h||typeof h!=='object'||Array.isArray(h)||h.type==='__dkp_archive_v18'))throw new Error('Некорректная история DKP');
  let pending=previous.list.concat(entries),offset=count;
  const encode=()=>JSON.stringify(offset?[{type:'__dkp_archive_v18',count:offset},...pending]:pending);
  let text=encode();
  if(!count&&text.length<=40000)return [guildCellUpdate_(sheet,rowNumber,3,[balance,text])];
  const spreadsheet=getSpreadsheet_(),archive=spreadsheet.getSheetByName('GuildDkpHistoryArchive'),indexSheet=guildDkpArchiveIndexSheet_();
  let existingChunks=[];
  if(count){
    if(!archive)throw new Error('Подготовьте таблицу архива DKP');
    existingChunks=guildDkpArchiveOwnMetadata_(archive,row,previous);
  }else{
    const indexed=indexSheet?guildDkpArchiveIndexFindPages_(indexSheet,row[1],row[4]):[];
    if(indexed&&indexed.length)throw new Error('Обнаружен индекс DKP без ссылки на архив');
    if(archive){const own=guildDkpArchiveFindOwnerMetadata_(archive,row[1],row[4]);if(own.length)throw new Error('Обнаружен архив DKP без ссылки');}
  }
  if(text.length<=40000)return [guildCellUpdate_(sheet,rowNumber,3,[balance,text])];
  if(!permanentUuidValid_(row[4])||!row[1]||!row[0])throw new Error('Перед архивированием подготовьте UUID баланса DKP');
  if(!archive)throw new Error('Подготовьте таблицу архива DKP');
  const stagedRows=priorRequests.reduce((n,r)=>n+(r.appendCells&&r.appendCells.sheetId===archive.getSheetId()?r.appendCells.rows.length:0),0);
  const requests=[],archiveRows=[],newChunks=[];let chunk=[],size=2,nextArchiveRow=archive.getLastRow()+1+stagedRows;
  const flush=()=>{if(!chunk.length)return;const countInChunk=chunk.length;archiveRows.push([row[1],row[4],row[0],offset,JSON.stringify(chunk)]);newChunks.push({guildId:row[1],uuid:row[4],nickname:row[0],offset,rowNumber:nextArchiveRow,endOffset:offset+countInChunk,indexed:true});offset+=countInChunk;nextArchiveRow++;chunk=[];size=2;};
  while(pending.length>1&&text.length>20000){
    const item=pending.shift(),encoded=JSON.stringify(item),extra=encoded.length+(chunk.length?1:0);
    if(encoded.length+2>49000)throw new Error('Запись истории DKP превышает размер ячейки');
    if(size+extra>40000&&chunk.length)flush();
    size+=encoded.length+(chunk.length?1:0);chunk.push(item);text=encode();
  }
  flush();text=encode();
  if(text.length>49000)throw new Error('Запись истории DKP превышает размер ячейки');
  if(archiveRows.length)requests.push(guildDkpArchiveIndexAppendRowsRequest_(archive,archiveRows));
  if(indexSheet&&newChunks.length)requests.push(...guildDkpArchiveIndexWriteRequests_(indexSheet,row,existingChunks,newChunks));
  requests.push(guildCellUpdate_(sheet,rowNumber,3,[balance,text]));
  return requests;
}
function guildDkpHistoryAppendRequests_(sheet,rowNumber,row,balance,entries,priorRequests=[]){
  const previous=guildDkpHistoryTail_(row);
  return guildDkpHistoryAppendRequestsFromTail_(sheet,rowNumber,row,balance,previous,entries,priorRequests);
}
function guildDkpHistoryRequests_(sheet,rowNumber,row,balance,history,priorRequests=[]){
  const previous=guildDkpHistoryTail_(row),count=previous.count;
  if(!Array.isArray(history)||history.length<=count||history.some(h=>!h||typeof h!=='object'||Array.isArray(h)||h.type==='__dkp_archive_v18'))throw new Error('Некорректная история DKP');
  return guildDkpHistoryAppendRequestsFromTail_(sheet,rowNumber,row,balance,previous,history.slice(count),priorRequests);
}
// Read-only audit: stream archive rows in bounded batches. Payloads are
// validated one batch at a time; the full history is never reconstructed in memory.
function guildDkpHistoryAudit_(ss,issue){
  const name='GuildDkpHistoryArchive',archive=ss.getSheetByName(name),balances=ss.getSheetByName('GuildDKP');
  let records=[];
  if(archive){
    try{
      const height=archive.getLastRow(),width=archive.getLastColumn(),headers=guildDkpArchiveHeaders_();
      if(height<1||width!==headers.length)throw new Error();
      const header=archive.getRange(1,1,1,width).getValues()[0];
      if(headers.some((h,i)=>header[i]!==h))throw new Error();
      const batchSize=100;
      for(let start=2;start<=height;start+=batchSize){
        const count=Math.min(batchSize,height-start+1),rows=archive.getRange(start,1,count,width).getValues();
        if(!Array.isArray(rows)||rows.length!==count)throw new Error();
        for(let i=0;i<rows.length;i++){
          const r=rows[i];if(!r.some(v=>v!==''&&v!==null&&v!==undefined))continue;
          const record={r:r.slice(0,4),n:start+i,entryCount:null};
          if(!r[0]||!permanentUuidValid_(r[1])||!r[2])issue('error','INVALID_DKP_ARCHIVE_OWNER',name,record.n);
          else{
            try{
              if(typeof r[4]!=='string'||r[4].length>49000)throw new Error();
              const items=JSON.parse(r[4]);
              if(!Array.isArray(items)||!items.length||items.some(h=>!h||typeof h!=='object'||Array.isArray(h)||h.type==='__dkp_archive_v18'))throw new Error();
              record.entryCount=items.length;
            }catch(e){record.entryCount=null;}
          }
          records.push(record);
        }
      }
    }catch(e){issue('error','INVALID_DKP_ARCHIVE_SCHEMA',name,1);return;}
  }
  const k=(guild,uuid)=>JSON.stringify([guild,String(uuid||'').toLowerCase()]);
  const chunks=new Map();
  for(const x of records){
    if(!x.r[0]||!permanentUuidValid_(x.r[1])||!x.r[2])continue;
    const key=k(x.r[0],x.r[1]);if(!chunks.has(key))chunks.set(key,[]);chunks.get(key).push(x);
  }
  const seen=new Set();
  if(balances&&balances.getLastRow()>0&&balances.getLastColumn()>=4){
    const rows=balances.getRange(1,1,balances.getLastRow(),Math.min(5,balances.getLastColumn())).getValues();
    for(let i=1;i<rows.length;i++){
      const r=rows[i];if(!r.some(v=>v!==''&&v!==null&&v!==undefined))continue;
      const key=k(r[1],r[4]),entries=chunks.get(key)||[];
      try{
        const tail=guildDkpHistoryTail_(r);
        if((tail.count||entries.length)&&(!permanentUuidValid_(r[4])||rows[0][4]!=='AccountUUID'||seen.has(key)))throw new Error();
        if(!tail.count&&entries.length)throw new Error();
        if(tail.count){
          if(!entries.length)throw new Error();
          entries.sort((a,b)=>a.r[3]-b.r[3]);let expected=0;
          for(const chunk of entries){
            if(String(chunk.r[2]).toLowerCase()!==String(r[0]).toLowerCase()||!Number.isSafeInteger(chunk.r[3])||chunk.r[3]!==expected||!Number.isSafeInteger(chunk.entryCount)||chunk.entryCount<1||expected+chunk.entryCount>tail.count)throw new Error();
            expected+=chunk.entryCount;
          }
          if(expected!==tail.count)throw new Error();
        }
      }catch(e){issue('error','INVALID_DKP_ARCHIVE_LINK','GuildDKP',i+1);}
      seen.add(key);
    }
  }
  for(const [key,entries] of chunks)if(!seen.has(key))for(const x of entries)issue('error','ORPHAN_DKP_ARCHIVE_CHUNK',name,x.n);
  const index=ss.getSheetByName('GuildDkpHistoryArchiveIndex');
  if(index){
    try{
      guildDkpArchiveIndexHeaderCheck_(index);
      if(index.getLastRow()<=1){if(records.length)issue('review','DKP_ARCHIVE_INDEX_NOT_BUILT','GuildDkpHistoryArchiveIndex',1);}
      else{
        const rows=index.getRange(2,1,index.getLastRow()-1,9).getValues(),indexedRows=new Set(),indexedOwners=new Set();
        const archiveByRow=new Map(records.map(x=>[x.n,x]));
        for(let i=0;i<rows.length;i++){
          const r=rows[i],line=i+2,key=r[0];
          if(!key||!r[1]||!permanentUuidValid_(r[2])||!r[3]||!Number.isSafeInteger(r[4])||r[4]<0||typeof r[7]!=='string'){issue('error','INVALID_DKP_ARCHIVE_INDEX_ROW','GuildDkpHistoryArchiveIndex',line);continue;}
          let descriptors;try{descriptors=JSON.parse(r[7]);}catch(e){issue('error','INVALID_DKP_ARCHIVE_INDEX_JSON','GuildDkpHistoryArchiveIndex',line);continue;}
          if(!Array.isArray(descriptors)||!descriptors.length||descriptors.length>100){issue('error','INVALID_DKP_ARCHIVE_INDEX_JSON','GuildDkpHistoryArchiveIndex',line);continue;}
          indexedOwners.add(JSON.stringify([r[1],String(r[2]).toLowerCase()]));
          for(const d of descriptors){
            if(!Array.isArray(d)||d.length!==3||!Number.isSafeInteger(d[1])||!Number.isSafeInteger(d[0])||!Number.isSafeInteger(d[2])||d[2]<1||indexedRows.has(d[1])){issue('error','INVALID_DKP_ARCHIVE_INDEX_POINTER','GuildDkpHistoryArchiveIndex',line);continue;}
            const ar=archiveByRow.get(d[1]);
            if(!ar||ar.r[0]!==r[1]||String(ar.r[1]).toLowerCase()!==String(r[2]).toLowerCase()||String(ar.r[2]).toLowerCase()!==String(r[3]).toLowerCase()||ar.r[3]!==d[0]||ar.entryCount!==d[2]){issue('error','STALE_DKP_ARCHIVE_INDEX_POINTER','GuildDkpHistoryArchiveIndex',line);continue;}
            indexedRows.add(d[1]);
          }
        }
        for(const x of records){const owner=JSON.stringify([x.r[0],String(x.r[1]).toLowerCase()]);if(indexedOwners.has(owner)&&!indexedRows.has(x.n))issue('error','MISSING_DKP_ARCHIVE_INDEX_POINTER',name,x.n);}
      }
    }catch(e){issue('error','INVALID_DKP_ARCHIVE_INDEX_SCHEMA','GuildDkpHistoryArchiveIndex',1);}
  }
}
