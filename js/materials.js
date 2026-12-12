// Guild materials: controlled requests, permission-bound approval, and crafting.
function materialGuild_(){const g=window._myGuild;if(!g||!g.id)throw Error('Сначала вступите в гильдию');return g;}
function materialStatus_(text){const e=document.getElementById('guildMaterialsStatus');if(e)e.textContent=text;}
function materialIdentity_(){return {guildId:materialGuild_().id};}
function materialForm_(){return {itemId:document.getElementById('materialItemId').value.trim(),quantity:Number(document.getElementById('materialQuantity').value)};}
function materialUuidClient_(){if(!globalThis.crypto?.randomUUID)throw Error('Для операций нужен HTTPS');return globalThis.crypto.randomUUID();}
async function materialCall_(payload){const scope=beginClientTask_('materials:operation',{guild:true});const response=await apiRequest({...materialIdentity_(),...payload},scope),res=await response.json();assertClientScope_(scope);if(!res.success)throw Error(res.message||'Запрос отклонён');return res;}
async function materialMutation_(payload){
    const scope=captureClientScope_({guild:true});
    let key=null;
    try {
        materialStatus_('Проверка...');
        // Keep the same UUID after a lost response. Changing the intent requires resolving the pending operation first.
        const requireReceipt=['submitGuildMaterial','withdrawGuildMaterial','craftGuildRecipe'].includes(payload.action);
        if(requireReceipt){
            key='rf_material_pending:'+scope.user+':'+scope.guildId+':'+payload.action;
            const old=JSON.parse(localStorage.getItem(key)||'null');
            const intent=JSON.stringify(payload);
            if(old&&old.intent!==intent)throw Error('Сначала повторите или проверьте предыдущую неподтверждённую операцию '+payload.action);
            if(old)payload={...payload,operationId:old.id};
            else {const id=materialUuidClient_();localStorage.setItem(key,JSON.stringify({id,intent}));payload={...payload,operationId:id};}
        }else if(!payload.operationId)payload={...payload,operationId:materialUuidClient_()};
        const result=await materialCall_(payload);
        assertClientScope_(scope);
        if(key){const stored=JSON.parse(localStorage.getItem(key)||'null');if(stored&&stored.id===payload.operationId)localStorage.removeItem(key);}
        materialStatus_(result.replayed?'Операция уже выполнена':'Успешно');
        await loadGuildMaterialsV18();
    }catch(e){if(clientScopeCurrent_(scope))materialStatus_(e.message||'Ответ не получен: повторите тот же запрос, не меняя параметры');}
}
async function loadGuildMaterialsV18(){const container=document.getElementById('guildMaterialsPanel');if(!container)return;const guild=window._myGuild;container.classList.toggle('hidden',!guild || window._guildSubpageV101 !== 'materials');if(!guild)return;const scope=beginClientTask_('materials:load',{guild:true});try{const response=await apiRequest({action:'getGuildMaterials',guildId:guild.id},scope),res=await response.json();if(!clientScopeCurrent_(scope))return;if(!res.success)throw Error(res.message||'Ошибка');const officer=['leader','officer'].includes(guild.role);document.getElementById('guildMaterialOfficer').classList.toggle('hidden',!officer);
 const stock=document.getElementById('guildMaterialsStock');stock.replaceChildren();const stockTitle=document.createElement('strong');stockTitle.textContent='Остатки и цены';stock.append(stockTitle);for(const item of res.stock){const row=document.createElement('div');row.textContent=`${item.name} [${item.itemId}] — ${item.quantity} шт. · ${item.dkpPerUnit} DKP/шт.`;stock.append(row);}
 const pending=document.getElementById('guildMaterialsRequests');pending.replaceChildren();const title=document.createElement('strong');title.textContent='Заявки на сдачу';pending.append(title);for(const item of res.pending){const row=document.createElement('div');row.textContent=`${item.player}: ${item.itemId} ×${item.quantity} — ${item.status} (${item.dkpPaid} DKP)`;if(officer&&item.status==='pending'){for(const approved of [true,false]){const b=document.createElement('button');b.type='button';b.textContent=approved?'✓ Принять':'✕ Отказать';b.onclick=()=>materialMutation_({action:'reviewGuildMaterial',operationId:item.id,approved});row.append(' ',b);}}pending.append(row);}
 const recipes=document.getElementById('guildMaterialsRecipes');recipes.replaceChildren();const rt=document.createElement('strong');rt.textContent='Рецепты';recipes.append(rt);for(const recipe of res.recipes){const row=document.createElement('div');row.textContent=`${recipe.name} [${recipe.id}] → ${recipe.resultItemId} ×${recipe.resultQuantity} | ${recipe.ingredients.map(x=>x.itemId+' ×'+x.quantity).join(', ')}`;if(officer){const b=document.createElement('button');b.type='button';b.textContent='⚒️ Произвести 1';b.onclick=()=>materialMutation_({action:'craftGuildRecipe',recipeId:recipe.id,quantity:1});row.append(' ',b);}recipes.append(row);}materialStatus_('Данные актуальны');}catch(e){if(clientScopeCurrent_(scope))materialStatus_(e.message||'Ошибка загрузки');}}
function submitGuildMaterialsV18(){materialMutation_({action:'submitGuildMaterial',...materialForm_()});}
function setGuildMaterialPriceV18(){materialMutation_({action:'setGuildMaterialPrice',itemId:materialForm_().itemId,name:document.getElementById('materialName').value,price:Number(document.getElementById('materialPrice').value)});}
function withdrawGuildMaterialV18(){if(!confirm('Подтвердите, что материалы действительно выданы в игре'))return;materialMutation_({action:'withdrawGuildMaterial',...materialForm_(),reason:document.getElementById('materialWithdrawReason').value});}
function createGuildRecipeV18(){try{const ingredients=JSON.parse(document.getElementById('craftIngredients').value);materialMutation_({action:'saveGuildRecipe',recipeId:document.getElementById('craftRecipeId').value,name:document.getElementById('craftRecipeName').value,resultItemId:document.getElementById('craftResultItem').value,resultQuantity:Number(document.getElementById('craftResultQty').value),ingredients});}catch(e){materialStatus_('Ошибка JSON ингредиентов: '+e.message);}}
