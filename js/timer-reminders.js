// RF ONLINE NEXT — five-minute alerts for authenticated players (TEST75-v8).
// Local notifications work with the site open. Background push requires a
// configured OneSignal application and a server time-driven trigger.
let timerReminderTimeZoneV18 = 'Europe/Riga';
let timerReminderStateV18 = {user:null, enabled:false, loaded:false, disabledTimerIds:new Set(), eventChoicesAvailable:false, pushAvailable:false, appId:null, pushExternalId:null};
let timerReminderStatusPromiseV18 = null;
let timerReminderPushSdkPromiseV18 = null;
let timerReminderPushSdkV18 = null;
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
    const enabling=timerReminderEventOffV18(timerId);
    const account=currentUser.toLowerCase(),scope=captureClientScope_();
    timerReminderPendingEventsV18.add(timerId);
    if(typeof renderEventTimers==='function')renderEventTimers();
    try {
        const response=await apiRequest({action:'setTimerReminderForEvent',timerId,enabled:enabling},scope);
        const result=await response.json();
        if(!clientScopeCurrent_(scope)||currentUser.toLowerCase()!==account)return;
        if(result.success!==true || result.timerId!==timerId || result.enabled!==enabling)
            throw new Error(result.message||'Не удалось сохранить выбор события');
        if(enabling)timerReminderStateV18.disabledTimerIds.delete(timerId);
        else timerReminderStateV18.disabledTimerIds.add(timerId);
        timerReminderUpdateControlsV18((enabling?'🔔 Включено: ':'🔕 Выключено: ')+
            String(eventTimersData.find(t=>String(t.id)===timerId)?.name||'таймер')+' (за 5 минут).');
        if(enabling)checkTimerReminderCountdownV18();
    } catch(error) {
        if(clientScopeCurrent_(scope))timerReminderUpdateControlsV18('Не удалось сохранить настройку таймера: '+(error.message||'ошибка сети'));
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
    if(!button||!info) return;
    const eligible=!!timerReminderEligibleUserV18();
    button.hidden=!eligible;
    if(deviceButton) deviceButton.hidden=!eligible||!timerReminderStateV18.enabled||!('Notification' in window)||Notification.permission==='granted';
    if(testButton)testButton.hidden=!eligible||!timerReminderStateV18.enabled;
    if(!eligible) {info.hidden=true;return;}
    button.classList.toggle('is-active',timerReminderStateV18.enabled);
    button.textContent=timerReminderStateV18.enabled?'🔔 Все таймеры: вкл.':'🔕 Все таймеры: выкл.';
    button.title='Только зарегистрированные игроки. Можно отключить в любой момент.';
    if(typeof message==='string'&&message) {info.textContent=message;info.hidden=false;}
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
    timerReminderStateV18={user:null,enabled:false,loaded:false,disabledTimerIds:new Set(),eventChoicesAvailable:false,pushAvailable:false,appId:null,pushExternalId:null};
    timerReminderPendingEventsV18.clear();
    timerReminderStatusPromiseV18=null;
    timerReminderUpdateControlsV18();
}
async function loadTimerReminderStatusV18() {
    if(!timerReminderEligibleUserV18()) {timerRemindersResetV18();return;}
    const user=currentUser.toLowerCase();
    if(timerReminderStateV18.loaded&&timerReminderStateV18.user===user) {timerReminderUpdateControlsV18();return;}
    if(timerReminderStatusPromiseV18) return timerReminderStatusPromiseV18;
    const scope=captureClientScope_();
    const task=(async()=>{
        try {
            const response=await apiRequest({action:'getTimerRemindersStatus'},scope);
            const status=await response.json();
            if(!clientScopeCurrent_(scope)||!timerReminderEligibleUserV18()||currentUser.toLowerCase()!==user)return;
            if(!status.success) throw new Error(status.message||'Сервер пока не поддерживает напоминания');
            timerReminderStateV18={user,enabled:status.enabled===true,loaded:true,
                disabledTimerIds:new Set(Array.isArray(status.disabledTimerIds)?status.disabledTimerIds.map(String):[]),
                eventChoicesAvailable:status.supportsEventChoices===true,
                pushAvailable:status.pushAvailable===true,appId:status.appId||null,pushExternalId:status.pushExternalId||null};
            timerReminderUpdateControlsV18();
            if(typeof renderEventTimers==='function' && Array.isArray(eventTimersData) && eventTimersData.length)renderEventTimers();
            if(timerReminderStateV18.enabled&&timerReminderStateV18.pushAvailable) timerReminderConnectPushV18(false).catch(console.warn);
            checkTimerReminderCountdownV18();
        } catch(error) {
            if(!clientScopeCurrent_(scope))return;
            timerReminderUpdateControlsV18('Уведомления пока недоступны на сервере. Обновите TimerReminders.gs и Router.gs в Apps Script.');
            console.warn('[RF NEXT] Timer reminders:',error);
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
    // Browser permission is requested in the direct click gesture, never on page load.
    const browserRequest=enabling&&'Notification' in window&&Notification.permission==='default'
        ? Notification.requestPermission().catch(()=> 'denied') : Promise.resolve('Notification' in window?Notification.permission:'unsupported');
    if(button)button.disabled=true;
    const user=currentUser.toLowerCase(),scope=captureClientScope_();
    try {
        const response=await apiRequest({action:'setTimerRemindersEnabled',enabled:enabling},scope);
        const result=await response.json();
        if(!clientScopeCurrent_(scope)||currentUser.toLowerCase()!==user)return;
        if(!result.success)throw new Error(result.message||'Не удалось сохранить настройку');
        timerReminderStateV18={user,enabled:result.enabled===true,loaded:true,
            disabledTimerIds:timerReminderStateV18.disabledTimerIds instanceof Set?timerReminderStateV18.disabledTimerIds:new Set(),
            eventChoicesAvailable:result.supportsEventChoices===true,
            pushAvailable:result.pushAvailable===true,appId:result.appId||null,pushExternalId:result.pushExternalId||null};
        const permission=await browserRequest;
        if(!enabling) {
            if(timerReminderPushSdkV18&&timerReminderPushSdkV18.User&&timerReminderPushSdkV18.User.PushSubscription)
                timerReminderPushSdkV18.User.PushSubscription.optOut().catch(console.warn);
            timerReminderUpdateControlsV18('Напоминания отключены для этого аккаунта.');
        } else {
            let notice=permission==='granted'?'Уведомления включены.':'Внутри сайта включено. Для системного уведомления разрешите уведомления в браузере.';
            if(timerReminderStateV18.pushAvailable) {
                try {await timerReminderConnectPushV18(true);notice+=' Подписка Web Push подключена.';}
                catch(error){console.warn(error);notice+=' Push пока не подключился: проверьте настройки OneSignal.';}
            }
            timerReminderUpdateControlsV18(notice);
            checkTimerReminderCountdownV18();
        }
    } catch(error) {timerReminderUpdateControlsV18('Ошибка: '+(error.message||'не удалось включить уведомления'));}
    finally {if(button)button.disabled=false; if(typeof renderEventTimers==='function' && Array.isArray(eventTimersData) && eventTimersData.length)renderEventTimers();}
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
