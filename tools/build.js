// Monta o index.html a partir das partes em v5/ (rode: npm run build)
const fs = require('fs'), path = require('path');
const d = path.join(__dirname, '..'), v = f => fs.readFileSync(path.join(d, 'v5', f), 'utf8');
/* partes do app em TypeScript (v5/NN.ts): viram JavaScript aqui (só tira os tipos; a checagem é o npm run typecheck:app).
   Migração JS → TS por partes: cada parte é .js OU .ts, nunca os dois. */
const part = p => {
  const js = path.join(d, 'v5', p + '.js'), tsf = path.join(d, 'v5', p + '.ts');
  if (fs.existsSync(js) && fs.existsSync(tsf)) throw new Error('parte duplicada: v5/' + p + '.js e .ts');
  if (!fs.existsSync(tsf)) return v(p + '.js');
  const ts = require('typescript');
  const r = ts.transpileModule(fs.readFileSync(tsf, 'utf8'), {fileName: p + '.ts', reportDiagnostics: true, compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, moduleDetection: ts.ModuleDetectionKind.Legacy, removeComments: false, isolatedModules: false}});
  if (r.diagnostics && r.diagnostics.length) throw new Error('v5/' + p + '.ts: ' + r.diagnostics.map(x => ts.flattenDiagnosticMessageText(x.messageText, ' ')).join('; '));
  /* o emissor do TypeScript põe espaço depois dos comentários-marcador (/*@@PMC@@*\/ ""): volta ao formato que o build procura */
  return r.outputText.replace(/^"use strict";\n/, '').replace(/\nexport \{\};\n?$/, '\n').replace(/(\/\*@@[A-Z]+@@\*\/)[ \t]+/g, '$1');
};
const parts = 'i18n-es i18n-de i18n-fr i18n-it i18n-pl i18n-tr i18n-ru i18n-id i18n-ms i18n-vi i18n-ja i18n-ko i18n-zh-CN i18n-zh-TW i18n-th i18n-ar i18n-he i18n-nl i18n-sv i18n-uk i18n-fil i18n-hi i18n-ur i18n-fa i18n i18n-ui icons ds 00 01 02 03 04 23 23ex 24 25 05 06 07 22 22b 22c 22d 22e 22f 22g 22h 08 08r 09 10 11 12 admin 13 13b 14 15 16 17 17b 18 19 20 21 21b 23p 23q 23r 23s 23t 23u 26 27 28 29 30 31 32 33 34 35 35b 36 37'.split(' ');
const { loadMap, phMarkup } = require('./phosphor');
const phMap = loadMap(path.join(d, 'vendor/phosphor'));
const toastBundle = require('esbuild').buildSync({
  entryPoints: [path.join(__dirname, 'toast-renderer.js')],
  bundle: true, minify: true, write: false,
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
}).outputFiles[0].text;
const qrBundle = require('esbuild').buildSync({ entryPoints: [path.join(__dirname, 'qr-entry.js')], bundle: true, minify: true, write: false }).outputFiles[0].text;
/* versão de teste: a letra (1.0.5a) vem de TM_TESTE, só na Action; nunca fica no repositório, para não chegar à versão final */
const TESTE = process.env.TM_TESTE || '';
if (!/^[a-z]?$/.test(TESTE)) throw new Error('build: TM_TESTE precisa ser uma letra de a a z');
const VER = JSON.parse(fs.readFileSync(path.join(d, 'package.json'), 'utf8')).version + TESTE;
/* peças do Design System no HTML fixo do cabeçalho (mesmo resultado de ui.check e ui.btn em v5/ds.ts):
   {{chk:atributo|title|Texto}} e {{btn:id|ícone|Texto}} */
let out = v('head.html').replace('/*@@DS@@*/', () => v('ds.css')).replace(/\{\{chk:([^|}]*)\|([^|}]*)\|([^}]*)\}\}/g, (_, at, ti, l) => '<label class="u-chk"' + (ti ? ' ' + ti : '') + '><input type="checkbox" ' + at + '><span>' + l + '</span></label>')
  .replace(/\{\{btn:([^|}]*)\|([^|}]*)\|([^}]*)\}\}/g, (_, id, ic, l) => '<button type="button" class="u-btn k-plain sm" id="' + id + '">' + (ic ? '{{ph:' + ic + '}}' : '') + '<span>' + l + '</span></button>').replace(/\{\{ph:([a-z0-9-]+)\}\}/g, (_, n) => { if (!phMap[n]) throw new Error('ícone ausente: ' + n); return phMarkup(phMap[n]); })
  .replace(/<body>\r?\n/, () => '<body>\n<script>window.TM_VER = ' + JSON.stringify(VER) + ';' + v('analytics.js') + v('account-guard.js') + v('merge.js') + '\n' + part('auth') + '</script>\n') + fs.readFileSync(path.join(d, 'shared/exchanges.js'), 'utf8') + parts.map(part).join('') + v('tail.html');
if (!out.includes('window.TM_VER = ')) throw new Error('build: login/versão não entraram no index.html (quebra de linha?)');
out = out.replace('/*@@TOAST@@*/', () => (toastBundle + ';' + qrBundle).replace(/<\/script/gi, '<\\/script'));
if (!out.includes('tmAuth') || !out.includes('tmAcct')) throw new Error('script de conta ausente');
if (!out.includes('/*@@PH@@*/{}')) throw new Error('marcador de ícones ausente');
out = out.replace('/*@@PH@@*/{}', () => JSON.stringify(phMap));
if (!out.includes('/*@@PMC@@*/""')) throw new Error('marcador do Pineapple ausente');
out = out.replace('/*@@PMC@@*/""', () => JSON.stringify(require('./bundle-pineapple')()).replace(/<\//g, '<\\/'));
if (!out.includes('/*@@DATA@@*/')) throw new Error('marcador de dados ausente');
if (!out.includes('/*@@SND@@*/{}')) throw new Error('marcador de sons ausente');
const sdir = path.join(d, 'assets/sounds'), sman = JSON.parse(fs.readFileSync(path.join(sdir, 'sounds.json'), 'utf8'));
out = out.replace('/*@@SND@@*/{}', () => JSON.stringify({list: sman.map(x => ({...x, b64: fs.readFileSync(path.join(sdir, x.file)).toString('base64')}))}));
out = out.replace('/*@@DATA@@*/', () => v('data.js').replace(/\n$/, ''));
/* biblioteca de indicadores padrão em Pine (pine/std/*.pine) */
if (out.includes('/*@@PINESTD@@*/{}')){ const pd = path.join(d, 'pine/std'), std = {}, alias = {};
  fs.readdirSync(pd).filter(f => f.endsWith('.pine')).sort((a, b) => a.localeCompare(b, 'pt')).forEach(f => { let src = fs.readFileSync(path.join(pd, f), 'utf8'), n = f.replace(/\.pine$/, ''); const m = src.match(/^\/\/ TM-NAME: (.+)\n/); if (m){ n = m[1].trim(); src = src.slice(m[0].length); } const a = src.match(/^\/\/ TM-ALIAS: (.+)\n/); if (a){ alias[n] = a[1].split('|').map(x => x.trim()).filter(Boolean); src = src.slice(a[0].length); } std[n] = src; });   // nome com caracteres que não cabem no arquivo (ex.: "/")
  out = out.replace('/*@@PINESTD@@*/{}', () => JSON.stringify(std)).replace('/*@@PINEALIAS@@*/{}', () => JSON.stringify(alias))
    .replace('/*@@PINESTDPREV@@*/{}', () => { const f = path.join(d, 'pine/std-prev.json'); return fs.existsSync(f) ? JSON.stringify(JSON.parse(fs.readFileSync(f, 'utf8'))) : '{}'; }); }   // TM-ALIAS: nomes em português para a busca
if (!out.includes('/*@@PINEREF@@*/{}')) throw new Error('marcador das sugestões do editor ausente');
out = out.replace('/*@@PINEREF@@*/{}', () => JSON.stringify(require('./pine-ref')()));
if (!out.includes('@@EDFONT@@')) throw new Error('marcador da fonte do editor ausente');
out = out.replace('@@EDFONT@@', () => fs.readFileSync(path.join(d, 'assets/fonts/editor-pine.woff2')).toString('base64'));
/* bibliotecas Pine embutidas (pine/lib/Usuario-Nome.pine → import Usuario/Nome/versão) */
if (out.includes('/*@@PINELIBS@@*/{}')){ const ld = path.join(d, 'pine/lib'), libs = {};
  fs.readdirSync(ld).filter(f => f.endsWith('.pine')).forEach(f => { const k = f.replace(/\.pine$/, '').replace('-', '/'); libs[k] = fs.readFileSync(path.join(ld, f), 'utf8'); });
  out = out.replace('/*@@PINELIBS@@*/{}', () => JSON.stringify(libs)); }
try { new Function(fs.readFileSync(path.join(d, 'vendor/lightweight-charts.standalone.production.js'), 'utf8')); } catch(e) { throw new Error('vendor/lightweight-charts com erro de sintaxe: ' + e.message); }
out = require('./csp').apply(out);
fs.writeFileSync(path.join(d, 'index.html'), out);
console.log('index.html gerado:', out.length, 'bytes');
