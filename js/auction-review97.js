// TEST97: investigation notes for guild-auction discrepancies.
// This UI never changes balances, bids, delivery state or financial receipts.
async function showGuildAuctionReviews97(auctionId='') {
    const uiScope=captureClientScope_({guild:true});
    const panel=document.getElementById('guildAuctionPanelV18');
    if(!panel)return;
    document.getElementById('guildAuctionReviewPanel97')?.remove();
    const view=document.createElement('section');view.id='guildAuctionReviewPanel97';view.className='guild-dkp-panel';
    panel.prepend(view);
    const alive=()=>clientScopeCurrent_(uiScope)&&document.getElementById('guildAuctionReviewPanel97')===view;
    const node=(tag,text,className)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=String(text);if(className)el.className=className;return el;};
    const button=(label,callback)=>{const el=node('button',label,'guild-action-btn-mini');el.type='button';el.addEventListener('click',callback);return el;};
    const categories={missing_hold:'Нет удержания DKP',missing_refund:'Нет возврата DKP',duplicate_bid:'Дубли ставки',receipt_mismatch:'Проблемная квитанция',delivery_mismatch:'Ошибка выдачи',other:'Другое'};
    const statuses={open:'Открыто',investigating:'Проверяется',documented:'Документировано (НЕ исправлено автоматически)'};
    const makeSelect=(map)=>{const el=document.createElement('select');for(const [v,label] of Object.entries(map))el.add(new Option(label,v));return el;};
    async function refresh(){
        if(!alive())return;
        view.replaceChildren(node('h3',auctionId?'Разбор аукциона '+auctionId:'Журнал разбирательств гильдии'));
        view.append(button('Скрыть разбирательства',()=>view.remove()));
        const warning=node('p','Записи здесь служат для ручного расследования. Они НЕ исправляют DKP, ставки или выдачу предмета. Статус «Документировано» не означает финансовую сверку.');
        view.append(warning);
        try {
            const result=await guildAuctionApiV18('listGuildAuctionReviews97',{auctionId,limit:50},uiScope);
            if(!alive())return;
            const list=node('div');list.className='guild-auction-review-list';
            if(auctionId){
                const audit=node('div');audit.className='guild-auction-review-diagnostics';
                audit.append(node('p','Финансовая диагностика ещё не запущена.'));
                const check=button('Проверить финансовые записи лота',async()=>{
                    check.disabled=true;audit.replaceChildren(node('p','Проверка...'));
                    try{
                        const r=await guildAuctionApiV18('inspectGuildAuctionCase91',{auctionId},uiScope);
                        if(!alive())return;
                        const report=r.report||{};
                        audit.replaceChildren(node('p','Статус проверки: '+(report.status||'неизвестен')+'. Проверка '+(report.complete?'охватила доступный объём':'неполная')+'.'));
                        for(const issue of (report.issues||[]).slice(0,40))audit.append(node('p',String(issue.severity||'review')+' · '+String(issue.code||'неизвестная ошибка')));
                        audit.append(node('p','Ни одна из этих проверок не восстанавливает DKP автоматически.'));
                    }catch(e){if(alive())audit.replaceChildren(node('p','Диагностика недоступна: '+(e.message||'ошибка')));}
                    finally{check.disabled=false;}
                });
                view.append(check,audit);
                if(typeof appendGuildAuctionEvidence98==='function')
                    appendGuildAuctionEvidence98(view,auctionId,uiScope,alive);
                const form=node('div');form.className='guild-settings-grid';
                const category=makeSelect(categories),reason=document.createElement('textarea');reason.rows=3;
                reason.maxLength=600;reason.placeholder='Что обнаружено и какая операция требует проверки (минимум 12 символов)';
                const add=button('Открыть расследование',async()=>{
                    const requestId=crypto.randomUUID();add.disabled=true;
                    try{await guildAuctionApiV18('createGuildAuctionReview97',{auctionId,category:category.value,description:reason.value,requestId},uiScope);if(alive())await refresh();}
                    catch(e){if(alive())alert(e.message||'Не удалось открыть разбирательство');}
                    finally{add.disabled=false;}
                });
                form.append(node('label','Причина'),category,reason,add);
                if(result.items.some(item=>item.status==='open'||item.status==='investigating'))
                    view.append(node('p','По этому лоту уже открыто разбирательство. Обновите статус существующей записи.'));
                else view.append(form);
            }
            for(const item of result.items){
                const card=node('div');card.className='guild-auction-review-card';
                card.append(node('h4','Лот '+item.auctionId+' · '+(statuses[item.status]||item.status)));
                card.append(node('p',(categories[item.category]||item.category)+' · '+item.description));
                card.append(node('p','Создано: '+item.createdBy+' · '+item.createdAt+' · редакция '+item.revision));
                const select=makeSelect(statuses);select.value=item.status;
                const note=document.createElement('textarea');note.rows=2;note.maxLength=600;
                note.placeholder='Причина изменения статуса (минимум 12 символов)';
                const save=button('Записать решение',async()=>{
                    save.disabled=true;
                    try{
                        const id=crypto.randomUUID();
                        await guildAuctionApiV18('updateGuildAuctionReview97',{
                            caseId:item.id,status:select.value,note:note.value,requestId:id,expectedRevision:item.revision
                        },uiScope);
                        if(alive())await refresh();
                    }catch(e){if(alive())alert(e.message||'Не удалось записать решение');}
                    finally{save.disabled=false;}
                });
                const history=node('div');
                const showHistory=button('История решений',async()=>{
                    try{
                        const r=await guildAuctionApiV18('listGuildAuctionReviews97',{caseId:item.id,auctionId,limit:50},uiScope);
                        if(!alive())return;
                        history.replaceChildren();
                        for(const h of r.events){history.append(node('p',h.at+' · '+h.actor+': '+(statuses[h.from]||h.from)+' → '+(statuses[h.to]||h.to)+' · '+h.note));}
                        if(!r.events.length)history.append(node('p','Изменений статуса пока нет.'));
                    }catch(e){if(alive())history.replaceChildren(node('p',e.message||'Ошибка загрузки'));}
                });
                card.append(select,note,save,showHistory,history);list.append(card);
            }
            if(!result.items.length)list.append(node('p','Разбирательств ещё нет.'));
            view.append(list);
            if(result.nextOffset!==null)view.append(node('p','Показаны первые '+result.items.length+' записей из '+result.total+'. Для полного просмотра используйте постраничную выгрузку.'));
        }catch(e){if(alive())view.append(node('p',e.message||'Не удалось загрузить журнал'));}
    }
    await refresh();
}
