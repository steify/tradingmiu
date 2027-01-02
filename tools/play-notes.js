// Novidades da versão para o Google Play, tiradas do CHANGELOG.md: cada idioma sai só com o próprio texto.
// uso: node tools/play-notes.js <pasta de saída> [versão]
const fs = require('fs'), path = require('path'), d = path.join(__dirname, '..');
const out = process.argv[2], v = process.argv[3] || require(path.join(d, 'package.json')).version;
if (!out) { console.error('uso: node tools/play-notes.js <pasta> [versão]'); process.exit(1); }
const lines = fs.readFileSync(path.join(d, 'CHANGELOG.md'), 'utf8').split(/\r?\n/);
const from = lines.findIndex(l => l === '## ' + v || l.startsWith('## ' + v + ' '));
const sec = [];
if (from >= 0) for (const l of lines.slice(from + 1)) { if (l.startsWith('## ')) break; sec.push(l); }
/** só os itens do idioma: do título "**Português**" ou "**English**" até o próximo título */
function notes(title, fallback) {
  const i = sec.findIndex(l => l.trim() === '**' + title + '**'); if (i < 0) return fallback;
  const own = []; for (const l of sec.slice(i + 1)) { if (/^\*\*[^*]+\*\*\s*$/.test(l)) break; own.push(l); }
  let s = own.join('\n').replace(/\*\*|`/g, '').replace(/\n[ \t]+/g, ' ').replace(/^- /gm, '• ').trim();
  if (s.length > 480) s = s.slice(0, 479).replace(/\s+\S*$/, '').replace(/\n•$/, '') + '…';   // o Google Play aceita até 500 caracteres
  return s || fallback;
}
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'whatsnew-pt-BR'), notes('Português', 'Versão ' + v));
fs.writeFileSync(path.join(out, 'whatsnew-en-US'), notes('English', 'Version ' + v));
