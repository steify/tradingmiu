/* Compara duas versões compiladas do Pineapple rodando todos os indicadores prontos (pine/std) sobre as mesmas velas fictícias.
   Escreve em Markdown o que mudou, para quem aprova a atualização saber o efeito dela.
   Uso: node tools/check-pineapple.js <pasta da versão atual> <pasta da versão nova>   (as pastas que têm o run.js)
   Saída: 0 = nenhum indicador deixou de funcionar; 2 = algum deixou; 1 = a comparação não rodou. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const [oldDir, newDir] = process.argv.slice(2);
if (!oldDir || !newDir) { console.error('uso: node tools/check-pineapple.js <atual> <nova>'); process.exit(1); }
const pine = path.join(__dirname, '../pine');
const NOW = Date.UTC(2026, 0, 5), SYM = 'BINANCE:BTCUSDT', TF = '60', N = 600;
Date.now = () => NOW;   // timenow igual nas duas versões

/* velas sempre iguais (gerador com semente fixa), terminando em NOW */
const cache = new Map();
function bars(sym, ms) {
  const k = sym + '|' + ms; if (cache.has(k)) return cache.get(k);
  let s = crypto.createHash('sha256').update(k).digest().readUInt32LE(0), p = 100;
  const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const r2 = (x) => Math.round(x * 100) / 100, out = [], start = Math.floor(NOW / ms) * ms - N * ms;
  for (let i = 0; i < N; i++) {
    const o = p, c = Math.max(1, o * (1 + (rnd() - 0.5) * 0.03 + Math.sin(i / 25) * 0.004));
    out.push({ t: start + i * ms, o: r2(o), h: r2(Math.max(o, c) * (1 + rnd() * 0.008)), l: r2(Math.min(o, c) * (1 - rnd() * 0.008)), c: r2(c), v: Math.round(100 + rnd() * 900) }); p = c;
  }
  cache.set(k, out); return out;
}
const libs = new Map(fs.readdirSync(path.join(pine, 'lib')).filter((f) => f.endsWith('.pine')).map((f) => [f.slice(0, -5).replace('-', '/').toLowerCase(), fs.readFileSync(path.join(pine, 'lib', f), 'utf8')]));
const libResolver = (p) => libs.get(String(p).split('/').slice(0, 2).join('/').toLowerCase()) || null;
const symInfo = (tk) => { const t = String(tk || SYM), ticker = t.split(':').pop(), root = ticker.replace(/USDT(\.P)?$/, ''); return { mintick: 0.01, ticker, tickerid: t, prefix: t.includes(':') ? t.split(':')[0] : '', description: root, currency: 'USDT', basecurrency: root, type: 'crypto', root }; };

function runAll(dir) {
  const { compile, Run, TFMS } = require(path.resolve(dir, 'run.js')), out = new Map();
  for (const f of fs.readdirSync(path.join(pine, 'std')).filter((x) => x.endsWith('.pine')).sort()) {
    let r;
    try {
      const feeds = (tk, tf) => { const ms = TFMS(String(tf || TF)); return { bars: bars(tk || SYM, ms), ms }; };
      const run = new Run(compile(fs.readFileSync(path.join(pine, 'std', f), 'utf8'), { libResolver }), { feeds, symInfo, sym: SYM, tf: TF, inputs: {}, chart: true, maxSecs: 64 });
      run.runHistory();
      /* NaN, Infinity e Map não existem em JSON: marcados para uma troca entre eles não passar despercebida */
      const json = JSON.stringify(run.chartResult(), (_, v) => (typeof v === 'number' && !Number.isFinite(v) ? '#' + v : v instanceof Map ? ['#Map', ...v] : v instanceof Set ? ['#Set', ...v] : v));
      r = { ok: true, v: crypto.createHash('sha256').update(json).digest('hex') };
    } catch (e) { r = { ok: false, v: String((e && e.message) || e).split('\n')[0].slice(0, 200) }; }
    out.set(f.slice(0, -5), r);
  }
  return out;
}
const a = runAll(oldDir), b = runAll(newDir), broke = [], fixed = [], changed = [];
for (const [n, y] of b) { const x = a.get(n); if (x.ok && !y.ok) broke.push(`${n}: ${y.v}`); else if (!x.ok && y.ok) fixed.push(n); else if (x.ok && x.v !== y.v) changed.push(n); }
const okA = [...a.values()].filter((x) => x.ok).length;
if (!okA) { console.error('nenhum indicador rodou na versão atual: ' + [...a.values()][0].v); process.exit(1); }
const list = (t, l) => (l.length ? `\n**${t} (${l.length}):**\n\n${l.map((x) => '- `' + x.replace(/`/g, "'") + '`').join('\n')}\n` : '');
console.log(`Os ${b.size} indicadores prontos do app rodaram na versão atual e na nova, sobre as mesmas velas fictícias.\n` +
  list('⚠️ Deixaram de funcionar', broke) + list('Voltaram a funcionar', fixed) + list('Resultado diferente', changed) +
  (broke.length + fixed.length + changed.length ? '' : '\nNenhum resultado mudou.\n') + (okA < a.size ? `\n${a.size - okA} já não rodavam nesta comparação antes da mudança.\n` : ''));
process.exit(broke.length ? 2 : 0);
