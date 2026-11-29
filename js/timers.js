async function saveTimerSettings() {
    const msg = document.getElementById('timerSettingsMessage');
    const settings = {
        eventDurationMinutes: Number(document.getElementById('timerEventDuration').value) || 120,
        showPassedTimers: document.getElementById('timerShowPassed').checked,
        sortActiveFirst: document.getElementById('timerSortActiveFirst').checked,
        pulseAnimation: document.getElementById('timerPulseAnimation').checked,
        enableNotifications: document.getElementById('timerEnableNotifications').checked,
        statusColorActive: document.getElementById('timerColorActive').value,
        statusColorPassed: document.getElementById('timerColorPassed').value,
        statusColorUpcoming: document.getElementById('timerColorUpcoming').value
    };
    
    // ✅ API.call + ❌ role не отправляем
    const res = await API.call('saveTimerSettings', {
        savedBy: currentUser,
        eventDurationMinutes: settings.eventDurationMinutes,
        showPassedTimers: settings.showPassedTimers,
        sortActiveFirst: settings.sortActiveFirst,
        pulseAnimation: settings.pulseAnimation,
        enableNotifications: settings.enableNotifications,
        statusColorActive: settings.statusColorActive,
        statusColorPassed: settings.statusColorPassed,
        statusColorUpcoming: settings.statusColorUpcoming
    }, { debounce: true, silent: true });
    
    if (msg) {
        if (res.success) {
            msg.className = 'message success';
            msg.innerText = '✅ ' + res.message;
            timerSettings = settings;
            applyTimerSettingsToStyles();
            renderEventTimers();
        } else {
            msg.className = 'message error';
            msg.innerText = '❌ ' + res.message;
        }
    }
    if (msg) { msg.style.display = 'block'; setTimeout(function() { msg.style.display = 'none'; }, 3000); }
}
