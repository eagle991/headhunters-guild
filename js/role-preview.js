/* TEST114: real static site markup shown in an opaque sandbox, without scripts or live user data. */
(function () {
  'use strict';
  const roles={player:'Игрок без гильдии',member:'Участник гильдии',officer:'Офицер гильдии',leader:'Глава гильдии',moderator:'Модератор сайта'};
  const sections=[['home','🏠 Главная'],['cabinet','👤 Мой персонаж'],['guilds','🏰 Моя гильдия'],['dkp','💰 DKP гильдии'],['auction','🔨 Аукционы'],['queue','📦 Очередь лута'],['calendar','📅 Рейды'],['players','🏆 Рейтинги'],['community','👥 Сообщество'],['guildAdmin','⚙ Управление гильдией'],['info','ℹ️ О сайте']];
  const guildOnly=new Set(['dkp','auction','queue','calendar','guildAdmin']);
  let shade=null, selectedRole='player',selectedPage='home', previousFocus=null, sourceDoc=null, request=null;
  const $=(tag,cls,label)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(label!==undefined)n.textContent=label;return n;};
  function admin(){return typeof currentRole!=='undefined'&&currentRole==='Админ'&&document.getElementById('mainScreen')?.classList.contains('active');}
  function allowed(page){if(page==='guildAdmin')return selectedRole==='officer'||selectedRole==='leader';if(guildOnly.has(page))return ['member','officer','leader'].includes(selectedRole);return true;}
  function hint(page){
    if(page==='guilds'&&selectedRole==='player')return 'Вы не состоите в гильдии: доступен поиск и подача одной заявки после заполнения анкеты.';
    if(page==='guildAdmin')return selectedRole==='officer'?'У офицера доступны только полномочия, выданные главой; отдельные операции зависят от этих разрешений.':'Глава может управлять только собственной гильдией.';
    if(['dkp','auction','queue','calendar'].includes(page))return 'Только экономика и мероприятия собственной гильдии. Общие DKP, аукционы и очереди запрещены.';
    if(selectedRole==='moderator')return 'Модератор сайта не получает доступ к общей экономике и чужим гильдиям. Специальный экран модерации в текущей навигации не выделен.';
    return 'Это реальная HTML-структура раздела сайта, открытая без выполнения его функций. Данные в пустых блоках обычно загружаются с сервера.';
  }
  function clean(root){
    root.querySelectorAll('script,iframe,object,embed,form[action],meta[http-equiv],link[rel="preload"],link[rel="modulepreload"]').forEach(n=>n.remove());
    root.querySelectorAll('*').forEach(n=>{
      [...n.attributes].forEach(a=>{if(/^on/i.test(a.name)||a.name==='srcdoc'||a.name==='formaction'||a.name==='target'||a.name==='autofocus'||a.name==='contenteditable')n.removeAttribute(a.name);});
      if(n.tagName==='A'){n.removeAttribute('href');n.setAttribute('aria-disabled','true');}
      if(['INPUT','SELECT','TEXTAREA','BUTTON'].includes(n.tagName)){n.setAttribute('disabled','');n.setAttribute('tabindex','-1');}
      if(n.tagName==='INPUT'){n.removeAttribute('value');if(n.type==='checkbox'||n.type==='radio')n.removeAttribute('checked');}
      if(n.tagName==='TEXTAREA')n.textContent='';
      if(n.tagName==='IMG') {const src=n.getAttribute('src')||'';if(!/^icons\//.test(src))n.removeAttribute('src');}
      if(n.tagName==='VIDEO'||n.tagName==='AUDIO'||n.tagName==='SOURCE')n.removeAttribute('src');
    });
    root.classList.remove('hidden','active');root.style.display='block';
    return root;
  }
  function makePage(page){
    if(!sourceDoc)return '<p>Загрузка шаблона...</p>';
    const source=sourceDoc.getElementById(page+'Content');
    if(!source)return '<p>В текущей сборке отсутствует отдельная страница для этого раздела.</p>';
    const part=clean(source.cloneNode(true));
    // Never use live DOM or fetch private user data. The initial static HTML is the only content source.
    const sample=document.createElement('div');sample.className='rf-static-sample';
    sample.textContent='ДЕМОДАННЫЕ · '+(selectedRole==='player'?'Аккаунт без гильдии':selectedRole==='moderator'?'Модератор сайта':'Пример гильдии')+' · записи и суммы не загружаются';
    part.prepend(sample);
    // A spectator must not mistake a hidden management section for a functioning permission.
    if(page==='guildAdmin'&&selectedRole==='officer')part.querySelectorAll('[id*="Officer"],[id*="Permissions"]').forEach(n=>n.classList.add('hidden'));
    return part.outerHTML;
  }
  function render(){
    if(!shade||!admin()){close();return;}
    if(!allowed(selectedPage))selectedPage='home';
    const nav=shade.querySelector('.rf-preview-nav');nav.replaceChildren();
    sections.filter(([id])=>allowed(id)).forEach(([id,label])=>{const b=$('button','',label);b.type='button';b.setAttribute('aria-current',selectedPage===id?'page':'false');b.addEventListener('click',()=>{selectedPage=id;render();});nav.append(b);});
    const frame=shade.querySelector('iframe');const status=shade.querySelector('.rf-preview-page-status');
    status.textContent=hint(selectedPage);
    const base=new URL('./',window.location.href).href.replace(/&/g,'&amp;').replace(/"/g,'&quot;');
    // sandbox="" prohibits scripts, same-origin privileges, forms, top navigation and popups.
    const html='<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><base href="'+base+'"><link rel="stylesheet" href="css/style.css"><style>html,body{overflow:auto!important;max-width:100%;margin:0;padding:10px;background:#101b2c;color:#e8eefb}.panel{display:block!important;position:static!important;max-width:100%}.rf-static-sample{padding:10px;background:#443a1f;color:#fff4d8;border:1px solid #e1ae55;border-radius:8px;margin-bottom:12px;font-weight:700}button,input,select,textarea{pointer-events:none!important;opacity:.72} .modal-overlay,.hidden,.rf-legacy-nav{display:none!important} table{max-width:100%;display:block;overflow-x:auto} body{font-family:system-ui,sans-serif}</style></head><body>'+makePage(selectedPage)+'</body></html>';
    frame.setAttribute('sandbox','');frame.setAttribute('referrerpolicy','no-referrer');frame.srcdoc=html;
    shade.querySelector('#rfPreviewRole').value=selectedRole;
    shade.querySelector('.rf-preview-current').textContent=roles[selectedRole]+' · '+sections.find(x=>x[0]===selectedPage)?.[1];
  }
  async function loadSource(){
    // Static public index.html is fetched only to obtain original templates; no API, credentials or user data.
    const response=await fetch(new URL('index.html',window.location.href),{method:'GET',cache:'no-store',credentials:'omit',redirect:'error'});
    if(!response.ok)throw Error('HTTP '+response.status);
    const raw=await response.text();
    const doc=new DOMParser().parseFromString(raw,'text/html');
    if(!doc.getElementById('homeContent')||!doc.getElementById('guildAdminContent'))throw Error('Не найдены основные шаблоны сайта');
    return doc;
  }
  function showError(text){const status=shade?.querySelector('.rf-preview-page-status');if(status)status.textContent='Не удалось загрузить безопасный шаблон: '+text;}
  function open(){
    if(!admin())return;
    if(shade){render();return;}
    selectedRole='player';selectedPage='home';sourceDoc=null;previousFocus=document.activeElement;
    shade=$('div','rf-preview-shade');shade.id='rfRolePreview';
    const dialog=$('section','rf-preview-dialog');dialog.setAttribute('role','dialog');dialog.setAttribute('aria-modal','true');dialog.setAttribute('aria-labelledby','rfPreviewTitle');
    const top=$('div','rf-preview-top');const title=$('h2','','👁 Настоящие страницы — просмотр ролей');title.id='rfPreviewTitle';top.append(title);
    const closeButton=$('button','rf-preview-close','✕ Закрыть');closeButton.type='button';closeButton.addEventListener('click',close);top.append(closeButton);dialog.append(top);
    dialog.append($('p','rf-preview-note','⚠️ Только просмотр: настоящий HTML и стили сайта, но не реальные данные пользователя. Все действия отключены, серверные права и личность администратора не изменяются.'));
    const controls=$('div','rf-preview-picker');const label=$('label','','Роль:');label.htmlFor='rfPreviewRole';const picker=$('select');picker.id='rfPreviewRole';
    Object.entries(roles).forEach(([id,name])=>{const option=$('option','',name);option.value=id;picker.append(option);});picker.addEventListener('change',()=>{selectedRole=picker.value;selectedPage='home';render();});controls.append(label,picker);dialog.append(controls);
    const current=$('div','rf-preview-current');dialog.append(current);
    const layout=$('div','rf-preview-layout');const nav=$('nav','rf-preview-nav');nav.setAttribute('aria-label','Разделы в режиме просмотра');layout.append(nav);
    const area=$('div','rf-preview-body');area.append($('p','rf-preview-page-status','Загрузка шаблона...'));
    const frame=$('iframe','rf-preview-frame');frame.title='Статический просмотр настоящего раздела без скриптов';frame.setAttribute('sandbox','');area.append(frame);layout.append(area);dialog.append(layout);shade.append(dialog);
    shade.addEventListener('click',e=>{if(e.target===shade)close();});document.body.append(shade);document.addEventListener('keydown',keys);picker.focus();
    request=loadSource().then(doc=>{if(!shade)return;sourceDoc=doc;render();}).catch(e=>{if(shade)showError(e.message);});
  }
  function keys(e){if(e.key==='Escape'){close();return;}if(e.key==='Tab'&&shade){const xs=[...shade.querySelectorAll('button:not([disabled]),select')];const first=xs[0],last=xs[xs.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}}}
  function close(){if(!shade)return;shade.remove();shade=null;sourceDoc=null;request=null;document.removeEventListener('keydown',keys);if(previousFocus&&document.contains(previousFocus))previousFocus.focus();previousFocus=null;}
  window.RFRolePreview=Object.freeze({open,close});
})();
