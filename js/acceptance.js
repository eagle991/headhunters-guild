'use strict';
/* TEST117: client-only manual acceptance checklist; deliberately no API calls. */
(function () {
  const RELEASE = '18.0-test117';
  const KEY = 'rfnext-acceptance-' + RELEASE;
  const cases = [
    ['Сборка и публикация', [
      ['DEP-01','Версия сайта и Apps Script','Откройте «Проверить версию сервера». Версия и buildId должны совпадать с опубликованной сборкой.'],
      ['DEP-02','Повторный вход и обновление страницы','Войдите под тестовым аккаунтом, обновите страницу и убедитесь, что сессия сохраняется корректно.'],
      ['DEP-03','Чистая сессия другого браузера','Откройте сайт в приватном окне и проверьте, что чужие данные или административные вкладки не отображаются.']
    ]],
    ['Новый игрок и профиль', [
      ['PLAYER-01','Регистрация нового игрока','Создайте тестовый аккаунт и убедитесь, что отображается заполнение характеристик.'],
      ['PLAYER-02','Неполная анкета','Не заполняйте часть из восьми полей: создание гильдии, отправка заявки и принятие приглашения должны отклоняться сервером.'],
      ['PLAYER-03','Полная анкета и допустимый ноль','Заполните все восемь характеристик; ноль в допустимом числовом поле не считается отсутствием данных.'],
      ['PLAYER-04','Последовательный OCR','Загрузите скриншоты по одному. Проверьте числа, знак процента и ручную коррекцию перед сохранением.']
    ]],
    ['Гильдии и заявки', [
      ['GUILD-01','Поиск и первая заявка','Отправьте заявку в тестовую гильдию и проверьте её статус.'],
      ['GUILD-02','Запрет второй заявки','Попробуйте подать вторую заявку в другую гильдию (в том числе из второй вкладки): сервер должен отклонить её.'],
      ['GUILD-03','Отзыв заявки','Отзовите заявку; убедитесь, что после этого новую заявку можно отправить.'],
      ['GUILD-04','Принятие заявки','Глава принимает заявку; игрок становится участником, а ожидающие заявки закрываются.'],
      ['GUILD-05','Приглашение игрока','Глава отправляет приглашение тестовому игроку; принятие работает только для заполненного профиля.'],
      ['GUILD-06','Выход / смена главы','Проверьте запрет опасного выхода главы без предусмотренной процедуры передачи полномочий.']
    ]],
    ['Роли и разграничение доступа', [
      ['ACL-01','Участник без прав управления','Откройте гильдейские разделы; управление составом, DKP и настройками должно быть закрыто.'],
      ['ACL-02','Офицер с ограниченными правами','Дайте офицеру только приглашения; он не должен управлять DKP, аукционами и настройками.'],
      ['ACL-03','Немедленный отзыв полномочий','Отзовите разрешение у офицера и попробуйте выполнить операцию из уже открытой сессии. Сервер обязан отказать.'],
      ['ACL-04','Изоляция чужой гильдии','Под разными тестовыми аккаунтами убедитесь, что чужие DKP, аукционы и очереди не читаются и не изменяются.'],
      ['ACL-05','Общая экономика — только главный администратор','Проверьте отказ игроку, главе и модератору в доступе к общим DKP, аукционам и очередям.'],
      ['ACL-06','Просмотр ролей без изменений данных','Главный администратор открывает пять вариантов предпросмотра; ни одна операция записи не выполняется.']
    ]],
    ['Экономика и вспомогательные функции', [
      ['ECO-01','DKP собственной гильдии','В тестовой гильдии проверьте начисление, списание и журнал с правильными разрешениями.'],
      ['ECO-02','Аукцион и очередь','Проведите тестовый цикл аукциона и очереди. Проверьте баланс, отсутствие повторных списаний и видимость только своей гильдии.'],
      ['ECO-03','Одновременные операции','В двух независимых сессиях проверьте защиту от повторного действия и корректность итоговых остатков.'],
      ['AUX-01','Email и восстановление доступа','На тестовом адресе проверьте доставку письма, QR и кодовое слово; секреты не включайте в отчёт.'],
      ['AUX-02','Push и таймеры','С разрешениями браузера проверьте реальное получение уведомлений и возможность их включать/выключать.'],
      ['AUX-03','Адаптивность','Проверьте телефон (узкий экран), планшет и компьютер: меню, формы, модальные окна и таблицы не перекрываются.']
    ]]
  ];
  const valid = new Set(['pending','pass','fail','blocked']);
  function read() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {};
      const known = new Set(cases.flatMap(section => section[1].map(item => item[0])));
      return Object.fromEntries(Object.entries(saved).filter(([id,v]) => known.has(id) && valid.has(v)));
    } catch (_) { return {}; }
  }
  let results = read();
  const root = document.getElementById('cases');
  const statuses = [ ['pending','Не проверено'], ['pass','Пройдено'], ['fail','Ошибка'], ['blocked','Не удалось проверить'] ];
  for (const [heading,items] of cases) {
    const section = document.createElement('section');
    section.className = 'panel';
    const title = document.createElement('h2'); title.textContent = heading; section.appendChild(title);
    for (const [id,label,help] of items) {
      const row = document.createElement('div'); row.className = 'item';
      const info = document.createElement('div');
      const name = document.createElement('div'); name.className = 'case-title';
      const prefix = document.createElement('span'); prefix.className = 'case-id'; prefix.textContent = id;
      name.append(prefix, document.createTextNode(label));
      const hint = document.createElement('div'); hint.className = 'case-help'; hint.textContent = help;
      info.append(name,hint);
      const select = document.createElement('select');
      select.setAttribute('aria-label','Статус проверки '+id);
      select.dataset.caseId = id;
      for (const [value,text] of statuses) {
        const opt = document.createElement('option'); opt.value=value;opt.textContent=text;select.appendChild(opt);
      }
      select.value = results[id] || 'pending';
      select.addEventListener('change', () => {
        results[id] = valid.has(select.value) ? select.value : 'pending';
        try { localStorage.setItem(KEY, JSON.stringify(results)); } catch (_) { /* Private mode / storage disabled. */ }
        update();
      });
      row.append(info,select);section.appendChild(row);
    }
    root.appendChild(section);
  }
  function update() {
    const ids = cases.flatMap(section => section[1].map(item => item[0]));
    const count = status => ids.filter(id => (results[id] || 'pending') === status).length;
    document.getElementById('counts').textContent = `Всего ${ids.length}: пройдено ${count('pass')}, ошибок ${count('fail')}, не удалось проверить ${count('blocked')}, не проверено ${count('pending')}.`;
    const readiness = document.getElementById('readiness');
    if(count('pass')===ids.length){readiness.dataset.level='good';readiness.textContent='Все сценарии отмечены как пройденные вручную. Сохраните отчёт приёмки.';}
    else if(count('fail')){readiness.dataset.level='bad';readiness.textContent='Обнаружены ошибки. Публикацию как полностью принятую подтверждать нельзя.';}
    else{readiness.dataset.level='pending';readiness.textContent='Приёмка не завершена. Непроверенные и заблокированные сценарии нельзя считать пройденными.';}
  }
  update();
  document.getElementById('export').addEventListener('click',() => {
    const report = {
      format:'rfnext-manual-acceptance-v1', release:RELEASE, exportedAt:new Date().toISOString(),
      notice:'Результаты ручных проверок. Не являются автоматической проверкой сервера.',
      checks:cases.flatMap(section=>section[1].map(([id,title])=>({id,title,status:results[id]||'pending'})))
    };
    const blob = new Blob([JSON.stringify(report,null,2)],{type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a=document.createElement('a');a.href=url;a.download='rfnext-test117-acceptance.json';document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  });
  document.getElementById('print').addEventListener('click',()=>window.print());
  document.getElementById('reset').addEventListener('click',()=>{
    if (!window.confirm('Очистить все отметки текущей приёмки?')) return;
    results={};try{localStorage.removeItem(KEY)}catch(_){}
    for(const select of root.querySelectorAll('select[data-case-id]'))select.value='pending';
    update();
  });
})();
