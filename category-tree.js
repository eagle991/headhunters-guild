(function(){
'use strict';
let data=null,editing=null,colorEditing=null,manageFilterInitialized=false,playerFilterInitialized=new Set();
function tierBadge(tier,color,label,hex){const n=el('span',(tier||'Без тира')+(label?' · '+label:' · цвет не настроен'),'tier-color-badge');if(label&&/^#[0-9a-f]{6}$/i.test(hex||'')){n.dataset.color='custom';n.style?.setProperty('--tier-color',hex)}return n}
window.RFTierBadge=tierBadge;
const filters=[['guildCategoryFilter','guildGearCatalog',false],['auctionCategoryFilter','catalogAuctionItems',false],['manageCategoryFilter','guildItemManagerList',true]];
const option=(value,label)=>{const o=el('option',label);o.value=value;return o};
const cat=id=>data?.categories?.find(c=>c.id===id);
const parentOf=(id,parent)=>{const seen=new Set();while(id&&!seen.has(id)){if(id===parent)return true;seen.add(id);id=cat(id)?.parentId}return false};
function available(){return (data?.categories||[]).filter(c=>c.effectiveStatus==='active')}
function fill(select,first,records,value,count){select.replaceChildren(...first.map(x=>option(...x)),...records.map(c=>option(c.id,c.path+(c.effectiveStatus==='archived'?' · архив':'')+(count?' ('+count(c.id)+')':''))));select.value=[...first.map(x=>x[0]),...records.map(c=>c.id)].includes(value)?value:first[0][0]}
function colorSelect(id,value,defaultLabel){
 const records=(data?.colors||[]).filter(c=>c.status==='active'||c.id===value);
 const select=$(id);select.replaceChildren(option('',defaultLabel),...records.map(c=>option(c.id,c.label+' · сила '+c.rank+(c.status==='archived'?' · архив':''))));
 select.value=records.some(c=>c.id===value)?value:''
}
function colorReset(){colorEditing=null;$('guildColorLabel').value='';$('guildColorHex').value='#FFFFFF';$('guildColorRank').value='';(window.RFLocale?window.RFLocale.setText($('guildColorSubmit'),'Добавить цвет'):$('guildColorSubmit').textContent='Добавить цвет');$('guildColorReset').hidden=true;rfInlineReset('guildColorForm')}
function colorEdit(c){colorEditing=c.id;$('guildColorLabel').value=c.label;$('guildColorHex').value=c.hex;$('guildColorRank').value=c.rank;(window.RFLocale?window.RFLocale.setText($('guildColorSubmit'),'Сохранить цвет'):$('guildColorSubmit').textContent='Сохранить цвет');$('guildColorReset').hidden=false}
function itemSelect(value){const records=available();const assigned=cat(value);if(assigned&&!records.some(x=>x.id===assigned.id))records.push(assigned);fill($('guildItemCategory'),[['','Без раздела']],records,value??'')}
function categoryParents(value){const current=cat(editing);const records=available().filter(c=>!editing||!parentOf(c.id,editing));const parent=cat(value);if(current&&parent&&!records.some(x=>x.id===parent.id))records.push(parent);fill($('categoryTreeParent'),[['','Корневой раздел']],records,value??'')}
function reset(){editing=null;$('categoryTreeName').value='';$('categoryTreeReset').hidden=true;(window.RFLocale?window.RFLocale.setText($('categoryTreeSubmit'),'Добавить раздел'):$('categoryTreeSubmit').textContent='Добавить раздел');categoryParents('');rfInlineReset('categoryTreeForm')}
function edit(c){editing=c.id;$('categoryTreeName').value=c.name;categoryParents(c.parentId||'');(window.RFLocale?window.RFLocale.setText($('categoryTreeSubmit'),'Сохранить раздел'):$('categoryTreeSubmit').textContent='Сохранить раздел');$('categoryTreeReset').hidden=false}
function clear(){manageFilterInitialized=false;playerFilterInitialized.clear();playerCategorySet.clear();for(const prefix of ['playerCatalog','auctionFullCatalog']){$(prefix+'Search').value='';$(prefix+'Tabs').replaceChildren();$(prefix+'Count').textContent='';}const tabs=$('manageCategoryTabs');if(tabs){tabs.hidden=true;tabs.replaceChildren()}for(const id of ['categoryTreeForm','guildColorForm','tierColorForm'])rfInlineBefore(id);itemCards.clear();$('guildGearCatalogDetails').open=false;data=null;editing=null;$('categoryTreeManager').hidden=true;$('categoryTreeRows').replaceChildren();$('tierColorRows').replaceChildren();$('guildColorRows').replaceChildren();$('tierColorTier').value='';$('tierColorDefault').checked=false;$('tierColorFilter').replaceChildren();colorReset();colorSelect('tierColorValue','','Не настроен');colorSelect('guildItemColor','','По умолчанию для тира');$('categoryTreeState').textContent='';for(const [id] of filters)fill($(id),[['all','Все разделы'],['none','Без раздела']],[],'all');itemSelect('');reset()}
function matchingItems(choice,manage){return (data.items||[]).filter(x=>(manage||x.status==='active')&&(choice==='all'||choice==='none'&&!x.categoryId||choice!=='none'&&parentOf(x.categoryId,choice)))}
// Category → item pickers use the same existing entity preview resolver, icon only.
const previousPaintEntityPreview=rfPaintEntityPreview;
rfPaintEntityPreview=function(select){
 const result=previousPaintEntityPreview(select);if(!select?.parentElement?.classList.contains('rf-roll-item-picker'))return result;
 const entry=rfEntityPreviews.get(select),box=entry?.box;if(!box)return result;
 box.classList.add('rf-roll-item-icon');box.removeAttribute('title');
 const icon=box.firstElementChild,x=!box.hidden&&select.value?entry.resolve(select.value):null;
 if(icon&&x){while(box.children.length>1)box.lastElementChild.remove();const title=String(x.name||select.selectedOptions[0]?.textContent||'');box.title=title;if(icon.tagName==='IMG')icon.alt=title;else icon.title=title}
 return result;
};
const previousClearEntityPreviews=rfClearEntityPreviews;
rfClearEntityPreviews=function(){const result=previousClearEntityPreviews();for(const box of rfEntityPreviewNodes)if(box.classList.contains('rf-roll-item-icon'))box.removeAttribute('title');return result};
const previousRollHistoryFilter=rfRollHistoryFilter;
rfRollHistoryFilter=function(categoryId,itemId,source,...args){const result=previousRollHistoryFilter(categoryId,itemId,source,...args);const select=$(itemId);if(select?.parentElement?.classList.contains('rf-roll-item-picker'))rfBindEntityPreview(select,id=>(source||[]).find(x=>String(x?.id)===id));return result};
// Player-only navigation over the current authenticated catalog snapshot. No requests.
let playerCategorySet=new Set();
const playerRecords=()=>available();
const playerBranch=x=>playerCategorySet.has(x.categoryId)?x.categoryId:null;
function playerMatches(choice){return (data?.items||[]).filter(x=>x.status==='active'&&(choice==='all'||(choice==='none'?!playerBranch(x):parentOf(playerBranch(x),choice))))}
const playerNormalize=x=>String(x??'').normalize('NFKC').toLowerCase().replace(/ё/g,'е');
const playerPrefix=fid=>fid==='auctionCategoryFilter'?'auctionFullCatalog':'playerCatalog';
function playerSearch(items,fid){const words=playerNormalize($(playerPrefix(fid)+'Search').value).trim().split(/\s+/).filter(Boolean);return words.length?items.filter(x=>{const hay=playerNormalize([x.name,x.slot,x.tier,x.categoryPath,x.colorLabel,x.reference?.colorLabel].join(' '));return words.every(w=>hay.includes(w))}):items}
function renderPlayerTabs(fid){
 const tabs=$(playerPrefix(fid)+'Tabs'),select=$(fid);if(!data||!tabs)return;
 const records=playerRecords(),chosen=select.value;
 const pathway=[];let current=records.find(c=>c.id===chosen),seen=new Set();while(current&&!seen.has(current.id)){seen.add(current.id);pathway.unshift(current);current=records.find(c=>c.id===current.parentId)}
 const button=(id,label,active,count,staticLabel=false)=>{const b=el('button',undefined,'compact rf-category-tab');b.type='button';b.dataset.categoryId=id;b.setAttribute('aria-pressed',String(active));const name=el('span',label);if(staticLabel)window.RFLocale?.trackText(name);b.append(name,document.createTextNode(' ('+count+')'));b.onclick=()=>{if(select.value===id)return;select.value=id;select.onchange();Array.from(tabs.querySelectorAll('button')).find(n=>n.dataset.categoryId===id&&n.getAttribute('aria-pressed')==='true')?.focus({preventScroll:true})};return b};
 const root=el('div',undefined,'rf-category-tab-row');const roots=records.filter(c=>!c.parentId||!records.some(p=>p.id===c.parentId));
 root.append(...roots.map(c=>button(c.id,c.name,pathway[0]?.id===c.id,playerMatches(c.id).length)),button('none','Без раздела',chosen==='none',playerMatches('none').length,true),button('all','Все разделы',chosen==='all',playerMatches('all').length,true));
 const rows=[root];for(const [i,p] of pathway.entries()){const children=records.filter(c=>c.parentId===p.id);if(!children.length)continue;const row=el('div',undefined,'rf-category-tab-row rf-category-subtabs');row.append(button(p.id,'Весь раздел',chosen===p.id,playerMatches(p.id).length,true),...children.map(c=>button(c.id,c.name,pathway[i+1]?.id===c.id,playerMatches(c.id).length)));rows.push(row)}
 tabs.replaceChildren(...rows);
}
// Same authoritative select, counts and filtering; tabs are only convenient shortcuts.
function renderManageCategoryTabs(){
 const tabs=$('manageCategoryTabs'),select=$('manageCategoryFilter');if(!tabs||!select)return;
 const records=(data?.categories||[]).filter(c=>Array.from(select.options).some(o=>o.value===c.id));
 const roots=records.filter(c=>!c.parentId||!records.some(p=>p.id===c.parentId));
 tabs.hidden=data?.role!=='leader'||!roots.length;
 if(tabs.hidden){tabs.replaceChildren();return}
 const chosen=select.value,root=roots.find(c=>parentOf(chosen,c.id)),opts=new Map(Array.from(select.options,o=>[o.value,o.textContent]));
 const button=(id,label,active)=>{const b=el('button',label,'compact rf-category-tab');b.type='button';b.dataset.categoryId=id;b.disabled=catalogBusy;b.setAttribute('aria-pressed',String(active));if(id==='all'||id==='none')window.RFLocale?.setParts?.(b,id==='all'?'Все разделы':'Без раздела',String(label).match(/\s*\(\d+\)$/)?.[0]||'');b.onclick=async()=>{if(catalogBusy||select.value===id)return;select.value=id;await select.onchange();Array.from(tabs.querySelectorAll('button')).find(n=>n.dataset.categoryId===select.value)?.focus({preventScroll:true})};return b};
 const row=el('div',undefined,'rf-category-tab-row');
 row.append(button('all',opts.get('all')||'Все разделы',chosen==='all'),...roots.map(c=>button(c.id,opts.get(c.id),root?.id===c.id)),button('none',opts.get('none')||'Без раздела',chosen==='none'));
 const cols=[row],children=root&&records.filter(c=>c.id!==root.id&&parentOf(c.id,root.id));
 if(children?.length){const sub=el('div',undefined,'rf-category-tab-row rf-category-subtabs');sub.append(button(root.id,opts.get(root.id),chosen===root.id),...children.map(c=>button(c.id,opts.get(c.id),chosen===c.id)));cols.push(sub)}
 tabs.replaceChildren(...cols);
}

// One in-memory card cache per visible list and per authoritative catalog response.
// No persistence: cards carry snapshot records and are discarded on refresh/scope changes.
const itemCards=new Map();
function listVisible(fid){
 if(!current||current.role==='guest'||$('dashboard').hidden||data?.guildId!==catalogGuildId)return false;
 if(fid==='guildCategoryFilter')return !$('itemsPanel').hidden&&!$('guildGearOverview').hidden&&$('guildGearCatalogDetails').open;
 if(fid==='auctionCategoryFilter')return !$('auctionsPanel').hidden&&$('auctionCatalogDetails').open;
 return fid==='manageCategoryFilter'&&data.role==='leader'&&!$('managePanel').hidden&&!$('manageCatalogPane').hidden&&!$('guildCatalogManager').hidden;
}
function drawItems(only){
 if(!data||catalogBusy)return;
 for(const [fid,lid,manage] of filters){
  if(only&&only!==fid||!listVisible(fid))continue;
  const container=$(lid),choice=$(fid).value;
  let state=itemCards.get(fid);if(!state){state={choice:null,nodes:new Map()};itemCards.set(fid,state)}
  const player=!manage,selected=player?playerMatches(choice):matchingItems(choice,manage),items=player?playerSearch(selected,fid):selected,renderKey=player?JSON.stringify([choice,$(playerPrefix(fid)+'Search').value]):choice;
  if(player)window.RFLocale?.setParts($(playerPrefix(fid)+'Count'),'Предметов в разделе: ',items.length+' / '+selected.length);
  if(state.choice===renderKey)continue;
  const cards=items.map(x=>{
   if(!state.nodes.has(x.id))state.nodes.set(x.id,manage?rfAdminCatalogRow('item',x):rfPublicCatalogRow(x,lid==='catalogAuctionItems'));
   return state.nodes.get(x.id)
  });
  if(manage)rfInlineBefore('guildItemForm');container.replaceChildren(manage?rfAdminCatalogTable('item',cards):rfPublicCatalogTable(lid==='catalogAuctionItems'?'Каталог аукциона':'Каталог предметов гильдии',cards));
  state.choice=renderKey;if(manage)rfInlineAfter('guildItemForm',container);
 }
}

// Verify the live management row against the confirmed catalog; invalidate the category cache if a stale node survived.
window.RFItemDeleteRepaint=id=>{
 if(!Array.isArray(catalogData?.items)||catalogData.items.some(x=>x.id===id))return false;
 const rows=()=>[...$('guildItemManagerList').querySelectorAll('tr[data-rf-inline-key]')].filter(n=>n.dataset.rfInlineKey===String(id));
 if(!data||data.items.some(x=>x.id===id)){draw(catalogData)}
 else if(rows().length){itemCards.delete('manageCategoryFilter');drawItems('manageCategoryFilter')}
 return !listVisible('manageCategoryFilter')||rows().length===0;
};
function resetTierVariant(){ $('tierColorTier').value='';colorSelect('tierColorValue','','Выберите цвет');$('tierColorDefault').checked=false;rfInlineReset('tierColorForm'); }
function drawTierVariants(refreshFilter=false){
 const list=$('tierColorRows'),sel=$('tierColorFilter');rfInlineBefore('tierColorForm');list.replaceChildren();if(!data||data.role!=='leader')return;
 const variants=data.tierVariants||(data.tierColors||[]).map(t=>({...t,isDefault:true}));
 if(refreshFilter){const value=sel.value,records=data.colors||[];sel.replaceChildren(option('','Все цвета ('+variants.length+')'),...records.map(c=>option(c.id,c.label+' ('+variants.filter(t=>t.colorId===c.id).length+')')));sel.value=records.some(c=>c.id===value)?value:''}
 const visible=variants.filter(t=>!sel.value||t.colorId===sel.value);
 const table=rfAdminTable('Тиры по цветам',['Тир','Цвет','Сила','По умолчанию','Статус','Действия']),bulkTiers=[];for(const t of visible){const row=el('tr'),actions=el('div',undefined,'rf-admin-actions');const cell=rfAdminCell(row,rfItemColorTone(el('span',t.tier),t.colorHex));bulkTiers.push({node:row,cell,name:t.tier+' · '+t.colorLabel,action:'guildTierVariantDelete',payload:{tier:t.tier,colorId:t.colorId,confirm:true},after:()=>{if($('tierColorTier').value===t.tier)resetTierVariant()}});rfAdminCell(row,rfAdminColor(t.colorLabel,t.colorHex));rfAdminCell(row,t.colorRank??'—');rfAdminCell(row,t.isDefault?'Да':'—');rfAdminCell(row,t.colorStatus==='archived'?'Цвет в архиве':'Активен');
 const key=JSON.stringify([t.tier,t.colorId]);const editBtn=(window.RFLocale?.trackText||((x)=>x))(catalogButton('Изменить',async ()=>{if(!catalogBusy)(await rfInlineOpen('tierColorForm',key,row,list,()=>{$('tierColorTier').value=t.tier;colorSelect('tierColorValue',t.colorId,'Выберите цвет');$('tierColorDefault').checked=t.isDefault===true}))}));rfInlineRow(row,key,editBtn);actions.append(editBtn,(window.RFLocale?.trackText||((x)=>x))(catalogButton('Удалить',async()=>{if(!(await window.RFDialog.ask(window.RFDialog.t('Удалить сочетание «')+t.tier+' · '+t.colorLabel+window.RFDialog.t('»? Остальные цвета этого тира сохранятся.'))))return;if(await catalogMutate('guildTierVariantDelete',{tier:t.tier,colorId:t.colorId,confirm:true},'Сочетание тир–цвет удалено.'))if($('tierColorTier').value===t.tier)resetTierVariant()})));rfAdminCell(row,actions);table.body.append(row)}
 if(!visible.length)rfAdminEmpty(table,'Нет сочетаний. Добавьте нужный тир и цвет.');rfBulkMount(table.wrap,'tier-colors',bulkTiers,rfCatalogBulkOptions('Выбранные сочетания тир–цвет удалятся. Остальные сочетания и предметы сохранятся.'));list.append(table.wrap);rfInlineAfter('tierColorForm',list);
}
const RF_HEAD_CATEGORY_UI_ORDER=['Оружие','Шея','Грудь','Штаны','Колени','Венец','Серьга','Ожерелье','Браслет','Кольцо','Привод','Звездочет','Руки','Биокостюм','Ровер','Материал','Дифлектор'];
// Presentation only: one stable order for all three HeadHunters catalog cards lists.
// IDs and canonical full names remain unchanged; unconfigured values are not guessed.
function headOrderedItems(items,categories){
 const paths=new Map(categories.map(c=>[c.id,c.path]));
 const rootRank=x=>{const path=paths.get(x.categoryId)||'',n=RF_HEAD_CATEGORY_UI_ORDER.indexOf(path.split(' / ')[0]);return n<0?RF_HEAD_CATEGORY_UI_ORDER.length:n};
 const tierRank=x=>{const m=/^[tт](\d+)$/i.exec(String(x.tier||'').trim());const n=m?Number(m[1]):NaN;return Number.isSafeInteger(n)&&n>0?n:Number.MAX_SAFE_INTEGER};
 const colorRank=x=>{const n=Number(x.colorRank);return Number.isFinite(n)&&n>0?n:Number.MAX_SAFE_INTEGER};
 const orderKey=x=>[rootRank(x),tierRank(x),colorRank(x),Number(x.reference?.prime===true)];
 const keyed=items.map(x=>({x,k:orderKey(x)}));
 keyed.sort((a,b)=>a.k[0]-b.k[0]||a.k[1]-b.k[1]||a.k[2]-b.k[2]||a.k[3]-b.k[3]||String(a.x.id).localeCompare(String(b.x.id)));
 return keyed.map(e=>e.x);
}

function draw(dataIn){itemCards.clear();data=dataIn;const colorHint=$('headColorAutoHint');if(colorHint)colorHint.hidden=!rfHeadSectionsUi_();let categories=data.categories||[];if(rfHeadSectionsUi_()){
 const rank=c=>{const n=RF_HEAD_CATEGORY_UI_ORDER.indexOf(c.path.split(' / ')[0]);return n<0?999:n};
 categories=categories.slice().sort((a,b)=>Number(a.effectiveStatus!=='active')-Number(b.effectiveStatus!=='active')||rank(a)-rank(b)||a.path.localeCompare(b.path,'ru'));data={...data,categories,items:headOrderedItems(data.items||[],categories)};
 }playerCategorySet=new Set(playerRecords().map(c=>c.id));for(const [id,,manage] of filters){const sel=$(id),value=sel.value,player=!manage,count=branch=>(player?playerMatches(branch):matchingItems(branch,manage)).length;const records=player||rfHeadSectionsUi_()?categories.filter(c=>c.effectiveStatus==='active'):categories;let choice=value||'all';if(player&&(!playerFilterInitialized.has(id)||!['all','none',...records.map(c=>c.id)].includes(choice))){playerFilterInitialized.add(id);choice=records.find(c=>!c.parentId&&count(c.id)>0)?.id||'none'}if(manage&&data.role==='leader'&&!manageFilterInitialized){manageFilterInitialized=true;const first=records.find(c=>!c.parentId&&c.effectiveStatus==='active'&&count(c.id)>0);if(first&&choice==='all')choice=first.id}fill(sel,[['all','Все разделы ('+count('all')+')'],['none','Без раздела ('+count('none')+')']],records,choice,count)}renderManageCategoryTabs();renderPlayerTabs('guildCategoryFilter');renderPlayerTabs('auctionCategoryFilter')
 itemSelect($('guildItemCategory').value);colorSelect('guildItemColor',$('guildItemColor').value,'По умолчанию для тира');colorSelect('tierColorValue',$('tierColorValue').value,'Выберите цвет');categoryParents($('categoryTreeParent').value);$('categoryTreeManager').hidden=data.role!=='leader';const list=$('categoryTreeRows');rfInlineBefore('categoryTreeForm');rfInlineBefore('guildColorForm');rfInlineBefore('tierColorForm');list.replaceChildren();
 if(data.role==='leader'){const colors=$('tierColorRows'),dict=$('guildColorRows');colors.replaceChildren();dict.replaceChildren();
 const colorTable=rfAdminTable('Цвета и сила',['Цвет','Сила','Статус','Действия']),bulkColors=[];for(const c of data.colors||[]){const row=el('tr'),actions=el('div',undefined,'rf-admin-actions');const cell=rfAdminCell(row,rfAdminColor(c.label,c.hex));bulkColors.push({node:row,cell,name:c.label,action:'guildColorDelete',payload:{id:c.id,confirm:true},after:colorReset});rfAdminCell(row,c.rank);rfAdminCell(row,c.status==='archived'?'Архив':'Активен');const editBtn=(window.RFLocale?.trackText||((x)=>x))(catalogButton('Редактировать',async ()=>{if(!catalogBusy)(await rfInlineOpen('guildColorForm',c.id,row,dict,()=>colorEdit(c)))}));rfInlineRow(row,c.id,editBtn);actions.append(editBtn,(window.RFLocale?.trackText||((x)=>x))(catalogButton(c.status==='active'?'Архивировать':'Восстановить',async()=>{if(await catalogMutate('guildColorStatus',{id:c.id,active:c.status!=='active'},'Цвет обновлён.'))colorReset()})),(window.RFLocale?.trackText||((x)=>x))(catalogButton('Удалить',async()=>{if(!(await window.RFDialog.ask(window.RFDialog.t('Удалить цвет «')+c.label+window.RFDialog.t('»? Его назначения тирам и предметам будут сняты. Предметы и история сохранятся; импортированные цвета останутся в каталоге.'))))return;if(await catalogMutate('guildColorDelete',{id:c.id,confirm:true},'Цвет удалён.'))colorReset()})));rfAdminCell(row,actions);colorTable.body.append(row)}if(!colorTable.body.children.length)rfAdminEmpty(colorTable,'Нет цветов.');rfBulkMount(colorTable.wrap,'colors',bulkColors,rfCatalogBulkOptions('Назначения выбранных цветов тирам и предметам будут сняты. Предметы и история сохранятся; импортированные цвета останутся.'));dict.append(colorTable.wrap);rfInlineAfter('guildColorForm',dict);
 drawTierVariants(true);
 const categoryTable=rfAdminTable('Разделы каталога',['Раздел','Предметы','Дочерние','Статус','Действия']),bulkCategories=[];for(const c of categories){const row=el('tr');if(c.effectiveStatus==='archived')row.className='rf-admin-archived';const cell=rfAdminCell(row,c.path);const controls=el('div',undefined,'rf-admin-actions');const editBtn=(window.RFLocale?.trackText||((x)=>x))(catalogButton('Редактировать',async ()=>{if(!catalogBusy)(await rfInlineOpen('categoryTreeForm',c.id,row,list,()=>edit(c)))}));rfInlineRow(row,c.id,editBtn);controls.append(editBtn,(window.RFLocale?.trackText||((x)=>x))(catalogButton(c.status==='archived'?'Восстановить':'Архивировать',async()=>{if(c.status==='active'&&!(await window.RFDialog.ask(window.RFDialog.t('Архивировать раздел? Предметы и дочерние ветки сохранятся.'))))return;if(await catalogMutate('guildCategoryStatus',{id:c.id,active:c.status!=='active'},'Раздел обновлён.'))reset()})));const used=(data.items||[]).filter(x=>x.categoryId===c.id).length,children=categories.filter(x=>x.parentId===c.id).length;
 const del=(window.RFLocale?.trackText||((x)=>x))(catalogButton('Удалить',async()=>{
  if(used||children){$('categoryTreeState').textContent='Раздел нельзя удалить: сначала перенесите все предметы (в том числе архивные) и дочерние ветки.';return}
  if(!(await window.RFDialog.ask(window.RFDialog.t('Удалить пустой раздел «')+c.path+window.RFDialog.t('»? Восстановить его нельзя.'))))return;
  if(await catalogMutate('guildCategoryDelete',{id:c.id,confirm:true},'Пустой раздел удалён.')){reset();(window.RFLocale?window.RFLocale.setText($('categoryTreeState'),'Пустой раздел удалён.'):$('categoryTreeState').textContent='Пустой раздел удалён.')}
 }));
 controls.append(del);if(!used&&!children)bulkCategories.push({node:row,cell,name:c.path,action:'guildCategoryDelete',payload:{id:c.id,confirm:true},after:reset});
 rfAdminCell(row,used);rfAdminCell(row,children);rfAdminCell(row,c.status==='archived'?'Архив':c.effectiveStatus==='archived'?'Архив родителя':'Активен');if(used||children)(window.RFLocale?window.RFLocale.setAttr(del,'title','Перед удалением перенесите все предметы (включая архивные) и дочерние ветки.'):del.setAttribute('title','Перед удалением перенесите все предметы (включая архивные) и дочерние ветки.'));rfAdminCell(row,controls);categoryTable.body.append(row)}if(!categories.length)rfAdminEmpty(categoryTable,'Добавьте первый раздел каталога.');rfBulkMount(categoryTable.wrap,'catalog-categories',bulkCategories,rfCatalogBulkOptions('Удаляются только пустые разделы без предметов и дочерних веток; остальные защищены. Восстановление невозможно.'));list.append(categoryTable.wrap);rfInlineAfter('categoryTreeForm',list)}drawItems()
}
$('categoryTreeForm').onsubmit=async e=>{e.preventDefault();if(await catalogMutate('guildCategorySave',{id:editing||undefined,name:$('categoryTreeName').value,parentId:$('categoryTreeParent').value||null},'Раздел сохранён.'))reset()};
$('guildColorForm').onsubmit=async e=>{e.preventDefault();if(await catalogMutate('guildColorSave',{id:colorEditing||undefined,label:$('guildColorLabel').value,hex:$('guildColorHex').value,rank:Number($('guildColorRank').value)},'Цвет сохранён.'))colorReset()};
$('guildColorReset').onclick=colorReset;
$('tierColorForm').onsubmit=async e=>{e.preventDefault();if(!$('tierColorValue').value){(window.RFLocale?window.RFLocale.setText($('categoryTreeState'),'Выберите цвет.'):$('categoryTreeState').textContent='Выберите цвет.');return}if(await catalogMutate('guildTierVariantSave',{tier:$('tierColorTier').value,colorId:$('tierColorValue').value,makeDefault:$('tierColorDefault').checked},'Сочетание тир–цвет сохранено.'))resetTierVariant()};
$('tierColorFilter').onchange=()=>drawTierVariants();
$('categoryTreeReset').onclick=reset;for(const [id] of filters)$(id).onchange=async ()=>{if(id==='manageCategoryFilter'){const s=rfInlineEditors.get('guildItemForm'),state=itemCards.get(id);if(s?.key&&!matchingItems($(id).value,true).some(x=>String(x.id)===s.key)){if(rfInlineDirty(s)&&!(await rfInlineWarn())){$(id).value=state?.choice||'all';renderManageCategoryTabs();return}catalogResetForm('item')}renderManageCategoryTabs()}if(id!=='manageCategoryFilter')renderPlayerTabs(id);drawItems(id)};
$('playerCatalogSearch').oninput=()=>drawItems('guildCategoryFilter');$('auctionFullCatalogSearch').oninput=()=>drawItems('auctionCategoryFilter');
$('guildGearCatalogDetails').ontoggle=()=>drawItems('guildCategoryFilter');$('auctionCatalogDetails').ontoggle=()=>drawItems('auctionCategoryFilter');window.RFCatalogNavChanged=()=>drawItems();
const prevListSwitch=switchDashboardTab;switchDashboardTab=function(...args){const result=prevListSwitch(...args);drawItems();return result};
Object.assign(catalogMessages,{INVALID_CATEGORY:'Проверьте название раздела.',CATEGORY_NOT_FOUND:'Раздел не найден.',CATEGORY_NOT_EMPTY:'Раздел нельзя удалить: сначала перенесите все предметы (включая архивные) и дочерние ветки.',CATEGORY_EXISTS:'Такое название уже есть в этой ветке.',CATEGORY_TREE:'Раздел не может быть собственным потомком.',CATEGORY_DEPTH:'Допускается до пяти уровней разделов.',CATEGORY_ARCHIVED:'Сначала восстановите родительский раздел.',CATEGORY_LIMIT:'Достигнут лимит разделов.',INVALID_COLOR:'Проверьте тир, цвет и целое число силы 1–1000.',COLOR_EXISTS:'Такое название или сила уже используются.',COLOR_NOT_FOUND:'Цвет не найден или в архиве.',COLOR_LIMIT:'Достигнут лимит цветов.'});
const prevClear=catalogClear;catalogClear=function(...args){clear();return prevClear(...args)};
const prevEdit=catalogEdit;catalogEdit=function(kind,x){const out=prevEdit(kind,x);if(kind==='item'){itemSelect(x.categoryId||'');colorSelect('guildItemColor',x.colorOverrideId||'','По умолчанию для тира')}return out};
const prevReset=catalogResetForm;catalogResetForm=function(kind){const out=prevReset(kind);if(kind==='item'){itemSelect('');colorSelect('guildItemColor','','По умолчанию для тира');rfInlineStart('guildItemForm')}return out};
const prevRender=renderCatalog;renderCatalog=function(...args){const out=prevRender(...args);draw(args[0]);return out};
// Preserve all existing fields and icon compression; inject only category assignment.
const prevMutate=catalogMutate;catalogMutate=function(action,payload,...args){if(action==='guildItemSave')payload={...payload,categoryId:$('guildItemCategory').value||null,colorId:$('guildItemColor').value||null};return Promise.resolve(prevMutate(action,payload,...args)).finally(()=>drawItems())};
const prevEqRender=eqRender;eqRender=function(dataIn){const result=prevEqRender(dataIn),index=rfCatalogIndex(dataIn.items||[])?.exact;for(const select of $('ownEquipmentRows').querySelectorAll('select'))for(const o of select.options){const item=index?.get(o.value);if(item)o.textContent=rfItemShort(item,null,dataIn.items)}return result};
$('guildGearTarget').onchange=renderGuildGearReport;$('equipmentTarget').onchange=eqRenderReport;
const tierCancel=(window.RFLocale?.trackText||((x)=>x))(el('button','Отмена','compact'));tierCancel.type='button';tierCancel.onclick=resetTierVariant;window.RFLocale?.trackText(tierCancel);$('tierColorForm').append(tierCancel);for(const id of ['categoryTreeForm','guildColorForm','tierColorForm'])rfInlineStart(id);window.RFCatalogTreeOwnsLists=true;if(catalogData)draw(catalogData);else clear();
})();
