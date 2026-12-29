(function(){
'use strict';
const DAY=86400000,MSK=3*3600000;
const fields=[['attack','Общая атака'],['defense','Общая защита'],['accuracy','Общая меткость'],['evasion','Уклонение'],['combatPower','Боевая мощь'],['level','Уровень']];
const stamp=v=>typeof v==='number'?v:typeof v==='string'&&v?Date.parse(v):NaN;
const dayKey=t=>Number.isFinite(t)?new Date(t).toISOString().slice(0,10):'';
const mskDate=v=>dayKey(stamp(v)+MSK);
const parseDay=s=>{if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return NaN;const n=Date.parse(s+'T00:00:00Z');return dayKey(n)===s?n:NaN};
function week(s){const n=parseDay(s);if(!Number.isFinite(n))return null;const monday=n-((new Date(n).getUTCDay()+6)%7)*DAY,thursday=monday+3*DAY,year=new Date(thursday).getUTCFullYear(),jan4=Date.UTC(year,0,4),first=jan4-((new Date(jan4).getUTCDay()+6)%7)*DAY;return {from:dayKey(monday),to:dayKey(monday+6*DAY),year,number:1+Math.round((monday-first)/(7*DAY)),start:monday-MSK,end:monday+7*DAY-MSK-1}}
function shiftWeek(w,offset){return week(dayKey(parseDay(w.from)+offset*7*DAY))}
function summarize(member,w,asOf=Date.now()){
 const eligible=p=>p&&Number.isFinite(stamp(p.at))&&stamp(p.at)<=Math.min(w.end,asOf),points=(member.history||[]).filter(p=>eligible(p)&&stamp(p.at)>=w.start).sort((a,b)=>stamp(a.at)-stamp(b.at));
 const old=eligible(member.baseline)&&stamp(member.baseline.at)<w.start?member.baseline:null,first=old||points[0]||null,last=points.at(-1)||old||null,comparable=!!old||points.length>=2;
 const stats=fields.map(([id,label])=>{const val=p=>p&&p[id]!=null&&p[id]!==''&&Number.isFinite(Number(p[id]))?Number(p[id]):null,a=val(first),b=val(last);return {id,label,start:comparable?a:null,end:b,delta:comparable&&a!==null&&b!==null?b-a:null}});
 const byDay=new Map(),seen=new Set(),missed=[];let present=0,unknown=0,excused=0;
 for(const raid of member.attendance||[]){const t=stamp(raid.at);if(!Number.isFinite(t)||t<w.start||t>Math.min(w.end,asOf)||seen.has(raid.id))continue;seen.add(raid.id);const day=mskDate(t);if(!byDay.has(day))byDay.set(day,{present:0,absent:0,unknown:0,excused:0});const entry=byDay.get(day);if(raid.status==='present'){present++;entry.present++}else if(raid.status==='absent'){missed.push(raid);entry.absent++}else if(raid.status==='excused'){excused++;entry.excused++}else{unknown++;entry.unknown++}}
 const absentDays=[...byDay].filter(([,v])=>v.absent>0&&!v.present&&!v.unknown).map(([d])=>d).sort();
 missed.sort((a,b)=>stamp(a.at)-stamp(b.at));return {stats,baseline:old,first,last,updates:points.length,present,missed,unknown,excused,absentDays,raidDays:byDay.size,uncertainAbsentDays:[...byDay.values()].filter(v=>v.absent>0&&!v.present&&v.unknown>0).length}
}
if(typeof module!=='undefined'&&module.exports){module.exports={week,shiftWeek,mskDate,summarize,parseDay};return}
let chosen=null,rev=0,loading=false,guild=null,owner=null,cacheOwner=null,cacheGuild=null,loadingWeek=null;const memo=new Map();
const fmt=v=>v==null?'—':Number(v).toLocaleString('ru-RU'),date=s=>Number.isFinite(parseDay(s))?new Date(parseDay(s)).toLocaleDateString('ru-RU',{timeZone:'UTC'}):'—',dateTime=s=>Number.isFinite(stamp(s))?new Date(stamp(s)).toLocaleString('ru-RU',{timeZone:'Europe/Moscow'})+' МСК':'—';
const today=()=>week(mskDate(Date.now()));
const visible=()=>!!myGuild()&&current?.userId&&!$('homePanel').hidden&&!$('dashboard').hidden;
const status=(s,error=false)=>message(s,error,'weeklyMessage');
function clear(){rev++;loading=false;loadingWeek=null;chosen=null;guild=null;owner=null;$('weeklyHomePanel').hidden=true;$('weeklyContent').hidden=true;$('weeklyStats').replaceChildren();$('weeklyMissedList').replaceChildren();status('')}
function drawPicker(){if(!chosen)chosen=today();const now=today();$('weeklyDate').max=mskDate(Date.now());$('weeklyDate').value=chosen.from;$('weeklyPeriod').textContent='Неделя '+chosen.number+' · '+chosen.year+' · '+date(chosen.from)+' — '+date(chosen.to)+' (МСК)'+(chosen.from===now.from?' · данные по '+date(mskDate(Date.now())):'');$('weeklyNext').disabled=chosen.from>=now.from;$('weeklyRefresh').disabled=loading}
function draw(member,w){const summary=summarize(member,w),root=$('weeklyStats');root.replaceChildren();for(const s of summary.stats){const r=el('tr'),delta=s.delta;r.append(el('th',s.label),el('td',fmt(s.start)),el('td',fmt(s.end)),el('td',delta==null?'—':(delta>0?'+':'')+fmt(delta),delta>0?'up':delta<0?'down':'flat'));root.append(r)}
 let context;if(summary.baseline)context='Начало недели: последнее подтверждение до понедельника, '+dateTime(summary.baseline.at)+'. ';else if(summary.updates>=2)context='До понедельника данных нет. Изменения рассчитаны от первого подтверждения внутри недели, '+dateTime(summary.first.at)+'. ';else context='До понедельника подтверждённых данных нет; прирост за всю неделю не определить. ';
 context+=summary.updates?'Подтверждений за неделю: '+summary.updates+'. Последнее: '+dateTime(summary.last.at)+'.':'Новых подтверждений за неделю нет.';if(summary.baseline&&!summary.updates)context+=' Показатели не менялись в подтверждённой истории.';$('weeklyStatsContext').textContent=context;
 $('weeklyPresent').textContent=String(summary.present);$('weeklyMissed').textContent=String(summary.missed.length);$('weeklyAbsentDays').textContent=String(summary.absentDays.length);$('weeklyUnknown').textContent=String(summary.unknown);$('weeklyExcused').textContent=String(summary.excused);
 const missed=$('weeklyMissedList');missed.replaceChildren();if(!summary.missed.length)missed.append((window.RFLocale?.trackText||((x)=>x))(el('p','Нет подтверждённых пропусков.','hint')));for(const raid of summary.missed)missed.append(el('p',dateTime(raid.at)+' · '+raid.name,'hint'));
 $('weeklyAttendanceContext').textContent=(summary.raidDays?'Дней с записями о рейдах: '+summary.raidDays+'.':'Нет записей о вашем участии в подтверждённых рейдах за эту неделю. Не означает отсутствия в игре.')+(summary.absentDays.length?' Дни пропуска: '+summary.absentDays.map(date).join(', ')+'.':'')+(summary.uncertainAbsentDays?' Не засчитаны дни с пропусками, но также неизвестным статусом участия: '+summary.uncertainAbsentDays+'.':'');
 $('weeklyContent').hidden=false}
async function load(force=false){if(!visible())return;const who=current,gid=myGuild().guildId;if(owner!==who||guild!==gid){clear();owner=who;guild=gid}if(cacheOwner!==who||cacheGuild!==gid){memo.clear();cacheOwner=who;cacheGuild=gid}if(!chosen)chosen=today();const w=chosen,key=w.from,entry=memo.get(key);if(loading&&loadingWeek===key)return;$('weeklyHomePanel').hidden=false;if(entry){draw(entry.member,w);if(!force&&Date.now()-entry.at<300000){if(loading){rev++;loading=false;loadingWeek=null}drawPicker();status('');return}}else $('weeklyContent').hidden=true;const r=++rev;loading=true;loadingWeek=key;drawPicker();status(entry?'Обновляем недельную сводку…':'Загрузка недельной сводки…');try{const x=await api('memberHistory',{token:token(),memberIds:[who.userId],from:w.from,to:w.to>mskDate(Date.now())?mskDate(Date.now()):w.to});if(r!==rev||owner!==current||guild!==myGuild()?.guildId)return;const m=x.members?.find(m=>m.userId===who.userId);if(!m){status('Нет подтверждённых данных о персонаже.');return}memo.set(key,{member:m,at:Date.now()});if(memo.size>12)memo.delete(memo.keys().next().value);draw(m,w);status('')}catch(e){if(r===rev&&owner===current){if(['NO_GUILD','FORBIDDEN','EXPIRED'].includes(e?.code)){clear();return}status('Не удалось получить сводку. Обновите список.',true)}}finally{if(r===rev){loading=false;loadingWeek=null;drawPicker()}}}
function choose(w){if(!w||w.from>today().from)return;chosen=w;load(false)}
$('weeklyPrev').onclick=()=>choose(shiftWeek(chosen||today(),-1));$('weeklyNext').onclick=()=>choose(shiftWeek(chosen||today(),1));$('weeklyToday').onclick=()=>choose(today());$('weeklyDate').onchange=()=>{const w=week($('weeklyDate').value);if(!w||w.from>today().from){drawPicker();return}choose(w)};$('weeklyRefresh').onclick=()=>load(true);
const prevAuth=showAuth;showAuth=function(...a){memo.clear();cacheOwner=null;cacheGuild=null;return prevAuth(...a)};
const prevClear=clearHome;clearHome=function(...args){clear();return prevClear(...args)};
const prevIdentity=showHomeIdentity;showHomeIdentity=function(...args){const result=prevIdentity(...args);if(!myGuild())clear();else if(visible())load();else if(guild!==myGuild().guildId)clear();return result};
const prevSwitch=switchDashboardTab;switchDashboardTab=function(...args){const result=prevSwitch(...args);if(visible())load();return result};
window.RFWeeklyChanged=()=>{memo.clear();if(visible())load(true)};
if(visible())load();
})();
