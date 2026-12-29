(function(){
'use strict';
const base=x=>typeof x?.baseDkp==='number'&&Number.isFinite(x.baseDkp)&&x.baseDkp>=0?x.baseDkp:null;
const lookup=id=>catalogData&&catalogData.guildId===myGuild()?.guildId?catalogData.items.find(x=>x.id===id):null;
const money=x=>x.toLocaleString('ru-RU',{maximumFractionDigits:2})+' DKP';
const summary=x=>base(x)===null?'Базовая цена не задана':'Базовая цена: '+money(base(x));
const fill=(id,x,positive=false)=>{const n=$(id);if(!n)return;const p=base(x);n.value=p===null||positive&&p===0?'':String(p);(window.RFLocale?window.RFLocale.setAttr(n,"placeholder",positive&&p===0?'Минимум 0,01 DKP':p===null?'Укажите цену':''):n.placeholder=positive&&p===0?'Минимум 0,01 DKP':p===null?'Укажите цену':'')};
const prevEdit=catalogEdit;catalogEdit=function(kind,x){const out=prevEdit(kind,x);if(kind==='item')fill('guildItemBaseDkp',x);return out};
const prevReset=catalogResetForm;catalogResetForm=function(kind){const out=prevReset(kind);if(kind==='item'){fill('guildItemBaseDkp',null);rfInlineStart('guildItemForm')}return out};
const prevMutate=catalogMutate;catalogMutate=function(action,payload,...args){if(action==='guildItemSave'){const raw=$('guildItemBaseDkp').value,n=raw===''?null:Number(raw);if(n!==null&&(!Number.isFinite(n)||n<0||n>100000000||Math.abs(n*100-Math.round(n*100))>=1e-6)){catalogStatus('Цена — от 0 до 100 000 000 DKP, до двух знаков после запятой.',true);return Promise.resolve(false)}payload={...payload,baseDkp:n}}return prevMutate(action,payload,...args)};
const prevLine=catalogLine;catalogLine=function(kind,x,...args){const c=prevLine(kind,x,...args);if(kind==='item')c.append(el('p',summary(x),'hint item-base-price'));return c};
function hook(id,fn,before=false){const n=$(id);if(!n)return;const old=n.onchange;n.onchange=function(e){if(before)fn();const r=old?.call(this,e);if(!before)fn();return r}}
hook('aucItem',()=>fill('aucMin',lookup($('aucItem').value),true),true);
window.RFBasePriceDirect=x=>fill('directAwardCost',x,false);
// Dice remains free until organizer explicitly selects paid mode. An item change is a new quote.
const standalone=()=>lookup($('diceItem').value);
let raidItem=null,raidScope=null;
function paidFill(check,price,item,force){const c=$(check),p=$(price);if(!c||!p||!c.checked)return;if(force||p.value===''||Number(p.value)===0)fill(price,item,true)}
hook('diceItem',()=>{if(!$('dicePaid')?.checked){if($('dicePrice'))$('dicePrice').value='';return}paidFill('dicePaid','dicePrice',standalone(),true)});
hook('dicePaid',()=>paidFill('dicePaid','dicePrice',standalone(),false));
hook('raidLootDicePaid',()=>paidFill('raidLootDicePaid','raidLootDicePrice',raidScope===myGuild()?.guildId?raidItem:null,false));
window.RFBasePriceRaid=function(drop,kind){
 raidScope=myGuild()?.guildId;raidItem=lookup(drop?.item?.id)||drop?.item||null;
 if(kind==='auction')fill('raidLootMinBid',raidItem,true);
 else paidFill('raidLootDicePaid','raidLootDicePrice',raidItem,true);
};
})();
