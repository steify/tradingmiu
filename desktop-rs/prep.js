/* Copia para desktop-rs/dist só o que a página precisa (o mesmo que o Electron empacota):
   index.html, vendor/ e os ícones. O index.html é gerado na raiz por tools/build.js. */
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..'), OUT = path.join(__dirname, 'dist');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'build'), { recursive: true });
fs.copyFileSync(path.join(ROOT, 'index.html'), path.join(OUT, 'index.html'));
fs.writeFileSync(path.join(OUT, 'migra.html'), require('../tools/csp').apply(fs.readFileSync(path.join(__dirname, 'migra.html'), 'utf8')));
fs.cpSync(path.join(ROOT, 'vendor'), path.join(OUT, 'vendor'), { recursive: true });
for (const f of fs.readdirSync(path.join(ROOT, 'build'))) if (/^icon\./.test(f)) fs.copyFileSync(path.join(ROOT, 'build', f), path.join(OUT, 'build', f));
console.log('dist pronto');
