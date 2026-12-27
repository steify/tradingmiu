#!/usr/bin/env bash
# Envia instaladores para POST /api/admin/downloads/:platform (apk, exe, zip…).
# Uso: TRADINGMIU_ADMIN_EMAIL=… TRADINGMIU_ADMIN_PASSWORD=… [TRADINGMIU_API_URL=…] [TM_VERSION=…] ./tools/publish-server-downloads.sh [pasta]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DIR="${1:-$ROOT}"
V="${TM_VERSION:-$(node -p "require('$ROOT/package.json').version")}"
API_URL="${TRADINGMIU_API_URL:-https://tradingmiu.steify.com/api}"
API_URL="${API_URL%/}"
EMAIL="${TRADINGMIU_ADMIN_EMAIL:?defina TRADINGMIU_ADMIN_EMAIL}"
PASS="${TRADINGMIU_ADMIN_PASSWORD:?defina TRADINGMIU_ADMIN_PASSWORD}"
NOTES="${TRADINGMIU_RELEASE_NOTES:-Versão $V}"
# As notas vão por arquivo (caminho relativo), nunca como argumento: o curl.exe do Windows converte os argumentos para a
# página de código do sistema e os acentos chegavam ao servidor como "�" (até a 0.57.2).
NOTES_FILE=".tm-notes-$$.txt"
printf '%s' "$NOTES" > "$NOTES_FILE"
trap 'rm -f "$NOTES_FILE"' EXIT

# aspas simples no node e corpo numa variável: o bash 3.2 do macOS se perde com aspas aninhadas em "$( … )"
login() {
  local body
  body=$(E="$EMAIL" P="$PASS" node -e 'console.log(JSON.stringify({email:process.env.E,password:process.env.P}))')
  curl -sfS "$API_URL/auth/login" -H 'Content-Type: application/json' -d "$body"
}

TOK=$(login | node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>{const j=JSON.parse(d);if(!j.accessToken)process.exit(2);console.log(j.accessToken)})') \
  || { echo "login na API falhou ($API_URL)" >&2; exit 1; }

# Arquivos acima de CHUNK_MB (4 MB; o proxy aceita ~6 MB e recusa 20 MB) vão em partes: o proxy na frente da API recusa corpos grandes (413).
CHUNK_MB="${TRADINGMIU_CHUNK_MB:-4}"
upload() {
  local platform=$1 file=$2
  [ -f "$file" ] || return 1
  local name size
  name="$(basename "$file")"; size=$(wc -c < "$file" | tr -d ' ')
  echo "→ $platform: $name ($size bytes)"
  # Windows e Linux (AppImage): a assinatura vai na última linha das notas; o app recusa a atualização sem ela (docs/ASSINATURA-ATUALIZACOES.md)
  printf '%s' "$NOTES" > "$NOTES_FILE"
  if [ "$platform" = windows ] || [ "$platform" = linux ]; then
    local sig; sig=$(node "$ROOT/tools/update-key.mjs" sign "$file" "$V") || exit 1
    [ -z "$sig" ] || printf '\n\n%s' "$sig" >> "$NOTES_FILE"
  fi
  if [ "$size" -le $((CHUNK_MB * 1024 * 1024)) ]; then
    curl -sfS "$API_URL/admin/downloads/$platform" \
      -H "Authorization: Bearer $TOK" \
      --form-string "version=$V" \
      -F "notes=<$NOTES_FILE" \
      -F "file=@$file;filename=$name" >/dev/null || { echo "  falhou o envio de $name" >&2; exit 1; }
  else
    local tmp id total i
    id="up$(date +%s)$RANDOM$RANDOM"; tmp="$(dirname "$file")/.chunks-$id"; mkdir -p "$tmp"  # caminho relativo: o curl.exe do Windows não entende /tmp do Git Bash
    split -b "${CHUNK_MB}m" -a 3 "$file" "$tmp/p"
    total=$(ls "$tmp" | wc -l | tr -d ' '); i=0
    for part in $(ls "$tmp" | sort); do
      curl -sfS --retry 3 "$API_URL/admin/downloads/$platform/chunk" \
        -H "Authorization: Bearer $TOK" \
        --form-string "version=$V" \
        -F "notes=<$NOTES_FILE" \
        --form-string "uploadId=$id" \
        --form-string "index=$i" \
        --form-string "total=$total" \
        --form-string "fileName=$name" \
        -F "file=@$tmp/$part;filename=part$i" >/dev/null || { echo "  falhou a parte $((i + 1))/$total de $name" >&2; rm -rf "$tmp"; exit 1; }
      echo "  parte $((i + 1))/$total"
      i=$((i + 1))
    done
    rm -rf "$tmp"
  fi
  echo "  ok"
}

# o servidor guardou a linha inteira? (notas cortadas ou alteradas fariam o app recusar a atualização)
check_signature() {
  local sig; sig=$(grep '^tm-assinatura: ' "$NOTES_FILE" || true)
  [ -n "$sig" ] || return 0
  curl -sfS "$API_URL/app/downloads/$1" | SIG="$sig" node -e 'let d="";process.stdin.on("data",c=>d+=c);process.stdin.on("end",()=>process.exit(String(JSON.parse(d).notes||"").split(/\r?\n/).includes(process.env.SIG)?0:1))' \
    || { echo "o servidor não devolveu a assinatura nas notas: os apps vão recusar esta atualização. Confira as notas no painel." >&2; exit 1; }
  echo "  assinatura conferida no servidor"
}

shopt -s nullglob
for f in "$DIR"/TradingMiu-"$V"-android.apk "$DIR"/*-"$V"-android.apk "$DIR"/*android*.apk; do
  upload android "$f" || continue
  break
done
# só o instalador desta versão: um .exe antigo assinado como novo faria o app se atualizar sem parar
for f in "$DIR"/dist/TradingMiu-Setup-"$V".exe "$DIR"/TradingMiu-Setup-"$V".exe; do
  upload windows "$f" || continue
  check_signature windows
  break
done
for f in "$DIR"/dist/TradingMiu-"$V"-mac.dmg "$DIR"/TradingMiu-"$V"-mac.dmg "$DIR"/*-"$V"-mac.dmg "$DIR"/*mac*.dmg; do
  upload macos "$f" || continue
  break
done
for f in "$DIR"/dist/TradingMiu-"$V"-mac.zip "$DIR"/TradingMiu-"$V"-mac.zip "$DIR"/*-"$V"-mac.zip; do
  [ -f "${f%.zip}.dmg" ] 2>/dev/null && continue
  upload macos "$f" || continue
  break
done
for f in "$DIR"/dist/TradingMiu-"$V"-linux.AppImage "$DIR"/TradingMiu-"$V"-linux.AppImage; do
  upload linux "$f" || continue
  check_signature linux
  break
done
for f in "$DIR"/dist/TradingMiu-"$V"-linux.deb "$DIR"/TradingMiu-"$V"-linux.deb; do
  upload linux_deb "$f" || continue
  break
done

echo "publicado no servidor: v$V"