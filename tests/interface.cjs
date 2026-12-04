const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('js/utils.js','utf8');
const ctx=vm.createContext({});vm.runInContext(source.slice(0,source.indexOf('function getIconBorderColor')),ctx);
const decode=s=>s.replace(/&(amp|lt|gt|quot|#39);/g,(_,x)=>({amp:'&',lt:'<',gt:'>',quot:'"','#39':"'"})[x]);
for(const value of ['ordinary', 'Игрок', `a'"<&>`, `&apos; &#39;`, `x\\y\n\r\u2028\u2029`, `x" onmouseover="alert(1)`, `'); throw Error('bad'); //`, '0']) {
 const encoded=ctx.escapeForOnclick(value);assert(!/["<>]/.test(encoded));assert.equal(vm.runInNewContext("'"+decode(encoded)+"'"),value);
}
for(const f of fs.readdirSync('js').filter(x=>x.endsWith('.js'))) assert(!fs.readFileSync('js/'+f,'utf8').split('\n').some(l=>l.includes('innerHTML')&&l.includes(' + res.message + ')),f);
console.log('Interface escaping checks passed (simulated attribute decoding, not browser)');
