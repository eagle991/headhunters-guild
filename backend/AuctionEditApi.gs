// Called only by the authenticated handler under doPost's existing script lock.
function executeAuctionEditFromApi_(data) {
  try {
    if(typeof Sheets==='undefined') throw new Error('Enable Advanced Sheets service');
    const ss=getSpreadsheet_();
    const sheets=['Auctions','DKP','AuctionWins','AuctionHistory','Users','AuctionBids'].map(n=>ss.getSheetByName(n));
    const rows=sheets.map(s=>s.getDataRange().getValues().slice(1));
    const p=buildAuctionEditPreview_(data.auctionId,data.newWinner,data.newAmount,...rows);
    const props=PropertiesService.getScriptProperties(), key='RF_AUCTION_EDIT_'+data.auctionId;
    const existing=props.getProperty(key);
    if(existing && JSON.parse(existing).status!=='completed' && JSON.parse(existing).status!=='prepared') throw new Error('Pending operation requires reconciliation');
    if(p.oldWinner===p.newWinner && p.oldDebit===p.proposedFinalDebit) return createResponse({success:true,message:'Изменений нет'});
    const operationId=Utilities.getUuid(), transfer=p.oldWinner!==p.newWinner;
    const requests=(transfer?buildAuctionWinnerRequests_:buildAuctionPriceRequests_)(p,rows,sheets.map(s=>s.getSheetId()),operationId);
    const record=storeAuctionEditIntent_(props,p,new Date().toISOString());
    record.operationId=operationId; record.kind=transfer?'winner_transfer':'price_edit'; record.status='executing';
    props.setProperty(key,JSON.stringify(record));
    Sheets.Spreadsheets.batchUpdate({requests:requests},SHEET_ID);
    record.status='completed'; props.setProperty(key,JSON.stringify(record));
    return createResponse({success:true,message:'Корректировка аукциона сохранена'});
  } catch(e) { return createResponse({success:false,message:auctionEditPublicError_(e)}); }
}

function auctionEditPublicError_(e) {
  const messages = {
    'Enable Advanced Sheets service':'Не подключён расширенный сервис Google Sheets API.',
    'Pending operation requires reconciliation':'Предыдущая операция требует сверки администратором.',
    'Invalid edit':'Некорректные параметры редактирования.',
    'Unknown or ambiguous winner':'Победитель не найден или найдено несколько записей.',
    'Delivery requires manual review':'Выдача предмета требует ручной проверки.',
    'Ambiguous bids':'Ставки требуют ручной проверки.',
    'Conflicting records':'Обнаружены противоречивые записи аукциона.',
    'Missing or duplicate debit':'Списание DKP отсутствует или дублируется.',
    'Existing intent requires manual review':'Существующая операция требует ручной проверки.'
  };
  const key = String(e && e.message || '');
  return Object.prototype.hasOwnProperty.call(messages,key) ? messages[key] : 'Не удалось подтвердить корректировку. Обратитесь к администратору для сверки; не повторяйте операцию.';
}

