/* Content-Security-Policy das páginas, em <meta>: vale igual no Windows, no Android e no site. Só roda o script do próprio app
   (cada <script> da página entra pelo hash) e só há conexão com os servidores que o código usa. Se alguém conseguir injetar HTML
   numa página, o script injetado não roda — e é a página que alcança o cofre das chaves das corretoras.
   'unsafe-eval' fica: o compilador Pine gera a função do indicador com new Function. Estilos ficam livres (style="" na interface). */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const d = path.join(__dirname, '..');
/* endereços que só aparecem em links (abrem no navegador) */
const LINKS = new Set('github.com mozilla.org x.com youtube.com instagram.com www.linkedin.com t.me steify.com www.tradingview.com'.split(' '));
/* a KuCoin diz na hora qual servidor de WebSocket usar */
const EXTRA = ['https://*.kucoin.com', 'wss://*.kucoin.com'];
/* Tauri: a página fala com o Rust por este endereço local */
const IPC = ['ipc:', 'http://ipc.localhost'];
let HOSTS = null;
function hosts(){
  if (HOSTS) return HOSTS;
  const files = fs.readdirSync(path.join(d, 'v5')).filter(f => /\.(ts|js)$/.test(f) && !/^i18n/.test(f)).map(f => 'v5/' + f).concat('shared/exchanges.js', 'mobile/mobile.js', 'mobile/shim.js');
  const set = new Set(EXTRA.concat(JSON.parse(fs.readFileSync(path.join(d, 'vendor/ccxt-ws-hosts.json'), 'utf8'))));   /* livro de ofertas ao vivo (trFeed) */
  for (const f of files) for (const m of fs.readFileSync(path.join(d, f), 'utf8').matchAll(/\b(https|wss):\/\/([a-z0-9-]+(?:\.[a-z0-9-]+)+)(:\d+)?/gi)) if (!LINKS.has(m[2].toLowerCase())) set.add((m[1] + '://' + m[2] + (m[3] === ':443' ? '' : m[3] || '')).toLowerCase());
  return HOSTS = [...set].sort();
}
const RE = /<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi, META = /<meta http-equiv="Content-Security-Policy"[^>]*>\n?/;
function hashes(html){
  const out = new Set();
  for (const m of html.replace(/\r\n?/g, '\n').matchAll(RE)) if (!/\bsrc\s*=/.test(m[1])) out.add("'sha256-" + crypto.createHash('sha256').update(m[2]).digest('base64') + "'");
  return [...out];
}
function policy(html, app = true){
  const own = hashes(html);
  return [
    "default-src 'none'",
    "script-src 'self'" + (app ? " 'unsafe-eval'" : '') + (own.length ? ' ' + own.join(' ') : ''),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "media-src 'self' data: blob:",
    "connect-src 'self'" + (app ? ' data: blob: ' + IPC.concat(hosts()).join(' ') : ' https://tradingmiu.steify.com'),
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "form-action 'self'",
    "base-uri 'none'",
    "object-src 'none'",
  ].join('; ');
}
/* chamar por último: qualquer mudança num <script> depois disto muda o hash e o script deixa de rodar */
function apply(html, app = true){
  html = html.replace(META, '');
  const i = html.search(/<meta charset="utf-8"\s*\/?>/i); if (i < 0) throw new Error('csp: página sem <meta charset>');
  const j = html.indexOf('>', i) + 1; if (/<script\b/i.test(html.slice(0, j))) throw new Error('csp: script antes da política');
  return html.slice(0, j) + '\n<meta http-equiv="Content-Security-Policy" content="' + policy(html, app) + '">' + html.slice(j);
}
module.exports = {apply, policy, hosts};
