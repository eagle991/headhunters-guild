// ============================================================
// 📸 OCR СКРИНШОТОВ ПЕРСОНАЖА (адаптивная обработка)
// ============================================================

// One browser-local OCR worker shared by character, raid and guild screenshots.
// Jobs are serialized because one Tesseract worker cannot safely recognize two images at once.
let tesseractWorkerV18 = null;
let tesseractWorkerPromiseV18 = null;
let tesseractWorkerQueueV18 = Promise.resolve();
let tesseractWorkerProgressV18 = null;
let tesseractWorkerIdleTimerV18 = null;
let tesseractWorkerGenerationV18 = 0;

function getTesseractWorkerV18() {
    if (typeof Tesseract === 'undefined' || !Tesseract || typeof Tesseract.createWorker !== 'function') {
        return Promise.reject(new Error('Tesseract не загружен'));
    }
    if (tesseractWorkerIdleTimerV18) { clearTimeout(tesseractWorkerIdleTimerV18); tesseractWorkerIdleTimerV18 = null; }
    if (tesseractWorkerV18) return Promise.resolve(tesseractWorkerV18);
    if (tesseractWorkerPromiseV18) return tesseractWorkerPromiseV18;
    const generation = ++tesseractWorkerGenerationV18;
    const pending = Tesseract.createWorker('rus+eng', 1, {
        logger: function(message) {
            if (typeof tesseractWorkerProgressV18 === 'function') {
                try { tesseractWorkerProgressV18(message); } catch (e) {}
            }
        }
    }).then(function(worker) {
        if (generation !== tesseractWorkerGenerationV18) {
            try { worker.terminate(); } catch (e) {}
            throw new Error('OCR worker was replaced during initialization');
        }
        tesseractWorkerV18 = worker;
        return worker;
    }).catch(function(error) {
        if (generation === tesseractWorkerGenerationV18) tesseractWorkerPromiseV18 = null;
        throw error;
    });
    tesseractWorkerPromiseV18 = pending;
    return pending;
}

function scheduleTesseractWorkerIdleReleaseV18() {
    if (tesseractWorkerIdleTimerV18) clearTimeout(tesseractWorkerIdleTimerV18);
    const generation = tesseractWorkerGenerationV18;
    tesseractWorkerIdleTimerV18 = setTimeout(function() {
        tesseractWorkerIdleTimerV18 = null;
        if (generation !== tesseractWorkerGenerationV18) return;
        const worker = tesseractWorkerV18;
        tesseractWorkerV18 = null;
        tesseractWorkerPromiseV18 = null;
        tesseractWorkerGenerationV18++;
        if (worker && typeof worker.terminate === 'function') {
            Promise.resolve().then(function() { return worker.terminate(); }).catch(function() {});
        }
    }, 60000);
}

function runTesseractWorkerV18(task, onProgress) {
    if (typeof task !== 'function') return Promise.reject(new TypeError('OCR task must be a function'));
    const job = tesseractWorkerQueueV18.then(async function() {
        tesseractWorkerProgressV18 = typeof onProgress === 'function' ? onProgress : null;
        try {
            const worker = await getTesseractWorkerV18();
            return await task(worker);
        } finally {
            tesseractWorkerProgressV18 = null;
            scheduleTesseractWorkerIdleReleaseV18();
        }
    });
    tesseractWorkerQueueV18 = job.then(function() {}, function() {});
    return job;
}

async function terminateTesseractWorkerV18() {
    if (tesseractWorkerIdleTimerV18) { clearTimeout(tesseractWorkerIdleTimerV18); tesseractWorkerIdleTimerV18 = null; }
    await tesseractWorkerQueueV18;
    const worker = tesseractWorkerV18;
    tesseractWorkerV18 = null;
    tesseractWorkerPromiseV18 = null;
    tesseractWorkerGenerationV18++;
    if (worker && typeof worker.terminate === 'function') await worker.terminate();
}

function isConstrainedOcrDeviceV18() {
    const memory = typeof navigator !== 'undefined' ? Number(navigator.deviceMemory || 0) : 0;
    const cores = typeof navigator !== 'undefined' ? Number(navigator.hardwareConcurrency || 0) : 0;
    const narrow = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(max-width: 600px)').matches : false;
    return (memory > 0 && memory <= 4) || (cores > 0 && cores <= 4) || narrow;
}

function ocrCanvasDimensionsV18(image, requestedScale) {
    const width = Math.max(1, Number(image && image.width) || 1);
    const height = Math.max(1, Number(image && image.height) || 1);
    const constrained = isConstrainedOcrDeviceV18();
    const maxEdge = constrained ? 2200 : 2800;
    const maxPixels = constrained ? 3200000 : 5200000;
    const requested = Math.max(0.5, Math.min(5, Number(requestedScale) || 1));
    const scale = Math.min(requested, maxEdge / Math.max(width, height), Math.sqrt(maxPixels / (width * height)));
    return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)), scale: scale };
}

function characterOcrVariantPlanV18(base64) {
    const constrained = isConstrainedOcrDeviceV18();
    const plan = [
        { name: 'original', build: function() { return Promise.resolve(base64); } },
        { name: 'grayscale', build: function() { return convertToGrayscale(base64, constrained ? 2 : 3); } },
        { name: 'contrast', build: function() { return highContrastImage(base64, 128, constrained ? 2 : 3); } },
        { name: 'inverted', build: function() { return invertImage(base64, constrained ? 2 : 3); } }
    ];
    if (!constrained) {
        plan.push({ name: 'sharpened', build: function() { return sharpenImage(base64, 3); } });
        plan.push({ name: 'gamma', build: function() { return applyGamma(base64, 0.5, 2); } });
        plan.push({ name: 'contrast-160', build: function() { return highContrastImage(base64, 160, 2); } });
    }
    return plan;
}


const characterScreenshotRevisionV18 = {1:0,2:0};
const characterScreenshotDirtyV18 = {1:false,2:false};
const characterScreenshotPreparationV18 = {1:null,2:null};
const characterParsedRenderedV18 = {};
// OCR labels carry provenance: only the digital HUD ensemble is marked as
// independently checked. Tesseract guesses are review-only until user edits.
const characterParsedQualityV19 = {};
const characterScreenshotUiOwnersV18 = {progress:new Map(),message:new Map()};
let characterScreenshotUiOrderV18 = 0;
function characterScreenshotUiKeyV18(channel) { return channel === 'progress' ? 'character-ocr-progress' : 'character-screenshot-message'; }
function renderCharacterScreenshotUiV18(channel, owner) {
    const visible = !!owner && owner.visible;
    if (channel === 'progress') {
        const block = document.getElementById('charScreenshotOcrProgress');
        const text = document.getElementById('charOcrProgressText');
        const bar = document.getElementById('charOcrProgressBar');
        if (block) block.classList.toggle('hidden', !visible);
        if (text) text.innerText = visible ? owner.text : '';
        if (bar) bar.style.width = visible ? owner.width : '0%';
    } else {
        const message = document.getElementById('charScreenshotMessage');
        if (!message) return;
        message.className = visible ? owner.className : 'message';
        message.innerText = visible ? owner.text : '';
        message.style.display = visible ? 'block' : 'none';
    }
}
function beginCharacterScreenshotUiV18(channel, type, active) {
    const owner = {channel,type,active,pending:true,visible:false,text:'',width:'0%',className:'message',order:++characterScreenshotUiOrderV18,task:beginClientTask_(characterScreenshotUiKeyV18(channel))};
    characterScreenshotUiOwnersV18[channel].set(type, owner);
    if (active()) renderCharacterScreenshotUiV18(channel, owner);
    return owner;
}
function updateCharacterScreenshotUiV18(owner, state) {
    if (characterScreenshotUiOwnersV18[owner.channel].get(owner.type) !== owner || !owner.active()) return;
    Object.assign(owner, state);
    if (clientScopeCurrent_(owner.task)) renderCharacterScreenshotUiV18(owner.channel, owner);
}
function releaseCharacterScreenshotUiV18(owner) {
    if (!owner || characterScreenshotUiOwnersV18[owner.channel].get(owner.type) !== owner) return;
    const owners = characterScreenshotUiOwnersV18[owner.channel];
    owners.delete(owner.type);
    if (!clientScopeCurrent_(owner.task)) return;
    invalidateClientTask_(characterScreenshotUiKeyV18(owner.channel));
    // Both screenshot slots share one status area. Removing the newest slot
    // restores another pending job without cancelling that job or its result.
    const next = Array.from(owners.values()).filter(item => item.pending && item.active()).sort((a,b) => b.order-a.order)[0];
    if (next) next.task = beginClientTask_(characterScreenshotUiKeyV18(owner.channel));
    renderCharacterScreenshotUiV18(owner.channel, next);
}
function characterStatKeysV18(type){return Number(type)===1?['attack','defense','accuracy','evasion']:['bm','level'];}
function updateCharacterScreenshotSaveButtonV18(type, mode) {
    const button=document.getElementById('saveCharacterScreenshot'+type+'Btn');
    if (!button) return;
    if (mode==='saved') {button.disabled=true;button.textContent='✅ Снимок сохранён';}
    else if (mode==='ready') {button.disabled=false;button.textContent='💾 Сохранить только снимок '+(type===2?'1':'2');}
    else if (mode==='busy') {button.disabled=true;button.textContent='⏳ Сохранение…';}
    else {button.disabled=true;button.textContent='💾 Сохранить только снимок '+(type===2?'1':'2');}
}
function applyRecognizedCharacterSlotV18(type) {
    // Never overwrite fields already entered by the player. A later screenshot
    // enriches the existing draft rather than replacing the previous one.
    for (const key of characterStatKeysV18(type)) {
        const field=document.getElementById(key), value=parsedCharacterStats[key];
        if (field && characterParsedQualityV19[key]==='verified' && !String(field.value||'').trim() && Number.isSafeInteger(value) && value>0) field.value=String(value);
    }
}
async function saveSingleCharacterScreenshotV18(type) {
    type=Number(type);
    if (![1,2].includes(type)||!currentUser||!characterScreenshots[type]) return;
    const progress=characterScreenshotPreparationV18[type];
    if(progress&&progress.active()&&progress.state!=='ready')return;
    const scope=beginClientTask_('save-character-screenshot-'+type);
    const nickname=currentUser,revision=characterScreenshotRevisionV18[type];
    const active=()=>clientScopeCurrent_(scope)&&currentUser===nickname&&revision===characterScreenshotRevisionV18[type];
    updateCharacterScreenshotSaveButtonV18(type,'busy');
    const notice=document.getElementById('characterScreenshotSaveInfo');
    try {
        const draft=captureCharacterScreenshotDraftV18(true,type);
        await saveCharacterScreenshots(scope,draft,{onlyType:type});
        if(!active())return;
        updateCharacterScreenshotSaveButtonV18(type,'saved');
        if(notice){notice.textContent='✅ Снимок '+(type===2?'1':'2')+' сохранён отдельно. Второй можно загрузить позже, не теряя первый.';notice.className='message success';notice.style.display='block';}
    } catch(error) {
        if(!active()||isClientScopeError_(error))return;
        updateCharacterScreenshotSaveButtonV18(type,'ready');
        if(notice){notice.textContent='❌ '+(error.message||'Не удалось сохранить снимок');notice.className='message error';notice.style.display='block';}
    }
}

function captureCharacterParsedEditsV18() {
    // Compare with the last render, not with the current OCR model: another
    // slot may just have added new recognized values to that model.
    for (const type of [1,2]) for (const key of characterStatKeysV18(type)) {
        const input = document.getElementById('parsed_'+key);
        if (!input || !Object.prototype.hasOwnProperty.call(characterParsedRenderedV18, key)) continue;
        const raw = String(input.value);
        if (raw === characterParsedRenderedV18[key]) continue;
        parsedCharacterStats[key] = raw;
        characterParsedQualityV19[key] = 'manual';
        characterParsedRenderedV18[key] = raw;
        characterScreenshotDirtyV18[type] = true;
    }
}
function clearCharacterParsedV18(type){for(const key of characterStatKeysV18(type)){delete parsedCharacterStats[key];delete characterParsedRenderedV18[key];delete characterParsedQualityV19[key];}lastRecognizedText[type]='';}
function resetCharacterScreenshotsV18(){
    invalidateClientTask_('loadCharacterScreenshots');
    for (const channel of ['progress','message']) {
        characterScreenshotUiOwnersV18[channel].clear();
        invalidateClientTask_(characterScreenshotUiKeyV18(channel));
        renderCharacterScreenshotUiV18(channel, null);
    }
    for(const type of [1,2]){removeCharacterScreenshot(type);characterScreenshotDirtyV18[type]=false;}
    showParsedStats();
}
async function loadCharacterScreenshots() {
    if (!currentUser) return;
    captureCharacterParsedEditsV18();
    const task=beginClientTask_('loadCharacterScreenshots');
    const owner=currentUser,revision={...characterScreenshotRevisionV18};
    try {
        const r = await apiRequest({ action: 'getCharacterScreenshots', nickname: owner }, task);
        const res = await r.json();
        if(!clientScopeCurrent_(task)||currentUser!==owner)return;
        captureCharacterParsedEditsV18();
        if (res.success && res.screenshots && res.screenshots.length > 0) {
            for (let i = 0; i < res.screenshots.length; i++) {
                const s = res.screenshots[i];
                const type = s.screenshotType === 'stats1' ? 1 : 2;
                if(!['stats1','stats2'].includes(s.screenshotType)||characterScreenshotDirtyV18[type]||revision[type]!==characterScreenshotRevisionV18[type])continue;
                clearCharacterParsedV18(type);
                characterScreenshots[type] = s.imageData;
                const block = document.getElementById('screenshotBlock' + type);
                const preview = document.getElementById('screenshotPreview' + type);
                if (block && preview) {
                    preview.innerHTML = '<img src="' + safeImageAttribute(s.imageData) + '" onclick="event.stopPropagation(); openScreenshotZoom(\'' + escapeForOnclick(s.imageData) + '\')" style="max-width:100%;max-height:140px;cursor:zoom-in;border-radius:4px;"><button class="remove-screenshot" onclick="event.stopPropagation(); removeCharacterScreenshot(' + type + ')">✕</button>';
                    block.classList.add('has-image');
                }
                updateCharacterScreenshotSaveButtonV18(type,'saved');
                if (s.parsedData && Object.keys(s.parsedData).length > 0) {
                    for (const key of characterStatKeysV18(type)) if(Number.isSafeInteger(s.parsedData[key])&&s.parsedData[key]>0) {parsedCharacterStats[key] = s.parsedData[key];characterParsedQualityV19[key]='saved';}
                }
            }
            showParsedStats();
        }
    } catch (e) { if(!clientScopeCurrent_(task)||isClientScopeError_(e))return; console.error('Ошибка:', e); }
}

async function handleCharacterScreenshot(event, type) {
    const file = event.target.files[0];
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) { alert('Выберите JPEG, PNG или WebP'); return; }
    if (file.size > 5 * 1024 * 1024) { alert('Файл > 5 МБ'); return; }
    const task=beginClientTask_('character-screenshot-'+type);
    const block = document.getElementById('screenshotBlock' + type);
    const preview = document.getElementById('screenshotPreview' + type);
    const owner=currentUser,revision=++characterScreenshotRevisionV18[type];
    const active=()=>clientScopeCurrent_(task)&&currentUser===owner&&characterScreenshotRevisionV18[type]===revision;
    const preparation = {state:'reading',active};
    characterScreenshotPreparationV18[type] = preparation;
    for (const channel of ['progress','message']) releaseCharacterScreenshotUiV18(characterScreenshotUiOwnersV18[channel].get(type));
    const messageOwner=beginCharacterScreenshotUiV18('message',type,active);
    characterScreenshotDirtyV18[type]=true;
    updateCharacterScreenshotSaveButtonV18(type,'busy');
    clearCharacterParsedV18(type);showParsedStats();
    characterScreenshots[type]=null;
    const reader = new FileReader();
    reader.onload = async function(e) {
        if(!active())return;
        preparation.state = 'ocr';
        const base64 = e.target.result;
        characterScreenshots[type] = base64;
        if (preview) preview.innerHTML = '<img src="' + safeImageAttribute(base64) + '" onclick="event.stopPropagation(); openScreenshotZoom(\'' + escapeForOnclick(base64) + '\')" style="max-width:100%;max-height:140px;cursor:zoom-in;border-radius:4px;"><button class="remove-screenshot" onclick="event.stopPropagation(); removeCharacterScreenshot(' + type + ')">✕</button>';
        if (block) block.classList.add('has-image');
        updateCharacterScreenshotUiV18(messageOwner, {visible:true,text:'🔍 Распознавание...',className:'message'});
        try {
            const result = await recognizeCharacterStats(base64, type, active);
            if(!active())return;
            lastRecognizedText[type]=result.text||'';
            if (result.success && Object.keys(result.stats).length > 0) {
                for (const key in result.stats) {
                    parsedCharacterStats[key] = result.stats[key];
                    characterParsedQualityV19[key] = result.verified && result.verified[key] ? 'verified' : 'review';
                }
                showParsedStats();
                applyRecognizedCharacterSlotV18(type);
                const labels = { attack: 'Атака', defense: 'Защита', accuracy: 'Меткость', evasion: 'Уклонение', bm: 'БМ', level: 'Уровень' };
                const recognized = [];
                for (const key in result.stats) recognized.push((labels[key] || key) + ': ' + result.stats[key]);
                const review=Object.keys(result.stats).filter(key=>characterParsedQualityV19[key]==='review');
                const suffix=review.length ? ' ⚠️ Данные OCR без независимого подтверждения: проверьте поля и нажмите «Применить к форме».' : ' ✅ Значения проверены цифровым распознаванием.';
                updateCharacterScreenshotUiV18(messageOwner, {className:review.length?'message':'message success',text:'Распознано: ' + recognized.join(', ') + suffix});
            } else {
                updateCharacterScreenshotUiV18(messageOwner, {className:'message error',text:'❌ Не удалось распознать'});
            }
        } catch (err) {
            if(!active())return;
            updateCharacterScreenshotUiV18(messageOwner, {className:'message error',text:'❌ Ошибка: ' + err.message});
        }
        preparation.state = 'ready';
        updateCharacterScreenshotSaveButtonV18(type,'ready');
        messageOwner.pending=false;
        setTimeout(function() { releaseCharacterScreenshotUiV18(messageOwner); }, 6000);
    };
    reader.onerror=()=>{if(!active())return;preparation.state='error';updateCharacterScreenshotSaveButtonV18(type,'empty');messageOwner.pending=false;updateCharacterScreenshotUiV18(messageOwner,{visible:true,className:'message error',text:'Ошибка чтения файла'});};
    try { reader.readAsDataURL(file); } catch (error) { reader.onerror(); }
}

// Fixed field positions for two verified RF NEXT layouts. Only digit boxes are
// cropped: the adjacent 180%, 152.8% and 110% speed rows are NEVER passed as
// attack, defense, accuracy or evasion. Coordinates are normalized to the
// reference resolution, not hardcoded player values.
const rfNextReferenceLayoutsV18 = [
    {name:'1920x1080-hud',width:1920,height:1080,digital:true,regions:{
        1:{attack:[82,673,173,727],defense:[225,673,333,727],accuracy:[393,673,511,727],evasion:[428,817,516,862]},
        2:{bm:[304,1034,410,1078],level:[34,979,110,1038]}
    }},
    {name:'1544x829-reference',width:1544,height:829,digital:false,regions:{
        1:{attack:[55,541,121,572],defense:[183,541,261,572],accuracy:[308,541,390,572],evasion:[345,654,405,688]},
        2:{bm:[252,798,339,823],level:[12,740,91,800]}
    }}
];
function rfNextReferenceLayoutV18(image) {
    if (!image || image.width<900 || image.height<480) return null;
    const ratio=image.width/image.height;
    const options=rfNextReferenceLayoutsV18
        .map(l=>({layout:l,diff:Math.abs(ratio-l.width/l.height)}))
        .sort((a,b)=>a.diff-b.diff);
    return options.length&&options[0].diff<.035?options[0].layout:null;
}
function rfNextLoadImageV18(base64) {
    return new Promise((resolve,reject)=>{
        const img=new Image();
        img.onload=()=>resolve(img);
        img.onerror=()=>reject(new Error('Не удалось открыть скриншот'));
        img.src=base64;
    });
}
function rfNextCropReferenceCanvasV18(image,rect,layout,scale) {
    const sx=image.width/layout.width,sy=image.height/layout.height;
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round((rect[2]-rect[0])*scale));
    canvas.height=Math.max(1,Math.round((rect[3]-rect[1])*scale));
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    if(!ctx)return null;
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(image,rect[0]*sx,rect[1]*sy,(rect[2]-rect[0])*sx,(rect[3]-rect[1])*sy,0,0,canvas.width,canvas.height);
    return canvas;
}
// Read every stat twice if the image has been rescaled: first at the standard
// HUD size, then at its original pixel density. Contradictions never auto-fill.
async function rfNextRecognizeVisualHudDetailedV19(base64,type,active) {
    if(typeof Image==='undefined'||typeof document==='undefined'||
        typeof rfNextReadHudDigitsScoredV19!=='function')return {stats:{},verified:{},conflicts:[]};
    const image=await rfNextLoadImageV18(base64);
    if(!active())return {stats:{},verified:{},conflicts:[]};
    const layout=rfNextReferenceLayoutV18(image);
    if(!layout||!layout.digital)return {stats:{},verified:{},conflicts:[]};
    const stats={},verified={},conflicts=[];
    const sourceScale=image.width/layout.width;
    for (const [key,rect] of Object.entries(layout.regions[type]||{})) {
        if (!active()) return {stats:{},verified:{},conflicts:[]};
        const samples=[];
        for (const scale of Math.abs(sourceScale-1)<0.075?[1]:[1,sourceScale]) {
            const canvas=rfNextCropReferenceCanvasV18(image,rect,layout,scale);
            if(!canvas)continue;
            const context=canvas.getContext('2d',{willReadFrequently:true});
            if(!context)continue;
            const sample=rfNextReadHudDigitsScoredV19(context.getImageData(0,0,canvas.width,canvas.height),key);
            if(sample)samples.push(sample);
        }
        if(!samples.length)continue;
        const distinct=new Set(samples.map(sample=>sample.value));
        if(distinct.size>1){conflicts.push(key);continue;}
        const best=samples.sort((a,b)=>b.votes-a.votes||a.minError-b.minError)[0];
        // A single borderline reading cannot be promoted just because it is
        // numerically plausible. Human confirmation is safer than bad DKP data.
        // On downscaled captures, a solitary substring (e.g. "838" from
        // "1836") may look convincing. Require cross-scale agreement, or a
        // particularly strong full-length reading, before automatic filling.
        const scaled=Math.abs(sourceScale-1)>=.075;
        const fullLength=key==='level' || String(best.value).length>=(key==='bm'?5:4);
        const reliable=samples.length>1 || !scaled && (best.strong || best.votes>=2&&best.minError<.11) ||
            scaled && fullLength && best.votes>=6 && best.minError<.10;
        if(reliable){stats[key]=best.value;verified[key]=true;}
    }
    // A completely different screenshot may contain similar numbers in these
    // locations. Require several matching fields before accepting the layout.
    if(Number(type)===1&&Object.keys(stats).length<2 ||
       Number(type)===2&&Object.keys(stats).length<2)
        return {stats:{},verified:{},conflicts};
    return {stats,verified,conflicts};
}
async function rfNextRecognizeVisualHudV18(base64,type,active) {
    return (await rfNextRecognizeVisualHudDetailedV19(base64,type,active)).stats;
}
function rfNextCleanRegionNumberV18(text,key) {
    // Punctuation and '%' cannot become extra digits in an integer stat.
    const digits=String(text||'').replace(/[^0-9]/g,'');
    if(!digits||digits.length>(key==='bm'?8:key==='level'?3:6))return null;
    const value=Number(digits);
    if(!Number.isSafeInteger(value)||value<1||value>(key==='level'?200:100000000))return null;
    return value;
}
async function rfNextRecognizeReferenceRegionsV18(worker,base64,type,active,missingKeys) {
    if(typeof Image==='undefined'||typeof document==='undefined')return {};
    const image=await rfNextLoadImageV18(base64);
    if(!active())return null;
    const layout=rfNextReferenceLayoutV18(image);
    if(!layout)return {};
    const regions=layout.regions[type]||{},result={};
    try {
        for(const [key,rect] of Object.entries(regions)) {
            if(!active())return null;
            if(missingKeys && !missingKeys.includes(key))continue;
            const canvas=rfNextCropReferenceCanvasV18(image,rect,layout,3);
            if(!canvas)continue;
            const source=canvas.toDataURL('image/png'),votes=new Map();
            // Single-line mode drops the first two italic BM glyphs on RF NEXT.
            // Sparse/word OCR recover them, so use a majority of segmentation
            // modes instead of requiring a brittle [7,6] perfect agreement.
            const modes=key==='bm'?[6,8,13]:key==='level'?[6,7,8]:[7,6,8];
            for(const psm of modes) {
                if(!active())return null;
                try {
                    if(typeof worker.setParameters==='function')await worker.setParameters({tessedit_pageseg_mode:psm,tessedit_char_whitelist:'0123456789'});
                    const recognition=await worker.recognize(source);
                    const value=rfNextCleanRegionNumberV18(recognition?.data?.text,key);
                    if(value!==null)votes.set(value,(votes.get(value)||0)+1);
                }catch(error){console.warn('[RF OCR] Ошибка режима '+psm+' для '+key,error);}
            }
            const ranked=Array.from(votes).sort((a,b)=>b[1]-a[1]);
            if(ranked.length && ranked[0][1]>=2 && (!ranked[1]||ranked[1][1]<ranked[0][1]))
                result[key]=ranked[0][0];
        }
        return result;
    } finally {
        if(typeof worker.setParameters==='function')await worker.setParameters({tessedit_pageseg_mode:3,tessedit_char_whitelist:''});
    }
}

async function recognizeCharacterStats(base64, type, ownerActive) {
    const scope=captureClientScope_();
    const revision=characterScreenshotRevisionV18[type];
    const active=()=>clientScopeCurrent_(scope)&&characterScreenshotRevisionV18[type]===revision&&(!ownerActive||ownerActive());
    const stale=()=>({success:false,stale:true,stats:{},text:''});
    if(!active())return stale();
    const progressOwner=beginCharacterScreenshotUiV18('progress',type,active);
    updateCharacterScreenshotUiV18(progressOwner,{visible:true,width:'5%',text:'Подготовка OCR...'});
    const variants = characterOcrVariantPlanV18(base64);
    try {
        updateCharacterScreenshotUiV18(progressOwner,{text:'Распознавание цифровых полей...'});
        let fastStats={},fastVerified={},conflicts=[];
        try {
            const visual=await rfNextRecognizeVisualHudDetailedV19(base64,type,active);
            fastStats=visual.stats;fastVerified=visual.verified;conflicts=visual.conflicts;
        }catch(error){console.warn('[RF OCR] Региональный разбор недоступен:',error.message);}
        if(!active())return stale();
        const expected=characterStatKeysV18(type).length;
        if(Object.keys(fastStats).length===expected)
            return {success:true,stats:fastStats,verified:fastVerified,conflicts,text:'',variant:'rf-next-digital-hud-v14'};
        if(typeof Tesseract==='undefined')
            return {success:Object.keys(fastStats).length>0,stats:fastStats,verified:fastVerified,conflicts,text:'',variant:'rf-next-digital-hud-v14',message:'Модуль Tesseract не загружен'};
        updateCharacterScreenshotUiV18(progressOwner,{text:'Дополнительная проверка распознавания...'});
        const best = await runTesseractWorkerV18(async function(worker) {
            const missing=characterStatKeysV18(type).filter(key=>fastStats[key]===undefined);
            const regional = (typeof Image === 'undefined' || String(base64).length < 1024) ? {} : await rfNextRecognizeReferenceRegionsV18(worker,base64,type,active,missing);
            if (!active()) return null;
            if (regional && Object.keys(regional).length === missing.length) {
                return {text:'',variant:'rf-next-regions',score:9999,stats:regional};
            }
            let bestText = '', bestScore = -1, bestName = '';
            const expected = characterStatKeysV18(type).length;
            for (let i = 0; i < variants.length; i++) {
                if(!active())return null;
                updateCharacterScreenshotUiV18(progressOwner,{text:'Вариант ' + (i + 1) + '/' + variants.length + ': ' + variants[i].name,width:(10 + (i / variants.length) * 80) + '%'});
                try {
                    const image = await variants[i].build();
                    if(!active())return null;
                    const result = await worker.recognize(image);
                    if(!active())return null;
                    const text = result && result.data && result.data.text ? result.data.text : '';
                    const confidence = result && result.data ? Number(result.data.confidence) || 0 : 0;
                    const parsed = parseCharacterStatsV18(text, type);
                    const score = Object.keys(parsed).length * 1000 + confidence;
                    if (score > bestScore) { bestScore = score; bestText = text; bestName = variants[i].name; }
                    if (Object.keys(parsed).length === expected) break;
                } catch (e) {
                    if(!active())return null;
                    // A failed preprocessing variant must not cancel the remaining variants.
                }
            }
            return { text: bestText, variant: bestName, score: bestScore };
        }, function(message) {
            if (message && message.status === 'recognizing text' && message.progress) {
                const percent = Math.round(message.progress * 100);
                updateCharacterScreenshotUiV18(progressOwner,{width:(10 + percent * 0.8) + '%',text:'Распознавание: ' + percent + '%'});
            }
        });
        if(!active())return stale();
        updateCharacterScreenshotUiV18(progressOwner,{width:'95%',text:'Проверка распознанных значений...'});
        const stats = Object.assign({},best.stats||parseCharacterStatsV18(best.text,type),fastStats);
        return { success: Object.keys(stats).length > 0, stats, verified:fastVerified, conflicts,
            text:best.text, variant:Object.keys(fastStats).length?'rf-next-digital-hud-v14 + '+best.variant:best.variant };
    } catch (e) {
        if(!active())return stale();
        return { success: false, message: e.message, stats: {}, text: '' };
    } finally {
        releaseCharacterScreenshotUiV18(progressOwner);
    }
}

function parseNumber(str) { if (!str) return 0; const cleaned = String(str).replace(/[\s.,]/g, ''); const num = parseInt(cleaned); return isNaN(num) ? 0 : num; }
function extractAllNumbers(text) { if (!text) return []; const matches = text.match(/\d[\d\s.,]{0,10}\d|\d/g) || []; return matches.map(parseNumber).filter(function(n) { return n > 0; }); }

async function convertToGrayscale(base64, scale) {
    if (!scale) scale = 2;
    return new Promise(function(resolve) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            const dimensions = ocrCanvasDimensionsV18(img, scale);
            canvas.width = dimensions.width; canvas.height = dimensions.height;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;
            for (let i = 0; i < data.length; i += 4) {
                const avg = (data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114);
                data[i] = data[i + 1] = data[i + 2] = avg;
            }
            ctx.putImageData(imageData, 0, 0);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = function() { resolve(base64); };
        img.src = base64;
    });
}

async function invertImage(base64, scale) {

    if (!scale) scale = 3;
    return new Promise(function(resolve) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            const dimensions = ocrCanvasDimensionsV18(img, scale);
            canvas.width = dimensions.width; canvas.height = dimensions.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;
            for (let i = 0; i < data.length; i += 4) {
                data[i] = 255 - data[i];
                data[i + 1] = 255 - data[i + 1];
                data[i + 2] = 255 - data[i + 2];
            }
            ctx.putImageData(imageData, 0, 0);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = function() { resolve(base64); };
        img.src = base64;
    });
}

async function highContrastImage(base64, threshold, scale) {
    if (!threshold) threshold = 140;
    if (!scale) scale = 3;
    return new Promise(function(resolve) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            const dimensions = ocrCanvasDimensionsV18(img, scale);
            canvas.width = dimensions.width; canvas.height = dimensions.height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;
            for (let i = 0; i < data.length; i += 4) {
                const avg = (data[i] + data[i + 1] + data[i + 2]) / 3;
                const val = avg > threshold ? 255 : 0;
                data[i] = data[i + 1] = data[i + 2] = val;
            }
            ctx.putImageData(imageData, 0, 0);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = function() { resolve(base64); };
        img.src = base64;
    });
}

async function sharpenImage(base64, scale) {
    if (!scale) scale = 3;
    return new Promise(function(resolve) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            const dimensions = ocrCanvasDimensionsV18(img, scale);
            canvas.width = dimensions.width; canvas.height = dimensions.height;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;
            const width = canvas.width;
            const height = canvas.height;
            const copy = new Uint8ClampedArray(data);
            const kernel = [0, -1, 0, -1, 5, -1, 0, -1, 0];
            for (let y = 1; y < height - 1; y++) {
                for (let x = 1; x < width - 1; x++) {
                    for (let c = 0; c < 3; c++) {
                        let sum = 0;
                        for (let ky = -1; ky <= 1; ky++) {
                            for (let kx = -1; kx <= 1; kx++) {
                                const idx = ((y + ky) * width + (x + kx)) * 4 + c;
                                sum += copy[idx] * kernel[(ky + 1) * 3 + (kx + 1)];
                            }
                        }
                        const idx = (y * width + x) * 4 + c;
                        data[idx] = Math.min(255, Math.max(0, sum));
                    }
                }
            }
            ctx.putImageData(imageData, 0, 0);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = function() { resolve(base64); };
        img.src = base64;
    });
}

async function applyGamma(base64, gamma, scale) {
    if (!gamma) gamma = 1.0;
    if (!scale) scale = 3;
    return new Promise(function(resolve) {
        const img = new Image();
        img.onload = function() {
            const canvas = document.createElement('canvas');
            const dimensions = ocrCanvasDimensionsV18(img, scale);
            canvas.width = dimensions.width; canvas.height = dimensions.height;
            const ctx = canvas.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const data = imageData.data;
            const gammaCorrection = 1 / gamma;
            for (let i = 0; i < data.length; i += 4) {
                data[i] = 255 * Math.pow(data[i] / 255, gammaCorrection);
                data[i + 1] = 255 * Math.pow(data[i + 1] / 255, gammaCorrection);
                data[i + 2] = 255 * Math.pow(data[i + 2] / 255, gammaCorrection);
            }
            ctx.putImageData(imageData, 0, 0);
            resolve(canvas.toDataURL('image/png'));
        };
        img.onerror = function() { resolve(base64); };
        img.src = base64;
    });
}

function showParsedStats() {
    captureCharacterParsedEditsV18();
    const block = document.getElementById('parsedStatsBlock');
    const grid = document.getElementById('parsedStatsGrid');
    if (!block || !grid) return;
    const labels = { attack: '⚔️ Атака', defense: '🛡️ Защита', accuracy: '🎯 Меткость', evasion: '💨 Уклонение', bm: '🏋️ БМ', level: '⭐ Уровень' };
    const order = ['attack','defense','accuracy','evasion','bm','level'];
    let html = '';
    for (let i = 0; i < order.length; i++) {
        const key=order[i],type=['bm','level'].includes(key)?2:1;
        if (parsedCharacterStats[key]!==undefined || characterScreenshots[type]) {
            const raw=parsedCharacterStats[key]===undefined?'':String(parsedCharacterStats[key]);
            characterParsedRenderedV18[key]=raw;
            const quality=characterParsedQualityV19[key];
            const note=quality==='verified'?'✓ Проверено':quality==='manual'?'✎ Исправлено':quality==='saved'?'💾 Сохранено':raw?'⚠️ Проверьте':'? Не распознано';
            html+='<div class="parsed-stat-item"><label>'+labels[key]+' <small class="ocr-quality '+(quality==='verified'?'ocr-verified':'ocr-review')+'">'+note+'</small></label><input type="number" id="parsed_'+key+'" value="'+escapeHtml(raw)+'" min="1" placeholder="Проверить вручную" oninput="captureCharacterParsedEditsV18()"></div>';
        } else delete characterParsedRenderedV18[key];
    }
    grid.innerHTML = html;
    block.style.display = html?'block':'none';
}

function applyParsedStats() {
    characterScreenshotUiOwnersV18.message.clear();
    const task=beginClientTask_('character-screenshot-message');
    for (const key in parsedCharacterStats) {
        const input = document.getElementById('parsed_' + key);
        if (input) {
            const value = input.value;
            if(!value.trim()||!Number.isFinite(Number(value))||Number(value)<=0)continue;
            const formInput = document.getElementById(key);
            if (formInput) formInput.value = value;
        }
    }
    const block = document.getElementById('parsedStatsBlock');
    if (block) block.style.display = 'none';
    const msg = document.getElementById('charScreenshotMessage');
    if (msg) { msg.className = 'message success'; msg.innerText = '✅ Значения применены'; msg.style.display = 'block'; setTimeout(function() { if(clientScopeCurrent_(task)&&document.getElementById('charScreenshotMessage')===msg)msg.style.display = 'none'; }, 3000); }
}

function removeCharacterScreenshot(type) {
    ++characterScreenshotRevisionV18[type];characterScreenshotDirtyV18[type]=true;
    characterScreenshotPreparationV18[type]=null;
    invalidateClientTask_('character-screenshot-'+type);
    for (const channel of ['progress','message']) releaseCharacterScreenshotUiV18(characterScreenshotUiOwnersV18[channel].get(type));
    characterScreenshots[type] = null;
    updateCharacterScreenshotSaveButtonV18(type,'empty');
    lastRecognizedText[type] = '';
    const block = document.getElementById('screenshotBlock' + type);
    const preview = document.getElementById('screenshotPreview' + type);
    const input = document.getElementById('charScreenshot' + type);
    if (block) block.classList.remove('has-image');
    if (preview) preview.innerHTML = 'Нажмите или перетащите';
    if (input) input.value = '';
    clearCharacterParsedV18(type);
    showParsedStats();
}

function characterScreenshotParsedValuesV18(type) {
    const values = {};
    for (const key of characterStatKeysV18(type)) {
        const input = document.getElementById('parsed_'+key);
        values[key] = input ? String(input.value) : null;
    }
    return values;
}
function captureCharacterScreenshotDraftV18(validate, onlyType) {
    captureCharacterParsedEditsV18();
    const draft = {owner:currentUser,slots:[1,2].map(type => ({type,revision:characterScreenshotRevisionV18[type],dirty:characterScreenshotDirtyV18[type],imageData:characterScreenshots[type],parsedValues:characterScreenshotParsedValuesV18(type),parsedData:{}}))};
    if (!validate) return draft;
    for (const slot of draft.slots) {
        if(onlyType && slot.type!==Number(onlyType))continue;
        const preparation = characterScreenshotPreparationV18[slot.type];
        if (preparation && preparation.active()) {
            if (preparation.state === 'reading' || preparation.state === 'ocr') throw new Error('Дождитесь чтения и распознавания выбранных скриншотов перед отправкой.');
            if (preparation.state === 'error') throw new Error('Не удалось прочитать скриншот. Выберите файл повторно или удалите его перед отправкой.');
        }
        if (!slot.imageData) continue;
        for (const [key,raw] of Object.entries(slot.parsedValues)) {
            if (raw === null || !raw.trim()) continue;
            const value = Number(raw);
            if (!Number.isSafeInteger(value) || value <= 0 || value > (key === 'level' ? 200 : 1000000000)) throw new Error('Проверьте распознанное значение '+key);
            slot.parsedData[key] = value;
        }
    }
    return draft;
}
function characterScreenshotSlotCurrentV18(slot) {
    if (slot.revision !== characterScreenshotRevisionV18[slot.type] || slot.imageData !== characterScreenshots[slot.type]) return false;
    const values = characterScreenshotParsedValuesV18(slot.type);
    return Object.keys(slot.parsedValues).every(key => slot.parsedValues[key] === values[key]);
}
function characterScreenshotDraftCurrentV18(draft, allowServerChanges) {
    return draft.owner === currentUser && draft.slots.every(slot => {
        if (slot.revision !== characterScreenshotRevisionV18[slot.type]) return false;
        // Initial profile and saved-image reads may settle in either order.
        // Only a locally edited slot must match its entire captured state.
        if (allowServerChanges && !slot.dirty && !characterScreenshotDirtyV18[slot.type]) return true;
        return characterScreenshotSlotCurrentV18(slot);
    });
}
function markCharacterScreenshotDraftSavedV18(draft) {
    if (draft.owner !== currentUser) return;
    invalidateClientTask_('loadCharacterScreenshots');
    for (const slot of draft.slots) if (slot.imageData) characterScreenshotDirtyV18[slot.type] = !characterScreenshotSlotCurrentV18(slot);
}

async function saveCharacterScreenshots(operationScope, capturedDraft, options = {}) {
    const scope=operationScope||captureClientScope_();
    assertClientScope_(scope);
    if (!currentUser) throw new Error('Требуется вход');
    const draft = capturedDraft || captureCharacterScreenshotDraftV18(true);
    const check=()=>{assertClientScope_(scope);if(currentUser!==draft.owner||draft.slots.some(slot=>(!options.onlyType||slot.type===Number(options.onlyType))&&slot.revision!==characterScreenshotRevisionV18[slot.type]))throw new Error('Скриншот изменился. Повторите отправку.');};
    const prepared = [];
    const onlyType=Number(options.onlyType)||0;
    const selected=draft.slots.filter(slot=>!onlyType||slot.type===onlyType);
    invalidateClientTask_('loadCharacterScreenshots');
    // Full profile saves validate both; individual screenshot saves work alone.
    for (const slot of selected) {
        check();
        // Clean server-hydrated evidence is already persisted. Re-upload only a
        // slot whose image or parsed values were edited, otherwise each profile
        // save would create a fresh historical screenshot receipt.
        if (!slot.dirty && !characterScreenshotDirtyV18[slot.type]) continue;
        let imageData=slot.imageData;if(!imageData)continue;
        if(typeof imageData!=='string')throw new Error('Неверный формат скриншота. Выберите JPEG, PNG или WebP.');
        if(imageData.length>1000000){imageData=await compressImage(imageData,1920,0.85);check();}
        if(imageData.length>1000000){imageData=await compressImage(imageData,1200,0.75);check();}
        check();
        if(imageData.length>1000000)throw new Error('Скриншот слишком большой для хранения. Выберите изображение меньшего размера.');
        if(!/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(imageData))throw new Error('Неверный формат скриншота. Выберите JPEG, PNG или WebP.');
        prepared.push({slot,imageData});
    }
    const uploadReceipts=[];
    for (const {slot,imageData} of prepared) {
        check();
        const screenshotType=slot.type===1?'stats1':'stats2';
        const intent={nickname:draft.owner.trim().toLowerCase(),screenshotType,imageData,parsedData:slot.parsedData};
        const receipt=screenshotUploadPendingV18_('saveCharacterScreenshot',draft.owner,String(slot.type),intent);
        uploadReceipts.push(receipt);
        const response=await apiRequest({action:'saveCharacterScreenshot',nickname:draft.owner,screenshotType,imageData,parsedData:slot.parsedData,requestId:receipt.requestId},scope);
        if(!response.ok)throw new Error('HTTP '+response.status);
        const result=await response.json();
        check();
        if(!result.success)throw new Error(result.message||'Скриншот не сохранён');
        if(result.requestId!==receipt.requestId||result.screenshotId!=='CS_'+receipt.requestId)throw new Error('Сервер подтвердил другую загрузку скриншота. Повторите проверку сохранённых изображений.');
    }
    check();
    // Keep all slot receipts until the complete profile-evidence batch succeeds.
    // If slot two fails after slot one committed, retrying both safely replays slot one.
    for (const receipt of uploadReceipts) screenshotUploadCompleteV18_(receipt);
    if (options.markSaved !== false) {
        if(onlyType) {if(draft.owner===currentUser){invalidateClientTask_('loadCharacterScreenshots');const slot=draft.slots.find(s=>s.type===onlyType);if(slot)characterScreenshotDirtyV18[onlyType]=!characterScreenshotSlotCurrentV18(slot);}}
        else markCharacterScreenshotDraftSavedV18(draft);
    }
    return draft;
}

// ============================================================
// 🔍 ЗУМ СКРИНШОТОВ
// ============================================================

function openScreenshotZoom(base64) {
    const modal = document.getElementById('screenshotZoomModal');
    const img = document.getElementById('zoomedImage');
    if (!modal || !img) return;
    img.src = base64;
    currentZoomLevel = 1;
    img.style.transform = 'scale(' + currentZoomLevel + ')';
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeScreenshotZoom() {
    const modal = document.getElementById('screenshotZoomModal');
    if (modal) { modal.classList.add('hidden'); document.body.style.overflow = ''; }
}

function zoomImage(delta) {
    const img = document.getElementById('zoomedImage');
    if (!img) return;
    if (delta === 0) currentZoomLevel = 1;
    else currentZoomLevel = Math.max(0.3, Math.min(8, currentZoomLevel + delta));
    img.style.transform = 'scale(' + currentZoomLevel + ')';
    img.style.transition = 'transform 0.2s ease';
}

// ============================================================
// 📸 OCR СКРИНШОТОВ DKP
// ============================================================

function handleScreenshotSelect(e) {
    addScreenshots(Array.from(e.target.files));
    e.target.value = '';
}

function addScreenshots(files) {
    const scope=captureClientScope_({guild:true});
    if(!clientScopeCurrent_(scope))return;
    const rem = 5 - uploadedScreenshots.length;
    if (rem <= 0) { showDkpSubmitMessage('Макс. 5', 'error'); return; }
    const MF = 2 * 1024 * 1024;
    const MT = 8 * 1024 * 1024;
    let es = uploadedScreenshots.reduce(function(s, x) { return s + (x.file ? x.file.size : 0); }, 0);
    const ta = []; let tn = 0;
    for (let i = 0; i < Math.min(files.length, rem); i++) {
        const f = files[i];
        if (!f.type.startsWith('image/')) continue;
        if (f.size > MF) { showDkpSubmitMessage('"' + f.name + '" > 2 МБ', 'error'); continue; }
        if (es + tn + f.size > MT) { showDkpSubmitMessage('Общий > 8 МБ', 'error'); continue; }
        ta.push(f); tn += f.size;
    }
    if (ta.length === 0) return;
    raidScreenshotsRevisionV18++;
    invalidateClientTask_('raid-ocr');
    for (let i = 0; i < ta.length; i++) {
        (function(f) {
            const id = 'ss_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5);
            const rd = new FileReader();
            const so = { id: id, file: f, base64: null, screenshotId: null, status: 'uploading', error: null };
            uploadedScreenshots.push(so);
            const active=()=>clientScopeCurrent_(scope)&&uploadedScreenshots.includes(so);
            renderScreenshotsPreview();
            rd.onload = async function(e) {
                if(!active())return;
                try {
                    so.base64 = e.target.result;
                    const c = await compressImage(e.target.result, 1200, 0.8);
                    if(!active())return;
                    so.base64 = c;
                    const roster=await loadRaidRosterV18(scope);
                    if(!active())return;
                    const receipt=screenshotUploadPendingV18_('saveGuildScreenshot',currentUser,roster.guildId,{guildId:roster.guildId,submitter:String(currentUser).trim().toLowerCase(),imageData:c});
                    so.requestId=receipt.requestId; so.uploadReceipt=receipt;
                    const r = await apiRequest({ action: 'saveGuildScreenshot', guildId: roster.guildId, imageData: c, filename: f.name, requestId:receipt.requestId },scope);
                    if(!active())return;
                    if (!r.ok) throw new Error('HTTP ' + r.status);
                    const res = await r.json();
                    if(!active())return;
                    if (res.success && res.requestId===receipt.requestId && res.screenshotId==='GSS_'+receipt.requestId) {
                        screenshotUploadCompleteV18_(receipt); so.uploadReceipt=null; so.screenshotId = res.screenshotId; so.status = 'done';
                    } else { so.status = 'error'; so.error = res.message || 'Сервер не подтвердил ID загрузки'; }
                } catch (e) { if(!active()||isClientScopeError_(e))return; so.status = 'error'; so.error = e.message; }
                if(!active())return;
                renderScreenshotsPreview();
                if (uploadedScreenshots.every(function(s) { return s.status !== 'uploading'; })) runOcrOnScreenshots();
            };
            rd.onerror = function() { if(!active())return; so.status = 'error'; so.error = 'Ошибка чтения'; renderScreenshotsPreview(); };
            rd.readAsDataURL(f);
        })(ta[i]);
    }
}

function renderScreenshotsPreview() {
    const el = document.getElementById('screenshotsPreview');
    if (!el) return;
    let html = '';
    for (let i = 0; i < uploadedScreenshots.length; i++) {
        const s = uploadedScreenshots[i];
        const si = s.file ? ' <span style="font-size:8px;color:var(--text-dim);">(' + (s.file.size / 1024).toFixed(0) + ' КБ)</span>' : '';
        let sh = '';
        if (s.status === 'uploading') sh = '<div class="upload-progress">...</div>';
        else if (s.status === 'error') sh = '<div class="upload-progress" style="color:var(--danger);">✕</div>';
        else if (s.status === 'done') sh = '<div class="upload-progress" style="color:var(--success);">✓' + si + '</div>';
        html += '<div class="screenshot-thumb">';
        if (s.base64) html += '<img src="' + safeImageAttribute(s.base64) + '" alt="screenshot" onclick="openImageModal(\'' + escapeForOnclick(s.base64) + '\')" style="cursor:pointer;">';
        html += '<button class="remove-btn" onclick="removeScreenshot(\'' + escapeForOnclick(s.id) + '\')">✕</button>' + sh + '</div>';
    }
    el.innerHTML = html;
}

function removeScreenshot(id) {
    raidScreenshotsRevisionV18++;
    invalidateClientTask_('raid-ocr');
    uploadedScreenshots = uploadedScreenshots.filter(function(s) { return s.id !== id; });
    renderScreenshotsPreview();
}

// Reference: 20261029_211822_изиНЕТ.webp (1276x691). Only nickname baselines,
// never guild names, team headings, or controls. Proportional ROI supports scaled images.
const RAID_GRID_REFERENCE_V18 = Object.freeze({width:1276,height:691,columns:[[260,380],[460,582],[660,783]],rows:[[244,266],[313,335],[382,404],[451,473],[520,542]]});
function raidGridNickRectsV18() {
    const ref=RAID_GRID_REFERENCE_V18;
    return ref.rows.flatMap(row=>ref.columns.map(col=>({x:col[0]/ref.width,y:row[0]/ref.height,w:(col[1]-col[0])/ref.width,h:(row[1]-row[0])/ref.height})));
}
function loadRaidOcrImageV18(src) {
    return new Promise(function(resolve,reject){
        const img=new Image(); img.onload=()=>resolve(img); img.onerror=()=>reject(new Error('Не удалось открыть скриншот рейда')); img.src=src;
    });
}
async function recognizeRaidGridV18(source,worker,isActive,onProgress) {
    if(typeof Image==='undefined' || typeof document==='undefined' || typeof document.createElement!=='function')return [];
    if(typeof source!=='string' || source.length<512)return [];
    const img=await loadRaidOcrImageV18(source);
    if(!isActive())return [];
    const ratio=img.width/img.height;
    // Distinct image layouts are not forced into this template.
    if (ratio<1.6 || ratio>2.2 || img.width<700 || img.height<350) return [];
    const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d',{willReadFrequently:true});
    if(!ctx)return [];
    const found=[];
    const rects=raidGridNickRectsV18();
    // Tesseract page segmentation 7: one line of text in a cropped nickname box.
    if(typeof worker.setParameters==='function')await worker.setParameters({tessedit_pageseg_mode:'7'});
    try {
        for(let i=0;i<rects.length;i++) {
            if(!isActive())return [];
            const r=rects[i], sx=Math.round(r.x*img.width),sy=Math.round(r.y*img.height);
            const sw=Math.max(1,Math.round(r.w*img.width)),sh=Math.max(1,Math.round(r.h*img.height));
            canvas.width=Math.max(240,sw*4);canvas.height=Math.max(45,sh*4);
            ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
            ctx.fillStyle='#28323e';ctx.fillRect(0,0,canvas.width,canvas.height);
            ctx.drawImage(img,sx,sy,sw,sh,0,0,canvas.width,canvas.height);
            const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
            // Improve text/background separation without converting small Unicode glyphs to noise.
            for(let k=0;k<pixels.data.length;k+=4){
                const v=.299*pixels.data[k]+.587*pixels.data[k+1]+.114*pixels.data[k+2];
                const adjusted=Math.max(0,Math.min(255,(v-112)*1.6+112));
                pixels.data[k]=pixels.data[k+1]=pixels.data[k+2]=adjusted;
            }
            ctx.putImageData(pixels,0,0);
            const result=await worker.recognize(canvas);
            if(!isActive())return [];
            const raw=String(result?.data?.text||'').trim();
            const candidate=extractNicksFromText(raw)[0];
            if(candidate)found.push(candidate);
            if(onProgress)onProgress(i+1,rects.length);
        }
    } finally {
        if(typeof worker.setParameters==='function')await worker.setParameters({tessedit_pageseg_mode:'3'});
    }
    return found;
}

async function runOcrOnScreenshots() {
    const scope=beginClientTask_('raid-ocr',{guild:true});
    const revision=raidScreenshotsRevisionV18;
    const active=()=>clientScopeCurrent_(scope)&&raidScreenshotsRevisionV18===revision;
    try {
        const ds = uploadedScreenshots.filter(function(s) { return s.status === 'done' && s.base64; });
        if (ds.length === 0) return;
        const pb = document.getElementById('ocrProgressBlock');
        const pt = document.getElementById('ocrProgressText');
        const pbr = document.getElementById('ocrProgressBar');
        const nb = document.getElementById('recognizedNicksBlock');
        const mi = document.getElementById('ocrMatchInfo');
        if (!pb || !pt || !pbr || !nb) return;
        pb.classList.remove('hidden');
        pbr.style.width = '0%';
        matchedNicksMap = {};
        if (typeof Tesseract === 'undefined') {
            if (pt) pt.innerText = '⚠️ Tesseract не загружен';
            nb.classList.remove('hidden');
            renderRecognizedNicks();
            return;
        }
        if (pt) pt.innerText = 'Загрузка OCR...';
        if (pbr) pbr.style.width = '10%';
        const an = new Set();
        try {
            await runTesseractWorkerV18(async function(worker) {
                for (let i = 0; i < ds.length; i++) {
                    if(!active())return;
                    try {
                        if (pt) pt.innerText = 'Скрин ' + (i + 1) + '/' + ds.length;
                        // Prefer the documented 3x5 roster template. Each OCR box
                        // contains only the player's nickname, not "HeadHunters" or UI text.
                        const gridNicks=await recognizeRaidGridV18(ds[i].base64,worker,active,function(done,total){
                            if(active() && pt)pt.innerText='Скрин '+(i+1)+'/'+ds.length+': ник '+done+'/'+total;
                        });
                        if(!active())return;
                        if(gridNicks.length>=3) {
                            gridNicks.forEach(function(n){an.add(n);});
                        } else {
                            // Other screenshot layouts retain the legacy extraction path.
                            const pi=await preprocessImage(ds[i].base64);
                            if(!active())return;
                            const r=await worker.recognize(pi);
                            if(!active())return;
                            extractNicksFromText(r && r.data && r.data.text || '').forEach(function(n){an.add(n);});
                        }
                        if (pbr) pbr.style.width = (10 + ((i + 1) / ds.length) * 85) + '%';
                    } catch (e) {if(!active())return;}
                }
            }, function(message) {
                if (active()&&message && message.status === 'recognizing text' && message.progress) {
                    if (pbr) pbr.style.width = (10 + Math.round(message.progress * 85)) + '%';
                    if (pt) pt.innerText = 'Распознавание: ' + Math.round(message.progress * 100) + '%';
                }
            });
            if(!active())return;
        } catch (e) {
            if(!active()||isClientScopeError_(e))return;
            if (pt) pt.innerText = '❌ OCR ошибка: ' + (e.message || 'не удалось запустить распознавание');
            nb.classList.remove('hidden');
            renderRecognizedNicks();
            return;
        }
        const rn = Array.from(an).filter(function(n) { return n && n.length >= 2 && n.length <= 16; });
        if (pt) pt.innerText = '🔍 Сверка с базой (' + rn.length + ')...';
        if (pbr) pbr.style.width = '97%';
        try {
            await loadRaidRosterV18(scope);
            if(!active())return;
        } catch (e) { if(!active()||isClientScopeError_(e))return; allRegisteredNicks=[]; recognizedNicks=[]; renderRecognizedNicks(); renderUnrecognizedNicks(); pt.innerText=e.message; return; }
        const cn = recognizedNicks.filter(n=>allRegisteredNicks.includes(n));
        const seen = new Set(cn);
        const ms = { exact: 0, similar: 0, unknown: 0 };
        for (let i = 0; i < rn.length; i++) {
            const n = rn[i];
            const mr = findBestMatch(n, allRegisteredNicks);
            if (mr.type === 'exact') { if(!seen.has(mr.nickname) && !raidOcrExcludedV18.has(mr.nickname)) {cn.push(mr.nickname);seen.add(mr.nickname);} ms.exact++; }
            else if (mr.type === 'similar') { ms.similar++; }
            else { ms.unknown++; }
        }
        recognizedNicks = cn;
        if (pbr) pbr.style.width = '100%';
        if (mi) mi.innerHTML = '<div style="display:flex;gap:8px;flex-wrap:wrap;font-family:var(--font-display);"><span style="color:var(--success);">✓ Точных: <b>' + ms.exact + '</b></span><span style="color:var(--warning);">≈ Требуют выбора из состава: <b>' + ms.similar + '</b></span><span style="color:var(--text-dim);">? Не распознано: <b>' + ms.unknown + '</b></span></div>';
        if (pt) pt.innerText = '✅ Готово: ' + cn.length + ' ников';
        renderRecognizedNicks();
        renderUnrecognizedNicks();
        nb.classList.remove('hidden');
    } catch (e) { if(!active()||isClientScopeError_(e))return; console.error('OCR:', e); }
}

function findBestMatch(rn, ns) {
    if (!ns || ns.length === 0) return { type: 'unknown', nickname: rn };
    const rl = rn.toLowerCase().trim();
    for (let i = 0; i < ns.length; i++) {
        if (ns[i].toLowerCase() === rl) return { type: 'exact', nickname: ns[i] };
    }
    let bm = null, bd = Infinity, bs = 0;
    for (let i = 0; i < ns.length; i++) {
        const nl = ns[i].toLowerCase();
        const d = levenshteinDistance(rl, nl);
        const ml = Math.max(rl.length, nl.length);
        const s = 1 - d / ml;
        if (s >= 0.7 && d < bd) { bd = d; bm = ns[i]; bs = s; }
    }
    if (bm) return { type: 'similar', nickname: bm, original: rn, similarity: Math.round(bs * 100) };
    return { type: 'unknown', nickname: rn };
}

function levenshteinDistance(a, b) {
    if (a.length === 0) return b.length;
    if (b.length === 0) return a.length;
    const m = [];
    for (let i = 0; i <= b.length; i++) m[i] = [i];
    for (let j = 0; j <= a.length; j++) m[0][j] = j;
    for (let i = 1; i <= b.length; i++) {
        for (let j = 1; j <= a.length; j++) {
            if (b.charAt(i - 1) === a.charAt(j - 1)) m[i][j] = m[i - 1][j - 1];
            else m[i][j] = Math.min(m[i - 1][j - 1] + 1, m[i][j - 1] + 1, m[i - 1][j] + 1);
        }
    }
    return m[b.length][a.length];
}

function renderRecognizedNicks() {
    const list=document.getElementById('recognizedNicksList'); if(!list)return;
    list.replaceChildren();
    recognizedNicks.forEach((nick,i)=>{
        const row=document.createElement('div');row.className='recognized-nick-item';
        const select=document.createElement('select');
        const placeholder=new Option('Выберите участника','');select.add(placeholder);
        allRegisteredNicks.filter(n=>n===nick||!recognizedNicks.includes(n)).forEach(n=>select.add(new Option(n,n)));
        select.value=nick;select.onchange=()=>updateNick(i,select.value);
        const btn=document.createElement('button');btn.type='button';btn.textContent='✕';btn.onclick=()=>removeNick(i);
        row.append(select,btn);list.append(row);
    });
}

function renderUnrecognizedNicks() {
    const l = document.getElementById('unrecognizedNicksList');
    const b = document.getElementById('unrecognizedNicksBlock');
    if (!l || !b) return;
    const rs = new Set(recognizedNicks.map(function(n) { return n.toLowerCase().trim(); }));
    const un = allRegisteredNicks.filter(function(n) { return !rs.has(n.toLowerCase().trim()); });
    if (un.length === 0) { b.style.display = 'none'; return; }
    b.style.display = 'block';
    let html = '<div style="font-size:9px;color:var(--text-dim);margin-bottom:4px;">📋 Ещё есть в базе, но не распознаны:</div>';
    for (let i = 0; i < un.length; i++) {
        html += '<button type="button" class="unrecognized-nick-btn" onclick="addNickFromList(this, \'' + escapeForOnclick(un[i]) + '\')">' + escapeHtml(un[i]) + '</button>';
    }
    l.innerHTML = html;
}

function addNickFromList(btn, n) {
    const scope=beginClientTask_('raid-add-nick',{guild:true});
    if(!clientScopeCurrent_(scope))return;
    if (recognizedNicks.some(function(x) { return x.toLowerCase() === n.toLowerCase(); })) {
        btn.classList.add('added');
        btn.innerText = '✓ ' + n;
        return;
    }
    if(!allRegisteredNicks.includes(n))return;
    raidOcrExcludedV18.delete(n);
    recognizedNicks.push(n);
    renderRecognizedNicks();
    renderUnrecognizedNicks();
    setTimeout(function() {
        if(!clientScopeCurrent_(scope))return;
        const l = document.getElementById('recognizedNicksList');
        if (l && l.lastElementChild) l.lastElementChild.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 100);
}

function extractNicksFromText(t) {
    try {
        if (!t || typeof t !== 'string') return [];
        const sw = new Set(['headhunters','неа','управление','группой','рейдовая','группа','проверить','готовность','пригласить','набор','настройки','команда','команда1','команда2','команда3','команда4','команда5','команда6','команда7','команда8','команда9','команда10','guild','clan','alliance','raid','party','team','squad','group','management','control','hh','rf','online','next','head','hunters','headhunter','1','2','3','4','5','6','7','8','9','10','иии','ллл','ннн','ааа','ооо','еее']);
        const ls = t.split(/\n|\r/);
        const aw = [];
        const wf = {};
        for (let i = 0; i < ls.length; i++) {
            const cl = ls[i].trim();
            if (!cl) continue;
            const tokens = cl.split(/[\s\t\|\/\\:\+\=\[\]\(\)]+/);
            for (let j = 0; j < tokens.length; j++) {
                let c = tokens[j].trim().replace(/^["'`\[\(\{]+|["'`\]\)\}]+$/g, '').replace(/[^\w\u0400-\u04FF\-_]/g, '');
                if (c.length >= 2 && c.length <= 16) {
                    aw.push(c);
                    const lo = c.toLowerCase();
                    wf[lo] = (wf[lo] || 0) + 1;
                }
            }
        }
        const ns = [];
        const sn = new Set();
        for (let i = 0; i < aw.length; i++) {
            const w = aw[i];
            const lw = w.toLowerCase();
            if (sn.has(lw) || sw.has(lw) || wf[lw] > 3 || /^\d+$/.test(w) || !/[A-Za-z\u0410-\u044F\u0400-\u04FF]/.test(w) || /^(.)\1{2,}$/.test(w) || (w.length === 2 && !/[A-Z\u0410-\u042F]/.test(w))) continue;
            sn.add(lw);
            ns.push(w);
        }
        return ns;
    } catch (e) { return []; }
}

const raidOcrExcludedV18=new Set();
let raidOcrGuildV18=null;
let raidScreenshotsRevisionV18=0;
function resetRaidScreenshotsV18() {
    raidScreenshotsRevisionV18++;
    for(const key of ['raid-ocr','raid-submit','raid-empty-nick','raid-submit-message','raid-add-nick'])invalidateClientTask_(key);
    uploadedScreenshots=[];recognizedNicks=[];allRegisteredNicks=[];matchedNicksMap={};
    raidOcrExcludedV18.clear();raidOcrGuildV18=null;
    renderScreenshotsPreview();renderRecognizedNicks();renderUnrecognizedNicks();
    for(const id of ['recognizedNicksBlock','ocrProgressBlock']){const el=document.getElementById(id);if(el)el.classList.add('hidden');}
    const message=document.getElementById('dkpSubmitMessage');if(message)message.style.display='none';
}
async function loadRaidRosterV18(operationScope) {
    const scope=operationScope||captureClientScope_({guild:true});
    assertClientScope_(scope);
    const guildScope=captureClientScope_({guild:true});
    const res=await (await apiRequest({action:'getMyGuildRoster'},scope)).json();
    assertClientScope_(scope);assertClientScope_(guildScope);
    if(!res.success || typeof res.guildId!=='string' || !res.guildId || !Array.isArray(res.nicks) || !res.nicks.every(n=>typeof n==='string')) throw new Error(res.message||'Нет доступа к составу');
    if(guildScope.guildId!==null&&guildScope.guildId!==res.guildId)throw new Error('Состав гильдии изменился. Обновите гильдию перед действием.');
    if(raidOcrGuildV18!==null&&raidOcrGuildV18!==res.guildId)resetRaidScreenshotsV18();
    if(raidOcrGuildV18!==res.guildId){recognizedNicks=[];raidOcrExcludedV18.clear();raidOcrGuildV18=res.guildId;}
    allRegisteredNicks=res.nicks.slice();return res;
}
function updateNick(i,v) { if(v && (!allRegisteredNicks.includes(v)||recognizedNicks.some((n,j)=>j!==i&&n===v)))return; if(recognizedNicks[i])raidOcrExcludedV18.add(recognizedNicks[i]);if(v)raidOcrExcludedV18.delete(v);recognizedNicks[i]=v;renderRecognizedNicks();renderUnrecognizedNicks(); }
function removeNick(i) { if(recognizedNicks[i])raidOcrExcludedV18.add(recognizedNicks[i]);recognizedNicks.splice(i,1);renderRecognizedNicks();renderUnrecognizedNicks(); }
async function addEmptyNickField() {const task=beginClientTask_('raid-empty-nick',{guild:true});try{await loadRaidRosterV18(task);if(!clientScopeCurrent_(task))return;recognizedNicks.push('');renderRecognizedNicks();renderUnrecognizedNicks();}catch(e){if(!clientScopeCurrent_(task)||isClientScopeError_(e))return;showDkpSubmitMessage(e.message,'error');}}

async function submitDkpSubmission() {
    const scope=beginClientTask_('raid-submit',{guild:true});
    if (currentRole === 'Гость') { showDkpSubmitMessage('👁 Гости не могут', 'error'); return; }
    const s = document.getElementById('dkpEventSelect');
    const so = s.options[s.selectedIndex];
    const eid = s.value;
    const en = so ? so.dataset.name : '';
    const ed = so ? so.dataset.dkp : 0;
    if (!eid) { showDkpSubmitMessage('Выберите мероприятие', 'error'); return; }
    if(uploadedScreenshots.some(image=>image.status==='uploading')){showDkpSubmitMessage('Дождитесь загрузки скриншотов перед отправкой.','error');return;}
    const vn = recognizedNicks.filter(function(n) { return n && n.trim().length > 0; });
    if (vn.length === 0) { showDkpSubmitMessage('Добавьте игрока', 'error'); return; }
    const revision=raidScreenshotsRevisionV18;
    const nicksSnapshot=JSON.stringify(recognizedNicks);
    const selectedScreenshots=uploadedScreenshots.filter(function(s) { return s.status === 'done' && s.screenshotId; });
    const sids=selectedScreenshots.map(function(s){return s.screenshotId;});
    const active=()=>clientScopeCurrent_(scope);
    const sameDraft=()=>raidScreenshotsRevisionV18===revision&&JSON.stringify(recognizedNicks)===nicksSnapshot&&s.value===eid&&selectedScreenshots.every((image,i)=>uploadedScreenshots.includes(image)&&image.screenshotId===sids[i]);
    const b = document.getElementById('submitDkpBtn');
    if (b) { b.disabled = true; b.innerHTML = '<span class="loader"></span> Проверка...'; }
    try {
        const roster = await loadRaidRosterV18(scope);
        if(!active()||!sameDraft())return;
        const asn = roster.nicks.map(n=>n.toLowerCase());
        const inv = [];
        const vnl = [];
        for (let i = 0; i < vn.length; i++) {
            const nl = vn[i].toLowerCase().trim();
            if (asn.indexOf(nl) !== -1) vnl.push(vn[i]);
            else inv.push(vn[i]);
        }
        if (inv.length > 0) {
            showDkpSubmitMessage('Не найдены:\n\n' + inv.join('\n'), 'error');
            if (b) { b.disabled = false; b.innerHTML = '📤 Отправить'; }
            return;
        }
        if (b) b.innerHTML = '<span class="loader"></span> Отправка...';
        const r = await apiRequest({
                action: 'submitGuildDKP',
                guildId: roster.guildId,
                eventId: eid,
                eventName: en,
                eventDkp: Number(ed),
                screenshotIds: sids,
                recognizedNicks: vnl
            },scope);
        const res = await r.json();
        if(!active()||!sameDraft())return;
        if (res.success) {
            showDkpSubmitMessage(res.message + ' (' + vnl.length + ')', 'success');
            uploadedScreenshots = [];
            raidScreenshotsRevisionV18++;
            invalidateClientTask_('raid-ocr');
            recognizedNicks = [];
            raidOcrExcludedV18.clear();
            matchedNicksMap = {};
            renderScreenshotsPreview();
            const rb = document.getElementById('recognizedNicksBlock');
            if (rb) rb.classList.add('hidden');
            const pb = document.getElementById('ocrProgressBlock');
            if (pb) pb.classList.add('hidden');
            s.value = '';
        } else showDkpSubmitMessage(res.message, 'error');
    } catch (e) {
        if(!active()||isClientScopeError_(e))return;
        showDkpSubmitMessage('Ошибка: ' + e.message, 'error');
    } finally {
        if(!active())return;
        if (b) { b.disabled = false; b.innerHTML = '📤 Отправить'; }
    }
}

function showDkpSubmitMessage(t, ty) {
    const scope=beginClientTask_('raid-submit-message',{guild:true});
    const m = document.getElementById('dkpSubmitMessage');
    if (!m) return;
    m.className = 'message ' + ty;
    m.innerText = t;
    m.style.display = 'block';
    setTimeout(function() { if(clientScopeCurrent_(scope)&&document.getElementById('dkpSubmitMessage')===m)m.style.display = 'none'; }, 8000);
}

function compressImage(b, ms, q) {
    return new Promise(function(resolve) {
        const i = new Image();
        i.onload = function() {
            let w = i.width, h = i.height;
            const tm = Math.min(ms, 1920);
            const tq = Math.min(q, 0.85);
            if (w > h && w > tm) { h = Math.round((h * tm) / w); w = tm; }
            else if (h > tm) { w = Math.round((w * tm) / h); h = tm; }
            const c = document.createElement('canvas');
            c.width = w; c.height = h;
            c.getContext('2d').drawImage(i, 0, 0, w, h);
            resolve(c.toDataURL('image/jpeg', tq));
        };
        i.onerror = function() { resolve(b); };
        i.src = b;
    });
}

function preprocessImage(b) {
    return new Promise(function(resolve) {
        const i = new Image();
        i.onload = function() {
            const c = document.createElement('canvas');
            const sc = 3;
            const dimensions = ocrCanvasDimensionsV18(i, sc);
            c.width = dimensions.width;
            c.height = dimensions.height;
            const ctx = c.getContext('2d');
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(i, 0, 0, c.width, c.height);
            const id = ctx.getImageData(0, 0, c.width, c.height);
            const d = id.data;
            for (let j = 0; j < d.length; j += 4) {
                let R = 255 - d[j];
                let G = 255 - d[j + 1];
                let B = 255 - d[j + 2];
                R = Math.min(255, R + 20);
                G = Math.min(255, G + 20);
                B = Math.min(255, B + 20);
                R = Math.min(255, Math.max(0, (R - 128) * 1.5 + 128));
                G = Math.min(255, Math.max(0, (G - 128) * 1.5 + 128));
                B = Math.min(255, Math.max(0, (B - 128) * 1.5 + 128));
                d[j] = R; d[j + 1] = G; d[j + 2] = B; d[j + 3] = 255;
            }
            ctx.putImageData(new ImageData(new Uint8ClampedArray(d), c.width, c.height), 0, 0);
            resolve(c.toDataURL('image/png'));
        };
        i.onerror = function() { resolve(b); };
        i.src = b;
    });
}

function parseCharacterStatsV18(text,type){
    // The label determines the field; nearby "180%" / "152,8%" speed numbers
    // are not candidate values for attack / defense / accuracy / evasion.
    const labels=Number(type)===2?{
        bm:String.raw`(?:боевая\s+мощь|боев\.?\s*мощь|бм|combat\s*power|\bbm\b|\bcp\b)`,
        level:String.raw`(?:уровень|ур\.?|level|lv\.?)`
    }:Number(type)===1?{
        attack:String.raw`(?:(?:общ(?:ая|\.)\s*)?(?:атака|attack|atk))`,
        defense:String.raw`(?:(?:общ(?:ая|\.)\s*)?(?:защита|защ\.?|defense|defence|def))`,
        accuracy:String.raw`(?:(?:общ(?:ая|\.)\s*)?(?:меткость|метк\.?|accuracy|acc))`,
        evasion:String.raw`(?:уклонение|evasion|eva)`
    }:{};
    const result={},lines=String(text||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    for(const [key,label] of Object.entries(labels)) {
        const pattern=new RegExp('(?:^|[\\s|:])'+label+'\\s*[:=]?\\s*([0-9]{1,3}(?:[ \\u00a0\\u202f][0-9]{3}){1,2}|[0-9]{1,8})','iu');
        const candidates=new Set();
        for(let i=0;i<lines.length;i++) {
            const joined=lines[i]+' '+(lines[i+1]||'');
            const match=pattern.exec(lines[i])||pattern.exec(joined);
            if(!match)continue;
            // Deliberately never join a percent or the NEXT number into a stat.
            const numeric=match[1].replace(/[^0-9]/g,'');
            const value=Number(numeric);
            if(Number.isSafeInteger(value)&&value>0&&value<=(key==='level'?200:100000000))candidates.add(value);
        }
        if(candidates.size===1)result[key]=Array.from(candidates)[0];
    }
    return result;
}
