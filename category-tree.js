(function(){
'use strict';
let data=null,editing=null,colorEditing=null;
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
function colorReset(){colorEditing=null;$('guildColorLabel').value='';$('guildColorHex').value='#FFFFFF';$('guildColorRank').value='';$('guildColorSubmit').textContent='Добавить цвет';$('guildColorReset').hidden=true}
function colorEdit(c){colorEditing=c.id;$('guildColorLabel').value=c.label;$('guildColorHex').value=c.hex;$('guildColorRank').value=c.rank;$('guildColorSubmit').textContent='Сохранить цвет';$('guildColorReset').hidden=false}
function itemSelect(value){const records=available();const assigned=cat(value);if(assigned&&!records.some(x=>x.id===assigned.id))records.push(assigned);fill($('guildItemCategory'),[['','Без раздела']],records,value??'')}
function categoryParents(value){const current=cat(editing);const records=available().filter(c=>!editing||!parentOf(c.id,editing));const parent=cat(value);if(current&&parent&&!records.some(x=>x.id===parent.id))records.push(parent);fill($('categoryTreeParent'),[['','Корневой раздел']],records,value??'')}
function reset(){editing=null;$('categoryTreeName').value='';$('categoryTreeReset').hidden=true;$('categoryTreeSubmit').textContent='Добавить раздел';categoryParents('')}
function edit(c){editing=c.id;$('categoryTreeName').value=c.name;categoryParents(c.parentId||'');$('categoryTreeSubmit').textContent='Сохранить раздел';$('categoryTreeReset').hidden=false}
function clear(){itemCards.clear();$('guildGearCatalogDetails').open=false;data=null;editing=null;$('categoryTreeManager').hidden=true;$('categoryTreeRows').replaceChildren();$('tierColorRows').replaceChildren();$('guildColorRows').replaceChildren();$('tierColorTier').value='';$('tierColorDefault').checked=false;$('tierColorFilter').replaceChildren();colorReset();colorSelect('tierColorValue','','Не настроен');colorSelect('guildItemColor','','По умолчанию для тира');$('categoryTreeState').textContent='';for(const [id] of filters)fill($(id),[['all','Все разделы'],['none','Без раздела']],[],'all');itemSelect('');reset()}
function matchingItems(choice,manage){return (data.items||[]).filter(x=>(manage||x.status==='active')&&(choice==='all'||choice==='none'&&!x.categoryId||choice!=='none'&&parentOf(x.categoryId,choice)))}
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
  if(state.choice===choice)continue;
  const items=matchingItems(choice,manage),cards=items.map(x=>{
   if(!state.nodes.has(x.id))state.nodes.set(x.id,catalogLine('item',x,manage,lid==='catalogAuctionItems'));
   return state.nodes.get(x.id)
  });
  container.replaceChildren(...(cards.length?cards:[el('p','В выбранном разделе нет предметов.','muted')]));
  state.choice=choice;
 }
}

function resetTierVariant(){ $('tierColorTier').value='';colorSelect('tierColorValue','','Выберите цвет');$('tierColorDefault').checked=false; }
function drawTierVariants(refreshFilter=false){
 const list=$('tierColorRows'),sel=$('tierColorFilter');list.replaceChildren();if(!data||data.role!=='leader')return;
 const variants=data.tierVariants||(data.tierColors||[]).map(t=>({...t,isDefault:true}));
 if(refreshFilter){const value=sel.value,records=data.colors||[];sel.replaceChildren(option('','Все цвета ('+variants.length+')'),...records.map(c=>option(c.id,c.label+' ('+variants.filter(t=>t.colorId===c.id).length+')')));sel.value=records.some(c=>c.id===value)?value:''}
 const visible=variants.filter(t=>!sel.value||t.colorId===sel.value);
 for(const t of visible){const row=el('article',undefined,'guild-card'),badge=tierBadge(t.tier,t.colorId,t.colorLabel,t.colorHex);row.append(badge);if(t.isDefault)row.append(el('small','По умолчанию','hint'));if(t.colorStatus==='archived')row.append(el('small','Цвет в архиве','hint'));
 row.append(catalogButton('Изменить',()=>{$('tierColorTier').value=t.tier;colorSelect('tierColorValue',t.colorId,'Выберите цвет');$('tierColorDefault').checked=t.isDefault===true}),catalogButton('Удалить',async()=>{if(!window.confirm('Удалить сочетание «'+t.tier+' · '+t.colorLabel+'»? Остальные цвета этого тира сохранятся.'))return;if(await catalogMutate('guildTierVariantDelete',{tier:t.tier,colorId:t.colorId,confirm:true},'Сочетание тир–цвет удалено.'))if($('tierColorTier').value===t.tier)resetTierVariant()}));list.append(row)}
 if(!visible.length)list.append(el('p','Нет сочетаний. Добавьте нужный тир и цвет.','muted'));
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
 }for(const [id,,manage] of filters){const sel=$(id),value=sel.value,count=branch=>matchingItems(branch,manage).length;fill(sel,[['all','Все разделы ('+count('all')+')'],['none','Без раздела ('+count('none')+')']],rfHeadSectionsUi_()?categories.filter(c=>c.effectiveStatus==='active'):categories,value||'all',count)}
 itemSelect($('guildItemCategory').value);colorSelect('guildItemColor',$('guildItemColor').value,'По умолчанию для тира');colorSelect('tierColorValue',$('tierColorValue').value,'Выберите цвет');categoryParents($('categoryTreeParent').value);$('categoryTreeManager').hidden=data.role!=='leader';const list=$('categoryTreeRows');list.replaceChildren();
 if(data.role==='leader'){const colors=$('tierColorRows'),dict=$('guildColorRows');colors.replaceChildren();dict.replaceChildren();
 for(const c of data.colors||[]){const row=el('article',undefined,'guild-card');row.append(tierBadge('Сила '+c.rank,c.id,c.label,c.hex),catalogButton('Редактировать',()=>colorEdit(c)),catalogButton(c.status==='active'?'Архивировать':'Восстановить',async()=>{if(await catalogMutate('guildColorStatus',{id:c.id,active:c.status!=='active'},'Цвет обновлён.'))colorReset()}),catalogButton('Удалить',async()=>{if(!window.confirm('Удалить цвет «'+c.label+'»? Его назначения тирам и предметам будут сняты. Предметы и история сохранятся; импортированные цвета останутся в каталоге.'))return;if(await catalogMutate('guildColorDelete',{id:c.id,confirm:true},'Цвет удалён.'))colorReset()}));dict.append(row)}
 drawTierVariants(true);
 for(const c of categories){const row=el('article',undefined,'category-tree-row'+(c.effectiveStatus==='archived'?' archived':''));row.style?.setProperty('--tree-indent',Math.min(c.depth-1,4)*.7+'rem');row.append(el('strong',c.path),el('p',c.status==='archived'?'Архив':c.effectiveStatus==='archived'?'Архив родителя':'Активен','hint'));const controls=el('div',undefined,'guild-actions');controls.append(catalogButton('Редактировать',()=>edit(c)),catalogButton(c.status==='archived'?'Восстановить':'Архивировать',async()=>{if(c.status==='active'&&!window.confirm('Архивировать раздел? Предметы и дочерние ветки сохранятся.'))return;if(await catalogMutate('guildCategoryStatus',{id:c.id,active:c.status!=='active'},'Раздел обновлён.'))reset()}));const used=(data.items||[]).filter(x=>x.categoryId===c.id).length,children=categories.filter(x=>x.parentId===c.id).length;
 const del=catalogButton('Удалить',async()=>{
  if(used||children){$('categoryTreeState').textContent='Раздел нельзя удалить: сначала перенесите все предметы (в том числе архивные) и дочерние ветки.';return}
  if(!window.confirm('Удалить пустой раздел «'+c.path+'»? Восстановить его нельзя.'))return;
  if(await catalogMutate('guildCategoryDelete',{id:c.id,confirm:true},'Пустой раздел удалён.')){reset();$('categoryTreeState').textContent='Пустой раздел удалён.'}
 });
 controls.append(del);
 if(used||children)row.append(el('p','Перед удалением перенесите все предметы (включая архивные) и дочерние ветки.','hint'));
 row.append(controls);list.append(row)}if(!categories.length)list.append(el('p','Добавьте первый раздел каталога.','muted'))}drawItems()
}
$('categoryTreeForm').onsubmit=async e=>{e.preventDefault();if(await catalogMutate('guildCategorySave',{id:editing||undefined,name:$('categoryTreeName').value,parentId:$('categoryTreeParent').value||null},'Раздел сохранён.'))reset()};
$('guildColorForm').onsubmit=async e=>{e.preventDefault();if(await catalogMutate('guildColorSave',{id:colorEditing||undefined,label:$('guildColorLabel').value,hex:$('guildColorHex').value,rank:Number($('guildColorRank').value)},'Цвет сохранён.'))colorReset()};
$('guildColorReset').onclick=colorReset;
$('tierColorForm').onsubmit=async e=>{e.preventDefault();if(!$('tierColorValue').value){$('categoryTreeState').textContent='Выберите цвет.';return}if(await catalogMutate('guildTierVariantSave',{tier:$('tierColorTier').value,colorId:$('tierColorValue').value,makeDefault:$('tierColorDefault').checked},'Сочетание тир–цвет сохранено.'))resetTierVariant()};
$('tierColorFilter').onchange=()=>drawTierVariants();
$('categoryTreeReset').onclick=reset;for(const [id] of filters)$(id).onchange=()=>drawItems(id);
$('guildGearCatalogDetails').ontoggle=()=>drawItems('guildCategoryFilter');$('auctionCatalogDetails').ontoggle=()=>drawItems('auctionCategoryFilter');window.RFCatalogNavChanged=()=>drawItems();
const prevListSwitch=switchDashboardTab;switchDashboardTab=function(...args){const result=prevListSwitch(...args);drawItems();return result};
Object.assign(catalogMessages,{INVALID_CATEGORY:'Проверьте название раздела.',CATEGORY_NOT_FOUND:'Раздел не найден.',CATEGORY_NOT_EMPTY:'Раздел нельзя удалить: сначала перенесите все предметы (включая архивные) и дочерние ветки.',CATEGORY_EXISTS:'Такое название уже есть в этой ветке.',CATEGORY_TREE:'Раздел не может быть собственным потомком.',CATEGORY_DEPTH:'Допускается до пяти уровней разделов.',CATEGORY_ARCHIVED:'Сначала восстановите родительский раздел.',CATEGORY_LIMIT:'Достигнут лимит разделов.',INVALID_COLOR:'Проверьте тир, цвет и целое число силы 1–1000.',COLOR_EXISTS:'Такое название или сила уже используются.',COLOR_NOT_FOUND:'Цвет не найден или в архиве.',COLOR_LIMIT:'Достигнут лимит цветов.'});
const prevClear=catalogClear;catalogClear=function(...args){clear();return prevClear(...args)};
const prevEdit=catalogEdit;catalogEdit=function(kind,x){const out=prevEdit(kind,x);if(kind==='item'){itemSelect(x.categoryId||'');colorSelect('guildItemColor',x.colorOverrideId||'','По умолчанию для тира')}return out};
const prevReset=catalogResetForm;catalogResetForm=function(kind){const out=prevReset(kind);if(kind==='item'){itemSelect('');colorSelect('guildItemColor','','По умолчанию для тира')}return out};
const prevRender=renderCatalog;renderCatalog=function(...args){const out=prevRender(...args);draw(args[0]);return out};
// Preserve all existing fields and icon compression; inject only category assignment.
const prevMutate=catalogMutate;catalogMutate=function(action,payload,...args){if(action==='guildItemSave')payload={...payload,categoryId:$('guildItemCategory').value||null,colorId:$('guildItemColor').value||null};return Promise.resolve(prevMutate(action,payload,...args)).finally(()=>drawItems())};
function comparison(rowsId,targetId){const report=eqCurrent?.equipment?.reports.find(x=>x.itemId===$(targetId).value);if(!report)return;const labels={lower:'Ниже целевого тира',equal:'Тот же тир',higher:'Выше целевого тира',different_category:'Другая ветка раздела',unknown:'Тир не определён'};[...$(rowsId).children].forEach((box,i)=>{const r=report.rows[i];if(!r?.item)return;box.append(tierBadge(r.item.tier,r.color,r.colorLabel,r.colorHex),el('p',(r.categoryPath?r.categoryPath+' · ':'')+(labels[r.tierRelation]||'Тир не определён')+(r.tierRelation==='equal'?' · '+({lower:'Цвет слабее',higher:'Цвет сильнее',equal:'Равная сила цвета',unknown:'Сила цвета не определена'}[r.strengthRelation]||'Сила цвета не определена'):''),'hint'))})}
const prevEqRender=eqRender;eqRender=function(dataIn){const result=prevEqRender(dataIn);for(const select of $('ownEquipmentRows').querySelectorAll('select'))for(const o of select.options){const item=(dataIn.items||[]).find(i=>i.id===o.value);if(item)o.textContent=rfItemShort(item,null,dataIn.items)}return result};
const prevEq=eqRenderReport;eqRenderReport=function(...args){const result=prevEq(...args);comparison('equipmentReportRows','equipmentTarget');return result};
const prevGear=renderGuildGearReport;renderGuildGearReport=function(...args){const result=prevGear(...args);comparison('guildGearReport','guildGearTarget');return result};
$('guildGearTarget').onchange=renderGuildGearReport;$('equipmentTarget').onchange=eqRenderReport;
window.RFCatalogTreeOwnsLists=true;if(catalogData)draw(catalogData);else clear();
})();
