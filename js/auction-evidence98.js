// TEST98: safe export and comparison of a guild auction's bounded evidence.
// This client never changes DKP and never claims the digest proves correctness.
function appendGuildAuctionEvidence98(host,auctionId,uiScope,alive){
    if(!host||typeof auctionId!=='string'||!auctionId)return;
    const node=(tag,text)=>{const el=document.createElement(tag);if(text!==undefined)el.textContent=String(text);return el;};
    const section=node('section');section.className='guild-auction-review-diagnostics';
    const heading=node('h4','Контрольный снимок финансов TEST98');
    const notice=node('p','Снимок фиксирует отпечаток прочитанных записей одного лота. Это НЕ подтверждение правильности DKP и НЕ резервная копия всей базы.');
    const output=node('div');const controls=node('div');controls.className='guild-auction-review-actions';
    const button=(label,fn)=>{const b=node('button',label);b.type='button';b.className='guild-action-btn-mini';b.addEventListener('click',fn);return b;};
    let last=null,previous='';
    const print=r=>{
        output.replaceChildren();if(!r)return;
        output.append(node('p','Лот: '+r.auctionId+' · '+r.lot.status+' · '+r.lot.item));
        output.append(node('p','Контрольная сумма SHA-256: '+r.fingerprint));
        output.append(node('p','Ставок: '+r.counts.bids+', квитанций: '+r.counts.bidReceipts+', игроков: '+r.counts.involvedPlayers));
        if(r.missingSheets.length)output.append(node('p','Неполные источники: '+r.missingSheets.join(', ')));
        if(r.unresolvedAccounts.length)output.append(node('p','Неоднозначные/отсутствующие DKP-аккаунты: '+r.unresolvedAccounts.join(', ')));
        output.append(node('p',r.warning));
    };
    const inspect=button('Снять отпечаток',async()=>{
        inspect.disabled=true;
        try{const res=await guildAuctionApiV18('inspectGuildAuctionEvidence98',{auctionId},uiScope);
            if(!alive())return;last=res.report;previous=last.fingerprint;print(last);download.disabled=false;compare.disabled=false;
        }catch(e){if(alive())output.replaceChildren(node('p','Ошибка проверки: '+(e.message||'неизвестная ошибка')));}
        finally{inspect.disabled=false;}
    });
    const download=button('Скачать JSON-снимок',()=>{
        if(!last||!alive())return;
        const bytes=new Blob([JSON.stringify({kind:'rf-next-auction-evidence',report:last},null,2)],{type:'application/json;charset=utf-8'});
        const url=URL.createObjectURL(bytes),a=document.createElement('a');
        a.href=url;a.download='rf-auction-evidence-test98-'+auctionId.replace(/[^\w-]/g,'_').slice(0,100)+'.json';
        document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    });download.disabled=true;
    const compare=button('Сверить с сохранённым отпечатком',async()=>{
        if(!previous)return;
        compare.disabled=true;
        try{const res=await guildAuctionApiV18('compareGuildAuctionEvidence98',{auctionId,previousFingerprint:previous},uiScope);
            if(!alive())return;
            const status=node('p',res.changed?'Записи изменились с момента сохранения отпечатка. Запустите финансовую диагностику.':'Прочитанные строки не изменились (это не подтверждает корректность DKP).');
            last=res.report;print(last);output.prepend(status);
        }catch(e){if(alive())output.prepend(node('p','Ошибка сравнения: '+(e.message||'неизвестная ошибка')));}
        finally{compare.disabled=false;}
    });compare.disabled=true;
    const fileInput=document.createElement('input');fileInput.type='file';fileInput.accept='.json,application/json';
    fileInput.setAttribute('aria-label','Загрузить сохранённый JSON-снимок для сравнения');
    fileInput.addEventListener('change',async()=>{
        const f=fileInput.files&&fileInput.files[0];if(!f)return;
        if(f.size>100000){output.prepend(node('p','Слишком большой файл снимка'));return;}
        try{const obj=JSON.parse(await f.text()),r=obj.report;
            if(obj.kind!=='rf-next-auction-evidence'||!r||r.protocol!==98||r.auctionId!==auctionId||typeof r.fingerprint!=='string'||!/^[a-f0-9]{64}$/.test(r.fingerprint))throw Error('Снимок не соответствует выбранному лоту');
            if(!alive())return;previous=r.fingerprint;compare.disabled=false;
            output.prepend(node('p','Снимок загружен. Нажмите «Сверить», чтобы сравнить с текущими записями.'));
        }catch(e){if(alive())output.prepend(node('p',e.message||'Не удалось открыть JSON'));}
    });
    controls.append(inspect,download,compare,fileInput);
    section.append(heading,notice,controls,output);host.append(section);
}
