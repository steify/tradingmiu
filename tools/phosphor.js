/* Copia o peso regular dos ícones de controle a partir de @phosphor-icons/core.
   O build lê vendor/phosphor, então a imagem Docker não precisa instalar o pacote. */
const fs = require('fs'), path = require('path');
const NAMES = 'credit-card qr-code lightbulb chat-circle flag caret-left robot heart google-play-logo arrow-clockwise check-circle x-circle cloud-arrow-up clock-counter-clockwise folder-open sidebar-simple caret-up tag shield-check paper-plane-tilt brackets-curly info calendar currency-circle-dollar sort-descending sort-ascending checks alarm copy list-bullets download-simple code arrows-in-line-vertical frame-corners users arrow-down broom caret-right clock cloud-check cloud-slash globe-simple telegram-logo github-logo linkedin-logo pix-logo currency-btc megaphone bug plugs-connected key wallet warning-octagon stop-circle trend-down trend-up target arrow-left arrow-square-out arrow-up arrows-down-up arrows-out bell bookmark-simple camera caret-double-right caret-down caret-up chart-line chart-line-up check circle-dashed cloud columns corners-in corners-out dots-six-vertical dots-three eye eye-slash function gear link link-break list lock-open lock-simple magnet magnifying-glass paint-bucket pause pencil-simple play plus sign-in sign-out sliders squares-four star text-t trash user warning x rocket-launch envelope-simple user-plus user-check chat-circle-dots keyboard house user-circle bell-simple chat-teardrop-text image cursor-click chart-bar text-align-left arrows-vertical paint-brush briefcase magnifying-glass-plus magnifying-glass-minus arrow-counter-clockwise plus-circle layout copy-simple tree-structure push-pin push-pin-slash rows devices upload-simple rewind skip-forward'.split(' ');
const root = path.join(__dirname, '..');
const srcDir = path.join(root, 'node_modules/@phosphor-icons/core/assets/regular');
const outDir = path.join(root, 'vendor/phosphor');

function inner(svg){
  const m = String(svg).match(/^<svg\b([^>]*)>([\s\S]*)<\/svg>\s*$/i);
  if (!m || !/viewBox="0 0 256 256"/.test(m[1]) || !/fill="currentColor"/.test(m[1])) throw new Error('svg Phosphor inesperado');
  return m[2];
}
function phMarkup(body, label){
  const aria = label ? ' role="img" aria-label="' + String(label).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])) + '"' : ' aria-hidden="true"';
  return '<svg class="ph" viewBox="0 0 256 256" fill="currentColor"' + aria + '>' + body + '</svg>';
}
function loadMap(dir){
  const map = {};
  NAMES.forEach(n => {
    const p = path.join(dir, n + '.svg');
    if (!fs.existsSync(p)) throw new Error('ícone ausente: ' + n);
    map[n] = inner(fs.readFileSync(p, 'utf8'));
  });
  return map;
}
function sync(){
  if (!fs.existsSync(srcDir)) throw new Error('rode pnpm install antes de atualizar vendor/phosphor');
  fs.mkdirSync(outDir, {recursive:true});
  NAMES.filter(n => n !== 'dots-three').forEach(n => fs.copyFileSync(path.join(srcDir, n + '.svg'), path.join(outDir, n + '.svg')));   // dots-three: versão própria, mais grossa
  const extra = fs.readdirSync(outDir).filter(f => !NAMES.includes(f.replace(/\.svg$/, '')));
  extra.forEach(f => fs.unlinkSync(path.join(outDir, f)));
  return NAMES.length;
}
if (require.main === module) console.log('phosphor', sync());
module.exports = { NAMES, inner, phMarkup, loadMap, sync, srcDir, outDir };
