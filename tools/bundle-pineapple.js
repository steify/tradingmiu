/* Junta o compilador TypeScript compilado (compiler/dist, CommonJS) num script só para o navegador: define Pineapple = {compile, Run, TFMS, inputsMeta}.
 * Usado pelo build (index.html) — roda no Web Worker dos scripts e, sem Worker, na tela principal. */
const fs = require('fs'), path = require('path');
/* compila o TypeScript do compilador quando o dist/ falta ou está mais velho que o src/ (build local e CI sem passo extra) */
function ensureBuilt(){
  const base = path.join(__dirname, '..', 'compiler'), src = path.join(base, 'src'), dist = path.join(base, 'dist', 'src');
  const newest = d => { let t = 0; const w = x => { for (const f of fs.readdirSync(x)) { const p = path.join(x, f), st = fs.statSync(p); if (st.isDirectory()) w(p); else t = Math.max(t, st.mtimeMs); } }; if (fs.existsSync(d)) w(d); return t; };
  if (fs.existsSync(dist) && newest(dist) >= newest(src)) return;
  require('child_process').execFileSync(process.execPath, [path.join(base, 'build.js')], {stdio:'inherit'});
  if (!fs.existsSync(dist)) throw new Error('compilador não foi gerado (compiler/dist) — instale as dependências: npm install');
}
module.exports = function bundle() {
  ensureBuilt();
  const root = path.join(__dirname, '..', 'compiler', 'dist', 'src');
  const mods = {};
  const walk = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walk(p); else if (f.endsWith('.js')) mods[path.relative(root, p).replace(/\\/g, '/').replace(/\.js$/, '')] = fs.readFileSync(p, 'utf8'); } };
  walk(root);
  const body = Object.entries(mods).map(([k, src]) => `${JSON.stringify(k)}: function (module, exports, require, __dirname) {\n${src}\n}`).join(',\n');
  return `var Pineapple = (function () {
  var defs = {\n${body}\n};
  var cache = {};
  var stubs = { fs: { existsSync: function () { return false; }, readFileSync: function () { return ''; }, readdirSync: function () { return []; } }, path: { join: function () { return Array.prototype.slice.call(arguments).join('/'); } } };
  function norm(base, rel) { var parts = base.split('/'); parts.pop(); rel.split('/').forEach(function (x) { if (x === '..') parts.pop(); else if (x !== '.') parts.push(x); }); return parts.join('/'); }
  function req(from) { return function (name) { if (stubs[name]) return stubs[name]; var k = norm(from, name); if (cache[k]) return cache[k].exports; var m = cache[k] = { exports: {} }; defs[k](m, m.exports, req(k), ""); return m.exports; }; }
  var run = req('index')('./run');
  return { compile: run.compile, Run: run.Run, TFMS: run.TFMS, inputsMeta: run.inputsMeta };
})();\n`;
};
if (require.main === module) { const out = module.exports(); fs.writeFileSync(process.argv[2] || '/tmp/pineapple.js', out); console.log(out.length, 'bytes'); }
