# TradingMiu desktop (Rust, Tauri 2)

App de computador para Windows, macOS e Linux: núcleo em Rust e o navegador do próprio sistema (WebView2 no Windows, WebKit no macOS, WebKitGTK no Linux). A página (`index.html`) é a mesma do Android e do site.

*Desktop app for Windows, macOS and Linux: a Rust core plus the system web view. The page (`index.html`) is the same one used on Android and on the web.*

| Arquivo / File | O que faz / What it does |
|---|---|
| `src-tauri/src/lib.rs` | Janelas, abas, sessão, instância única / Windows, tabs, session, single instance |
| `src-tauri/src/net.rs` | Rede com lista de servidores permitidos / Networking with an allow-list of hosts |
| `src-tauri/src/vault.rs` | Cofre das chaves das corretoras (DPAPI no Windows, Chaves no macOS, Secret Service no Linux) / Exchange key vault (DPAPI, Keychain, Secret Service) |
| `src-tauri/src/mcp.rs` | Servidor MCP local em 127.0.0.1, com token / Local MCP server on 127.0.0.1, token protected |
| `src-tauri/src/oauth.rs` | Login social pelo navegador / Social sign-in through the browser |
| `src-tauri/src/update.rs` | Atualização: HTTPS, confere o SHA-256 e só instala quando a pessoa pede / Updates: HTTPS, SHA-256 check, installed only on request |
| `src-tauri/src/legacy.rs` | Importa os dados das versões anteriores à 1.0 / Imports data from versions before 1.0 |
| `src-tauri/shim.js` | `window.mgApi`, botões da janela, links e notificações / `window.mgApi`, window buttons, links and notifications |

## Montar / Build
Rust estável e Node.js 22 ou mais novo / Stable Rust and Node.js 22 or newer:

```
npm ci
npm run build
npm i -g @tauri-apps/cli@^2
npm run desktop
```

O instalador sai em / The installer is written to `src-tauri/target/release/bundle`. Os pacotes ainda não têm assinatura de código / The packages are not code-signed yet.

## Linux
Pacotes de 64 bits, compilados no Ubuntu 24.04: `.AppImage`, que troca o próprio arquivo ao atualizar, e `.deb`, que avisa e abre a página de downloads. Para montar, instale antes:

*64-bit packages, built on Ubuntu 24.04: `.AppImage`, which replaces its own file when updating, and `.deb`, which notifies and opens the downloads page. To build, first install:*

```
sudo apt-get install libwebkit2gtk-4.1-dev librsvg2-dev libdbus-1-dev libxdo-dev patchelf xdg-utils gstreamer1.0-plugins-base gstreamer1.0-plugins-good
```

As chaves das corretoras precisam de um chaveiro (GNOME Keyring ou KWallet); sem ele, o app não guarda chaves. / *Exchange keys need a keyring (GNOME Keyring or KWallet); without one, the app does not store keys.*
