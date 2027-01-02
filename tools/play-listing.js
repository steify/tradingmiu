// Página do app no Google Play: nome, descrição breve e descrição completa de cada idioma, tirados de loja/play/<idioma>/.
// uso: node tools/play-listing.js            confere os textos, sem falar com o Google
//      node tools/play-listing.js --testar   o Google valida os textos num rascunho, que é apagado; a loja não muda
//      node tools/play-listing.js --enviar   publica (o Google pode analisar antes de mostrar)
// --testar e --enviar leem a conta de serviço de PLAY_SERVICE_ACCOUNT_JSON e guardam os textos atuais em play-antes.json.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const DIR = path.join(__dirname, '..', 'loja', 'play'), TITLE = 'TradingMiu', PKG = 'com.miu.tradingmiu';
const LIMITS = { title: 30, shortDescription: 80, fullDescription: 4000 };   // limites do Google Play
const mode = process.argv[2] || '';
if (!['', '--testar', '--enviar'].includes(mode)) { console.error('opção desconhecida: ' + mode); process.exit(1); }

const read = (loc, f) => fs.readFileSync(path.join(DIR, loc, f), 'utf8').trim();
const listings = fs.readdirSync(DIR, { withFileTypes: true }).filter(x => x.isDirectory()).map(x => x.name).sort().map(language => (
  { language, title: TITLE, shortDescription: read(language, 'descricao-breve.txt'), fullDescription: read(language, 'descricao-completa.txt') }));
let bad = 0;
for (const l of listings) for (const k in LIMITS) {
  const n = l[k].length;
  if (!n || n > LIMITS[k]) { console.error(`${l.language}: ${k} com ${n} caracteres (máximo ${LIMITS[k]})`); bad++; }
}
if (bad) process.exit(1);
console.log(`${listings.length} idiomas dentro dos limites: ${listings.map(l => l.language).join(', ')}`);
if (mode) send().catch(e => { console.error(e.message); process.exit(1); });

async function token(sa) {
  const enc = o => Buffer.from(JSON.stringify(o)).toString('base64url'), now = Math.floor(Date.now() / 1000), aud = 'https://oauth2.googleapis.com/token';
  const body = enc({ alg: 'RS256', typ: 'JWT' }) + '.' + enc({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud, iat: now, exp: now + 3600 });
  const assertion = body + '.' + crypto.createSign('RSA-SHA256').update(body).sign(sa.private_key, 'base64url');
  const r = await fetch(aud, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }) });
  if (!r.ok) throw new Error('O Google não aceitou a conta de serviço: HTTP ' + r.status);
  return (await r.json()).access_token;
}

async function send() {
  if (!process.env.PLAY_SERVICE_ACCOUNT_JSON) throw new Error('falta PLAY_SERVICE_ACCOUNT_JSON');
  const auth = await token(JSON.parse(process.env.PLAY_SERVICE_ACCOUNT_JSON));
  const base = (process.env.PLAY_API || 'https://androidpublisher.googleapis.com') + `/androidpublisher/v3/applications/${PKG}/edits`;
  const api = async (method, url, data) => {
    const r = await fetch(base + url, { method, headers: { authorization: 'Bearer ' + auth, 'content-type': 'application/json' }, body: data && JSON.stringify(data) });
    const t = await r.text(); if (!r.ok) throw new Error(`${method} ${url.replace(/^\/[^/:]+/, '/…')}: HTTP ${r.status} ${t.slice(0, 600)}`);
    return t ? JSON.parse(t) : {};
  };
  const { id } = await api('POST', '', {}); let done = false;
  try {
    const before = (await api('GET', `/${id}/listings`)).listings || [];
    fs.writeFileSync('play-antes.json', JSON.stringify(before, null, 2));
    console.log('na loja hoje: ' + (before.map(l => l.language).join(', ') || 'nenhum idioma'));
    for (const l of listings) {
      const old = before.find(x => x.language === l.language);   // o vídeo da página, se houver, continua
      await api('PUT', `/${id}/listings/${l.language}`, old && old.video ? { ...l, video: old.video } : l);
      console.log((old ? 'atualizado: ' : 'novo: ') + l.language);
    }
    await api('POST', `/${id}:validate`);
    if (mode === '--enviar') {
      // se já houver algo em análise (uma versão nova, por exemplo), para com erro em vez de cancelar a análise
      await api('POST', `/${id}:commit?changesInReviewBehavior=ERROR_IF_IN_REVIEW`); done = true; console.log('enviado ao Google Play'); }
    else console.log('o Google aceitou os textos; nada foi publicado');
  } finally { if (!done) await api('DELETE', `/${id}`).catch(e => console.error('rascunho não apagado: ' + e.message)); }
}
