// Read-only legacy economy overview, available only to authenticated site admins.
async function loadSiteGlobalEconomyV101() {
    if (currentRole !== 'Админ') return;
    const scope = beginClientTask_('site-economy:overview',{});
    const current = () => clientScopeCurrent_(scope) && currentRole === 'Админ';
    const status = document.getElementById('siteGlobalEconomyStatus');
    if (status) status.textContent = 'Загрузка общей экономики…';
    for (const id of ['siteGlobalEconomyDKP','siteGlobalEconomyAuctions','siteGlobalEconomyQueue']) {
        const target=document.getElementById(id); if(target) target.textContent = '';
    }
    try {
        const response = await apiRequest({action:'getSiteGlobalEconomyV101'},scope);
        const result = await response.json();
        if (!current()) return;
        if(!result.success) { if(status) status.textContent=result.message||'Нет доступа';return; }
        const columns={
            dkp:['nickname','balance'],
            auctions:['item','status','bid','bidder'],
            queue:['item','recipient','status']
        };
        const ids={dkp:'siteGlobalEconomyDKP',auctions:'siteGlobalEconomyAuctions',queue:'siteGlobalEconomyQueue'};
        const heading={dkp:['Игрок','DKP'],auctions:['Предмет','Статус','Ставка','Лидер'],queue:['Предмет','Получатель','Статус']};
        for (const kind of Object.keys(ids)) {
            const el=document.getElementById(ids[kind]); if(!el)continue;
            const meta=result.sheets && result.sheets[kind] || {};
            const rows=Array.isArray(result[kind]) ? result[kind] : [];
            if(meta.missing) {el.textContent='Лист отсутствует — старые общие данные не обнаружены.';continue;}
            if(!rows.length) {el.textContent='Записей нет';continue;}
            let html='<div class="info-hint">Записей: '+Number(meta.total||0)+(meta.truncated?' · показаны только первые 200':'')+'</div>';
            html+='<div style="overflow-x:auto"><table class="admin-economy-table" style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr>'+heading[kind].map(n=>'<th style="padding:8px;border-bottom:1px solid var(--border);text-align:left">'+escapeHtml(n)+'</th>').join('')+'</tr></thead><tbody>';
            html+=rows.map(row=>'<tr>'+columns[kind].map(field=>'<td style="padding:8px;border-bottom:1px solid var(--border)">'+escapeHtml(String(row[field]??''))+'</td>').join('')+'</tr>').join('');
            html+='</tbody></table></div>';
            el.innerHTML=html;
        }
        if(status) status.textContent='Обзор общих данных загружен. Только просмотр; гильдейские данные здесь не объединяются.';
    } catch (error) {if(!current())return;if(status)status.textContent='Не удалось загрузить общую экономику: '+error.message;}
}
