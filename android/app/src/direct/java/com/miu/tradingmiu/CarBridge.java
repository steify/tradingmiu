package com.miu.tradingmiu;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.webkit.JavascriptInterface;

/** Funções do Android Auto chamadas pelo JavaScript (só no APK direto; a variante play tem uma CarBridge vazia). */
public class CarBridge {
    private final MainActivity act;
    CarBridge(MainActivity act) { this.act = act; }

    /* 0.47.1 — Android Auto: diagnóstico (app do Android Auto instalado? versão? serviço do TradingMiu ativo?) e atalhos */
    @JavascriptInterface public String autoDiag() {
        try {
            org.json.JSONObject o = new org.json.JSONObject(); android.content.pm.PackageManager pm = act.getPackageManager();
            try { android.content.pm.PackageInfo pi = pm.getPackageInfo("com.google.android.projection.gearhead", 0); o.put("aa", true); o.put("aaVer", pi.versionName); }
            catch (android.content.pm.PackageManager.NameNotFoundException e) { o.put("aa", false); }
            android.content.ComponentName cn = new android.content.ComponentName(act, CarService.class);
            int st = pm.getComponentEnabledSetting(cn); o.put("svc", st != android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_DISABLED);
            String inst = null; try { inst = android.os.Build.VERSION.SDK_INT >= 30 ? pm.getInstallSourceInfo(act.getPackageName()).getInstallingPackageName() : pm.getInstallerPackageName(act.getPackageName()); } catch (Exception ignored) {}
            o.put("installer", inst == null ? "" : inst); o.put("sdk", android.os.Build.VERSION.SDK_INT);
            o.put("lastCar", act.getSharedPreferences("tm", Context.MODE_PRIVATE).getLong("car_last", 0));
            return o.toString();
        } catch (Exception e) { return "{}"; }
    }
    @JavascriptInterface public boolean openAndroidAuto() {
        try { Intent i = new Intent("com.google.android.projection.gearhead.SETTINGS"); i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); act.startActivity(i); return true; } catch (Exception e1) {
          try { Intent i = act.getPackageManager().getLaunchIntentForPackage("com.google.android.projection.gearhead"); if (i == null) return false; i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); act.startActivity(i); return true; } catch (Exception e2) { return false; } }
    }
    /** mensagem de teste (aparece no Android Auto se o celular estiver conectado ao carro) */
    @JavascriptInterface public boolean autoTest(String title, String body) { return PushService.show(act, title, body); }
    /* 0.54.4: exibição no carro: "grid" (cartões coloridos) ou "list" */
    @JavascriptInterface public String getCarStyle() { return act.getSharedPreferences("car", Context.MODE_PRIVATE).getString("style", "grid"); }
    @JavascriptInterface public void setCarStyle(String v) { act.getSharedPreferences("car", Context.MODE_PRIVATE).edit().putString("style", "list".equals(v) ? "list" : "grid").apply(); }
    @JavascriptInterface public void setCarList(String json) {
        SharedPreferences p = act.getSharedPreferences("car", Context.MODE_PRIVATE);
        p.edit().putString("list", json).apply();
    }
}
