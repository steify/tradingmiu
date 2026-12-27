# Assinatura das atualizações do Windows e do Linux

O app do Windows e o AppImage do Linux só instalam uma atualização assinada por uma das chaves de `desktop-rs/src-tauri/update-keys.txt`. A chave
privada não fica no servidor: quem invadir o servidor, ou a conta de administrador do site, troca o arquivo e o SHA-256, mas não consegue assinar.
Quem controla o repositório ou a conta do GitHub ainda consegue: proteja-a com verificação em duas etapas.

**Enquanto `update-keys.txt` não tiver nenhuma chave, nada disto está ligado**: o app confere só o SHA-256, como antes.

## Ligar (uma vez, PowerShell, na pasta do projeto)

**1. Criar a chave principal e a reserva**, fora do repositório:

```powershell
node tools/update-key.mjs new "$HOME\tradingmiu-update-1.pem"
```

```powershell
node tools/update-key.mjs new "$HOME\tradingmiu-update-2.pem"
```

Cada comando mostra uma chave **pública**. O arquivo `.pem` é a chave **privada**: não o mande para ninguém nem cole em conversas.

**2. Guardar os dois arquivos** em dois lugares seguros (gerenciador de senhas e uma cópia fora do computador). A reserva não vai
para o GitHub: ela serve para o dia em que a principal se perder ou vazar.

**3. Acrescentar as duas chaves públicas** em `desktop-rs/src-tauri/update-keys.txt`, uma por linha, e fazer o commit.
Use um editor (VS Code ou Bloco de Notas, em UTF-8), não `>>` no PowerShell, que grava em outro formato.

**4. Cadastrar a principal no GitHub**: Settings › Secrets and variables › Actions › New repository secret, nome `TM_UPDATE_KEY`,
valor = todo o conteúdo de `tradingmiu-update-1.pem`, com as linhas BEGIN e END.

Daí em diante o workflow assina sozinho. Com chave em `update-keys.txt` e sem o secret, a publicação para com erro.

## O que esperar

- **A primeira versão com chave** ainda chega pelos apps antigos, que conferem só o SHA-256. A proteção vale da seguinte em diante.
- **A assinatura vai na última linha das notas da versão** (`tm-assinatura: …`), porque a API não tem um campo para ela. O app
  novo e a página de downloads escondem essa linha; os apps antigos a mostram. No painel, editar as notas não a apaga.
- **Publicar o .exe ou o .AppImage pelo painel**, sem o workflow, não assina. Nesse caso, gere a linha com o comando abaixo e cole no fim das notas:

```powershell
$env:TM_UPDATE_KEY = Get-Content -Raw "$HOME\tradingmiu-update-1.pem"; node tools/update-key.mjs sign "TradingMiu-Setup-0.61.0.exe" 0.61.0; Remove-Item Env:TM_UPDATE_KEY
```

## Se a chave principal se perder ou vazar

1. Trocar o secret `TM_UPDATE_KEY` pela reserva: os apps já instalados a aceitam.
2. Publicar uma versão com a principal fora de `update-keys.txt` e uma reserva nova no lugar.

Se as duas se perderem, os apps instalados não aceitam mais atualização: cada pessoa teria de baixar o instalador pelo site.

O macOS e o pacote .deb só avisam e abrem a página; o Android tem a própria assinatura.
