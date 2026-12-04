const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const out=path.join(root,'release');
function build(){
  const config=fs.readFileSync(path.join(root,'js/config.js'),'utf8');
  const server=require('./backend-source.cjs').source();
  assert.match(config,/const SCRIPT_URL_BASE = 'REPLACE_WITH_TEST_APPS_SCRIPT_URL';/);
  assert.match(server,/const SHEET_ID = 'REPLACE_WITH_TEST_SPREADSHEET_ID';/);
  fs.rmSync(out,{recursive:true,force:true});
  for(const d of ['frontend/js','frontend/css','backend']) fs.mkdirSync(path.join(out,d),{recursive:true});
  function copy(src,dst){assert(fs.lstatSync(path.join(root,src)).isFile());fs.copyFileSync(path.join(root,src),path.join(out,dst));}
  copy('index.html','frontend/index.html');copy('css/style.css','frontend/css/style.css');
  for(const f of fs.readdirSync(path.join(root,'js')).filter(f=>/^[a-z-]+\.js$/.test(f))) copy('js/'+f,'frontend/js/'+f);
  for(const f of require('./backend-source.cjs').files) copy('backend/'+f,'backend/'+f);
  const html=fs.readFileSync(path.join(out,'frontend/index.html'),'utf8');
  for(const m of html.matchAll(/(?:src|href)="((?:js|css)\/[^"\n]+)"/g)) assert(fs.existsSync(path.join(out,'frontend',m[1])),m[1]);
  return out;
}
if(require.main===module) console.log(build());
module.exports={build};
