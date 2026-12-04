const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const out=require('../tools/build-release.cjs').build();
assert.deepEqual(fs.readdirSync(path.join(out,'frontend')).sort(),['css','index.html','js']);
assert.deepEqual(fs.readdirSync(path.join(out,'backend')).sort(),require('../tools/backend-source.cjs').files.slice().sort());
for(const f of ['index.html','css/style.css',...fs.readdirSync('js').filter(f=>f.endsWith('.js')).map(f=>'js/'+f)]) assert.deepEqual(fs.readFileSync(f),fs.readFileSync(path.join(out,'frontend',f)));
for(const f of require('../tools/backend-source.cjs').files) assert.deepEqual(fs.readFileSync('backend/'+f),fs.readFileSync(path.join(out,'backend',f)));
console.log('Release separation and byte parity passed');
