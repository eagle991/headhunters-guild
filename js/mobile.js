// RF ONLINE NEXT mobile navigation & install experience.
// This module never changes guild balances, authentication or auction logic.
const RFMobile = (() => {
    let deferredInstallPrompt = null;
    function get(id) { return document.getElementById(id); }
    function syncNav(tab) {
        document.querySelectorAll('#mobileBottomNav [data-main-tab]').forEach(button => {
            const active = button.dataset.mainTab === tab;
            button.classList.toggle('active', active);
            if (active) button.setAttribute('aria-current', 'page');
            else button.removeAttribute('aria-current');
        });
        document.querySelectorAll('#mobileMoreMenu [data-main-tab]').forEach(button => {
            const source = document.querySelector('#mainTabs .tab-btn[data-tab="' + button.dataset.mainTab + '"]');
            button.hidden = !!(source && source.classList.contains('hidden')) ||
                (button.dataset.mainTab === 'admin' && currentRole !== 'Админ') ||
                (button.dataset.mainTab === 'management' && !(currentRole === 'Админ' ||
                    (window._myGuild && ['leader','officer'].includes(window._myGuild.role))));
            button.classList.toggle('active', button.dataset.mainTab === tab);
        });
        const more = get('mobileNavMore');
        if (more) more.classList.toggle('active', !['home', 'guilds', 'dkp', 'auction'].includes(tab));
    }
    function closeMore() {
        const menu = get('mobileMoreMenu'), more = get('mobileNavMore');
        if (menu) menu.hidden = true;
        if (more) more.setAttribute('aria-expanded', 'false');
    }
    function toggleMore() {
        const menu = get('mobileMoreMenu'), more = get('mobileNavMore');
        if (!menu) return;
        if (!menu.hidden) { closeMore(); return; }
        syncNav(window._mainTabV18 || 'home');
        menu.hidden = false;
        if (more) more.setAttribute('aria-expanded', 'true');
    }
    function openTab(tab) {
        const source = document.querySelector('#mainTabs .tab-btn[data-tab="' + tab + '"]');
        // Account roles and feature visibility are determined by the existing menu.
        if (!source || source.classList.contains('hidden')) return;
        closeMore();
        switchMainTab(tab, {target:source});
        syncNav(tab);
        window.scrollTo({top:0, behavior:'instant'});
    }
    function isInstalled() {
        return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    }
    function showInstallBanner(show) {
        const banner = get('pwaInstallBanner');
        if (banner) banner.hidden = !show;
    }
    async function install() {
        const message = get('pwaInstallText');
        if (!deferredInstallPrompt) {
            if (message) message.textContent = 'В Safari: Поделиться → На экран «Домой»';
            if (/iphone|ipad|ipod/i.test(navigator.userAgent)) alert('Для установки: откройте сайт в Safari, нажмите «Поделиться», затем «На экран Домой».');
            return;
        }
        const promptEvent = deferredInstallPrompt;
        deferredInstallPrompt = null;
        promptEvent.prompt();
        await promptEvent.userChoice;
        showInstallBanner(false);
    }
    function init() {
        const more = get('mobileMoreMenu');
        document.addEventListener('keydown', event => { if (event.key === 'Escape') closeMore(); });
        document.addEventListener('click', event => {
            if (more && !more.hidden && !more.contains(event.target) && !event.target.closest('#mobileNavMore')) closeMore();
        });
        const installButton = get('pwaInstallButton');
        if (installButton) installButton.addEventListener('click', install);
        const dismissButton = get('pwaInstallDismiss');
        if (dismissButton) dismissButton.addEventListener('click', () => {
            sessionStorage.setItem('rf_pwa_install_dismissed', '1');
            showInstallBanner(false);
        });
        window.addEventListener('beforeinstallprompt', event => {
            event.preventDefault(); deferredInstallPrompt = event;
            if (!isInstalled() && sessionStorage.getItem('rf_pwa_install_dismissed') !== '1') {
                const message = get('pwaInstallText');
                if (message) message.textContent = '📱 Добавить RF ONLINE NEXT на главный экран';
                showInstallBanner(true);
            }
        });
        window.addEventListener('appinstalled', () => showInstallBanner(false));
        const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
        if (isIOS && !isInstalled() && sessionStorage.getItem('rf_pwa_install_dismissed') !== '1') {
            const message = get('pwaInstallText');
            const button = get('pwaInstallButton');
            if (message) message.textContent = '📱 В Safari: Поделиться → На экран «Домой»';
            if (button) button.textContent = 'Как установить';
            showInstallBanner(true);
        }
        if ('serviceWorker' in navigator && (location.protocol === 'https:' ||
            ['localhost','127.0.0.1'].includes(location.hostname))) {
            navigator.serviceWorker.register('./sw.js').catch(() => {
                // The site must stay usable even when service workers are disabled.
            });
        }
        const offlineNotice = get('pwaOfflineNotice');
        const updateOnline = () => { if (offlineNotice) offlineNotice.hidden = navigator.onLine; };
        window.addEventListener('online', updateOnline);
        window.addEventListener('offline', updateOnline);
        updateOnline();
        syncNav(window._mainTabV18 || 'home');
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
    return {syncNav, closeMore, toggleMore, openTab, install};
})();
