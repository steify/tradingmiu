#!/usr/bin/env node
// Guarda o hash de cada versão antiga dos scripts de pine/std (do histórico do git) em pine/std-prev.json.
// O app usa isso para atualizar sozinho um indicador padrão já colocado no gráfico quando o script muda
// (só se o código no gráfico for uma versão antiga sem edição). Rodar depois de mudar um script de pine/std.
const fs = require('fs'), path = require('path'), cp = require('child_process');
const d = path.join(__dirname, '..'), out = path.join(d, 'pine/std-prev.json');
const h = (s) => { let x = 0x811c9dc5; for (let i = 0; i < s.length; i++){ x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193) >>> 0; } return x.toString(16); };
const strip = (src, f) => { let n = f.replace(/\.pine$/, ''); const m = src.match(/^\/\/ TM-NAME: (.+)\n/); if (m){ n = m[1].trim(); src = src.slice(m[0].length); } const a = src.match(/^\/\/ TM-ALIAS: (.+)\n/); if (a) src = src.slice(a[0].length); return [n, src]; };
const prev = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : {};
const git = (args) => cp.execFileSync('git', args, { cwd: d, encoding: 'utf8', maxBuffer: 64 << 20 });
fs.readdirSync(path.join(d, 'pine/std')).filter(f => f.endsWith('.pine')).forEach(f => {
  const rel = 'pine/std/' + f, [n, cur] = strip(fs.readFileSync(path.join(d, rel), 'utf8'), f), set = new Set(prev[n] || []);
  let revs = []; try { revs = git(['log', '--format=%H', '--', rel]).split('\n').filter(Boolean); } catch (e) {}
  revs.forEach(r => { try { const [, s] = strip(git(['show', r + ':' + rel]), f); set.add(h(s)); } catch (e) {} });
  set.delete(h(cur)); if (set.size) prev[n] = [...set].sort(); else delete prev[n];
});
fs.writeFileSync(out, JSON.stringify(prev, null, 1) + '\n');
console.log('std-prev:', Object.keys(prev).length, 'scripts com versões antigas');
