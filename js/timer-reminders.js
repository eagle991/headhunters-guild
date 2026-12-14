// RF ONLINE NEXT — five-minute alerts for authenticated players (TEST75-v12).
// Local notifications work with the site open. Background push requires a
// configured OneSignal application and a server time-driven trigger.
let timerReminderTimeZoneV18 = 'Europe/Riga';
let timerReminderStateV18 = {user:null, enabled:false, loaded:false, disabledTimerIds:new Set(), eventChoicesAvailable:false, pushAvailable:false, appId:null, pushExternalId:null, localOnly:false};
let timerReminderStatusPromiseV18 = null;
let timerReminderPushSdkPromiseV18 = null;
let timerReminderPushSdkV18 = null;
// A temporary backend mismatch must not disable alerts in the open browser.
// Local preferences never authorize any server action, nor imply remote push.
const timerReminderLocalPrefixV18_ = 'rf_timer_alerts_local_v2:';
function timerReminderLocalKeyV18_(user) { return timerReminderLocalPrefixV18_ + String(user || '').trim().toLowerCase(); }
function timerReminderReadLocalV18_(user) {
    try {
        const raw=localStorage.getItem(timerReminderLocalKeyV18_(user));
        if(!raw) return null;
        const entry=JSON.parse(raw);
        if(!entry || typeof entry.enabled !== 'boolean' || !Array.isArray(entry.disabledTimerIds))return null;
        return {enabled:entry.enabled,disabledTimerIds:new Set(entry.disabledTimerIds.filter(id=>typeof id==='string' && id.length<=160))};
    } catch (error) { console.warn('[RF NEXT] local timer setting read failed',error);return null; }
}
function timerReminderSaveLocalV18_() {
    try {
        localStorage.setItem(timerReminderLocalKeyV18_(timerReminderStateV18.user),JSON.stringify({
            enabled:timerReminderStateV18.enabled,disabledTimerIds:Array.from(timerReminderStateV18.disabledTimerIds||[])
        }));
        return true;
    } catch (error) {console.warn('[RF NEXT] local timer setting save failed',error);return false;}
}
function timerReminderUseLocalV18_(user,initial) {
    timerReminderStateV18={user,enabled:initial.enabled===true,loaded:true,
        disabledTimerIds:new Set(initial.disabledTimerIds||[]),eventChoicesAvailable:true,
        pushAvailable:false,appId:null,pushExternalId:null,localOnly:true};
}
function timerReminderDeviceOnlyNoteV18_() {
    if(!timerReminderStateV18.enabled)return '\u26a0\ufe0f \u0412\u044b\u043a\u043b\u044e\u0447\u0435\u043d\u043e \u0442\u043e\u043b\u044c\u043a\u043e \u043d\u0430 \u044d\u0442\u043e\u043c \u0443\u0441\u0442\u0440\u043e\u0439\u0441\u0442\u0432\u0435. \u041f\u043e\u043a\u0430 \u043d\u0435\u0442 \u0441\u0438\u043d\u0445\u0440\u043e\u043d\u0438\u0437\u0430\u0446\u0438\u0438, \u043d\u0430 \u0434\u0440\u0443\u0433\u0438\u0435 \u0443\u0441\u0442\u0440\u043e\u0439\u0441\u0442\u0432\u0430 \u043f\u0443\u0448-\u0443\u0432\u0435\u0434\u043e\u043c\u043b\u0435\u043d\u0438\u044f \u043c\u043e\u0433\u0443\u0442 \u043f\u0440\u043e\u0434\u043e\u043b\u0436\u0430\u0442\u044c \u043f\u0440\u0438\u0445\u043e\u0434\u0438\u0442\u044c.';
    return '\u26a0\ufe0f \u0422\u043e\u043b\u044c\u043a\u043e \u043d\u0430 \u044d\u0442\u043e\u043c \u0443\u0441\u0442\u0440\u043e\u0439\u0441\u0442\u0432\u0435 \u043f\u0440\u0438 \u043e\u0442\u043a\u0440\u044b\u0442\u043e\u043c \u0441\u0430\u0439\u0442\u0435. \u0414\u043b\u044f \u0443\u0432\u0435\u0434\u043e\u043c\u043b\u0435\u043d\u0438\u0439 \u043d\u0430 \u0437\u0430\u043a\u0440\u044b\u0442\u044b\u0439 \u0442\u0435\u043b\u0435\u0444\u043e\u043d \u043d\u0443\u0436\u043d\u0430 \u0441\u0438\u043d\u0445\u0440\u043e\u043d\u0438\u0437\u0430\u0446\u0438\u044f \u0441 \u0441\u0435\u0440\u0432\u0435\u0440\u043e\u043c \u0438 Web Push.';
}
function timerReminderPermissionRequestV18_() {
    if(!('Notification' in window))return Promise.resolve('unsupported');
    if(Notification.permission!=='default')return Promise.resolve(Notification.permission);
    // Older Safari can return a string or throw synchronously.
    try {return Promise.resolve(Notification.requestPermission()).catch(()=> 'denied');}
    catch (_) {return Promise.resolve('denied');}
}
const timerReminderPendingEventsV18 = new Set();
const timerReminderFormattersV18 = new Map();
function timerReminderSetTimezoneV18(zone) {
    try { new Intl.DateTimeFormat('ru-RU',{timeZone:zone}).format(new Date()); timerReminderTimeZoneV18 = zone; }
    catch (_) { timerReminderTimeZoneV18 = 'Europe/Riga'; }
}
function timerReminderCalendarPartsV18(date, zone) {
    if (!timerReminderFormattersV18.has(zone)) timerReminderFormattersV18.set(zone,new Intl.DateTimeFormat('en-GB', {
        timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
    }));
    const data={};
    timerReminderFormattersV18.get(zone).formatToParts(date).forEach(part=> {if(part.type!=='literal') data[part.type]=Number(part.value);});
    return data;
}
function timerReminderZonedEpochV18(ordinal,hours,minutes,zone) {
    const date=new Date(ordinal*86400000),year=date.getUTCFullYear(),month=date.getUTCMonth(),day=date.getUTCDate();
    const target=Date.UTC(year,month,day,hours,minutes);
    let candidate=target;
    for (let i=0;i<4;i++) {
        const parts=timerReminderCalendarPartsV18(new Date(candidate),zone);
        candidate+=target-Date.UTC(parts.year,parts.month-1,parts.day,parts.hour,parts.minute);
    }
    const found=timerReminderCalendarPartsV18(new Date(candidate),zone);
    if(found.year!==year||found.month!==month+1||found.day!==day||found.hour!==hours||found.minute!==minutes) return null;
    return candidate;
}
// Returns real instants in the event's configured timezone, not device timezone.
function calculateZonedEventTimerScheduleV18(timer, now, zone) {
    const time=normalizeEventTimerTime_(timer.time),weekDay=Number(timer.dayOfWeek);
    if(!time||!Number.isInteger(weekDay)||weekDay<0||weekDay>6) return null;
    const [hours,minutes]=time.split(':').map(Number);
    const today=timerReminderCalendarPartsV18(now,zone);
    const todayOrdinal=Date.UTC(today.year,today.month-1,today.day)/86400000;
    const todayDay=new Date(todayOrdinal*86400000).getUTCDay();
    const nextWeekly=todayOrdinal+(weekDay-todayDay+7)%7;
    if (timer.isBiweekly) {
        const base=normalizeEventTimerDate_(timer.baseDate);
        if(!base) return null;
        const baseOrdinal=Date.parse(base+'T00:00:00Z')/86400000;
        const baseDay=new Date(baseOrdinal*86400000).getUTCDay();
        const anchor=baseOrdinal+(weekDay-baseDay+7)%7;
        const period=Math.max(0,Math.floor((todayOrdinal-anchor)/14));
        let nextOrdinal=anchor+period*14;
        if(nextOrdinal<todayOrdinal) nextOrdinal+=14;
        let nextEpoch=timerReminderZonedEpochV18(nextOrdinal,hours,minutes,zone);
        if(nextEpoch===null||nextEpoch<=now.getTime()) {
            nextOrdinal+=14;
            nextEpoch=timerReminderZonedEpochV18(nextOrdinal,hours,minutes,zone);
        }
        const previousOrdinal=nextOrdinal-14;
        const previousEpoch=previousOrdinal>=anchor?timerReminderZonedEpochV18(previousOrdinal,hours,minutes,zone):null;
        return nextEpoch===null?null:{previousEvent:previousEpoch===null?null:new Date(previousEpoch),nextEvent:new Date(nextEpoch)};
    }
    let nextOrdinal=nextWeekly,nextEpoch=timerReminderZonedEpochV18(nextOrdinal,hours,minutes,zone);
    if(nextEpoch===null||nextEpoch<=now.getTime()) {
        nextOrdinal+=7;
        nextEpoch=timerReminderZonedEpochV18(nextOrdinal,hours,minutes,zone);
    }
    if(nextEpoch===null) return null;
    const previousEpoch=timerReminderZonedEpochV18(nextOrdinal-7,hours,minutes,zone);
    return {previousEvent:previousEpoch===null?null:new Date(previousEpoch),nextEvent:new Date(nextEpoch)};
}
function timerReminderEligibleUserV18() {
    return typeof currentUser==='string' && currentUser.trim() && ['Игрок','Модератор','Админ'].includes(currentRole);
}
function timerReminderEventOffV18(timerId) {
    return timerReminderStateV18.disabledTimerIds instanceof Set && timerReminderStateV18.disabledTimerIds.has(String(timerId));
}
function timerReminderEventButtonMarkupV18(timer) {
    if(!timerReminderEligibleUserV18() || !timer || !timer.id) return '';
    const timerId=String(timer.id),pending=timerReminderPendingEventsV18.has(timerId);
    const accountReady=timerReminderStateV18.loaded && timerReminderStateV18.user===currentUser.toLowerCase();
    const siteAllowed=!(typeof timerSettings!=='undefined' && timerSettings.enableNotifications===false);
    const allowed=accountReady && timerReminderStateV18.enabled && timerReminderStateV18.eventChoicesAvailable && siteAllowed;
    const on=allowed && !timerReminderEventOffV18(timerId);
    const label=!accountReady?'Проверяем настройки уведомлений':!timerReminderStateV18.eventChoicesAvailable?'Обновите TimerReminders.gs и Router.gs на сервере':!siteAllowed?'Уведомления отключены администратором':
        !timerReminderStateV18.enabled?'Сначала включите общие уведомления за 5 минут':
        (on?'Выключить напоминание за 5 минут для «'+timer.name+'»':'Включить напоминание за 5 минут для «'+timer.name+'»');
    const escape=typeof escapeHtml==='function' ? escapeHtml : value=>String(value).replace(/[&<>"']/g,'');
    return '<button type="button" class="event-timer-alert-toggle'+(on?' is-enabled':' is-disabled')+'"'
        +' data-timer-reminder-id="'+escape(timerId)+'"'
        +' aria-label="'+escape(label)+'" title="'+escape(label)+'" aria-pressed="'+String(on)+'"'
        +(!allowed||pending?' disabled':'')+'>'+(on?'🔔':'🔕')+'</button>';
}
async function toggleTimerReminderEventV18(timerId) {
    if(!timerReminderEligibleUserV18() || !timerReminderStateV18.loaded || !timerReminderStateV18.enabled || !timerReminderStateV18.eventChoicesAvailable ||
       timerReminderStateV18.user!==currentUser.toLowerCase() || timerReminderPendingEventsV18.has(timerId))return;
    if(typeof timerSettings!=='undefined' && timerSettings.enableNotifications===false)return;
    if(!Array.isArray(eventTimersData) || !eventTimersData.some(timer=>String(timer.id)===timerId))return;
    const enabling=timerReminderEventOffV18(timerId),account=currentUser.toLowerCase(),scope=captureClientScope_();
    timerReminderPendingEventsV18.add(timerId);
    if(typeof renderEventTimers==='function')renderEventTimers();
    try {
        if(!timerReminderStateV18.localOnly) {
            try {
                const response=await apiRequest({action:'setTimerReminderForEvent',timerId,enabled:enabling},scope);
                const result=await response.json();
                if(!clientScopeCurrent_(scope)||currentUser.toLowerCase()!==account)return;
                if(result.success!==true || result.timerId!==timerId || result.enabled!==enabling)
                    throw new Error(result.message||'Server did not save timer preference');
            } catch(error) {
                if(!clientScopeCurrent_(scope)||currentUser.toLowerCase()!==account)return;
                console.warn('[RF NEXT] Per-event setting saved on device only',error);
                timerReminderStateV18.localOnly=true;
                timerReminderStateV18.eventChoicesAvailable=true;
                timerReminderStateV18.pushAvailable=false;
            }
        }
        if(enabling)timerReminderStateV18.disabledTimerIds.delete(timerId);
        else timerReminderStateV18.disabledTimerIds.add(timerId);
        const saved=timerReminderStateV18.localOnly ? timerReminderSaveLocalV18_() : true;
        timerReminderUpdateControlsV18((enabling?'\uD83D\uDD14 ':'\uD83D\uDD15 ')+(saved?'':'\u26a0\ufe0f ')+
            (timerReminderStateV18.localOnly?timerReminderDeviceOnlyNoteV18_():'\u041d\u0430\u0441\u0442\u0440\u043e\u0439\u043a\u0430 \u0442\u0430\u0439\u043c\u0435\u0440\u0430 \u0441\u043e\u0445\u0440\u0430\u043d\u0435\u043d\u0430.'));
        if(enabling)checkTimerReminderCountdownV18();
    } finally {
        timerReminderPendingEventsV18.delete(timerId);
        if(typeof renderEventTimers==='function' && timerReminderEligibleUserV18() && currentUser.toLowerCase()===account)renderEventTimers();
    }
}
// Delegate clicks because timer cards are rebuilt when countdown states change.
document.addEventListener('click',event=>{
    const button=event.target && event.target.closest ? event.target.closest('button[data-timer-reminder-id]') : null;
    if(!button || button.disabled)return;
    event.preventDefault();
    toggleTimerReminderEventV18(button.getAttribute('data-timer-reminder-id')).catch(console.warn);
});
function timerReminderUpdateControlsV18(message) {
    const button=document.getElementById('timerReminderToggle');
    const info=document.getElementById('timerReminderInfo');
    const deviceButton=document.getElementById('timerReminderDeviceBtn');
    const testButton=document.getElementById('timerReminderTestBtn');
    const syncButton=document.getElementById('timerReminderSyncBtn');
    if(!button||!info) return;
    const eligible=!!timerReminderEligibleUserV18();
    button.hidden=!eligible;
    if(deviceButton) deviceButton.hidden=!eligible||!timerReminderStateV18.enabled||!('Notification' in window)||Notification.permission==='granted';
    if(testButton)testButton.hidden=!eligible||!timerReminderStateV18.enabled;
    if(syncButton)syncButton.hidden=!eligible||!timerReminderStateV18.localOnly;
    if(!eligible) {info.hidden=true;return;}
    button.classList.toggle('is-active',timerReminderStateV18.enabled);
    button.classList.toggle('is-local',!!timerReminderStateV18.localOnly);
    button.textContent=timerReminderStateV18.enabled?'🔔 Все таймеры: вкл.':'🔕 Все таймеры: выкл.';
    if(timerReminderStateV18.localOnly)button.textContent+=' (\u043d\u0430 \u0443\u0441\u0442\u0440\u043e\u0439\u0441\u0442\u0432\u0435)';
    button.title='Только зарегистрированные игроки. Можно отключить в любой момент.';
    if(typeof message==='string'&&message) {info.textContent=message+(timerReminderStateV18.localOnly&&!message.includes('Web Push')?' '+timerReminderDeviceOnlyNoteV18_():'');info.hidden=false;}
    else if(timerReminderStateV18.localOnly) {info.textContent=timerReminderDeviceOnlyNoteV18_();info.hidden=false;}
    else if(timerReminderStateV18.enabled) {
        info.textContent=!timerReminderStateV18.eventChoicesAvailable
            ? 'Обновите TimerReminders.gs, Router.gs и Security.gs в Apps Script для включения уведомлений отдельных таймеров.'
            : timerReminderStateV18.pushAvailable
            ? 'Включено. На этом устройстве подтвердите системные уведомления. Push при закрытом сайте требует фоновой задачи.'
            : 'Включено. Пока сайт открыт — системное уведомление при разрешении браузера; при закрытом нужен Web Push.';
        info.hidden=false;
    } else info.hidden=true;
}
function timerRemindersResetV18() {
    timerReminderStateV18={user:null,enabled:false,loaded:false,disabledTimerIds:new Set(),eventChoicesAvailable:false,pushAvailable:false,appId:null,pushExternalId:null,localOnly:false};
    timerReminderPendingEventsV18.clear();
    timerReminderStatusPromiseV18=null;
    timerReminderUpdateControlsV18();
}
async function loadTimerReminderStatusV18() {
    if(!timerReminderEligibleUserV18()) {timerRemindersResetV18();return;}
    const user=currentUser.toLowerCase();
    if(timerReminderStateV18.loaded&&timerReminderStateV18.user===user) {timerReminderUpdateControlsV18();return;}
    if(timerReminderStatusPromiseV18)return timerReminderStatusPromiseV18;
    const scope=captureClientScope_(),local=timerReminderReadLocalV18_(user);
    const task=(async()=>{
        try {
            const response=await apiRequest({action:'getTimerRemindersStatus'},scope);
            const status=await response.json();
            if(!clientScopeCurrent_(scope)||!timerReminderEligibleUserV18()||currentUser.toLowerCase()!==user)return;
            if(!status.success)throw new Error(status.message||'Backend lacks timer reminders');
            if(local) {
                // Never overwrite an explicit local choice without a user-requested sync.
                timerReminderUseLocalV18_(user,local);
                timerReminderUpdateControlsV18(timerReminderDeviceOnlyNoteV18_());
            } else {
                timerReminderStateV18={user,enabled:status.enabled===true,loaded:true,
                    disabledTimerIds:new Set(Array.isArray(status.disabledTimerIds)?status.disabledTimerIds.map(String):[]),
                    eventChoicesAvailable:status.supportsEventChoices===true,
                    pushAvailable:status.pushAvailable===true,appId:status.appId||null,pushExternalId:status.pushExternalId||null,localOnly:false};
                timerReminderUpdateControlsV18();
                if(timerReminderStateV18.enabled&&timerReminderStateV18.pushAvailable) timerReminderConnectPushV18(false).catch(console.warn);
            }
            // Old releases may accept the global switch but lack event-specific toggles.
            // Keep each timer configurable on this device without implying Web Push works.
            if(!timerReminderStateV18.localOnly && !timerReminderStateV18.eventChoicesAvailable) {
                timerReminderUseLocalV18_(user,{enabled:timerReminderStateV18.enabled,
                    disabledTimerIds:timerReminderStateV18.disabledTimerIds});
                timerReminderSaveLocalV18_();
                timerReminderUpdateControlsV18(timerReminderDeviceOnlyNoteV18_());
            }
            if(typeof renderEventTimers==='function'&&Array.isArray(eventTimersData)&&eventTimersData.length)renderEventTimers();
            checkTimerReminderCountdownV18();
        } catch(error) {
            if(!clientScopeCurrent_(scope)||currentUser.toLowerCase()!==user)return;
            if(local) {
                timerReminderUseLocalV18_(user,local);
                timerReminderUpdateControlsV18(timerReminderDeviceOnlyNoteV18_());
                if(typeof renderEventTimers==='function'&&Array.isArray(eventTimersData)&&eventTimersData.length)renderEventTimers();
                checkTimerReminderCountdownV18();
            } else {
                timerReminderUseLocalV18_(user,{enabled:false,disabledTimerIds:new Set()});
                timerReminderUpdateControlsV18('\u0421\u0435\u0440\u0432\u0435\u0440 \u043d\u0435 \u043f\u0440\u0438\u043d\u0438\u043c\u0430\u0435\u0442 \u043d\u0430\u0441\u0442\u0440\u043e\u0439\u043a\u0438. \u041d\u0430\u0436\u043c\u0438\u0442\u0435 \u043a\u043d\u043e\u043f\u043a\u0443, \u0447\u0442\u043e\u0431\u044b \u0432\u043a\u043b\u044e\u0447\u0438\u0442\u044c \u0438\u0445 \u043d\u0430 \u044d\u0442\u043e\u043c \u0443\u0441\u0442\u0440\u043e\u0439\u0441\u0442\u0432\u0435.');
            }
            console.warn('[RF NEXT] Timer reminder backend unavailable:',error);
        }
    })();
    timerReminderStatusPromiseV18=task;
    try {await task;} finally {if(timerReminderStatusPromiseV18===task)timerReminderStatusPromiseV18=null;}
}
function timerReminderLoadOneSignalV18(appId) {
    if(timerReminderPushSdkPromiseV18) return timerReminderPushSdkPromiseV18;
    timerReminderPushSdkPromiseV18=new Promise((resolve,reject)=>{
        window.OneSignalDeferred=window.OneSignalDeferred||[];
        window.OneSignalDeferred.push(async sdk=>{
            try {
                const base=new URL('./',location.href).pathname;
                await sdk.init({appId,serviceWorkerPath:base+'push/OneSignalSDKWorker.js',
                    serviceWorkerParam:{scope:base+'push/'},notifyButton:{enable:false}});
                timerReminderPushSdkV18=sdk;
                resolve(sdk);
            } catch(error) {reject(error);}
        });
        const script=document.createElement('script');
        script.src='https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.page.js';
        script.defer=true;
        script.onerror=()=>reject(new Error('Не удалось загрузить OneSignal Web Push'));
        document.head.appendChild(script);
    });
    timerReminderPushSdkPromiseV18=timerReminderPushSdkPromiseV18.catch(error=>{ timerReminderPushSdkPromiseV18=null; throw error; });
    return timerReminderPushSdkPromiseV18;
}
async function timerReminderConnectPushV18(requestPermission) {
    const state=timerReminderStateV18;
    if(!state.enabled||!state.pushAvailable||!state.appId||!state.pushExternalId||!timerReminderEligibleUserV18())return false;
    const user=currentUser.toLowerCase();
    const sdk=await timerReminderLoadOneSignalV18(state.appId);
    if(!timerReminderEligibleUserV18()||currentUser.toLowerCase()!==user||!timerReminderStateV18.enabled)return false;
    // Only public timer titles go to push; no session tokens, passwords or DKP.
    await sdk.login(state.pushExternalId);
    if((requestPermission || ('Notification' in window && Notification.permission==='granted')) && sdk.User && sdk.User.PushSubscription)
        await sdk.User.PushSubscription.optIn();
    return true;
}
function timerRemindersLogoutV18() {
    if(timerReminderPushSdkV18&&typeof timerReminderPushSdkV18.logout==='function') timerReminderPushSdkV18.logout().catch(console.warn);
    timerRemindersResetV18();
}
async function toggleTimerRemindersV18() {
    if(!timerReminderEligibleUserV18())return;
    const button=document.getElementById('timerReminderToggle');
    if(button&&button.disabled)return;
    const enabling=!timerReminderStateV18.enabled;
    // Request immediately during the click gesture; permission refusal must not
    // prevent in-page opt-in or make the button permanently stuck.
    const browserRequest=enabling?timerReminderPermissionRequestV18_():Promise.resolve('not_needed');
    if(button)button.disabled=true;
    const user=currentUser.toLowerCase(),scope=captureClientScope_();
    try {
        if(!timerReminderStateV18.localOnly) {
            try {
                const response=await apiRequest({action:'setTimerRemindersEnabled',enabled:enabling},scope);
                const result=await response.json();
                if(!clientScopeCurrent_(scope)||currentUser.toLowerCase()!==user)return;
                if(result.success!==true || result.enabled!==enabling)throw new Error(result.message||'Backend did not save timer settings');
                timerReminderStateV18={user,enabled:enabling,loaded:true,
                    disabledTimerIds:timerReminderStateV18.disabledTimerIds instanceof Set?timerReminderStateV18.disabledTimerIds:new Set(),
                    eventChoicesAvailable:result.supportsEventChoices===true,pushAvailable:result.pushAvailable===true,
                    appId:result.appId||null,pushExternalId:result.pushExternalId||null,localOnly:false};
                // Global preference saved, but this backend cannot store choices per event.
                // Give the user a working local switch immediately instead of locking every tile.
                if(!timerReminderStateV18.eventChoicesAvailable) {
                    timerReminderUseLocalV18_(user,{enabled:enabling,
                        disabledTimerIds:timerReminderStateV18.disabledTimerIds});
                    timerReminderSaveLocalV18_();
                }
            } catch(error) {
                if(!clientScopeCurrent_(scope)||currentUser.toLowerCase()!==user)return;
                console.warn('[RF NEXT] Timer preferences: falling back to this device',error);
                timerReminderStateV18.localOnly=true;
                timerReminderStateV18.eventChoicesAvailable=true;
                timerReminderStateV18.pushAvailable=false;
            }
        }
        if(!clientScopeCurrent_(scope)||currentUser.toLowerCase()!==user)return;
        timerReminderStateV18.enabled=enabling;
        timerReminderStateV18.loaded=true;
        timerReminderStateV18.user=user;
        const locallySaved=timerReminderStateV18.localOnly?timerReminderSaveLocalV18_():true;
        const permission=await browserRequest;
        if(!clientScopeCurrent_(scope)||currentUser.toLowerCase()!==user)return;
        if(!enabling) {
            if(timerReminderPushSdkV18&&timerReminderPushSdkV18.User&&timerReminderPushSdkV18.User.PushSubscription)
                timerReminderPushSdkV18.User.PushSubscription.optOut().catch(console.warn);
            timerReminderUpdateControlsV18(timerReminderStateV18.localOnly?timerReminderDeviceOnlyNoteV18_():
                '\u0412\u0441\u0435 \u043d\u0430\u043f\u043e\u043c\u0438\u043d\u0430\u043d\u0438\u044f \u043e\u0442\u043a\u043b\u044e\u0447\u0435\u043d\u044b \u0434\u043b\u044f \u044d\u0442\u043e\u0433\u043e \u0430\u043a\u043a\u0430\u0443\u043d\u0442\u0430.');
        } else {
            if(timerReminderStateV18.localOnly) {
                timerReminderUpdateControlsV18((locallySaved?'':'\u26a0\ufe0f \u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u0441\u043e\u0445\u0440\u0430\u043d\u0438\u0442\u044c \u0432 \u0431\u0440\u0430\u0443\u0437\u0435\u0440\u0435. ')+timerReminderDeviceOnlyNoteV18_());
            } else {
                let notice=permission==='granted'?'Напоминания включены. Разрешение браузера получено.':'Напоминания включены для открытого сайта. Системные уведомления недоступны без разрешения браузера.';
                if(timerReminderStateV18.pushAvailable) {
                    try {
                        const connected=await timerReminderConnectPushV18(permission==='granted');
                        if(connected && permission==='granted') notice+=' Web Push: подключение выполнено (доставку проверьте тестовым уведомлением).';
                        else notice+=' Web Push не подключён: проверьте разрешение уведомлений и настройку OneSignal.';
                    } catch(error){console.warn(error);notice+=' Web Push временно не работает: проверьте OneSignal и доступ к сети.';}
                }
                timerReminderUpdateControlsV18(notice);
            }
            checkTimerReminderCountdownV18();
        }
    } finally {
        if(button)button.disabled=false;
        if(typeof renderEventTimers==='function'&&Array.isArray(eventTimersData)&&eventTimersData.length)renderEventTimers();
    }
}
async function syncTimerReminderSettingsV18() {
    if(!timerReminderEligibleUserV18()||!timerReminderStateV18.localOnly)return;
    const button=document.getElementById('timerReminderSyncBtn');
    if(button&&button.disabled)return;
    if(button)button.disabled=true;
    const user=currentUser.toLowerCase(),scope=captureClientScope_();
    try {
        const saved=await (await apiRequest({action:'setTimerRemindersEnabled',enabled:timerReminderStateV18.enabled},scope)).json();
        if(!clientScopeCurrent_(scope)||currentUser.toLowerCase()!==user)return;
        if(saved.success!==true||saved.enabled!==timerReminderStateV18.enabled)throw new Error(saved.message||'Unable to sync global switch');
        const status=await (await apiRequest({action:'getTimerRemindersStatus'},scope)).json();
        if(status.success!==true||status.supportsEventChoices!==true)throw new Error(status.message||'Per-event preferences are not supported by this server');
        const remoteDisabled=new Set(Array.isArray(status.disabledTimerIds)?status.disabledTimerIds.map(String):[]);
        const desiredDisabled=timerReminderStateV18.disabledTimerIds;
        const ids=new Set(Array.isArray(eventTimersData)?eventTimersData.map(t=>String(t.id)):[]);
        for(const timerId of ids) {
            if(remoteDisabled.has(timerId)===desiredDisabled.has(timerId))continue;
            const result=await (await apiRequest({action:'setTimerReminderForEvent',timerId,enabled:!desiredDisabled.has(timerId)},scope)).json();
            if(!clientScopeCurrent_(scope)||currentUser.toLowerCase()!==user)return;
            if(result.success!==true)throw new Error(result.message||'Unable to sync event preference');
        }
        try {localStorage.removeItem(timerReminderLocalKeyV18_(user));}catch(error){console.warn(error);}
        timerReminderStateV18.localOnly=false;
        timerReminderStateV18.pushAvailable=saved.pushAvailable===true;
        timerReminderStateV18.appId=saved.appId||null;
        timerReminderStateV18.pushExternalId=saved.pushExternalId||null;
        timerReminderStateV18.eventChoicesAvailable=true;
        timerReminderUpdateControlsV18('\u2705 \u0421\u0438\u043d\u0445\u0440\u043e\u043d\u0438\u0437\u0430\u0446\u0438\u044f \u0441 \u0441\u0435\u0440\u0432\u0435\u0440\u043e\u043c \u0443\u0441\u043f\u0435\u0448\u043d\u0430.');
        if(timerReminderStateV18.enabled&&timerReminderStateV18.pushAvailable)timerReminderConnectPushV18(false).catch(console.warn);
    } catch(error) {
        if(clientScopeCurrent_(scope))timerReminderUpdateControlsV18('\u041e\u0448\u0438\u0431\u043a\u0430 \u0441\u0438\u043d\u0445\u0440\u043e\u043d\u0438\u0437\u0430\u0446\u0438\u0438: '+(error.message||error)+'. '+timerReminderDeviceOnlyNoteV18_());
    } finally {if(button)button.disabled=false;}
}
async function enableTimerNotificationsOnThisDeviceV18() {
    if(!timerReminderEligibleUserV18()||!timerReminderStateV18.enabled)return;
    const result=('Notification' in window&&Notification.permission==='default')
        ? await Notification.requestPermission().catch(()=> 'denied')
        : ('Notification' in window ? Notification.permission : 'unsupported');
    if(result!=='granted') {timerReminderUpdateControlsV18('Уведомления запрещены. Разрешите их для сайта в настройках браузера.');return;}
    if(timerReminderStateV18.pushAvailable) {
        try {await timerReminderConnectPushV18(true);timerReminderUpdateControlsV18('Системные уведомления и Web Push подключены на этом устройстве.');}
        catch(error){timerReminderUpdateControlsV18('Системные уведомления разрешены, но Web Push не подключился. Проверьте OneSignal.');}
    } else timerReminderUpdateControlsV18('Уведомления на этом устройстве разрешены. При закрытом сайте понадобится Web Push.');
}
async function testTimerReminderNotificationV18() {
    if(!timerReminderEligibleUserV18()||!timerReminderStateV18.enabled)return;
    let permission='unsupported';
    if('Notification' in window) {
        permission=Notification.permission;
        if(permission==='default') {
            try {permission=await Notification.requestPermission();}catch(_){permission='denied';}
        }
    }
    timerReminderShowLocalV18({id:'manual_test',name:'Тест уведомления'},Date.now()+300000);
    timerReminderUpdateControlsV18(permission==='granted'
        ? '🔔 Пробное уведомление отправлено на это устройство. Проверьте уведомления браузера.'
        : 'Пробный сигнал показан внутри сайта. Для уведомлений на экране разрешите уведомления в браузере.');
}
function timerReminderShowLocalV18(timer, eventStartMs) {
    const title='⏰ '+timer.name+' — через 5 минут';
    const body='Скоро начало! Пора заходить в игру RF ONLINE NEXT.';
    if(typeof showToast==='function') showToast({type:'timer_reminder_5m',message:body+' '+timer.name});
    if(!('Notification' in window)||Notification.permission!=='granted')return;
    const options={body,tag:'rf_timer_5m_'+timer.id+'_'+eventStartMs,icon:'./icons/icon-192.png',
        data:{url:new URL('./',location.href).href}};
    if('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistration().then(registration=>{
            if(registration&&typeof registration.showNotification==='function')return registration.showNotification(title,options);
            const note=new Notification(title,options);note.onclick=()=>{window.focus();note.close();};
        }).catch(console.warn);
    } else {
        const note=new Notification(title,options);note.onclick=()=>{window.focus();note.close();};
    }
}
function checkTimerReminderCountdownV18() {
    if(!timerReminderEligibleUserV18()||!timerReminderStateV18.enabled||timerReminderStateV18.user!==currentUser.toLowerCase())return;
    if (typeof timerSettings !== 'undefined' && timerSettings.enableNotifications === false) return;
    if(!Array.isArray(eventTimersData))return;
    const now=new Date(),ms=now.getTime();
    for(const timer of eventTimersData) {
        if(!timer||!timer.active||timerReminderEventOffV18(timer.id)||timerReminderPendingEventsV18.has(String(timer.id)))continue;
        const schedule=eventTimerSchedule_(timer,now);
        if(!schedule||!(schedule.nextEvent instanceof Date))continue;
        const start=schedule.nextEvent.getTime(),remaining=start-ms;
        if(!Number.isFinite(start)||remaining<=0||remaining>5*60000)continue;
        const key='rf_timer_5m_seen:v1:'+timerReminderStateV18.user+':'+timer.id+':'+start;
        try {if(localStorage.getItem(key))continue;localStorage.setItem(key,String(ms));}
        catch(error){console.warn('Timer reminder state unavailable:',error);continue;}
        timerReminderShowLocalV18(timer,start);
    }
}
document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='visible') checkTimerReminderCountdownV18();
});
