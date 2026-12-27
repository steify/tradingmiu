/* Trava do Design System: conta botões, campos, listas e janelas feitos à mão em cada parte do app e compara com tools/ds-baseline.json.
   O número só pode cair. Ao trocar uma tela pelas peças de v5/ds.ts: node tools/ds-check.js --gravar (recusa se algum número subir). */
const fs = require('fs'), path = require('path');
const d = path.join(__dirname, '..'), base = path.join(__dirname, 'ds-baseline.json');
const RX = [/<(?:button|input|select|textarea)[\s>"']/g, /createElement\(\s*["'](?:button|input|select|textarea)["']/g, /\bhtml?\w*\(\s*["'](?:button|input|select|textarea)["']/g];
const files = [...fs.readdirSync(path.join(d, 'v5')).filter(f => /\.(ts|js|html)$/.test(f) && !/^(ds\.ts|i18n|data\.js|globals)/.test(f)).map(f => 'v5/' + f), 'mobile/mobile.js'].filter(f => fs.existsSync(path.join(d, f)));
/* comentários não contam */
const clean = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/^\s*\/\/.*$/gm, '');
const now = {};
for (const f of files){ const s = clean(fs.readFileSync(path.join(d, f), 'utf8')), n = RX.reduce((a, r) => a + (s.match(r) || []).length, 0); if (n) now[f] = n; }
const old = fs.existsSync(base) ? JSON.parse(fs.readFileSync(base, 'utf8')) : null, sum = o => Object.values(o).reduce((a, b) => a + b, 0);
const up = old ? Object.keys(now).filter(f => now[f] > (old[f] || 0)) : [];
if (up.length){
  console.error('Design System: peça feita à mão. Use ui.btn, ui.input, ui.select… (v5/ds.ts)\n' + up.map(f => '  ' + f + ': ' + (old[f] || 0) + ' → ' + now[f]).join('\n'));
  process.exit(1);
}
if (process.argv.includes('--gravar') || !old) fs.writeFileSync(base, JSON.stringify(now, null, 1) + '\n');
console.log('Design System: ' + sum(now) + ' peças feitas à mão' + (old ? ' (limite ' + sum(old) + ')' : '') + ' em ' + Object.keys(now).length + ' arquivos');
