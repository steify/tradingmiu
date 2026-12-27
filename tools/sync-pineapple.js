/* O compilador Pine (Pineapple Compiler) agora vive em steify/pineapple — lá é a fonte. compiler/ aqui é uma cópia,
   para o app, o Docker da versão web e o CI do Android compilarem sem precisar de acesso ao repositório privado.
   Atualizar a cópia: node tools/sync-pineapple.js ../pineapple  (depois: npm run build e os testes de compilador).
   O servidor (tradingmiu-api) continua copiando daqui com scripts/sync-pineapple.js. */
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');
const from = path.resolve(process.argv[2] || path.join(__dirname, '../../pineapple')), to = path.join(__dirname, '../compiler');
if (!fs.existsSync(path.join(from, 'src/run.ts'))) { console.error('não achei o Pineapple em ' + from); process.exit(1); }
let rev = ''; try { rev = execFileSync('git', ['-C', from, 'rev-parse', '--short', 'HEAD']).toString().trim(); } catch { /* sem git */ }
fs.rmSync(path.join(to, 'src'), { recursive: true, force: true }); fs.cpSync(path.join(from, 'src'), path.join(to, 'src'), { recursive: true });
/* testes: os do Pineapple por cima; os daqui que usam os dados de lab/ (gabaritos do TradingView) ficam */
for (const f of fs.readdirSync(path.join(from, 'test'))) fs.copyFileSync(path.join(from, 'test', f), path.join(to, 'test', f));
for (const f of ['AST.md', 'tsconfig.json', '.eslintrc.cjs', '.prettierrc']) if (fs.existsSync(path.join(from, f))) fs.copyFileSync(path.join(from, f), path.join(to, f));
fs.writeFileSync(path.join(to, 'ORIGEM.md'), '# Cópia do Pineapple Compiler\n\nFonte: https://github.com/steify/pineapple' + (rev ? ' (commit ' + rev + ')' : '') +
  '\n\nNão edite aqui: mude no Pineapple e rode `node tools/sync-pineapple.js ../pineapple`.\n');
console.log('compiler/ atualizado a partir do Pineapple' + (rev ? ' ' + rev : ''));
