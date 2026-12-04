const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const s=fs.readFileSync(path.join(root,'js/utils.js'),'utf8');
const ctx=vm.createContext({});vm.runInContext(s.slice(s.indexOf('function escapeHtml'),s.indexOf('function escapeForOnclick')),ctx);
assert.equal(ctx.escapeHtml('x" onerror="alert(1)'), 'x&quot; onerror=&quot;alert(1)');
assert.equal(ctx.escapeHtml('data:image/png;base64,AAAA'), 'data:image/png;base64,AAAA');
assert.equal(ctx.escapeHtml('https://example.com/a?x=1&y=2'),'https://example.com/a?x=1&amp;y=2');
for(const f of fs.readdirSync(path.join(root,'js')).filter(x=>x.endsWith('.js'))) assert.doesNotMatch(fs.readFileSync(path.join(root,'js',f),'utf8'),/src="' \+ [\w.]+ \+ '"/,f);
console.log('image attribute escaping passed');
