// RF ONLINE NEXT TEST75 — OCR digital-font recognizer for 16:9 character HUD.
// Templates describe only digit glyphs 0..9 (not player-specific values).
// Percent fields are intentionally excluded: only BM, level, attack, defense,
// accuracy and evasion are parsed. Other layouts fall back to Tesseract OCR.
const rfNextHudDigitTemplatesV18 = {"0":[{"r":0.706,"h":"7fefffc03c03c03c03c03c03c03c03c03c03c03c03c03c03fff7ff"}],"1":[{"r":0.312,"h":"ffffff01f07f07f01f01f01f01f01f01f01f01f01f01f01f07f07f"}],"2":[{"r":0.706,"h":"7fefffc03c03c03c0300300307f7fe7f8f00c00c00c00c00ffffff"},{"r":0.706,"h":"7fefffc03c03c03c0300300307f7fe7f8f00c00c00c00c00f7ffff"},{"r":0.857,"h":"1fe18318330330220200200201e01e700700600400400ff8ff8ffc"},{"r":0.857,"h":"1ff38338330330200200600601e01e700700600400400ffcffcffc"}],"3":[{"r":0.706,"h":"7fe7ffe036034030030030ff0ff0ff003003003c03c03c03fff7ff"},{"r":0.75,"h":"7feffec06c06c064060060060fe0fe007007c07c07c07c07fffffe"},{"r":0.71,"h":"ffefffe07e07e070070070ff0ff007007007c07c07c07e07fff7fe"}],"4":[{"r":0.778,"h":"01c0180380780680c8188188108208608608ffffff008008008000"},{"r":0.786,"h":"00700f01f03e0320720660c61c61c670660ee1efff01c00c00c008"}],"5":[{"r":0.706,"h":"ffeffec00c00c00c00c00fffffffff003003c03c03c03c03fff7ff"},{"r":0.786,"h":"3ff7807006006006007e07f07fe7fe006006c06806804ffcffcff8"},{"r":0.786,"h":"3ff7807006006006007907f87fe7fe006006c06804804ffcffcff8"}],"6":[{"r":0.75,"h":"ffeffec06c06c06c00c00ffcffec07c07c07c07c07c07c07fffffe"},{"r":0.786,"h":"3ff78f7076026006006007007fe7fec06c06c06c06804ffcffcff8"}],"7":[{"r":0.611,"h":"ffffff00600600600c00c0380380700700700e00e01c01c0300300"},{"r":0.611,"h":"ffffff00700600600c00c0380380780700f00e00e01c01c03c0300"}],"8":[{"r":0.706,"h":"7fefffc03c03c03c03c03fffffffffc03c03c03c03c03c03fff7ff"},{"r":0.75,"h":"ffeffec06c06c06c06c06e06ffeffec07c07c07c07c07c07fffffe"},{"r":0.71,"h":"ffefffc07c07c07c07c07ffffffc07c07c07c07c07c07e07fff7fe"}],"9":[{"r":0.706,"h":"7fefffc03c03c03c03c03c03ffffff7ff003003003c03c03f7f7ff"},{"r":0.706,"h":"7fefffc03c03c03c03c03c03ffffff7ff003003003c03c03fff7ff"},{"r":0.706,"h":"7fefffc03c03c03c03c03c03ffffff7ff003003003c03c03fff7ff"}]};
let rfNextHudDigitVectorsV18 = null;
function rfNextHudDigitVectorsForMatchV18() {
    if (rfNextHudDigitVectorsV18) return rfNextHudDigitVectorsV18;
    const result = [];
    for (const [digit, variants] of Object.entries(rfNextHudDigitTemplatesV18)) {
        for (const variant of variants) {
            const vector = new Uint8Array(12 * 18);
            for (let y = 0; y < 18; y++) {
                const bits = parseInt(variant.h.slice(y * 3, y * 3 + 3), 16);
                for (let x = 0; x < 12; x++) vector[y * 12 + x] = (bits >> (11 - x)) & 1;
            }
            result.push({digit, ratio:variant.r, vector});
        }
    }
    rfNextHudDigitVectorsV18 = result;
    return result;
}
function rfNextHudDigitComponentsV18(pixelData, threshold) {
    const width=pixelData.width,height=pixelData.height,rgba=pixelData.data;
    if (!rgba || width<8 || height<8 || width*height>100000) return [];
    const mask=new Uint8Array(width*height),visited=new Uint8Array(width*height);
    for(let i=0;i<width*height;i++){
        const p=4*i;
        const gray=rgba[p]*.299+rgba[p+1]*.587+rgba[p+2]*.114;
        mask[i]=gray>threshold?1:0;
    }
    const queue=new Int32Array(width*height),components=[];
    for(let seed=0;seed<mask.length;seed++){
        if(!mask[seed]||visited[seed])continue;
        let count=0,end=1;queue[0]=seed;visited[seed]=1;
        let left=width,top=height,right=-1,bottom=-1;
        while(count<end){
            const idx=queue[count++],x=idx%width,y=(idx/width)|0;
            if(x<left)left=x;if(x>right)right=x;if(y<top)top=y;if(y>bottom)bottom=y;
            for(let yy=Math.max(0,y-1);yy<=Math.min(height-1,y+1);yy++){
                for(let xx=Math.max(0,x-1);xx<=Math.min(width-1,x+1);xx++){
                    const j=yy*width+xx;
                    if(mask[j]&&!visited[j]){visited[j]=1;queue[end++]=j;}
                }
            }
        }
        const w=right-left+1,h=bottom-top+1;
        if(end>10&&w>2&&h>8&&w<width*.4)components.push({x:left,y:top,w,h,area:end});
    }
    if(!components.length)return [];
    const maxHeight=Math.max(...components.map(c=>c.h));
    return components.filter(c=>c.h>=maxHeight*.72).sort((a,b)=>a.x-b.x).map(c=>({...c,mask,width}));
}
function rfNextHudSampleGlyphV18(component) {
    const {x,y,w,h,mask,width}=component;
    const pixels=new Uint8Array(12*18);
    for(let yy=0;yy<18;yy++){
        const sy0=yy*h/18,sy1=(yy+1)*h/18;
        for(let xx=0;xx<12;xx++){
            const sx0=xx*w/12,sx1=(xx+1)*w/12;
            let sum=0;
            for(let ry=Math.floor(sy0);ry<Math.ceil(sy1);ry++){
                if(ry>=h)continue;
                const overlapY=Math.max(0,Math.min(ry+1,sy1)-Math.max(ry,sy0));
                for(let rx=Math.floor(sx0);rx<Math.ceil(sx1);rx++){
                    if(rx>=w)continue;
                    const overlapX=Math.max(0,Math.min(rx+1,sx1)-Math.max(rx,sx0));
                    sum+=mask[(y+ry)*width+x+rx]*overlapY*overlapX;
                }
            }
            pixels[yy*12+xx]=sum/((sx1-sx0)*(sy1-sy0))>.43?1:0;
        }
    }
    return pixels;
}
function rfNextHudClassifyGlyphV18(component) {
    const glyph=rfNextHudSampleGlyphV18(component),ratio=component.w/component.h;
    const bestPerDigit=new Map();
    for(const template of rfNextHudDigitVectorsForMatchV18()){
        let difference=0;
        for(let i=0;i<glyph.length;i++) if(glyph[i]!==template.vector[i])difference++;
        const score=difference/glyph.length+.12*Math.abs(ratio-template.ratio);
        if(!bestPerDigit.has(template.digit)||score<bestPerDigit.get(template.digit))bestPerDigit.set(template.digit,score);
    }
    const ranked=Array.from(bestPerDigit.entries()).sort((a,b)=>a[1]-b[1]);
    if(!ranked.length||ranked[0][1]>.22||ranked[1]&&ranked[1][1]-ranked[0][1]<.016)return null;
    return {digit:ranked[0][0],error:ranked[0][1]};
}
function rfNextReadHudDigitsV18(pixelData,key) {
    const thresholds=key==='bm'?[105,110,115]:[110,120,135,150];
    const votes=[];
    for(const threshold of thresholds){
        const components=rfNextHudDigitComponentsV18(pixelData,threshold);
        if(!components.length||components.length>8)continue;
        const chars=components.map(rfNextHudClassifyGlyphV18);
        if(chars.some(c=>!c))continue;
        const raw=chars.map(c=>c.digit).join('');
        if(raw.length>(key==='bm'?8:key==='level'?3:6))continue;
        if(key==='bm'&&raw.length<3||key==='level'&&(raw.length<1||raw.length>3)||key!=='bm'&&key!=='level'&&raw.length<2)continue;
        const value=Number(raw);
        if(!Number.isSafeInteger(value)||value<1||value>(key==='level'?200:100000000))continue;
        votes.push({value,error:chars.reduce((acc,c)=>acc+c.error,0)/chars.length});
    }
    const grouped=new Map();
    for(const v of votes){const current=grouped.get(v.value)||{count:0,error:0};current.count++;current.error+=v.error;grouped.set(v.value,current);}
    const ranked=Array.from(grouped.entries()).sort((a,b)=>b[1].count-a[1].count||a[1].error-b[1].error);
    // Two independent image thresholds must agree; never fill a field on a
    // single guess, especially near percentage labels in screenshots.
    if(!ranked.length||ranked[0][1].count<2||ranked[1]&&ranked[1][1].count===ranked[0][1].count)return null;
    return ranked[0][0];
}

// v14: adaptive, confidence-scored OCR of HUD glyphs. Rather than trusting one
// fixed brightness threshold, compare many independent binarisations. If they
// disagree, return no value; never silently replace a player's verified stat.
function rfNextReadHudDigitsScoredV19(pixelData, key) {
    if (!pixelData || !pixelData.data) return null;
    const validLength = key === 'level' ? [1, 3] : key === 'bm' ? [3, 8] : [2, 6];
    const groups = new Map();
    const limit = key === 'level' ? 200 : 100000000;
    for (let threshold = 45; threshold <= 225; threshold += 10) {
        const components = rfNextHudDigitComponentsV18(pixelData, threshold);
        if (components.length < validLength[0] || components.length > validLength[1]) continue;
        const guesses = components.map(rfNextHudClassifyGlyphV18);
        if (guesses.some(guess => !guess)) continue;
        const value = Number(guesses.map(guess => guess.digit).join(''));
        if (!Number.isSafeInteger(value) || value <= 0 || value > limit) continue;
        const error = guesses.reduce((total, guess) => total + guess.error, 0) / guesses.length;
        if (error > 0.19) continue;
        const entry = groups.get(value) || {value, votes:0, minError:1, errorSum:0, thresholds:[]};
        entry.votes++;
        entry.minError = Math.min(entry.minError, error);
        entry.errorSum += error;
        entry.thresholds.push(threshold);
        groups.set(value, entry);
    }
    const sorted = Array.from(groups.values()).sort((a,b) =>
        b.votes-a.votes || a.minError-b.minError || a.errorSum/a.votes-b.errorSum/b.votes);
    if (!sorted.length) return null;
    const best = sorted[0], second = sorted[1];
    // Two neighbouring thresholds are not enough for a damaged/compressed glyph
    // if the glyph classification itself is weak. Keep it for manual review.
    if (best.votes < 2 || best.minError > 0.14) return null;
    if (second && second.votes >= best.votes - 1 &&
        second.minError <= best.minError + 0.055) return null;
    return {
        value:best.value,
        votes:best.votes,
        minError:best.minError,
        meanError:best.errorSum/best.votes,
        // Explicit quality gate, not a calibrated probability.
        strong:best.votes >= 4 && best.minError < 0.115 ||
            best.votes >= 2 && best.minError < 0.055,
        alternatives:sorted.slice(1,3).map(item=>({value:item.value,votes:item.votes}))
    };
}
