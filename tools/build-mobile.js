// Monta a versão para celular (Android) em android/app/src/main/assets/www
const fs = require('fs'), path = require('path');
const d = path.join(__dirname, '..'), out = path.join(d, 'android/app/src/main/assets/www');
require('./build.js');
let html = fs.readFileSync(path.join(d, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(d, 'mobile/mobile.css'), 'utf8'), shim = fs.readFileSync(path.join(d, 'mobile/shim.js'), 'utf8'), js = fs.readFileSync(path.join(d, 'mobile/mobile.js'), 'utf8');
html = html.replace('<meta name="viewport" content="width=device-width, initial-scale=1">', '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover">');
const iStyle = html.indexOf('</style>'); html = html.slice(0, iStyle) + css + html.slice(iStyle);
const iScript = html.lastIndexOf('<script>'); html = html.slice(0, iScript) + '<script>' + shim + '</script>\n' + html.slice(iScript);
const iEnd = html.lastIndexOf('</script>'); html = html.slice(0, iEnd) + '\n' + js + '\n' + html.slice(iEnd);
fs.mkdirSync(path.join(out, 'vendor'), {recursive:true});
fs.copyFileSync(path.join(d, 'vendor/ccxt-tm.js'), path.join(out, 'vendor/ccxt-tm.js')); fs.copyFileSync(path.join(d, 'vendor/ccxt-hosts.json'), path.join(out, 'vendor/ccxt-hosts.json'));   /* 0.45.0: CCXT do painel de trade (carregado só ao abrir o painel) */
/* sons dos alertas como arquivos: o Android toca pelo volume de mídia (SoundPlayer), inclusive no push com o app fechado */
{ const sd = path.join(d, 'assets/sounds'), so = path.join(out, 'sounds'); fs.mkdirSync(so, {recursive:true});
  fs.readdirSync(sd).filter(f => f.endsWith('.mp3')).forEach(f => fs.copyFileSync(path.join(sd, f), path.join(so, f))); }
html = require('./csp').apply(html);
fs.writeFileSync(path.join(out, 'index.html'), html);
/* 0.53.7: versão de tela grande (Samsung DeX, tablets) — o layout do computador com a ponte do Android (sem mobile.css/mobile.js) */
{ let dh = fs.readFileSync(path.join(d, 'index.html'), 'utf8');
  const bridge = shim.split('/* o celular usa um layout próprio')[0].replace('window.TM_NO_PINE = true;', '');
  const iS = dh.lastIndexOf('<script>'); dh = dh.slice(0, iS) + '<script>window.TM_BIG = true;\n' + bridge + '</script>\n' + dh.slice(iS);
  fs.writeFileSync(path.join(out, 'desktop.html'), require('./csp').apply(dh)); }
/* no celular a escala de preço fica mais justa: margens internas da escala de 5 para 3 px (sem marcas de tique visíveis) */
{ let lib = fs.readFileSync(path.join(d, 'vendor/lightweight-charts.standalone.production.js'), 'utf8'); const k = 'S:1,C:5,P:NaN';
  if (lib.includes(k)) lib = lib.replace(k, 'S:1,C:3,P:NaN'); else if (!lib.includes('S:1,C:3,P:NaN')) console.warn('aviso: ajuste da escala não aplicado (biblioteca mudou)');
  /* largura da escala só pelos valores das marcas (todas): rótulos de séries/linhas e da mira não alargam a escala
     (o rótulo do último preço é desenhado pelo app ocupando a largura toda) */
  const w1 = 's.length>0&&(t=Math.max(this.vm.Vi(n,s[0].ro),this.vm.Vi(n,s[s.length-1].ro)));const e=this.Lm();for(let i=e.length;i--;){const s=this.vm.Vi(n,e[i].ri());s>t&&(t=s)}',
        w2 = 'null!==this.fm&&(2!==(h=this.yn.crosshair).mode';
  if (lib.includes(w1) && lib.includes(w2)) lib = lib.replace(w1, 's.forEach((i=>{const e=this.vm.Vi(n,i.ro);e>t&&(t=e)}));').replace(w2, '!1&&' + w2);
  else if (!lib.includes('!1&&' + w2)) console.warn('aviso: ajuste da largura da escala não aplicado (biblioteca mudou)');
  try { new Function(lib); } catch(e) { throw new Error('biblioteca do gráfico com erro de sintaxe depois do ajuste: ' + e.message); }   // nunca publicar uma biblioteca quebrada (o app abriria sem gráficos)
  fs.writeFileSync(path.join(out, 'vendor/lightweight-charts.standalone.production.js'), lib); }
console.log('celular:', path.relative(d, out), html.length, 'bytes');
