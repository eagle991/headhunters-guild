// RF ONLINE NEXT v18 — восстановление по кодовой фразе, подтвержденному email и QR/телефону.
// QR не является секретом: он только открывает экран подтверждения в уже авторизованном телефоне.
(() => {
    'use strict';
    const $ = id => document.getElementById(id);
    const state = {method:'phrase',emailRequest:null,verifyRequest:null,phone:null,poll:null,phoneApproved:false,busy:false};
    function message(id,value,success=false){const el=$(id);if(!el)return;el.textContent=String(value||'');el.className='message '+(success?'success':'error');el.style.display='block';}
    function clearMessage(id){const el=$(id);if(el){el.textContent='';el.style.display='none';}}
    async function request(action,data){
        const payload=Object.assign({action},data||{});
        const response=await apiRequest(payload);
        const result=await response.json();
        if(!result || typeof result!=='object') throw new Error('Сервер вернул некорректный ответ');
        return result;
    }
    function nickname(){return ($('recoverNickname')?.value||'').trim();}
    function passwordValid(pass){return typeof pass==='string'&&pass.length>=8;}
    function requireNickname(){if(!nickname()){message('recoverMessage','Введите свой позывной.');return false;}return true;}
    async function runPublic(action,data){try{return await request(action,data);}catch(e){console.warn('[RF NEXT] Password recovery connection problem',e);return {success:false,message:'Не удалось связаться с сервером восстановления. Проверьте Apps Script.'};}}
    function resetPhone(){if(state.poll){clearInterval(state.poll);state.poll=null;}state.phone=null;state.phoneApproved=false;const p=$('recoverPhonePair');if(p)p.classList.add('hidden');const finish=$('recoverPhoneFinish');if(finish)finish.disabled=true;}
    function switchMethod(method){
        if(!['phrase','email','phone'].includes(method))return;
        if(state.method==='phone'&&method!=='phone')resetPhone();
        state.method=method;
        for(const [name,id] of [['phrase','recoverPhraseForm'],['email','recoverEmailForm'],['phone','recoverPhoneForm']])$(id)?.classList.toggle('hidden',name!==method);
        document.querySelectorAll('[data-recovery-method]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.recoveryMethod===method)));
        clearMessage('recoverMessage');
    }
    function openRecovery(){
        if(typeof showAuthScreen==='function')showAuthScreen();
        document.querySelector('#authScreen .auth-container')?.classList.add('recovery-mode');
        $('passwordRecoveryPanel')?.classList.remove('hidden');
        const candidate=$('loginNick')?.value||localStorage.getItem('rf_saved_login')||'';
        if(!$('recoverNickname').value)$('recoverNickname').value=candidate;
        switchMethod('phrase');
    }
    function closeRecovery(){
        resetPhone();state.emailRequest=null;
        $('passwordRecoveryPanel')?.classList.add('hidden');
        document.querySelector('#authScreen .auth-container')?.classList.remove('recovery-mode');
        clearMessage('recoverMessage');
    }
    function resetComplete(result){
        if(!result.success)return false;
        const name=nickname();
        closeRecovery();
        if($('loginNick'))$('loginNick').value=name;
        if($('loginPass'))$('loginPass').value='';
        switchAuthTab('login');
        message('authMessage',result.message||'Пароль изменён. Войдите с новым паролем.',true);
        return true;
    }
    function withBusy(button,work,errorId='recoverMessage'){
        if(state.busy)return;
        state.busy=true;
        if(button)button.disabled=true;
        Promise.resolve().then(work).catch(e=>{console.warn('[RF NEXT] recovery operation failed',e);message(errorId,'Не удалось выполнить операцию. Проверьте подключение к серверу.');})
            .finally(()=>{state.busy=false;if(button&&button.isConnected)button.disabled=false;});
    }
    async function status(){
        const el=$('recoverySettingsStatus');if(!el||!currentUser)return;
        const result=await request('recoveryStatus',{});
        if(!result.success){el.textContent=result.message||'Не удалось проверить настройки';return;}
        el.textContent='Кодовая фраза: '+(result.phraseConfigured?'✅ задана':'⚠️ не задана')+' · Подтверждённая почта: '+(result.emailConfigured?result.maskedEmail:'⚠️ не задана');
    }
    function openSettings(){
        if(!currentUser||currentRole==='Гость'){alert('Сначала войдите в аккаунт игрока.');return;}
        $('recoverySettingsModal')?.classList.remove('hidden');
        clearMessage('recoverySettingsMessage');
        status().catch(e=>{console.warn(e);message('recoverySettingsMessage','Не удалось загрузить настройки');});
    }
    function closeSettings(){
        $('recoverySettingsModal')?.classList.add('hidden');
        for(const id of ['recoveryCurrentPassword','recoveryNewPhrase','recoveryVerifyPassword','recoveryVerifyCode'])if($(id))$(id).value='';
        state.verifyRequest=null;
    }
    async function pollPhone(){
        if(!state.phone||state.phoneApproved)return;
        try{
            const result=await request('recoveryPhoneStatus',{requestId:state.phone.requestId,desktopSecret:state.phone.desktopSecret});
            if(!state.phone)return;
            if(!result.success){$('recoverPhoneStatus').textContent=result.message||'Запрос истёк. Создайте новый.';resetPhone();return;}
            if(result.approved){state.phoneApproved=true;$('recoverPhoneStatus').textContent='✅ Подтверждение получено! Теперь задайте новый пароль.';$('recoverPhoneFinish').disabled=false;if(state.poll){clearInterval(state.poll);state.poll=null;}}
        }catch(e){console.warn('[RF NEXT] recovery polling unavailable',e);}
    }
    function removePhoneParam(){
        const u=new URL(location.href);if(u.searchParams.has('phone-approve')){u.searchParams.delete('phone-approve');history.replaceState(null,'',u.toString());}
    }
    function closePhoneApprove(){
        $('recoveryPhoneApproveModal')?.classList.add('hidden');
        if($('recoveryApproveCode'))$('recoveryApproveCode').value='';
        removePhoneParam();
    }
    // Called from showMainScreen() after a valid token has been verified by the server.
    window.rfRecoveryOnMainScreenV18_ = function(){
        if(new URLSearchParams(location.search).get('phone-approve')!=='1')return;
        if(!currentUser||currentRole==='Гость')return;
        $('recoveryPhoneApproveModal')?.classList.remove('hidden');
        clearMessage('recoveryPhoneApproveMessage');
    };
    document.addEventListener('DOMContentLoaded',()=>{
        $('openPasswordRecoveryBtn')?.addEventListener('click',openRecovery);
        $('recoverBackToLogin')?.addEventListener('click',closeRecovery);
        document.querySelectorAll('[data-recovery-method]').forEach(b=>b.addEventListener('click',()=>switchMethod(b.dataset.recoveryMethod)));
        $('recoverPhraseForm')?.addEventListener('submit',e=>{
            e.preventDefault();if(!requireNickname())return;
            const phrase=$('recoverPhrase').value,pass=$('recoverPhraseNew').value;
            if(phrase.length<16||!passwordValid(pass)){message('recoverMessage','Кодовая фраза от 16 символов, новый пароль от 8.');return;}
            withBusy(e.submitter,async()=>{const result=await runPublic('recoveryResetWithPhrase',{nickname:nickname(),phrase,newPassword:pass});if(!resetComplete(result))message('recoverMessage',result.message);});
        });
        $('recoverEmailSend')?.addEventListener('click',e=>{
            if(!requireNickname())return;
            withBusy(e.currentTarget,async()=>{const result=await runPublic('recoveryStartEmailReset',{nickname:nickname()});if(result.success)state.emailRequest={requestId:result.requestId,nickname:nickname()};message('recoverMessage',result.message,result.success);});
        });
        $('recoverEmailForm')?.addEventListener('submit',e=>{
            e.preventDefault();if(!requireNickname())return;
            if(!state.emailRequest||state.emailRequest.nickname!==nickname()){message('recoverMessage','Сначала запросите код на почту для этого позывного.');return;}
            const code=$('recoverEmailCode').value.trim(),pass=$('recoverEmailNew').value;
            if(!/^[0-9]{8}$/.test(code)||!passwordValid(pass)){message('recoverMessage','Введите 8-значный код и новый пароль от 8 символов.');return;}
            withBusy(e.submitter,async()=>{const result=await runPublic('recoveryFinishEmailReset',{nickname:nickname(),requestId:state.emailRequest.requestId,code,newPassword:pass});if(!resetComplete(result))message('recoverMessage',result.message);});
        });
        $('recoverPhoneStart')?.addEventListener('click',e=>{
            if(!requireNickname())return;
            withBusy(e.currentTarget,async()=>{
                resetPhone();const result=await runPublic('recoveryStartPhone',{nickname:nickname()});
                if(!result.success){message('recoverMessage',result.message);return;}
                state.phone={requestId:result.requestId,desktopSecret:result.desktopSecret,nickname:nickname()};
                $('recoverPhoneCode').textContent=result.pairCode;
                $('recoverPhonePair').classList.remove('hidden');
                $('recoverPhoneStatus').textContent='Ожидаем подтверждения на телефоне…';
                clearMessage('recoverMessage');
                state.poll=setInterval(pollPhone,3000);
            });
        });
        $('recoverPhoneForm')?.addEventListener('submit',e=>{
            e.preventDefault();if(!state.phone||!state.phoneApproved||state.phone.nickname!==nickname()){message('recoverMessage','Сначала подтвердите запрос для указанного позывного на телефоне.');return;}
            const pass=$('recoverPhoneNew').value;if(!passwordValid(pass)){message('recoverMessage','Пароль должен содержать минимум 8 символов.');return;}
            withBusy(e.submitter,async()=>{const result=await runPublic('recoveryFinishPhone',{requestId:state.phone.requestId,desktopSecret:state.phone.desktopSecret,newPassword:pass});if(!resetComplete(result))message('recoverMessage',result.message);});
        });
        $('recoverySettingsOpen')?.addEventListener('click',openSettings);
        $('recoverySettingsClose')?.addEventListener('click',closeSettings);
        $('recoverySetPhraseForm')?.addEventListener('submit',e=>{
            e.preventDefault();const password=$('recoveryCurrentPassword').value,phrase=$('recoveryNewPhrase').value;
            if(phrase.length<16){message('recoverySettingsMessage','Нужно не менее 16 символов.');return;}
            withBusy(e.submitter,async()=>{const result=await request('recoverySetPhrase',{currentPassword:password,phrase});message('recoverySettingsMessage',result.message,result.success);if(result.success){$('recoveryCurrentPassword').value='';$('recoveryNewPhrase').value='';await status();}},'recoverySettingsMessage');
        });
        $('recoveryEmailSendVerify')?.addEventListener('click',e=>{
            const email=$('recoveryVerifyEmail').value.trim(),password=$('recoveryVerifyPassword').value;
            if(!email||!password){message('recoverySettingsMessage','Введите почту и текущий пароль.');return;}
            withBusy(e.currentTarget,async()=>{const result=await request('recoveryStartEmailVerification',{email,currentPassword:password});if(result.success)state.verifyRequest={requestId:result.requestId,email};message('recoverySettingsMessage',result.message,result.success);},'recoverySettingsMessage');
        });
        $('recoveryEmailVerifyForm')?.addEventListener('submit',e=>{
            e.preventDefault();if(!state.verifyRequest||state.verifyRequest.email!==$('recoveryVerifyEmail').value.trim()){message('recoverySettingsMessage','Сначала отправьте письмо для этого адреса.');return;}
            const code=$('recoveryVerifyCode').value.trim();if(!/^[0-9]{8}$/.test(code)){message('recoverySettingsMessage','Введите 8-значный код.');return;}
            withBusy(e.submitter,async()=>{const result=await request('recoveryFinishEmailVerification',{requestId:state.verifyRequest.requestId,code});message('recoverySettingsMessage',result.message,result.success);if(result.success){state.verifyRequest=null;$('recoveryVerifyPassword').value='';$('recoveryVerifyCode').value='';await status();}},'recoverySettingsMessage');
        });
        $('recoveryPhoneApproveClose')?.addEventListener('click',closePhoneApprove);
        $('recoveryPhoneApproveSubmit')?.addEventListener('click',e=>{
            if(!currentUser||currentRole==='Гость'){message('recoveryPhoneApproveMessage','Сначала войдите в свой аккаунт на телефоне.');return;}
            const code=($('recoveryApproveCode').value||'').trim().toUpperCase().replace(/\s/g,'');
            if(!/^[0-9A-F]{12}$/.test(code)){message('recoveryPhoneApproveMessage','Введите 12 символов кода с экрана ПК.');return;}
            if(!confirm('Вы начали восстановление своего аккаунта '+currentUser+' на компьютере? Подтвердить только свой запрос.'))return;
            withBusy(e.currentTarget,async()=>{const result=await request('recoveryApprovePhone',{pairCode:code});message('recoveryPhoneApproveMessage',result.message,result.success);if(result.success)setTimeout(closePhoneApprove,1800);},'recoveryPhoneApproveMessage');
        });
        if(new URLSearchParams(location.search).get('phone-approve')==='1'&&!getActiveApiSessionToken_()){
            if(typeof showAuthScreen==='function')showAuthScreen();
            message('authMessage','Войдите на этом телефоне в свой аккаунт, затем подтвердите код с ПК.',true);
        }
    });
})();
