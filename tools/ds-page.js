/* Página de exemplos do Design System: usa o código real das peças (v5/ds.ts e v5/ds.css), então nunca fica diferente do app.
   npm run ds:page → docs/design-system.html */
const fs = require('fs'), path = require('path'), ts = require('typescript');
const d = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(d, f), 'utf8');
const { loadMap } = require('./phosphor'), map = loadMap(path.join(d, 'vendor/phosphor'));
const js = ts.transpileModule(rd('v5/ds.ts'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext, moduleDetection: ts.ModuleDetectionKind.Legacy } }).outputText.replace(/^"use strict";\n/, '');
const demo = rd('tools/ds-demo.js'), src = js + demo, used = {};
for (const n of Object.keys(map)) if (src.includes('"' + n + '"')) used[n] = map[n];
const logo = (rd('v5/head.html').match(/<svg xmlns="[^"]*" viewBox="253\.5[\s\S]*?<\/svg>/) || [''])[0];
const out = rd('tools/ds-page.html').replace('/*DS*/', () => rd('v5/ds.css')).replace('<!--LOGO-->', () => logo)
  .replace('/*JS*/', () => rd('v5/icons.js').replace('/*@@PH@@*/{}', JSON.stringify(used)) + '\nconst t = (s) => s;\n' + js + demo);
fs.mkdirSync(path.join(d, 'docs'), { recursive: true });
fs.writeFileSync(path.join(d, 'docs/design-system.html'), out);
console.log('docs/design-system.html:', out.length, 'bytes');
