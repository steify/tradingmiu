/* Assinatura das atualizações do Windows e do Linux (docs/ASSINATURA-ATUALIZACOES.md).
   node tools/update-key.mjs new <arquivo.pem>                    cria a chave privada (fora do repositório) e mostra a pública
   node tools/update-key.mjs sign <arquivo> <versão>  (.exe = Windows, .AppImage = Linux)  mostra a linha da assinatura; a chave privada vem de TM_UPDATE_KEY */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), KEYS = path.join(ROOT, 'desktop-rs/src-tauri/update-keys.txt');
const pub = k => crypto.createPublicKey(k).export({ type: 'spki', format: 'der' }).subarray(-32).toString('base64');
const fail = m => { console.error(m); process.exit(1); };
/* uma linha errada quebraria a atualização de todo mundo que instalasse a versão: para antes de publicar */
const known = () => { const b = fs.readFileSync(KEYS); if (b[0] === 0xef || b[0] === 0xff || b.includes(0)) fail('update-keys.txt precisa ser UTF-8 sem BOM.');
  const L = b.toString('utf8').split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
  for (const l of L) if (!/^[A-Za-z0-9+/]{43}=$/.test(l) || Buffer.from(l, 'base64').toString('base64') !== l) fail('update-keys.txt: linha que não é uma chave pública: ' + l.slice(0, 60)); return L; };
const [cmd, file, ver] = process.argv.slice(2);
if (cmd === 'new' && file){
  const to = path.resolve(file), rel = path.relative(ROOT, to);
  if (!rel.startsWith('..') && !path.isAbsolute(rel)) fail('Escolha uma pasta fora do repositório: a chave privada nunca pode ir para o git.');
  const k = crypto.generateKeyPairSync('ed25519').privateKey;
  try { fs.writeFileSync(to, k.export({ type: 'pkcs8', format: 'pem' }), { flag: 'wx', mode: 0o600 }); } catch (e) { fail(e.code === 'EEXIST' ? 'O arquivo já existe; nada foi trocado.' : e.message); }
  console.log('Chave privada gravada em ' + to + '\nChave pública (acrescente em desktop-rs/src-tauri/update-keys.txt):\n' + pub(k));
} else if (cmd === 'sign' && file && ver){
  const keys = known(), pem = process.env.TM_UPDATE_KEY;
  if (!pem){ if (keys.length) fail('Falta o secret TM_UPDATE_KEY: sem assinatura, o app recusaria esta atualização.'); console.error('aviso: sem chave de atualização; o instalador vai só com o SHA-256'); process.exit(0); }
  let k; try { k = crypto.createPrivateKey(pem); } catch { fail('TM_UPDATE_KEY não é uma chave privada válida.'); }
  if (k.asymmetricKeyType !== 'ed25519') fail('TM_UPDATE_KEY precisa ser Ed25519.');
  if (!keys.includes(pub(k))) fail('A chave de TM_UPDATE_KEY não está em update-keys.txt: o app recusaria esta atualização.');
  const plat = /\.exe$/i.test(file) ? 'windows' : /\.AppImage$/i.test(file) ? 'linux' : fail('Só .exe (Windows) e .AppImage (Linux) são assinados.');
  const sha = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  console.log('tm-assinatura: ' + crypto.sign(null, Buffer.from(['tradingmiu-update', plat, ver, sha].join('\n')), k).toString('base64'));
} else fail('uso: node tools/update-key.mjs new <arquivo.pem> | sign <arquivo .exe ou .AppImage> <versão>');
