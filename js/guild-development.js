// TEST85 guild planner: no HTML injection from sheet content.
function guild84Guild_(){const g=window._myGuild;if(!g||!g.id)throw new Error('Войдите в гильдию');return g;}
function guild84El_(name,value){const el=document.createElement(name);if(value!==undefined)el.textContent=String(value);return el;}
function guild84Block_(container,items){
  container.replaceChildren();if(!items.length){container.appendChild(guild84El_('div','Записей пока нет'));return;}
  for(const item of items){const block=guild84El_('div');block.className='guild-dkp-panel';block.style.margin='7px 0';
    const text=guild84El_('pre',JSON.stringify(item,null,2));text.style.whiteSpace='pre-wrap';text.style.overflowWrap='anywhere';text.style.fontSize='12px';block.appendChild(text);container.appendChild(block);}
}
async function guild84Call_(payload){const scope=beginClientTask_('guild84:'+payload.action,{guild:true});const r=await apiRequest({...payload,guildId:guild84Guild_().id},scope);const result=await r.json();if(!result.success)throw new Error(result.message||'Ошибка сервера');return result;}
async function guild84Load(kind){const box=document.getElementById('guild84Result');if(!box)return;box.textContent='Загрузка...';try{
  const response=await guild84Call_(kind==='raid_dkp'?{action:'guildRaidDkpOverview86'}:{action:'guildDevelopmentRead84',kind,days:14});
  const title=guild84El_('h3',({raids:'Календарь рейдов',signups:'Запись на рейды',absences:'Заявки на отсутствие',wishes:'Желаемые предметы',reminders:'Данные требуют обновления',audit:'Журнал действий',snapshots:'Снимки данных',weak_gear:'Предметы ниже ТИРа 6',attendance:'Посещаемость DKP',raid_attendance:'Фактическая посещаемость рейдов',raid_dkp:'Заявки DKP, связанные с рейдами'})[kind]||kind);
  box.replaceChildren(title);const list=guild84El_('div');box.appendChild(list);guild84Block_(list,response.rows||response.players||[]);
  if(kind==='reminders')for(const player of response.players||[]){
    const btn=guild84El_('button','🔔 Напомнить: '+player.nickname);btn.className='guild-action-btn-mini';
    btn.onclick=async()=>{if(!confirm('Отправить напоминание '+player.nickname+'?'))return;try{const r=await guild84Call_({action:'guildReminderSend84',nickname:player.nickname,days:14});alert(r.message||'Напоминание создано в уведомлениях игрока');}catch(e){alert(e.message);}};
    box.appendChild(btn);
  }
  if(kind==='raids'){
    const select=guild84El_('select');select.id='guild84RaidSelection';
    for(const row of response.rows||[]){const o=document.createElement('option');o.value=row[0];o.textContent=row[2]+' — '+row[3];select.appendChild(o);}
    box.insertBefore(select,list);
    for(const [status,label] of [['going','✅ Я пойду'],['not_going','❌ Не смогу']]){
      const b=guild84El_('button',label);b.className='guild-action-btn-mini';b.onclick=async()=>{try{await guild84Call_({action:'guildRaidSignup84',raidId:select.value,status});await guild84Load('signups');}catch(e){alert(e.message);}};box.insertBefore(b,list);
    }
  }
  if(kind==='raid_attendance'){
    const raids=await guild84Call_({action:'guildDevelopmentRead84',kind:'raids'});
    const roster=await guild84Call_({action:'getMyGuildRoster'});
    const raidSelect=guild84El_('select');
    for(const r of raids.rows||[]){const o=document.createElement('option');o.value=r[0];o.textContent=r[2]+' — '+r[3];raidSelect.appendChild(o);}
    const nickSelect=guild84El_('select');
    for(const nick of roster.nicks||[]){const o=document.createElement('option');o.value=nick;o.textContent=nick;nickSelect.appendChild(o);}
    box.append(raidSelect,nickSelect);
    for(const [status,label] of [['present','Присутствовал'],['absent','Не присутствовал'],['excused','Уважительная причина']]){
      const button=guild84El_('button',label);button.className='guild-action-btn-mini';
      button.onclick=async()=>{if(!raidSelect.value||!nickSelect.value)return alert('Выберите рейд и игрока');try{await guild84Call_({action:'guildRaidAttendance85',raidId:raidSelect.value,nickname:nickSelect.value,status});await guild84Load('raid_attendance');}catch(e){alert(e.message);}};
      box.appendChild(button);
    }
    box.appendChild(guild84El_('div','Отметки посещаемости не начисляют DKP автоматически.'));
  }
  if(kind==='snapshots')for(const row of response.rows||[]){const b=guild84El_('button','Проверить снимок '+row.id);b.className='guild-action-btn-mini';b.onclick=async()=>{try{const p=await guild84Call_({action:'guildSnapshotPreview84',id:row.id});if(confirm(JSON.stringify(p.preview,null,2)+'\nВосстановить ТОЛЬКО отсутствующие записи из этого снимка?')){const restored=await guild84Call_({action:'guildSnapshotRestore84',id:row.id});alert(restored.message+' Добавлено: '+restored.total);await guild84Load('snapshots');}}catch(e){alert(e.message);}};box.appendChild(b);}
  if(kind==='absences'||kind==='wishes'){
    const action=kind==='absences'?'approved':'fulfilled';
    for(const row of response.rows||[]){
      const id=row[0];const btn=guild84El_('button',kind==='absences'?'Подтвердить отсутствие '+row[2]:'Выдано '+row[3]);btn.className='guild-action-btn-mini';btn.onclick=async()=>{try{await guild84Call_({action:'guildDevelopmentDecision84',kind,id,status:action});await guild84Load(kind);}catch(e){alert(e.message);}};box.appendChild(btn);
      if(['approved','rejected','fulfilled'].includes(row[kind==='absences'?6:5])){
        const undo=guild84El_('button','↩ Исправить решение '+row[2]);undo.className='guild-action-btn-mini';
        undo.onclick=async()=>{const reason=prompt('Причина исправления (обязательно):');if(!reason)return;try{await guild84Call_({action:'guildDevelopmentUndo84',kind,id,reason});await guild84Load(kind);}catch(e){alert(e.message);}};box.appendChild(undo);
      }
    }
  }
}catch(e){box.textContent=e.message;}}
async function guild84Create(kind,memberView=false){try{
  const payload={action:'guildDevelopmentCreate84',kind,requestId:crypto.randomUUID()};
  if(kind==='raids'){
    payload.title=prompt('Название рейда:');if(!payload.title)return;const date=prompt('Дата и время (например, 2027-01-15T19:00:00+03:00):');if(!date)return;payload.startsAt=new Date(date).toISOString();payload.description=prompt('Описание:')||'';
  }else if(kind==='absences'){
    const from=prompt('Отсутствую с (ГГГГ-ММ-ДД):');if(!from)return;const to=prompt('До (ГГГГ-ММ-ДД):');if(!to)return;
    payload.from=new Date(from+'T00:00:00Z').toISOString();payload.to=new Date(to+'T23:59:59Z').toISOString();payload.reason=prompt('Причина:')||'';
  }else if(kind==='wishes'){
    payload.item=prompt('Название желаемого предмета:');if(!payload.item)return;payload.tier=Number(prompt('Минимальный желаемый ТИР (1–12):','6'));
  }
  await guild84Call_(payload);if(memberView)await guild84MemberLoad(kind);else await guild84Load(kind);
}catch(e){alert(e.message);}}
async function guild84Snapshot(){try{const r=await guild84Call_({action:'guildSnapshotCreate84',requestId:crypto.randomUUID()});alert('Снимок создан: '+r.id+'\nЭто не полная копия базы DKP.');await guild84Load('snapshots');}catch(e){alert(e.message);}}

async function guild84MemberLoad(kind){
  const box=document.getElementById('guild84MemberResult');if(!box)return;
  box.textContent='Загрузка...';
  try{
    const res=await guild84Call_({action:'guildDevelopmentRead84',kind});
    const rows=res.rows||[];
    guild84Block_(box,rows);
    if(kind==='raids'){
      const selector=guild84El_('select');
      for(const row of rows){const o=document.createElement('option');o.value=row[0];o.textContent=row[2]+' / '+row[3];selector.appendChild(o);}
      box.prepend(selector);
      for(const [status,label] of [['going','✅ Пойду'],['not_going','❌ Не пойду']]){
        const b=guild84El_('button',label);b.className='guild-action-btn-mini';b.onclick=async()=>{try{await guild84Call_({action:'guildRaidSignup84',raidId:selector.value,status});await guild84MemberLoad('raids');}catch(e){alert(e.message);}};box.prepend(b);
      }
    }
  }catch(e){box.textContent=e.message;}
}

// TEST86: timeline is read only and never trusts a client-supplied guild ID.
async function guild86ShowPlayerHistory(){
  const box=document.getElementById('guild84Result');if(!box)return;
  box.textContent='Выбор игрока...';
  try{
    const roster=await guild84Call_({action:'getMyGuildRoster'});
    const select=guild84El_('select');
    for(const nick of roster.nicks||[]){const o=document.createElement('option');o.value=nick;o.textContent=nick;select.appendChild(o);}
    const action=guild84El_('button','Показать историю');action.className='guild-action-btn-mini';
    const content=guild84El_('div');box.replaceChildren(guild84El_('h3','История развития персонажа'),select,action,content);
    action.onclick=async()=>{
      if(!select.value)return;
      content.textContent='Загрузка...';
      try{const r=await guild84Call_({action:'guildProfileTimeline86',nickname:select.value,limit:100});
        guild84Block_(content,r.rows||[]);content.prepend(guild84El_('div',r.historicalCoverage||''));
      }catch(e){content.textContent=e.message;}
    };
    if(select.value)action.click();
  }catch(e){box.textContent=e.message;}
}
// TEST86: produce an explicit, read-only browser JSON export. Never upload
// this data back to the server or overwrite the live table automatically.
async function guild86DownloadBackup(){
  const box=document.getElementById('guild84Result');if(!box)return;
  const guild=guild84Guild_(),scope=captureClientScope_({guild:true}),id=guild.id;
  const request=async payload=>{
    if(!clientScopeCurrent_(scope)||!window._myGuild||window._myGuild.id!==id)throw new Error('Гильдия или сессия изменились');
    const res=await apiRequest({...payload,guildId:id},scope),body=await res.json();
    if(!body.success)throw new Error(body.message||'Ошибка выгрузки');return body;
  };
  box.textContent='Подготовка безопасной выгрузки...';
  try{
    const list=await request({action:'guildBackupSections86'});
    const dump={kind:'RF-NEXT-GUILD-READONLY-BACKUP',version:'18.0-test87',guildId:id,
      exportedAt:new Date().toISOString(),sections:{},notes:list.omitted,warning:list.warning,consistentSnapshot:false,restorationSupported:false};
    let totalSize=0;
    for(const section of list.sections){
      let cursor=2,pages=0,table={headers:[],rows:[],missing:false};
      while(cursor!==null){
        if(++pages>2000)throw new Error('Слишком много страниц данных. Используйте экспорт через копию таблицы.');
        const page=await request({action:'guildBackupPage86',section,cursor});
        if(page.section!==section||!Array.isArray(page.rows)||!Array.isArray(page.headers)||page.nextCursor!==null&&!(Number.isInteger(page.nextCursor)&&page.nextCursor>cursor))throw new Error('Неверная страница выгрузки');
        table.headers=page.headers;table.missing=!!page.missing;table.rows.push(...page.rows);
        totalSize+=JSON.stringify(page.rows).length;if(totalSize>18000000)throw new Error('Выгрузка больше 18 МБ: создайте резервную копию Google Таблицы средствами Google Drive.');
        cursor=page.nextCursor;
      }
      dump.sections[section]=table;
      box.textContent='Выгрузка: '+section+' ('+table.rows.length+' строк)';
    }
    if(!clientScopeCurrent_(scope)||!window._myGuild||window._myGuild.id!==id)throw new Error('Сессия изменена');
    const blob=new Blob([JSON.stringify(dump,null,2)],{type:'application/json;charset=utf-8'}),url=URL.createObjectURL(blob);
    const link=document.createElement('a');link.href=url;link.download='RF-NEXT-GUILD-'+String(id).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,70)+'-'+new Date().toISOString().slice(0,10)+'.json';
    document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
    box.textContent='Файл выгружен. Сохраните его в безопасном месте. Автоматическое восстановление полной базы не включено.';
  }catch(e){box.textContent='Выгрузка не завершена: '+e.message;}
}

// TEST87: explicit reversal is offered ONLY for manual guild DKP adjustments.
// This UI uses textContent, never injects untrusted sheet fields as HTML.
async function guild87ShowManualCorrections(){
  const box=document.getElementById('guild84Result');if(!box)return;
  box.textContent='Загрузка корректировок DKP...';
  try{
    const result=await guild84Call_({action:'listGuildManualAdjustments87'});
    const title=guild84El_('h3','Исправление ошибочной ручной корректировки DKP');
    const hint=guild84El_('div','Только лидер гильдии. Отмена создаёт обратную операцию в журнале; исходная запись остаётся. Ставки аукционов и начисления за рейды здесь не отменяются.');
    const list=guild84El_('div');box.replaceChildren(title,hint,list);
    if(!result.entries||!result.entries.length){list.textContent='Нет недавних ручных корректировок.';return;}
    for(const entry of result.entries){
      const row=guild84El_('div');row.className='guild-dkp-panel';row.style.margin='6px 0';
      const details=guild84El_('div',`${entry.target}: ${entry.amount>0?'+':''}${entry.amount} DKP · ${entry.at||''} · ${entry.reason||''}`);
      details.style.overflowWrap='anywhere';row.appendChild(details);
      const button=guild84El_('button',entry.reversed?'Уже исправлено':'Проверить и исправить');
      button.className='guild-action-btn-mini';button.disabled=!!entry.reversed;
      button.onclick=async()=>{
        try{
          const preview=await guild84Call_({action:'previewGuildManualDkpReversal87',originalOperationId:entry.operationId});
          if(!preview.allowed)throw new Error(preview.reason||'Операция недоступна для отмены');
          const reason=prompt(`Исходная операция: ${entry.amount} DKP\nИгрок: ${preview.target}\nСейчас: ${preview.balance} DKP\nОбратная операция: ${preview.reverseAmount} DKP\nПосле: ${preview.after} DKP\n\nПричина (обязательно):`);
          if(!reason||!reason.trim())return;
          if(!confirm(`Применить ${preview.reverseAmount} DKP игроку ${preview.target}?\nБаланс изменится с ${preview.balance} до ${preview.after}.`))return;
          const operationId=crypto.randomUUID();
          const applied=await guild84Call_({action:'applyGuildManualDkpReversal87',originalOperationId:entry.operationId,
            operationId,expectedBalance:preview.balance,reason:reason.trim()});
          alert(applied.replayed?'Операция уже выполнена':'Отмена зарегистрирована. Новый баланс: '+applied.newBalance+' DKP');
          await guild87ShowManualCorrections();
        }catch(e){alert(e.message);}
      };
      row.appendChild(button);list.appendChild(row);
    }
  }catch(e){box.textContent=e.message;}
}

// TEST90: limited, guild-scoped, READ-ONLY financial audit, leader only.
async function guild90FinancialAuditPage(cursor=0){
  const box=document.getElementById('guild84Result');if(!box)return;
  if(!window._myGuild||window._myGuild.role!=='leader'){
    box.textContent='Проверка финансов доступна только лидеру своей гильдии.';return;
  }
  box.textContent='Проверка финансовой истории (без изменений DKP)...';
  try{
    const result=await guild84Call_({action:'getGuildFinancialIntegrity90',cursor,pageSize:4});
    const report=result.report;
    if(!report||report.readOnly!==true||report.productionModified!==false)throw new Error('Сервер не подтвердил режим только чтения');
    const title=guild84El_('h3','Проверка DKP и аукционов');
    const warning=guild84El_('div','Только диагностика. Данные не изменяются. Отчёт проверяет одну страницу игроков; для продолжения используйте кнопку ниже.');
    const meta=guild84El_('div',`Проверено игроков на странице: ${report.checks.owners}; историй: ${report.checks.historyEntries}; финансовых квитанций: ${report.checks.receipts}; аукционов: ${report.checks.auctions}.`);
    const status=guild84El_('div',`Статус: ${report.status}. Ошибок: ${report.counts.errors}, требуют проверки: ${report.counts.reviews}.`);
    const list=guild84El_('div');list.className='guild-dkp-panel';
    if(!report.issues.length)list.textContent='В проверенной области ошибок не обнаружено. Это не проверка всей базы.';
    else for(const entry of report.issues){
      const line=guild84El_('div',`${entry.severity==='error'?'⛔':'⚠️'} ${entry.code}${entry.ref?' ('+entry.ref+')':''}`);
      line.style.overflowWrap='anywhere';list.appendChild(line);
    }
    box.replaceChildren(title,warning,meta,status,list);
    if(report.issuesTruncated)box.appendChild(guild84El_('div','Список проблем сокращён; полная сверка требует отдельной проверки резервной копии.'));
    if(report.nextCursor!==null){
      const next=guild84El_('button','Проверить следующих игроков');next.className='guild-action-btn-mini';
      next.onclick=()=>guild90FinancialAuditPage(report.nextCursor);box.appendChild(next);
    }
    const restart=guild84El_('button','Начать с первой страницы');restart.className='guild-action-btn-mini';restart.onclick=()=>guild90FinancialAuditPage(0);box.appendChild(restart);
  }catch(e){box.textContent='Проверка недоступна: '+(e.message||'неизвестная ошибка');}
}

// TEST91: leader-only READ-ONLY inspection of one auction. DOM is populated
// with textContent, not untrusted HTML. No mutation buttons are offered.
async function guild91ShowAuctionCase(){
  const box=document.getElementById('guild84Result');if(!box)return;
  if(!window._myGuild||window._myGuild.role!=='leader'){
    box.textContent='Диагностика аукциона доступна только лидеру гильдии.';return;
  }
  box.textContent='Загрузка аукционов гильдии...';
  try{
    const result=await guild84Call_({action:'listGuildAuctions'});
    const options=(result.auctions||[]).slice(0,1000);
    const title=guild84El_('h3','Проверка отдельного аукциона');
    const warning=guild84El_('div','Только чтение. Никаких списаний или возвратов DKP. Проверяется история текущего победителя, но не полный финансовый архив гильдии.');
    const select=guild84El_('select');
    for(const a of options){
      const opt=document.createElement('option');opt.value=a.id;
      opt.textContent=String(a.item||a.id)+' · '+String(a.status)+' · '+String(a.id);
      select.appendChild(opt);
    }
    const run=guild84El_('button','Проверить выбранный лот');run.className='guild-action-btn-mini';
    const output=guild84El_('div');box.replaceChildren(title,warning,select,run,output);
    if(!options.length){run.disabled=true;output.textContent='В гильдии пока нет аукционов.';return;}
    run.onclick=async()=>{
      const currentId=select.value;
      if(!currentId)return;
      run.disabled=true;output.textContent='Проверка финансового следа аукциона...';
      try{
        const response=await guild84Call_({action:'inspectGuildAuctionCase91',auctionId:currentId});
        if(select.value!==currentId)return;
        const r=response.report;
        if(!r||r.readOnly!==true||r.productionModified!==false)throw new Error('Сервер не подтвердил режим чтения');
        const details=guild84El_('div',`Лот: ${r.item} · ${r.status}. Победитель: ${r.winner||'нет'}. Ставка: ${r.bid}; резерв: ${r.heldDkp} DKP. Записей истории: ${r.checks.ownerHistory}, ставок: ${r.checks.bids}.`);
        const net=guild84El_('div',`Проверенная сумма операций победителя: ${r.historyNet===null?'не удалось определить':r.historyNet+' DKP'}. Ожидается: ${r.expectedNet===null?'не установлено':r.expectedNet+' DKP'}.`);
        const state=guild84El_('div',`Статус: ${r.status==='no_issues_in_checked_scope'?'Нет найденных расхождений в проверенной части':r.status}. Ошибок: ${r.counts.errors}, замечаний: ${r.counts.reviews}.`);
        const list=guild84El_('div');list.className='guild-dkp-panel';
        for(const issue of r.issues||[])list.appendChild(guild84El_('div',(issue.severity==='error'?'⛔ ':'⚠️ ')+issue.code));
        if(!r.issues?.length)list.textContent='В пределах проверки замечания не найдены.';
        output.replaceChildren(details,net,state,list,guild84El_('div',r.warning||''));
      }catch(e){if(select.value===currentId)output.textContent='Проверка не завершена: '+(e.message||'ошибка');}
      finally{run.disabled=false;}
    };
  }catch(e){box.textContent='Не удалось открыть список аукционов: '+e.message;}
}


// TEST92: read-only, guild-leader-only whole-lot lifecycle (all bidders).
// Never insert untrusted item/nickname text as HTML.
async function guild92ShowAuctionLifecycle(){
  const box=document.getElementById('guild84Result');if(!box)return;
  if(!window._myGuild||window._myGuild.role!=='leader'){
    box.textContent='Доступно только лидеру своей гильдии.';return;
  }
  box.textContent='Загрузка аукционов...';
  try{
    const data=await guild84Call_({action:'listGuildAuctions'});
    const auctions=(data.auctions||[]).slice(0,1000);
    const title=guild84El_('h3','Проверка всех ставок одного аукциона');
    const help=guild84El_('div','Только диагностика. Суммы DKP не меняются. Записи до TEST92 без связанной квитанции отмечаются как непроверенные.');
    const select=guild84El_('select');
    for(const a of auctions){const o=document.createElement('option');o.value=a.id;o.textContent=String(a.item||a.id)+' · '+String(a.status)+' · '+String(a.id);select.appendChild(o);}
    const run=guild84El_('button','Проверить все ставки');run.className='guild-action-btn-mini';
    const output=guild84El_('div');box.replaceChildren(title,help,select,run,output);
    if(!auctions.length){run.disabled=true;output.textContent='Нет аукционов для проверки.';return;}
    run.onclick=async()=>{
      const auctionId=select.value;if(!auctionId)return;
      run.disabled=true;output.textContent='Проверяем ставки и историю DKP...';
      try{
        const answer=await guild84Call_({action:'inspectGuildAuctionLifecycle92',auctionId});
        if(select.value!==auctionId)return;
        const r=answer.report;
        if(!r||r.readOnly!==true||r.productionModified!==false)throw new Error('Сервер не подтвердил режим чтения');
        const summary=guild84El_('div',`Лот: ${r.item} · ${r.status}. Победитель: ${r.winner||'нет'}. Резерв: ${r.heldDkp} DKP.`);
        const counts=guild84El_('div',`Ставок: ${r.checks.bids}; квитанций TEST92: ${r.checks.bidReceipts}; старых без связи: ${r.checks.legacyBids}; проверено игроков: ${r.checks.playersChecked}.`);
        const status=guild84El_('div',`Состояние: ${r.status==='no_issues_in_checked_scope'?'Расхождений в проверенной области не найдено':r.status}. Ошибок: ${r.counts.errors}; замечаний: ${r.counts.reviews}.`);
        const people=guild84El_('div');people.className='guild-dkp-panel';
        for(const p of r.players||[]){people.appendChild(guild84El_('div',`${p.nickname} · ставок: ${p.acceptedBids} · операции DKP: ${p.historyComplete?p.net:'неполная история'} · ожидается: ${p.expectedNet===null?'не определено':p.expectedNet}`));}
        const issues=guild84El_('div');issues.className='guild-dkp-panel';
        for(const it of r.issues||[]){issues.appendChild(guild84El_('div',(it.severity==='error'?'⛔ ':'⚠️ ')+it.code+(it.player?' · '+it.player:'')));}
        if(!r.issues?.length)issues.textContent='В проверенных данных замечаний не найдено.';
        output.replaceChildren(summary,counts,status,guild84El_('h4','Участники'),people,guild84El_('h4','Замечания'),issues,guild84El_('div',r.warning||''));
        if(r.issuesTruncated)output.appendChild(guild84El_('div','Часть замечаний скрыта из-за лимита отчёта.'));
      }catch(e){if(select.value===auctionId)output.textContent='Не удалось завершить проверку: '+(e.message||'ошибка');}
      finally{run.disabled=false;}
    };
  }catch(e){box.textContent='Не удалось загрузить список аукционов: '+(e.message||'ошибка');}
}

// TEST93: paged, read-only overview of every auction in the current guild.
// This does not certify balances or substitute for the per-lot TEST92 history check.
async function guild93ShowAuctionPortfolio(offset=0,onlyProblems=false){
  const box=document.getElementById('guild84Result');if(!box)return;
  if(!window._myGuild||window._myGuild.role!=='leader'){
    box.textContent='Доступно только лидеру своей гильдии.';return;
  }
  box.textContent='Проверяем структуру аукционов гильдии...';
  try{
    const response=await guild84Call_({action:'inspectGuildAuctionPortfolio93',offset,limit:30,onlyProblems});
    const r=response.report;
    if(!r||r.readOnly!==true||r.productionModified!==false||r.verified!==false)throw new Error('Сервер не подтвердил режим безопасной диагностики');
    const title=guild84El_('h3','Аудит аукционов своей гильдии');
    const warning=guild84El_('div',r.warning||'Отчёт не изменяет DKP.');
    const totals=guild84El_('div',`Всего лотов: ${r.summary.lots}. Ставок: ${r.summary.bids}. Новых квитанций: ${r.summary.bidReceipts}. Старых или несвязанных ставок: ${r.summary.legacyBids}. Лотов с ошибками: ${r.summary.lotsWithErrors}.`);
    const summary=guild84El_('div',`Статус: ${r.status}. Ошибок: ${r.summary.errors}; замечаний: ${r.summary.reviews}. ${r.complete?'Все доступные таблицы просмотрены в установленных пределах.':'Проверка НЕПОЛНАЯ: отсутствует или повреждён один из журналов.'}`);
    const tools=guild84El_('div');tools.className='guild-actions-bar';
    const filter=guild84El_('button',onlyProblems?'Показать все лоты':'Только проблемные');filter.className='guild-action-btn-mini';
    filter.onclick=()=>guild93ShowAuctionPortfolio(0,!onlyProblems);tools.appendChild(filter);
    const list=guild84El_('div');
    for(const entry of r.items||[]){
      const panel=guild84El_('div');panel.className='guild-dkp-panel';panel.style.margin='8px 0';
      const main=guild84El_('div',`${entry.item||entry.auctionId} · ${entry.status} · ${entry.auctionId} · ${entry.acceptedBids} ставок · ${entry.receipts} квитанций · ${entry.legacyBids} без связи`);
      const problem=guild84El_('div',`Ошибок: ${entry.errors}, замечаний: ${entry.reviews}. Победитель: ${entry.winner||'нет'}. Резерв: ${entry.heldDkp} DKP.`);
      panel.append(main,problem);
      for(const issue of entry.issues||[])panel.appendChild(guild84El_('div',(issue.severity==='error'?'⛔ ':'⚠️ ')+issue.code));
      if(entry.issuesTruncated)panel.appendChild(guild84El_('div','Показаны только первые замечания этого лота.'));
      const detail=guild84El_('button','Проверить финансовую историю этого лота');detail.className='guild-action-btn-mini';
      detail.onclick=()=>guild93OpenAuctionLifecycle_(entry.auctionId);
      panel.appendChild(detail);list.appendChild(panel);
    }
    if(!r.items?.length)list.textContent='Лотов по выбранному фильтру нет.';
    const page=guild84El_('div',`Показано ${r.items.length} из ${r.totalMatching}; позиция ${r.offset+1}.`);
    const nav=guild84El_('div');nav.className='guild-actions-bar';
    if(r.offset>0){const prev=guild84El_('button','← Назад');prev.className='guild-action-btn-mini';prev.onclick=()=>guild93ShowAuctionPortfolio(Math.max(0,r.offset-r.limit),onlyProblems);nav.appendChild(prev);}
    if(r.nextOffset!==null){const next=guild84El_('button','Далее →');next.className='guild-action-btn-mini';next.onclick=()=>guild93ShowAuctionPortfolio(r.nextOffset,onlyProblems);nav.appendChild(next);}
    const others=guild84El_('div');
    for(const code of r.globalIssues||[])others.appendChild(guild84El_('div','⚠️ '+code));
    box.replaceChildren(title,summary,totals,warning,tools,others,list,page,nav);
  }catch(e){box.textContent='Не удалось проверить аукционы: '+(e.message||'ошибка');}
}
// Show an explicit link to the existing one-lot diagnostic; do not make a
// silent financial write or assume all unlinked legacy bids can be repaired.
async function guild93OpenAuctionLifecycle_(auctionId){
  await guild92ShowAuctionLifecycle();
  const select=document.querySelector('#guild84Result select');
  if(select){select.value=auctionId;const run=document.querySelector('#guild84Result button');if(run&&select.value===auctionId)run.click();}
}

// TEST95: explain a blocked ACTIVE auction reserve without making writes.
async function guild95ShowReservePreflight(){
  const box=document.getElementById('guild84Result');if(!box)return;
  if(!window._myGuild||window._myGuild.role!=='leader'){
    box.textContent='Доступно только лидеру своей гильдии.';return;
  }
  box.textContent='Загружаем активные лоты...';
  try{
    const result=await guild84Call_({action:'listGuildAuctions'});
    const auctions=(result.auctions||[]).filter(a=>a.status==='active').slice(0,1000);
    const title=guild84El_('h3','Проверка резерва DKP перед торгами');
    const help=guild84El_('div','Только диагностика текущего победителя: ни DKP, ни ставки, ни состояние лота не меняются.');
    const select=guild84El_('select');
    for(const a of auctions){const o=document.createElement('option');o.value=a.id;
      o.textContent=String(a.item||a.id)+' · '+String(a.id);select.appendChild(o);}
    const run=guild84El_('button','Проверить резерв');run.className='guild-action-btn-mini';
    const output=guild84El_('div');box.replaceChildren(title,help,select,run,output);
    if(!auctions.length){run.disabled=true;output.textContent='Активных аукционов нет.';return;}
    run.onclick=async()=>{
      const auctionId=select.value;if(!auctionId)return;
      run.disabled=true;output.textContent='Проверяем текущий резерв...';
      try{
        const answer=await guild84Call_({action:'inspectGuildAuctionReserve95',auctionId});
        if(select.value!==auctionId)return;
        const r=answer.report;
        if(!r||r.readOnly!==true||r.productionModified!==false||r.verified!==false)
          throw new Error('Сервер не подтвердил режим безопасной проверки');
        const status=r.inspection==='checked_in_scope'?'В проверенной части расхождений нет':
          r.inspection==='blocked'?'Аукцион заблокирован до разбора':'Проверка не применима';
        const summary=guild84El_('div',`Лот: ${r.item} · ${r.auctionId}. Победитель: ${r.winner||'нет'}. Резерв: ${r.heldDkp} DKP.`);
        const verdict=guild84El_('div',`Результат: ${status}. Проверено ставок победителя: ${r.acceptedBidsChecked}.`);
        const problem=guild84El_('div',r.problem?r.problem+(r.issueCode?' ['+r.issueCode+']':''):'');
        const next=guild84El_('div',r.nextStep||'');
        const detail=guild84El_('button','Подробная сверка всех ставок');detail.className='guild-action-btn-mini';
        detail.onclick=()=>guild93OpenAuctionLifecycle_(r.auctionId);
        output.replaceChildren(summary,verdict,problem,next,guild84El_('div',r.warning||''),detail);
      }catch(e){if(select.value===auctionId)output.textContent='Проверка не завершена: '+(e.message||'ошибка');}
      finally{run.disabled=false;}
    };
  }catch(e){box.textContent='Не удалось открыть список лотов: '+(e.message||'ошибка');}
}
