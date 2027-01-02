# Desenvolvimento

Este guia mostra como o código está organizado e como montar e publicar o app. O que mudou em cada versão está no [CHANGELOG.md](../CHANGELOG.md).

## Estrutura
- `v5/`: partes do app (HTML/CSS/TypeScript). `tools/build.js` junta tudo no `index.html`.
- `compiler/`: compilador Pine (Pineapple). É uma cópia do repositório `steify/Pineapple`, a fonte única: corrija lá, e a Action **pineapple.yml** abre um pull request aqui e outro na API (confere de hora em hora; o botão "Run workflow" adianta).
- `pine/std/`: indicadores prontos em Pine. A primeira linha pode ter `// TM-ALIAS: a|b|c`.
- `tools/pine-ref.js`: lista de funções, parâmetros e constantes das sugestões do editor Pine, tirada do compilador no build.
- `assets/fonts/editor-pine.woff2`: fonte do editor Pine, gerada por `tools/fonte-editor.py`.
- `android/`: app Android (WebView, push). O Android Auto fica só na variante `direct` (APK); a variante `play` (Google Play) sai sem ele. `tools/build-mobile.js` gera os arquivos dele.
- `ios/`: app iPhone/iPad (XcodeGen + WKWebView).
- `desktop-rs/`: app de computador (Windows, macOS e Linux) em Rust com Tauri 2. Ver [desktop-rs/README.md](../desktop-rs/README.md).

## Comandos
- `npm run build`: monta o `index.html`.
- A página só roda os próprios scripts (CSP com hash, em `tools/csp.js`): não edite o `index.html` à mão.
- Assinatura das atualizações: [ASSINATURA-ATUALIZACOES.md](ASSINATURA-ATUALIZACOES.md).
- `node tools/build-mobile.js`: gera os arquivos do Android e do iOS.
- `npx tsc -p tsconfig.app.json`: confere os tipos.
- `npm i -g @tauri-apps/cli@^2` e `npm run desktop`: monta o app de computador (precisa do Rust estável; no Linux, também de `libwebkit2gtk-4.1-dev`, `librsvg2-dev`, `libdbus-1-dev`, `libxdo-dev` e `patchelf`).

## Versão de teste
Rode a Action **android.yml** no ramo da versão com `teste` = `a` (depois `b`, `c`...) e `publicar` desmarcado. O app mostra `1.0.5a`, e quem está com ela recebe o aviso de atualização quando a `1.0.5` final sair. A letra não fica no repositório e não muda o `package.json`.

## Publicar uma versão
1. Mude `"version"` no `package.json` e registre a versão no `CHANGELOG.md`.
2. Monte com `node tools/build.js && node tools/build-mobile.js`, faça o commit e envie para `main`.
3. Rode a Action **android.yml**. Ela gera o APK, o instalador do Windows, o `.dmg` do macOS, o AppImage e o `.deb` do Linux e, se pedido, o `.ipa`, e publica a release `vX.Y.Z`.
4. Os apps instalados encontram a versão nova sozinhos. O Android também recebe um push.

## Página na Play Store
Os textos ficam em `loja/play/<idioma>/`. `node tools/play-listing.js` confere os tamanhos. A Action **play-textos.yml** valida tudo com o Google sem mudar a loja; com `enviar` marcado, publica todos os idiomas de uma vez.

Os segredos (assinatura do Android, Firebase, chaves de deploy) ficam só nos segredos do GitHub Actions e no servidor, nunca no repositório.
