/* Gera vendor/ccxt-tm.js com TODAS as corretoras do CCXT (REST, sem o CCXT Pro) para o navegador do app (Windows e
   Android) — carregado só quando o painel de trade é usado — e vendor/ccxt-hosts.json, a lista dos domínios das APIs das
   corretoras: o app só deixa sair chamada assinada para esses domínios (licença do CCXT: MIT).
   Uso: npm i --no-save ccxt esbuild && node tools/bundle-ccxt.mjs */
import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = path.join(root, 'node_modules/ccxt/js/src').split(path.sep).join('/');
import { createRequire } from 'module';
const require = createRequire(path.join(root, 'package.json'));
const ccxt = require('ccxt');
const ids = ccxt.exchanges.filter((id) => fs.existsSync(path.join(src, id + '.js')));
/* com tempo real (CCXT Pro, WebSocket) quando a corretora tem; senão a classe REST */
const pro = (id) => fs.existsSync(path.join(src, 'pro', id + '.js'));
const entry = ids.map((id, i) => `import e${i} from '${src}/${pro(id) ? 'pro/' : ''}${id}.js';`).join('\n') + '\nglobalThis.TmCcxt = {' + ids.map((id, i) => `'${id}': e${i}`).join(',') + '};\n'
  + 'globalThis.TmCcxtPro = [' + ids.filter(pro).map((id) => `'${id}'`).join(',') + '];\n';
/* domínios das APIs (produção e teste) de cada corretora */
const hosts = new Set();
const walk = (v, ex) => { if (typeof v === 'string'){ const u = v.replace(/\{hostname\}/g, ex.hostname || '').replace(/\{[^}]+\}/g, 'x'); try { const h = new URL(u).hostname; if (h && h.includes('.')) hosts.add(h.toLowerCase()); } catch (_) {} }
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => walk(x, ex)); };
for (const id of ids){ try { const ex = new ccxt[id](); Object.entries(ex.urls || {}).forEach(([k, v]) => { if (!/^(www|doc|fees|referral|logo|api_management|discount)$/i.test(k)) walk(v, ex); });
  (ex.hostnames || []).forEach((h) => hosts.add(String(h).toLowerCase())); } catch (_) {} }
fs.writeFileSync(path.join(root, 'vendor/ccxt-hosts.json'), JSON.stringify([...hosts].sort()));
/* servidores de tempo real (só os de produção) para a política da página: tools/csp.js */
const ws = new Set(), wsWalk = (v, ex) => { if (typeof v === 'string'){ try { const u = new URL(v.replace(/\{hostname\}/g, ex.hostname || '').replace(/\{[^}]+\}/g, 'x')); if (u.protocol === 'wss:') ws.add('wss://' + u.host); } catch (_) {} }
  else if (v && typeof v === 'object') Object.values(v).forEach((x) => wsWalk(x, ex)); };
for (const id of ids.filter(pro)){ try { const ex = new ccxt.pro[id](); wsWalk(ex.urls.api, ex); } catch (_) {} }
fs.writeFileSync(path.join(root, 'vendor/ccxt-ws-hosts.json'), JSON.stringify([...ws].sort()));
console.log(ids.length, 'corretoras;', hosts.size, 'domínios');
/* nomes das corretoras no shared/exchanges.js (fonte "cx" dos gráficos, alertas e busca) */
const names = {}; for (const id of ids){ try { names[id] = new ccxt[id]().name || id; } catch (_) { names[id] = id; } }
const exf = path.join(root, 'shared/exchanges.js'); let ex = fs.readFileSync(exf, 'utf8');
ex = ex.replace(/\/\*CX_LIST\*\/[\s\S]*?\/\*CX_LIST_END\*\//, '/*CX_LIST*/const CX = ' + JSON.stringify(names) + ';/*CX_LIST_END*/');
fs.writeFileSync(exf, ex);
/* módulos do Node que o CCXT só usa fora do navegador: viram objeto vazio */
const empty = { name: 'empty', setup(b){ b.onResolve({ filter: /^(node:.*|crypto|protobufjs.*|undici|ws|http-proxy-agent|https-proxy-agent|socks-proxy-agent)$/ }, a => ({ path: a.path, namespace: 'empty' })); b.onLoad({ filter: /.*/, namespace: 'empty' }, () => ({ contents: 'module.exports = {};', loader: 'js' })); } };
const ver = JSON.parse(fs.readFileSync(path.join(root, 'node_modules/ccxt/package.json'), 'utf8')).version;
await esbuild.build({ stdin: { contents: entry, resolveDir: root, loader: 'js' }, bundle: true, minify: true, format: 'iife', platform: 'browser', target: 'es2020',
  outfile: path.join(root, 'vendor/ccxt-tm.js'), plugins: [empty], logLevel: 'error', legalComments: 'none',
  banner: { js: `/* CCXT ${ver} (MIT, https://github.com/ccxt/ccxt) — todas as corretoras (REST) */` } });
console.log('vendor/ccxt-tm.js', fs.statSync(path.join(root, 'vendor/ccxt-tm.js')).size, 'bytes, ccxt', ver);
