// RF ONLINE NEXT 18.0-test107 — unified navigation without data migrations.
// This layer controls *where* the existing screens appear, never the right to
// read/edit DKP. Authorization and guild tenancy remain enforced by Apps Script.
(function () {
    'use strict';
    const guildTabsV101_ = ['guilds','dkp','auction','queue','calendar'];
    const guildAdminGroupsV101_ = {
        members:['members','invites'],
        dkp:['dkp','pending'],
        raids:['events','planner'],
        profiles:['gear','review','freshness','history'],
        audit:['audit'],
        settings:['settings']
    };
    const siteAdminGroupsV101_ = {
        accounts:['users','twinks'],
        catalogs:['skills','items','missing'],
        content:['events','timers','announcements'],
        audit:['log','export'],
        system:['settings','features','updates'],
        economy:['economy']
    };
    let mountedV101_ = false;
    function getV101_(id) { return document.getElementById(id); }
    const officerTabPermissionV115_ = Object.freeze({
        members:null, invites:'invitations', dkp:'dkp', pending:'raid_review',
        events:'events', planner:'events', gear:'raid_review', review:'raid_review',
        freshness:'raid_review', history:'raid_review', audit:'__leader__', settings:'__leader__'
    });
    function canGuildAdminTabV115_(tab) {
        const g = window._myGuild;
        if (!g || !Object.prototype.hasOwnProperty.call(officerTabPermissionV115_,tab)) return false;
        if (g.role === 'leader') return true;
        if (g.role !== 'officer') return false;
        const permission=officerTabPermissionV115_[tab];
        return permission !== '__leader__' && (permission===null ||
            (Array.isArray(g.permissions) && g.permissions.includes(permission)));
    }
    function guildManagerV101_() {
        const g = window._myGuild;
        return !!g && (g.role === 'leader' || g.role === 'officer' &&
            Array.isArray(g.permissions) && g.permissions.length > 0);
    }
    function siteManagerV101_() { return currentRole === 'Админ'; }
    function mountNavigationV101_() {
        if (mountedV101_) return;
        const character = getV101_('cabinetAnalyticsMountV101');
        const stats = getV101_('playerAnalytics');
        const guild = getV101_('guildStatsMountV101');
        const dashboard = getV101_('adminDashboard');
        if (!character || !stats || !guild || !dashboard) return;
        // Move nodes, not copies: retain all IDs, event handlers and live data.
        character.appendChild(stats);
        guild.appendChild(dashboard);
        mountedV101_ = true;
    }
    function refreshNavigationAccessV101_() {
        const manager = siteManagerV101_(), ownGuildManager = guildManagerV101_();
        const tab = getV101_('tabManagementV101');
        if (tab) tab.classList.toggle('hidden', !(manager || ownGuildManager));
        const guildEntry = getV101_('manageGuildEntryV101');
        if (guildEntry) guildEntry.classList.toggle('hidden', !ownGuildManager);
        const siteEntry = getV101_('manageSiteEntryV101');
        if (siteEntry) siteEntry.classList.toggle('hidden', !manager);
        const admin = getV101_('tabAdmin');
        if (admin) admin.classList.toggle('hidden', !manager);
        const guildAdmin = getV101_('tabGuildAdmin');
        if (guildAdmin) guildAdmin.classList.toggle('hidden', !ownGuildManager);
        const guild = !!window._myGuild;
        document.querySelectorAll('#guildContextNavV101 [data-guild-section]').forEach(button => {
            const route = button.dataset.guildSection;
            const disabled = !guild && route !== 'guilds';
            button.disabled = disabled;
            button.setAttribute('aria-disabled', String(disabled));
        });
        document.querySelectorAll('#mobileMoreMenu [data-main-tab]').forEach(button => {
            const route = button.dataset.mainTab;
            if (route === 'admin') button.hidden = !manager;
            if (route === 'management') button.hidden = !(manager || ownGuildManager);
        });
    }
    function setGuildViewV101_(section) {
        window._guildSubpageV101 = section;
        const storage = getV101_('guildMaterialsPanel');
        if (storage) storage.classList.toggle('hidden', section !== 'materials' || !window._myGuild);
        const stats = getV101_('guildStatsMountV101');
        if (stats) stats.classList.toggle('hidden', section !== 'stats' || !window._myGuild);
        const current = section === 'materials' || section === 'stats' ? section : 'guilds';
        document.querySelectorAll('#guildContextNavV101 [data-guild-section]').forEach(button => {
            const active = button.dataset.guildSection === current;
            button.classList.toggle('active', active);
            if (active) button.setAttribute('aria-current','page'); else button.removeAttribute('aria-current');
        });
        // The guild overview stays accessible; materials/stats appear under it.
    }
    function navigateGuildSectionV101_(section) {
        const valid = ['guilds','dkp','auction','queue','calendar','materials','stats','members'];
        if (!valid.includes(section)) return;
        if (section !== 'guilds' && !window._myGuild) {
            switchMainTab('community', null);
            return;
        }
        if (section === 'members') {
            switchMainTab('guilds', null);
            if (typeof showGuildInfo === 'function') showGuildInfo(window._myGuild.id);
            return;
        }
        if (section === 'materials' || section === 'stats') {
            switchMainTab('guilds', null);
            setGuildViewV101_(section);
            const target = getV101_(section === 'materials' ? 'guildMaterialsPanel' : 'guildStatsMountV101');
            if (section === 'materials' && typeof loadGuildMaterialsV18 === 'function') loadGuildMaterialsV18();
            if (section === 'stats' && typeof loadAdminDashboard === 'function') loadAdminDashboard();
            if (target && typeof target.scrollIntoView === 'function') target.scrollIntoView({block:'start',behavior:'smooth'});
        } else {
            switchMainTab(section, null);
            if (section === 'guilds') setGuildViewV101_('overview');
        }
    }
    function showRankingV101_(kind) {
        const guild = kind === 'guilds';
        const players = getV101_('playersList');
        const compare = getV101_('compareView');
        const guildPanel = getV101_('guildRankingsPanelV101');
        if (players) players.classList.toggle('hidden', guild);
        if (compare) compare.classList.add('hidden');
        if (guildPanel) guildPanel.classList.toggle('hidden', !guild);
        const p = getV101_('rankingPlayersBtnV101'),g = getV101_('rankingGuildsBtnV101');
        if (p) p.classList.toggle('active', !guild);
        if (g) g.classList.toggle('active', guild);
        if (guild && typeof loadGuildsRating === 'function') loadGuildsRating();
        if (!guild && typeof loadAllPlayers === 'function') loadAllPlayers();
    }
    function groupOfV101_(tab, groups) {
        for (const [group, tabs] of Object.entries(groups)) if (tabs.includes(tab)) return group;
        return 'settings';
    }
    function syncGuildAdminNavV101_(tab) {
        const group=groupOfV101_(tab,guildAdminGroupsV101_);
        document.querySelectorAll('#guildAdminGroupNavV101 [data-guild-admin-group]').forEach(button=>{
            button.classList.toggle('active',button.dataset.guildAdminGroup === group);
        });
        document.querySelectorAll('#guildAdminGroupNavV101 [data-guild-admin-group]').forEach(button=>{
            const groupTabs=guildAdminGroupsV101_[button.dataset.guildAdminGroup] || [];
            const accessible=groupTabs.some(canGuildAdminTabV115_);
            button.classList.toggle('hidden', !accessible);
            button.disabled=!accessible;
            button.setAttribute('aria-disabled',String(!accessible));
        });
        const allowed = guildAdminGroupsV101_[group];
        document.querySelectorAll('#guildAdminContent .rf-subtabs .tab-btn').forEach(button=>{
            const t=button.id.slice('tabGuildAdmin'.length);
            const key=t.charAt(0).toLowerCase()+t.slice(1);
            button.classList.toggle('hidden', !allowed.includes(key) || !canGuildAdminTabV115_(key));
        });
    }
    function switchGuildAdminGroupV101_(group) {
        if (!guildManagerV101_() || !guildAdminGroupsV101_[group]) return;
        const permitted=guildAdminGroupsV101_[group].find(canGuildAdminTabV115_);
        if (!permitted) return;
        switchGuildAdminTab(permitted,null);
    }
    function syncSiteAdminNavV101_(tab) {
        const group=groupOfV101_(tab,siteAdminGroupsV101_);
        document.querySelectorAll('#adminGroupNavV101 [data-site-admin-group]').forEach(button=>{
            button.classList.toggle('active',button.dataset.siteAdminGroup===group);
        });
        const allowed=siteAdminGroupsV101_[group];
        document.querySelectorAll('#adminContent .rf-subtabs .tab-btn').forEach(button=>{
            const t=button.id.slice('tabAdmin'.length);
            const key=t.charAt(0).toLowerCase()+t.slice(1);
            const never=['dkpPending','dkpAdjust'].includes(key);
            button.classList.toggle('hidden',never || !allowed.includes(key) || !siteManagerV101_());
        });
    }
    function switchSiteAdminGroupV101_(group) {
        if (!siteManagerV101_() || !siteAdminGroupsV101_[group]) return;
        switchAdminTab(siteAdminGroupsV101_[group][0],null);
    }
    function syncNavigationV101_(t) {
        mountNavigationV101_();
        refreshNavigationAccessV101_();
        const guild= guildTabsV101_.includes(t);
        const nav=getV101_('guildContextNavV101');
        if (nav) nav.classList.toggle('hidden', !guild);
        if (t === 'guilds') setGuildViewV101_('overview');
        else if (guild) {
            const storage=getV101_('guildMaterialsPanel');
            if (storage) storage.classList.add('hidden');
            const stats=getV101_('guildStatsMountV101');
            if (stats) stats.classList.add('hidden');
            document.querySelectorAll('#guildContextNavV101 [data-guild-section]').forEach(button=>{
                button.classList.toggle('active',button.dataset.guildSection===t);
            });
        }
        const map={home:'Главная',guilds:'Моя гильдия',dkp:'Моя гильдия › DKP',auction:'Моя гильдия › Аукционы',
            queue:'Моя гильдия › Очередь лута',calendar:'Моя гильдия › Рейды',cabinet:'Мой персонаж',
            players:'Рейтинги',community:'Сообщество',info:'О сайте',management:'Управление',
            guildAdmin:'Управление › Моя гильдия',admin:'Управление › Сайт'};
        const breadcrumb=getV101_('navBreadcrumbV101');
        if (breadcrumb) breadcrumb.textContent=map[t] || 'Главная';
        // Legacy technical routes appear under their parent primary section.
        const primary=['dkp','auction','queue','calendar'].includes(t)?'guilds':
            ['admin','guildAdmin'].includes(t)?'management':t;
        document.querySelectorAll('#mainTabs > .tab-btn:not(.rf-legacy-nav)').forEach(button=>{
            button.classList.toggle('active',button.dataset.tab===primary);
        });
        if (typeof RFMobile !== 'undefined') RFMobile.syncNav(t);
    }
    window.guildManagerV101_=guildManagerV101_;
    window.canGuildAdminTabV115_=canGuildAdminTabV115_;
    window.mountNavigationV101_=mountNavigationV101_;
    window.refreshNavigationAccessV101_=refreshNavigationAccessV101_;
    window.syncNavigationV101_=syncNavigationV101_;
    window.navigateGuildSectionV101_=navigateGuildSectionV101_;
    window.showRankingV101_=showRankingV101_;
    window.syncGuildAdminNavV101_=syncGuildAdminNavV101_;
    window.switchGuildAdminGroupV101_=switchGuildAdminGroupV101_;
    window.syncSiteAdminNavV101_=syncSiteAdminNavV101_;
    window.switchSiteAdminGroupV101_=switchSiteAdminGroupV101_;
})();
