async function createAuction() {
    if (currentRole === 'Гость') { API.error('👁 Гости не могут создавать аукционы'); return; }
    const auctionType = document.getElementById('auctionType').value;
    const sp = document.getElementById('auctionStartPrice').value;
    const dh = document.getElementById('auctionDuration').value;
    const ma = document.getElementById('auctionMinAttendance').value;
    const po = document.getElementById('auctionPriorityOnly').checked;
    let iname = '', isec = '', itier = '', icol = 'Белый', ienh = 0, ip = false, ib = false, ik = '';
    let craftItems = [], targetSkill = '';
    if (auctionType === 'equipment' || auctionType === 'standard') {
        iname = document.getElementById('auctionItemName').value;
        isec = document.getElementById('auctionItemSection').value;
        itier = document.getElementById('auctionItemTier').value;
        icol = document.getElementById('auctionItemColor').value;
        ienh = document.getElementById('auctionItemEnhancement').value;
        ip = document.getElementById('auctionIsPrime').checked;
        ib = document.getElementById('auctionIsBoss').checked;
        if (!iname || !isec) { API.error('Выберите предмет'); return; }
        ik = iname;
    } else if (auctionType === 'craft') {
        const checkboxes = document.querySelectorAll('#craftItemsList input[type="checkbox"]:checked');
        for (let i = 0; i < checkboxes.length; i++) craftItems.push(parseInt(checkboxes[i].value));
        if (craftItems.length === 0) { API.error('❌ Выберите хотя бы один предмет'); return; }
        iname = document.getElementById('craftResourceName').value.trim();
        itier = document.getElementById('craftResourceTier').value;
        icol = document.getElementById('craftResourceColor').value;
        isec = 'Крафт-ресурс';
        if (!iname) { API.error('❌ Укажите название'); return; }
        ik = iname;
    } else if (auctionType === 'skill') {
        targetSkill = document.getElementById('auctionTargetSkill').value;
        if (!targetSkill) { API.error('❌ Выберите навык'); return; }
        iname = targetSkill; isec = 'Навык'; itier = 'Навык'; icol = 'Фиолетовый'; ik = targetSkill;
    }
    if (!sp || !dh) { API.error('Укажите цену и длительность'); return; }
    const cbs = document.querySelectorAll('#auctionPlayersList input[type="checkbox"]:checked');
    const ap = [];
    for (let i = 0; i < cbs.length; i++) ap.push(cbs[i].value);
    
    // ✅ ИСПРАВЛЕНО (ЭТАП 4): используем API.call
    // ❌ role больше не отправляем
    const res = await API.call('createAuction', {
        itemName: iname, itemSection: isec, itemTier: itier, itemColor: icol,
        itemEnhancement: Number(ienh), isPrime: ip, isBoss: ib,
        startPrice: Number(sp), durationHours: Number(dh),
        allowedPlayers: ap, minAttendance: Number(ma), priorityOnly: po,
        createdBy: currentUser, itemKey: ik,
        auctionType: auctionType, craftItems: craftItems, targetSkill: targetSkill
    }, { debounce: true, silent: true });
    
    if (res.success) {
        API.success(res.message);
        switchAuctionTab('active', { target: document.getElementById('tabAuctionActive') });
    }
}
