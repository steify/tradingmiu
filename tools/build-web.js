// Versao web (docker): web/index.html = desktop, web/m.html = layout de celular (mobile/). Escolhe pela largura da tela.
const fs = require('fs'), path = require('path');
const d = path.join(__dirname, '..'), out = path.join(d, 'web');
require('./build.js');
const desk = fs.readFileSync(path.join(d, 'index.html'), 'utf8');
const VP = '<meta name="viewport" content="width=device-width, initial-scale=1">';
const META = '<meta name="robots" content="noindex, nofollow, noarchive"><link rel="manifest" href="/manifest.webmanifest"><link rel="apple-touch-icon" href="/icon.png">';
const narrow = 'Math.min(screen.width,innerWidth)<820';
const pick = to => `<script>(function(){var n=${narrow};if(${to === 'm.html' ? 'n' : '!n'})location.replace("${to}"+location.search+location.hash);})();</script>`;
const css = fs.readFileSync(path.join(d, 'mobile/mobile.css'), 'utf8'), js = fs.readFileSync(path.join(d, 'mobile/mobile.js'), 'utf8');
// shim sem o trecho Android (sem TmAndroid ele nao faz nada) mantem perfil "Celular" e toque vertical
const shim = fs.readFileSync(path.join(d, 'mobile/shim.js'), 'utf8');
// desktop: so ajustes para telas medias (tablet deitado / janelas estreitas)
const deskCss = '@media (max-width:1100px){#toolbar,header{overflow-x:auto;overflow-y:hidden;scrollbar-width:none}}html,body{max-width:100vw}';
let w = desk.replace(VP, VP + META + pick('m.html'));
w = w.replace('</style>', deskCss + '</style>');
let m = desk.replace(VP, '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">' + META + '<meta name="apple-mobile-web-app-capable" content="yes"><meta name="theme-color" content="#000">' + pick('./'));
let i = m.indexOf('</style>'); m = m.slice(0, i) + css + '\n#app{padding-top:env(safe-area-inset-top);padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)}html,body{overflow:hidden;max-width:100vw}input,select,textarea{font-size:16px}' + m.slice(i);
i = m.lastIndexOf('<script>'); m = m.slice(0, i) + '<script>' + shim + '</script>\n' + m.slice(i);
i = m.lastIndexOf('</script>'); m = m.slice(0, i) + '\n' + js + '\n' + m.slice(i);
fs.mkdirSync(out, {recursive: true});
const csp = require('./csp').apply; w = csp(w); m = csp(m);
fs.writeFileSync(path.join(out, 'index.html'), w); fs.writeFileSync(path.join(out, 'm.html'), m);
const dlPage = csp(fs.readFileSync(path.join(d, 'downloads-page.html'), 'utf8'), false);
const dlDir = path.join(out, 'downloads');
fs.mkdirSync(dlDir, { recursive: true });
fs.writeFileSync(path.join(out, 'downloads.html'), dlPage);
fs.writeFileSync(path.join(dlDir, 'index.html'), dlPage);
// páginas legais públicas (/privacy, /terms, /delete-account): HTML estático servido fora do app
for (const f of ['privacy.html', 'terms.html', 'delete-account.html']) fs.writeFileSync(path.join(out, f), csp(fs.readFileSync(path.join(d, 'legal', f), 'utf8'), false));
// PWA: service worker (Web Push dos alertas na nuvem) e manifesto, servidos na raiz do site
for (const f of ['sw.js', 'manifest.webmanifest']) fs.copyFileSync(path.join(d, 'pwa', f), path.join(out, f));
console.log('web:', w.length, m.length);
