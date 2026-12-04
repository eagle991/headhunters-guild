const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const s=fs.readFileSync('js/utils.js','utf8');
const ctx=vm.createContext({URL});vm.runInContext(s.slice(s.indexOf('function escapeHtml'),s.indexOf('function escapeForOnclick')),ctx);
for(const v of ['data:image/png;base64,AAAA','data:image/jpeg;base64,AAAA','https://example.org/a.png']) assert.equal(ctx.safeImageAttribute(v),v);
for(const v of ['javascript:alert(1)','data:image/svg+xml;base64,AAAA','http://example.org/a','//example.org/a','https://user:pass@example.org/a','https://example.org/a\n',null]) assert.equal(ctx.safeImageAttribute(v),'');
assert.equal(ctx.safeImageAttribute('https://example.org/a?x=1&y=2'),'https://example.org/a?x=1&amp;y=2');
console.log('Image URL policy passed');
