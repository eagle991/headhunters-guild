// ============================================================
// 💰 ГИЛЬДЕЙСКАЯ ЭКОНОМИКА
// ============================================================

// TEST 24: the personal financial history is always scoped to the authenticated actor.
function handleGetGuildDKP(data) {
  return createResponse({success:true,data:guildLegacyOwnBalance_(data)});
}
function handleGetGuildDKPHistory(data) {
  const members=guildLegacyBalanceRows_(data.guildId).map(({nickname,balance})=>({nickname,balance}));
  members.sort((a,b)=>b.balance-a.balance||a.nickname.localeCompare(b.nickname));
  return createResponse({success:true,members});
}

function handleAdjustGuildDKP(data) {
  const guildId = data.guildId;
  const requester = data.requester;
  const targetPlayer = data.targetPlayer;
  const amount = data.amount;
  const reason = data.reason == null || data.reason === "" ? "Ручная корректировка" : data.reason;

  if ((typeof amount !== "number" && typeof amount !== "string") || !String(amount).trim() || !Number.isFinite(Number(amount)) || Number(amount) === 0 || Math.abs(Number(amount)) > 1000000000) {
    return createResponse({ success: false, message: 'Неверная сумма' });
  }

  const actor=guildMembership_(requester),target=guildMembership_(targetPlayer);
  if(!actor||actor[0]!==guildId||!['leader','officer'].includes(actor[2])||actor[2]==='officer'&&!guildOfficerPermissions_(actor).includes('dkp'))return createResponse({success:false,message:'Требуются права начисления DKP'});
  if(!target||target[0]!==guildId)return createResponse({success:false,message:'Игрок не состоит в гильдии'});
  const op=guildFinancialOperation_(data,'adjustGuildDKP',actor,target,Number(amount),reason);
  if(op.replayed)return guildFinancialSuccess_(op,'DKP уже изменено');

  const guildDkpSheet = getSheet('GuildDKP', ['Nickname', 'GuildID', 'Balance', 'History']);
  const values = guildDkpSheet.getDataRange().getValues();
  guildCheckBoundBalances_(values,guildId);
  let found = false, update = null;
  if(values.slice(1).filter(r=>r[1]===guildId&&String(r[0]).toLowerCase()===String(targetPlayer).toLowerCase()).length!==1)return createResponse({success:false,message:"Неоднозначный баланс"});

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0] || '').toLowerCase() === String(targetPlayer).toLowerCase() && values[i][1] === guildId) {
      const balance = Number(values[i][2]);
      const newBalance = balance + Number(amount);
      const settings = getGuildSettingsData(guildId);

      if (newBalance < 0 && !settings.allow_negative_balance) {
        return createResponse({ success: false, message: 'Баланс не может быть отрицательным' });
      }

      if (!Number.isFinite(newBalance)) return createResponse({success:false,message:"Invalid balance"});

      let history = [];
      try { history = guildDkpHistoryRead_(values[i]); } catch(e) { return createResponse({success:false,message:'Invalid DKP history'}); }
      if (!Array.isArray(history)) return createResponse({success:false,message:'Invalid DKP history'});

      history.push({
        type: Number(amount) > 0 ? 'guild_manual_add' : 'guild_manual_sub',
        amount: Number(amount),
        reason: reason,
        operationId: op.id,
        adjustedBy: requester,
        date: new Date().toISOString()
      });

      update = guildDkpHistoryRequests_(guildDkpSheet,i+1,values[i],newBalance,history);
      found = true;
      break;
    }
  }

  if (!found) return createResponse({ success: false, message: 'Запись DKP не найдена' });

  const transSheet = getSheet('GuildTransactions', ['GuildID', 'PlayerName', 'Amount', 'Type', 'Date', 'Reason']);
  const transaction = guildHistoryRecord_(transSheet,'GuildTransactions',[
    guildId, targetPlayer, Math.abs(Number(amount)),
    Number(amount) > 0 ? 'manual_add' : 'manual_sub',
    new Date().toISOString(), reason
  ]);
  guildAtomicWrite_([...update,guildAppendRequest_(transSheet,transaction),op.request]);

  createNotification(targetPlayer, 'guild_dkp_change', '💰 Ваш баланс DKP в гильдии изменён: ' + (amount > 0 ? '+' : '') + amount + ' DKP', guildId);
  return guildFinancialSuccess_(op,'DKP изменено');
}

function handleCreateGuildEvent(data) {
  const guildId = data.guildId;
  const creator = data.creator;
  const name = data.name;
  const dkp = data.dkp;
  const description = data.description;

  if (!guildId || !creator || typeof name !== 'string' || !name.trim() || /^\s*=/.test(name) || !validSettingNumber_(dkp,0,1000000000,false)) {
    return createResponse({ success: false, message: 'Заполните все поля' });
  }

  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  let role = null;

  for (let i = 1; i < members.length; i++) {
    if (members[i][0] === guildId && String(members[i][1] || '').toLowerCase() === String(creator).toLowerCase()) {
      role = members[i][2];
      break;
    }
  }

  if (role !== 'leader' && role !== 'officer') {
    return createResponse({ success: false, message: 'Только лидер или офицер' });
  }

  const eventsSheet = getSheet('GuildEvents', ['ID', 'GuildID', 'Name', 'DKP', 'Description', 'CreatedBy', 'CreatedAt']);
  const id = 'GEVT_' + new Date().getTime();
  eventsSheet.appendRow([id, guildId, name, Number(dkp), description || '', creator, new Date()]);

  return createResponse({ success: true, message: '✅ Мероприятие создано', eventId: id });
}

function handleGetGuildEvents(data) {
  const guildId = data.guildId;
  const eventsSheet = getSheet('GuildEvents', ['ID', 'GuildID', 'Name', 'DKP', 'Description', 'CreatedBy', 'CreatedAt']);
  const events = eventsSheet.getDataRange().getValues();
  const result = [];

  for (let i = 1; i < events.length; i++) {
    if (events[i][1] === guildId) {
      result.push({
        id: events[i][0],
        guildId: events[i][1],
        name: events[i][2],
        dkp: Number(events[i][3]) || 0,
        description: events[i][4] || '',
        createdBy: events[i][5],
        createdAt: events[i][6] ? new Date(events[i][6]).toLocaleString('ru-RU') : ''
      });
    }
  }

  result.sort(function(a, b) { return new Date(b.createdAt) - new Date(a.createdAt); });
  return createResponse({ success: true, events: result });
}

function handleUpdateGuildEvent(data) {
  const eventId = data.eventId;
  const guildId = data.guildId;
  const requester = data.requester;
  const newName = data.newName;
  const newDkp = data.newDkp;
  const newDescription = data.newDescription;
  if ((newName!==undefined&&(typeof newName!=='string'||!newName.trim()||/^\s*=/.test(newName))) || (newDkp!==undefined&&!validSettingNumber_(newDkp,0,1000000000,false))) return createResponse({success:false,message:'Некорректное мероприятие'});

  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  let role = null;

  for (let i = 1; i < members.length; i++) {
    if (members[i][0] === guildId && String(members[i][1] || '').toLowerCase() === String(requester).toLowerCase()) {
      role = members[i][2];
      break;
    }
  }

  if (role !== 'leader' && role !== 'officer') {
    return createResponse({ success: false, message: 'Недостаточно прав' });
  }

  const eventsSheet = getSheet('GuildEvents', ['ID', 'GuildID', 'Name', 'DKP', 'Description', 'CreatedBy', 'CreatedAt']);
  const events = eventsSheet.getDataRange().getValues();

  for (let i = 1; i < events.length; i++) {
    if (events[i][0] === eventId && events[i][1] === guildId) {
      if (newName) eventsSheet.getRange(i + 1, 3).setValue(newName);
      if (newDkp !== undefined) eventsSheet.getRange(i + 1, 4).setValue(Number(newDkp));
      if (newDescription !== undefined) eventsSheet.getRange(i + 1, 5).setValue(newDescription);
      return createResponse({ success: true, message: '✅ Мероприятие обновлено' });
    }
  }

  return createResponse({ success: false, message: 'Мероприятие не найдено' });
}

function handleDeleteGuildEvent(data) {
  const eventId = data.eventId;
  const guildId = data.guildId;
  const requester = data.requester;

  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  let role = null;

  for (let i = 1; i < members.length; i++) {
    if (members[i][0] === guildId && String(members[i][1] || '').toLowerCase() === String(requester).toLowerCase()) {
      role = members[i][2];
      break;
    }
  }

  if (role !== 'leader' && role !== 'officer') {
    return createResponse({ success: false, message: 'Недостаточно прав' });
  }

  const eventsSheet = getSheet('GuildEvents', ['ID', 'GuildID', 'Name', 'DKP', 'Description', 'CreatedBy', 'CreatedAt']);
  const events = eventsSheet.getDataRange().getValues();

  for (let i = 1; i < events.length; i++) {
    if (events[i][0] === eventId && events[i][1] === guildId) {
      eventsSheet.deleteRow(i + 1);
      return createResponse({ success: true, message: '✅ Мероприятие удалено' });
    }
  }

  return createResponse({ success: false, message: 'Мероприятие не найдено' });
}

function handleGetGuildSettings(data) {
  const guildId = data.guildId;
  return createResponse({ success: true, settings: getGuildSettingsData(guildId) });
}

function handleSaveGuildSettings(data) {
  const guildId = data.guildId;
  const requester = data.requester;
  const settings = data.settings;
  if (!settings || typeof settings !== 'object' || Array.isArray(settings) || Object.keys(settings).some(k => k==='penalty_enabled_since'||!validGuildSetting_(k,settings[k]))) return createResponse({success:false,message:'Некорректные настройки'});

  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  let role = null;

  for (let i = 1; i < members.length; i++) {
    if (members[i][0] === guildId && String(members[i][1] || '').toLowerCase() === String(requester).toLowerCase()) {
      role = members[i][2];
      break;
    }
  }

  if (role !== 'leader') {
    return createResponse({ success: false, message: 'Только лидер' });
  }

  const previous=getGuildSettingsData(guildId);
  if(settings.penalty_enabled===true&&(!previous.penalty_enabled||!previous.penalty_enabled_since))settings.penalty_enabled_since=new Date().toISOString();
  const sheet = getSheet('GuildSettings', ['GuildID', 'Key', 'Value']);
  const values = sheet.getDataRange().getValues();

  for (const key in settings) {
    let found = false;
    for (let i = 1; i < values.length; i++) {
      if (values[i][0] === guildId && values[i][1] === key) {
        sheet.getRange(i + 1, 3).setValue(JSON.stringify(settings[key]));
        found = true;
        break;
      }
    }
    if (!found) sheet.appendRow([guildId, key, JSON.stringify(settings[key])]);
  }

  return createResponse({ success: true, message: '✅ Настройки сохранены' });
}

function handleSubmitGuildDKP(data) {
  const guildId = data.guildId;
  const submitter = data.submitter;
  const eventId = data.eventId;
  const event = dkpEventSnapshot(eventId, guildId);
  if (!guildId || !event) return createResponse({success:false, message:"Мероприятие не найдено"});
  const eventName = event.name;
  const eventDkp = event.dkp;
  const screenshotIds = data.screenshotIds;


  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  const allowed = guildRoster_(guildId);
  const recognizedNicks = validatedDkpNicks(data.recognizedNicks, allowed);
  if (!recognizedNicks || !validatedDkpNicks([submitter], allowed)) return createResponse({success:false, message:'Некорректный список участников или отправитель'});

  const sheet = getSheet('GuildDKPSubmissions', ['ID', 'GuildID', 'Submitter', 'EventID', 'EventName', 'EventDKP', 'Screenshots', 'Nicks', 'Status', 'Date', 'RosterSnapshot']);
  const screenshots = screenshotGroups_(getSheet('GuildScreenshots',guildScreenshotHeaders_()).getDataRange().getValues().slice(1),'guild');
  if (!Array.isArray(screenshotIds) || new Set(screenshotIds).size !== screenshotIds.length || screenshotIds.some(id=>!screenshots.has(id)||screenshots.get(id).row[1]!==guildId||screenshots.get(id).row[2]!==submitter) || (getGuildSettingsData(guildId).require_screenshots && !screenshotIds.length)) return createResponse({success:false,message:'Скриншоты отсутствуют или недоступны'});
  const used = new Set();
  for (const r of sheet.getDataRange().getValues().slice(1)) if (r[1]===guildId && r[8]!=='rejected') { const ids=JSON.parse(r[6]||'[]'); ids.forEach(id=>used.add(id)); }
  if (screenshotIds.some(id=>used.has(id))) return createResponse({success:false,message:'Скриншот уже использован'});
  const id = 'GDKP_' + Utilities.getUuid();

  sheet.appendRow([
    id, guildId, submitter, eventId, eventName, Number(eventDkp) || 0,
    JSON.stringify(screenshotIds || []),
    JSON.stringify(recognizedNicks || []),
    'pending', new Date(), JSON.stringify(guildAttendanceSnapshot_(guildId))
  ]);

  for (let i = 1; i < members.length; i++) {
    if (members[i][0] === guildId && (members[i][2] === 'leader' || members[i][2] === 'officer')) {
      createNotification(members[i][1], 'admin_dkp_pending', '📋 Новая заявка DKP в гильдии от ' + submitter + ' на "' + eventName + '"', id);
    }
  }

  return createResponse({ success: true, message: 'Заявка отправлена на проверку' });
}

function handleGetGuildPendingDKP(data) {
  const guildId = data.guildId;
  const sheet = getSheet('GuildDKPSubmissions', ['ID', 'GuildID', 'Submitter', 'EventID', 'EventName', 'EventDKP', 'Screenshots', 'Nicks', 'Status', 'Date', 'RosterSnapshot']);
  const sc = getSheet('GuildScreenshots',guildScreenshotHeaders_());
  const values = sheet.getDataRange().getValues();
  const scMap = screenshotGroups_(sc.getDataRange().getValues().slice(1),'guild');

  const pending = [];

  for (let i = 1; i < values.length; i++) {
    if (values[i][1] === guildId && values[i][8] === 'pending') {
      let sids = [];
      let nicks = [];
      try { sids = values[i][6] ? JSON.parse(values[i][6]) : []; } catch(e) {}
      try { nicks = values[i][7] ? JSON.parse(values[i][7]) : []; } catch(e) {}

      pending.push({
        id: values[i][0],
        submitter: values[i][2],
        eventId: values[i][3],
        eventName: values[i][4],
        eventDkp: values[i][5],
        screenshots: sids.map(id=>scMap.get(id)).filter(x=>x&&x.row[1]===guildId&&x.row[2]===values[i][2]).map(x=>x.image),
        screenshotIds: sids,
        nicks: nicks,
        date: values[i][9] ? new Date(values[i][9]).toLocaleString('ru-RU') : ''
      });
    }
  }

  return createResponse({ success: true, submissions: pending });
}

function handleApproveGuildDKP(data) {
  const submissionId = data.submissionId;
  const guildId = data.guildId;
  const approver = data.approver;

  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  let role = null;

  for (let i = 1; i < members.length; i++) {
    if (members[i][0] === guildId && String(members[i][1] || '').toLowerCase() === String(approver).toLowerCase()) {
      role = members[i][2];
      break;
    }
  }

  if (role !== 'leader' && role !== 'officer') {
    return createResponse({ success: false, message: 'Недостаточно прав' });
  }

  const subSheet = getSheet('GuildDKPSubmissions', ['ID', 'GuildID', 'Submitter', 'EventID', 'EventName', 'EventDKP', 'Screenshots', 'Nicks', 'Status', 'Date', 'RosterSnapshot']);
  const subs = subSheet.getDataRange().getValues();
  let submission = null;
  let subRow = -1;

  for (let i = 1; i < subs.length; i++) {
    if (subs[i][0] === submissionId && subs[i][1] === guildId) {
      submission = subs[i];
      subRow = i + 1;
      break;
    }
  }

  if (!submission || subs.slice(1).filter(r=>r[0]===submissionId&&r[1]===guildId).length!==1) return createResponse({ success: false, message: 'Заявка не найдена или неоднозначна' });

  if (submission[8] !== 'pending') return createResponse({ success: false, message: 'Заявка уже обработана' });
  const allowed = guildRoster_(guildId);
  const nicks = validateStoredDkpSubmission(submission, true, allowed);
  if (!nicks) return createResponse({success:false, message:'Некорректные данные заявки'});

  const baseDkp = Number(submission[5]) || 0;
  const eventName = submission[4];
  const eventId = submission[3];
  const guildDkpSheet = getSheet('GuildDKP', ['Nickname', 'GuildID', 'Balance', 'History']);
  const gDkp = guildDkpSheet.getDataRange().getValues();
  guildCheckBoundBalances_(gDkp,guildId);
  const results = [];

  const requests=[];
  const transSheet=getSheet('GuildTransactions',['GuildID','PlayerName','Amount','Type','Date','Reason']);
  const now=new Date().toISOString();
  if (!Number.isFinite(baseDkp) || baseDkp < 0 || baseDkp > 1000000000) return createResponse({success:false,message:'Некорректная награда'});
  for (const nick of nicks) {
    const matches=gDkp.map((r,i)=>({r,i})).slice(1).filter(x=>x.r[1]===guildId && String(x.r[0]).toLowerCase()===nick.toLowerCase());
    if(matches.length!==1) return createResponse({success:false,message:'Неоднозначный или отсутствующий баланс: '+nick});
    const {r,i}=matches[0];
    const balance=Number(r[2]);
    let history; try {history=guildDkpHistoryRead_(r);} catch(e) {return createResponse({success:false,message:'Повреждённая история DKP'});}
    if(!Array.isArray(history)||!Number.isFinite(balance)||!Number.isFinite(balance+baseDkp)||history.some(h=>h.submissionId===submissionId)) return createResponse({success:false,message:'Некорректный баланс или повторное начисление'});
    history.push({type:'guild_event_earn',amount:baseDkp,event:eventName,eventId:eventId,submissionId:submissionId,date:now});
    requests.push(...guildDkpHistoryRequests_(guildDkpSheet,i+1,r,balance+baseDkp,history,requests));
    results.push({nick:nick,newBalance:balance+baseDkp});
  }
  requests.push(guildCellUpdate_(subSheet,subRow,9,['approved']));
  requests.push({appendCells:{sheetId:transSheet.getSheetId(),rows:guildHistoryRecords_(transSheet,'GuildTransactions',results.map(r=>[guildId,r.nick,baseDkp,'event_earn',now,'Мероприятие: '+eventName+' ['+submissionId+']'])).map(record=>({values:record.map(v=>({userEnteredValue:typeof v==='number'?{numberValue:v}:{stringValue:String(v)}}))})),fields:'userEnteredValue'}});
  const attendanceRequest=guildAttendanceApprovalRequest_(submission,nicks,now);
  if(attendanceRequest)requests.push(attendanceRequest);
  guildAtomicWrite_(requests);

  return createResponse({
    success: true,
    message: '✅ Начислено DKP ' + results.length + ' игрокам',
    results: results
  });
}

function handleRejectGuildDKP(data) {
  const submissionId = data.submissionId;
  const guildId = data.guildId;
  const requester = data.requester;

  const membersSheet = getSheet('GuildMembers', ['GuildID', 'PlayerName', 'Role', 'JoinedAt']);
  const members = membersSheet.getDataRange().getValues();
  let role = null;

  for (let i = 1; i < members.length; i++) {
    if (members[i][0] === guildId && String(members[i][1] || '').toLowerCase() === String(requester).toLowerCase()) {
      role = members[i][2];
      break;
    }
  }

  if (role !== 'leader' && role !== 'officer') {
    return createResponse({ success: false, message: 'Недостаточно прав' });
  }

  const subSheet = getSheet('GuildDKPSubmissions', ['ID', 'GuildID', 'Submitter', 'EventID', 'EventName', 'EventDKP', 'Screenshots', 'Nicks', 'Status', 'Date', 'RosterSnapshot']);
  const subs = subSheet.getDataRange().getValues();

  for (let i = 1; i < subs.length; i++) {
    if (subs[i][0] === submissionId && subs[i][1] === guildId) {
      if (subs[i][8] !== 'pending') return createResponse({ success: false, message: 'Заявка уже обработана' });
      subSheet.getRange(i + 1, 9).setValue('rejected');
      return createResponse({ success: true, message: '✅ Заявка отклонена' });
    }
  }

  return createResponse({ success: false, message: 'Заявка не найдена' });
}

