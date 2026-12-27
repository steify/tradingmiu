; Troca do app antigo (Electron, em %LOCALAPPDATA%\Programs\tradingmiu) por este: desinstala o antigo antes de copiar os
; arquivos. Os dados dele (%APPDATA%\TradingMiu) ficam; este app os importa na primeira abertura (src/legacy.rs).
!macro NSIS_HOOK_PREINSTALL
  StrCpy $R8 "$LOCALAPPDATA\Programs\tradingmiu"
  IfFileExists "$R8\Uninstall TradingMiu.exe" 0 tm_no_old
    DetailPrint "Removendo a versão anterior do TradingMiu…"
    ; fecha a versão antiga com calma (ela grava a sessão ao fechar)
    nsExec::Exec 'taskkill /IM TradingMiu.exe'
    Pop $R9
    Sleep 2500
    CopyFiles /SILENT "$R8\Uninstall TradingMiu.exe" "$TEMP\tm-old-uninstall.exe"
    ExecWait '"$TEMP\tm-old-uninstall.exe" /S /KEEP_APP_DATA _?=$R8' $R9
    Delete "$TEMP\tm-old-uninstall.exe"
    Delete "$R8\Uninstall TradingMiu.exe"
    RMDir "$R8"
  tm_no_old:
!macroend
