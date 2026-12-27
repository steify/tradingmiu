package com.miu.tradingmiu;

import android.content.pm.PackageInfo;
import android.webkit.WebView;

import org.json.JSONObject;

/**
 * Variante Google Play: sem atualização própria. A Play Store atualiza o app, então nada é consultado, baixado ou
 * instalado; o estado fica sempre "idle" e a interface web não mostra aviso nem botão de atualização.
 */
final class AppUpdate {
    static final boolean SUPPORTS_SELF_UPDATE = false;
    private final String state;

    AppUpdate(MainActivity act, WebView web) {
        JSONObject j = new JSONObject();
        try {
            PackageInfo pi = act.getPackageManager().getPackageInfo(act.getPackageName(), 0);
            j.put("version", pi.versionName);
        } catch (Exception ignored) {}
        try { j.put("state", "idle"); } catch (Exception ignored) {}
        state = j.toString();
    }

    void destroy() {}
    String stateJson() { return state; }
    void onResume() {}
    void check() {}
    void install() {}
}
