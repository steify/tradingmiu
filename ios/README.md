# TradingMiu para iPhone e iPad

- Mesma página do Android: `www/index.html` (iPhone) e `www/desktop.html` (iPad, layout do computador), copiadas de
  `android/app/src/main/assets/www` no build.
- O projeto do Xcode é gerado pelo XcodeGen (`project.yml`) no GitHub Actions (job `ios`), que publica um `.ipa`
  **sem assinatura** na release. Para instalar: Sideloadly/AltStore (assinam com o Apple ID do usuário).
- Para TestFlight / App Store: conta Apple Developer da Steify (US$ 99/ano) + certificado e perfil de distribuição
  nos segredos do GitHub.
- Negociação (`TradingMiu/Trade.swift`): a chave da corretora fica no Keychain do aparelho e as chamadas assinadas saem direto do
  app para a corretora, como no Android (`Vault.java` e `Http.xfetch`).
- Testes: `TradingMiuTests` roda no simulador a cada push que mexe em `ios/` (workflow `ios`), sem chave real e sem ordens.
