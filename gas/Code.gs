// ============================================================
// 🚪 DOPOST — МАРШРУТИЗАТОР (ПОЛНАЯ ВЕРСИЯ С ТАЙМЕРАМИ)
// ============================================================

function doPost(e) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return createResponse({success:false,message:'Сервер занят. Повторите запрос.'});
  requestSpreadsheet_ = null;
  try {
    if (guildMigrationPaused_()) return createResponse({success:false,code:'MIGRATION_MAINTENANCE',message:'Сайт временно закрыт на обслуживание базы. Повторите запрос после завершения миграции.'});
    if (!guildRuntimeActivated_()) return createResponse({success:false,code:'RUNTIME_NOT_READY',message:'Сайт ещё не активирован. Владелец должен завершить проверку базы и установку фоновых задач.'});
    return dispatchRequest_(e);
  }
  finally { try { SpreadsheetApp.flush(); } finally { requestSpreadsheet_ = null; lock.releaseLock(); } }
}

