/* Gera a versão HTML de arquivo único (abre direto no navegador, sem instalar): index.html + bibliotecas embutidas.
   Uso: node tools/standalone.js [saida.html]   (rodar depois de node tools/build.js) */
const fs = require('fs'), path = require('path');
const R = path.join(__dirname, '..');
const out = process.argv[2] || path.join(R, 'dist', 'TradingMiu.html');
let h = fs.readFileSync(path.join(R, 'index.html'), 'utf8');
const js = f => fs.readFileSync(path.join(R, 'vendor', f), 'utf8').replace(/<\/script/gi, '<\\/script');
/* Lightweight Charts embutido no lugar do arquivo local (o CDN continua como reserva) */
h = h.replace(/<script src="vendor\/lightweight-charts\.standalone\.production\.js"[^>]*><\/script>/, () => '<script>' + js('lightweight-charts.standalone.production.js') + '</script>');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, h);
console.log(out, Math.round(h.length / 1024) + ' KB');
