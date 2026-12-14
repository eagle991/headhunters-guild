// RF ONLINE NEXT v18 TEST75 — каталог гильдий и двусторонние заявки.
// Данные каждой операции проверяются сервером, а не только интерфейсом.
let guildSearchCatalogV18_ = [];
let guildMyApplicationsV18_ = [];
let guildSearchQueryV18_ = '';
let guildCandidateSearchTimerV18_ = null;

// TEST113: server is authoritative, but show the same limit immediately.
function guildPendingApplicationV113_() {
    return guildMyApplicationsV18_.find(a=>a.status==='pending') || null;
}
function guildCanApplyV18_() {
    return !!currentUser && ['Игрок','Модератор','Админ'].includes(currentRole) && !window._myGuild;
}
function renderGuildSearchCatalogV18_() {
    const container=document.getElementById('guildsList');
    if(!container)return;
    container.replaceChildren();
    const searchInput=document.getElementById('guildSearchInput');
    const needle=String(searchInput ? searchInput.value : guildSearchQueryV18_).trim().toLocaleLowerCase('ru');
    guildSearchQueryV18_=needle;
    const matches=guildSearchCatalogV18_.filter(g=>[g.name,g.leader,g.description].some(v=>String(v||'').toLocaleLowerCase('ru').includes(needle)));
    const status=document.getElementById('guildSearchResultsV18');
    if(status)status.textContent='Найдено гильдий: '+matches.length;
    if(!matches.length){const empty=document.createElement('div');empty.className='empty-state';empty.textContent=needle?'Гильдии не найдены. Попробуйте другое название или ник лидера.':'Пока нет гильдий';container.append(empty);return;}
    for(const g of matches){
        const card=document.createElement('article');card.className='guild-card guild-discovery-card-v18';
        if(window._myGuild?.id===g.id)card.classList.add('guild-discovery-mine-v18');
        const head=document.createElement('div');head.className='guild-header';
        let icon;
        if(g.emblemData && typeof safeImageAttribute==='function' && safeImageAttribute(g.emblemData)){
            icon=document.createElement('img');icon.className='guild-emblem';icon.src=safeImageAttribute(g.emblemData);icon.alt='Эмблема '+g.name;
        }else{icon=document.createElement('div');icon.className='guild-icon';icon.textContent=g.icon||'🏰';}
        const info=document.createElement('div');info.className='guild-info';
        const name=document.createElement('strong');name.className='guild-name';name.textContent=g.name+(window._myGuild?.id===g.id?' · Ваша гильдия':'');
        const leader=document.createElement('div');leader.className='guild-leader';leader.textContent='👑 Лидер: '+g.leader;
        info.append(name,leader);head.append(icon,info);
        const desc=document.createElement('p');desc.className='guild-discovery-desc-v18';desc.textContent=g.description||'Без описания';
        const stats=document.createElement('div');stats.className='guild-discovery-stats-v18';
        stats.textContent='👥 '+g.membersCount+'/50  ·  ⭐ '+Number(g.totalRating||0).toLocaleString('ru-RU');
        const actions=document.createElement('div');actions.className='guild-discovery-actions-v18';
        const detail=document.createElement('button');detail.type='button';detail.className='guild-action-btn-mini';detail.textContent='Подробнее';detail.addEventListener('click',()=>showGuildInfo(g.id));actions.append(detail);
        if(guildCanApplyV18_()){
            const active=guildPendingApplicationV113_();
            const pending=!!active&&String(active.guildId)===String(g.id);
            const pendingElsewhere=!!active&&!pending;
            const profileReady=window.rfProfileReadyV112_===true;
            const apply=document.createElement('button');apply.type='button';apply.className='guild-action-btn-mini';
            apply.textContent=pending?'⏳ Заявка отправлена':pendingElsewhere?'🔒 Уже есть заявка':profileReady?'📨 Подать заявку':'🔒 Заполните анкету';
            apply.disabled=!!active||Number(g.membersCount)>=50||!profileReady;
            if(!profileReady)apply.title='Сначала заполните все восемь полей в разделе «Мой персонаж»';
            else if(active)apply.title=pending?'Эта заявка уже на рассмотрении':'Дождитесь решения или отзовите текущую заявку в разделе «Мои заявки»';
            if(Number(g.membersCount)>=50)apply.textContent='Нет свободных мест';
            apply.addEventListener('click',()=>openGuildApplicationModalV18_(g.id));actions.append(apply);
        }
        card.append(head,desc,stats,actions);container.append(card);
    }
}
function setGuildSearchCatalogV18_(guilds) {guildSearchCatalogV18_=Array.isArray(guilds)?guilds:[];renderGuildSearchCatalogV18_();}
async function refreshGuildMyApplicationsV18_(silent=false) {
    if(!currentUser||currentRole==='Гость')return;
    const scope=captureClientScope_();
    try{
        const res=await(await apiRequest({action:'getMyGuildApplications'},scope)).json();
        if(!clientScopeCurrent_(scope))return;
        if(!res.success){
            const status=document.getElementById('guildSearchResultsV18');
            if(status && !silent)status.textContent='Не удалось проверить заявки: '+(res.message||'ошибка сервера');
            return;
        }
        guildMyApplicationsV18_=res.applications||[];
        renderGuildSearchCatalogV18_();
        const panel=document.getElementById('guildMyApplicationsListV18');
        if(panel && !document.getElementById('guildMyApplicationsModalV18')?.classList.contains('hidden')) renderGuildMyApplicationsV18_();
    }catch(error){if(!silent&&clientScopeCurrent_(scope))console.warn('Guild application status:',error);}
}
function openGuildApplicationModalV18_(guildId) {
    if (!profileGuildActionAllowedV112_()) return;
    if(!guildCanApplyV18_()){alert('Подавать заявку могут зарегистрированные игроки без гильдии.');return;}
    const guild=guildSearchCatalogV18_.find(x=>x.id===guildId);
    if(!guild){alert('Обновите список гильдий');return;}
    const active=guildPendingApplicationV113_();
    if(active){alert(String(active.guildId)===String(guildId)?'Заявка уже отправлена.':'У вас уже есть ожидающая заявка в другую гильдию. Отзовите её в разделе «Мои заявки» или дождитесь решения.');return;}
    const modal=document.getElementById('guildApplyModalV18');if(!modal)return;
    document.getElementById('guildApplyNameV18').textContent=guild.name;
    document.getElementById('guildApplyIdV18').value=guildId;
    document.getElementById('guildApplyMessageV18').value='';
    document.getElementById('guildApplyStatusV18').textContent='Лидер рассмотрит заявку. Вступление не происходит автоматически.';
    modal.classList.remove('hidden');
}
function closeGuildApplicationModalV18_(){invalidateClientTask_('guild-application-submit-v18');document.getElementById('guildApplyModalV18')?.classList.add('hidden');}
async function sendGuildApplicationV18_(){
    const scope=beginClientTask_('guild-application-submit-v18',{guild:false});
    const modal=document.getElementById('guildApplyModalV18');
    const guildId=document.getElementById('guildApplyIdV18')?.value;
    const message=document.getElementById('guildApplyMessageV18')?.value||'';
    const status=document.getElementById('guildApplyStatusV18');const button=document.getElementById('guildApplySendV18');
    const valid=()=>clientScopeCurrent_(scope)&&!modal.classList.contains('hidden')&&document.getElementById('guildApplyIdV18').value===guildId;
    if(message.length>220){status.textContent='Сообщение не более 220 символов';return;}
    if(guildPendingApplicationV113_()) {status.textContent='У вас уже есть ожидающая заявка. Откройте «Мои заявки».';return;}
    if(button)button.disabled=true;
    try{
        const res=await(await apiRequest({action:'applyGuild',guildId,message},scope)).json();
        if(!valid())return;
        status.textContent=res.message||'Нет ответа сервера';
        if(res.success){
            // Reflect a saved request immediately, even if refreshing the list fails.
            if(res.applicationId && !guildPendingApplicationV113_()){
                const selected=guildSearchCatalogV18_.find(g=>String(g.id)===String(guildId));
                guildMyApplicationsV18_.unshift({id:res.applicationId,guildId,guildName:selected?.name||'Гильдия',message,status:'pending',createdAt:new Date().toISOString()});
                renderGuildSearchCatalogV18_();
            }
            await refreshGuildMyApplicationsV18_(true);
            if(valid())setTimeout(()=>{if(valid())closeGuildApplicationModalV18_();},1300);
        }
    }catch(error){if(valid())status.textContent='Не удалось отправить заявку: '+(error.message||'Ошибка связи');}
    finally{if(valid()&&button)button.disabled=false;}
}
function showGuildMyApplicationsV18_() {
    const modal=document.getElementById('guildMyApplicationsModalV18');if(!modal)return;
    modal.classList.remove('hidden');
    renderGuildMyApplicationsV18_();refreshGuildMyApplicationsV18_();
}
function closeGuildMyApplicationsV18_(){document.getElementById('guildMyApplicationsModalV18')?.classList.add('hidden');}
function renderGuildMyApplicationsV18_(){
    const list=document.getElementById('guildMyApplicationsListV18');if(!list)return;
    list.replaceChildren();
    if(!guildMyApplicationsV18_.length){list.textContent='Заявок пока нет';return;}
    const statusLabels={pending:'⏳ Рассматривается',accepted:'✅ Принята',rejected:'❌ Отклонена',withdrawn:'↩ Отозвана',expired:'⌛ Истекла'};
    for(const req of guildMyApplicationsV18_){
        const item=document.createElement('div');item.className='guild-application-row-v18';
        const summary=document.createElement('div');summary.className='guild-application-summary-v18';
        const title=document.createElement('strong');title.textContent=req.guildName;
        const state=document.createElement('span');state.textContent=statusLabels[req.status]||req.status;
        summary.append(title,state);
        if(req.message){const msg=document.createElement('small');msg.textContent=req.message;summary.append(msg);}
        item.append(summary);
        if(req.status==='pending'){
            const btn=document.createElement('button');btn.type='button';btn.className='guild-action-btn-mini';btn.textContent='Отозвать';
            btn.onclick=async()=>{
                if(!confirm('Отозвать заявку в гильдию «'+req.guildName+'»?'))return;
                btn.disabled=true;const scope=captureClientScope_();
                try{const res=await(await apiRequest({action:'withdrawGuildApplication',applicationId:req.id},scope)).json();
                    if(!clientScopeCurrent_(scope))return;if(!res.success)alert(res.message);await refreshGuildMyApplicationsV18_();}
                catch(e){if(clientScopeCurrent_(scope))alert(e.message)}finally{if(btn.isConnected)btn.disabled=false;}
            };item.append(btn);
        }
        list.append(item);
    }
}

// Guild owner/officer reviews requests in the existing "Invitations" tab.
async function loadGuildPendingApplicationsV18_(){
    const list=document.getElementById('guildAdminApplicationsListV18');const guildId=window._myGuild?.id;
    if(!list||!guildId)return;
    const scope=beginClientTask_('guild-pending-applications-v18',{guild:true});
    list.textContent='Загрузка заявок…';
    try{
        const res=await(await apiRequest({action:'getPendingGuildApplications',guildId},scope)).json();
        if(!clientScopeCurrent_(scope)||!list.isConnected)return;
        list.replaceChildren();
        if(!res.success){list.textContent=res.message||'Нет доступа';return;}
        if(!res.applications?.length){list.textContent='Новых заявок на вступление нет';return;}
        for(const a of res.applications){
            const item=document.createElement('div');item.className='guild-application-row-v18';
            const summary=document.createElement('div');summary.className='guild-application-summary-v18';
            const title=document.createElement('strong');title.textContent='👤 '+a.applicant;
            summary.append(title);
            if(a.message){const msg=document.createElement('small');msg.textContent=a.message;summary.append(msg);}
            const actions=document.createElement('div');actions.className='guild-discovery-actions-v18';
            for(const [label,action] of [['✅ Принять','acceptGuildApplication'],['✕ Отклонить','rejectGuildApplication']]){
                const btn=document.createElement('button');btn.type='button';btn.className='guild-action-btn-mini';btn.textContent=label;
                btn.onclick=async()=>{
                    if(!confirm((action==='acceptGuildApplication'?'Принять ':'Отклонить заявку игрока ')+a.applicant+'?'))return;
                    actions.querySelectorAll('button').forEach(b=>b.disabled=true);
                    try{const result=await(await apiRequest({action,guildId,applicationId:a.id},scope)).json();
                        if(!clientScopeCurrent_(scope))return;
                        if(!result.success)alert(result.message);
                        else {await loadGuildPendingApplicationsV18_();await loadGuildAdminMembers();}
                    }catch(error){if(clientScopeCurrent_(scope))alert(error.message)}
                    finally{if(item.isConnected)actions.querySelectorAll('button').forEach(b=>b.disabled=false);}
                };actions.append(btn);
            }
            item.append(summary,actions);list.append(item);
        }
    }catch(e){if(clientScopeCurrent_(scope))list.textContent='Ошибка загрузки заявок: '+e.message;}
}

// Server-side search deliberately returns only nicknames of eligible candidates.
function scheduleGuildCandidateSearchV18_(){
    if(guildCandidateSearchTimerV18_)clearTimeout(guildCandidateSearchTimerV18_);
    invalidateClientTask_('guild-candidate-search-v18');
    const selected=document.getElementById('invitePlayerName');if(selected)selected.value='';
    const results=document.getElementById('guildCandidateResultsV18');if(results)results.textContent='Поиск…';
    guildCandidateSearchTimerV18_=setTimeout(()=>loadPlayersForInvite(),280);
}
async function loadPlayersForInvite(){
    const modal=document.getElementById('inviteToGuildModal'),list=document.getElementById('guildCandidateResultsV18');
    const guildId=document.getElementById('inviteGuildId')?.value;
    const query=(document.getElementById('guildPlayerSearchInputV18')?.value||'').trim();
    if(!list||!modal||modal.classList.contains('hidden'))return;
    if(!guildId){list.textContent='Не выбрана гильдия';return;}
    invalidateClientTask_('guild-candidate-search-v18');
    if(query.length<2){list.textContent='Введите минимум два символа ника для поиска';return;}
    const scope=beginClientTask_('guild-candidate-search-v18',{guild:true});
    list.textContent='Поиск игроков…';
    try{
        const res=await(await apiRequest({action:'searchGuildCandidates',guildId,query},scope)).json();
        if(!clientScopeCurrent_(scope)||modal.classList.contains('hidden')||document.getElementById('guildPlayerSearchInputV18').value.trim()!==query)return;
        list.replaceChildren();
        if(!res.success){list.textContent=res.message||'Поиск недоступен';return;}
        if(!res.players?.length){list.textContent='Подходящие игроки не найдены';return;}
        for(const item of res.players){
            const btn=document.createElement('button');btn.type='button';btn.className='guild-candidate-v18';
            btn.textContent='👤 '+item.nickname+' · выбрать';
            btn.onclick=()=>{document.getElementById('invitePlayerName').value=item.nickname;list.querySelectorAll('button').forEach(b=>b.classList.remove('selected'));btn.classList.add('selected');};
            list.append(btn);
        }
    }catch(e){if(clientScopeCurrent_(scope))list.textContent='Ошибка поиска: '+e.message;}
}

function resetGuildDiscoveryV18_(){
    guildSearchCatalogV18_=[];guildMyApplicationsV18_=[];guildSearchQueryV18_='';
    if(guildCandidateSearchTimerV18_)clearTimeout(guildCandidateSearchTimerV18_);
    guildCandidateSearchTimerV18_=null;
    for(const id of ['guildMyApplicationsListV18','guildAdminApplicationsListV18','guildCandidateResultsV18']){
        const element=document.getElementById(id);if(element)element.replaceChildren();
    }
}
