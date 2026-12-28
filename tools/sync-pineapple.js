/* O compilador Pine (Pineapple Compiler) vive em steify/Pineapple: lá é a fonte. compiler/ aqui é uma cópia, para o app,
   o Docker da versão web e o CI compilarem sem baixar nada de fora.
   A Action pineapple.yml roda este script e abre o pull request sozinha. À mão: node tools/sync-pineapple.js ../pineapple
   (depois: npm run build). */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const from = path.resolve(process.argv[2] || path.join(__dirname, '../../pineapple')), to = path.join(__dirname, '../compiler');
if (!fs.existsSync(path.join(from, 'src/run.ts'))) { console.error('não achei o Pineapple em ' + from); process.exit(1); }
let rev = ''; try { rev = execFileSync('git', ['-C', from, 'rev-parse', '--short=7', 'HEAD']).toString().trim(); } catch { /* sem git */ }
fs.rmSync(path.join(to, 'src'), { recursive: true, force: true }); fs.cpSync(path.join(from, 'src'), path.join(to, 'src'), { recursive: true });
for (const f of ['AST.md', 'build.js', 'tsconfig.json', '.prettierrc']) fs.copyFileSync(path.join(from, f), path.join(to, f));
fs.writeFileSync(path.join(to, 'ORIGEM.md'), '# Cópia do Pineapple Compiler\n\nFonte: https://github.com/steify/Pineapple' + (rev ? ' (commit ' + rev + ')' : '') +
  '\n\nNão edite aqui: mude no Pineapple. A Action `pineapple.yml` traz a mudança em um pull request.\n');
console.log('compiler/ atualizado a partir do Pineapple' + (rev ? ' ' + rev : ''));
