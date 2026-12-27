package com.miu.tradingmiu;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceRequest;
import android.content.Intent;
import android.net.Uri;

import org.json.JSONObject;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Tela principal: o mesmo app (HTML/JS) do Windows, adaptado ao celular, dentro de um WebView. */
public class MainActivity extends Activity {
    private WebView web;
    private AppUpdate appUpdate;
    private volatile int navInsetDp = 0;
    private final ExecutorService pool = Executors.newFixedThreadPool(4);
    private static volatile MainActivity current;

    /* ---- push (Firebase): só funciona quando o APK foi gerado com o google-services.json ---- */
    static boolean pushReady(android.content.Context c) {
        try { return !com.google.firebase.FirebaseApp.getApps(c).isEmpty(); } catch (Throwable t) { return false; }
    }
    /** token novo do Firebase → avisa a página (que registra no servidor) */
    static void onPushToken(String token) {
        MainActivity a = current; if (a == null || a.web == null) return;
        final String js = "window.tmPushToken && tmPushToken(" + org.json.JSONObject.quote(token) + ")";
        a.web.post(() -> a.web.evaluateJavascript(js, null));
    }

    /** push "versão nova" chegou com o app aberto: confere a versão já (o aviso no Perfil aparece sem esperar 4 h) */
    static void onUpdatePush() {
        MainActivity a = current; if (a == null) return;
        a.runOnUiThread(() -> { if (a.appUpdate != null) a.appUpdate.check(); });
    }
    /* toque na notificação de atualização → aba Perfil (onde fica o botão Atualizar) */
    private boolean pendingMe = false;
    private void takeOpenMe(Intent i) {
        if (i == null || !i.getBooleanExtra(PushService.OPEN_ME, false)) return;
        i.removeExtra(PushService.OPEN_ME);
        pendingMe = true;
        if (appUpdate != null) appUpdate.check();
        if (pageReady) flushMe();
    }
    private void flushMe() {
        if (!pendingMe || web == null) return; pendingMe = false;
        web.postDelayed(() -> web.evaluateJavascript("window.tmGo ? tmGo('me') : (window.__tmGo = 'me')", null), 300);
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        current = this;
        try { PushService.channel(this); } catch (Exception ignored) {}
        web = new WebView(this);
        android.widget.FrameLayout root = new android.widget.FrameLayout(this);
        root.setBackgroundColor(0xFF000000);
        root.addView(web, new android.widget.FrameLayout.LayoutParams(-1, -1));
        setContentView(root);
        /* não desenhar por baixo da barra de status (hora/notificações) nem da barra de navegação/teclado */
        root.setOnApplyWindowInsetsListener((v, in) -> {
            int il, it, ir, ib, ime = 0;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                il = i.left; it = i.top; ir = i.right; ib = i.bottom; ime = in.getInsets(WindowInsets.Type.ime()).bottom;
            } else { il = in.getSystemWindowInsetLeft(); it = in.getSystemWindowInsetTop(); ir = in.getSystemWindowInsetRight(); ib = in.getSystemWindowInsetBottom(); }
            /* navegação por gestos (barra fina): o app desenha até a borda e a barra de baixo do app fica logo acima do traço;
               com os 3 botões do Android ou com o teclado aberto, o app para acima deles */
            float d = getResources().getDisplayMetrics().density;
            boolean gestures = ib > 0 && ib / d < 32;
            navInsetDp = gestures ? Math.round(ib / d) : 0;
            v.setPadding(il, it, ir, ime > 0 ? ime : gestures ? 0 : ib);
            final int nb = navInsetDp; web.post(() -> web.evaluateJavascript("window.tmInsets && tmInsets(" + nb + ")", null));
            return in;
        });
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);           // perfis, listas, desenhos e alertas ficam salvos
        /* segurança: o app vem de file:///android_asset/ (que não depende desta opção); sem acesso aos
           demais arquivos do aparelho por file://, nem a content:// direto pela página */
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setGeolocationEnabled(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.setBackgroundColor(0xFF000000);
        appUpdate = new AppUpdate(this, web);
        web.addJavascriptInterface(new Bridge(), "TmAndroid");
        /* confirm()/alert() do app: o WebView sem isto responde "não" na hora a todo confirm() — a lixeira de "Meus scripts"
           e outras exclusões não faziam nada no Android */
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onJsConfirm(WebView v, String url, String msg, final android.webkit.JsResult res) {
                new android.app.AlertDialog.Builder(MainActivity.this).setMessage(msg)
                    .setPositiveButton(Tx.s(MainActivity.this, "ok"), (d, w) -> res.confirm()).setNegativeButton(Tx.s(MainActivity.this, "cancel"), (d, w) -> res.cancel())
                    .setOnCancelListener(d -> res.cancel()).show();
                return true;
            }
            @Override public boolean onJsAlert(WebView v, String url, String msg, final android.webkit.JsResult res) {
                new android.app.AlertDialog.Builder(MainActivity.this).setMessage(msg)
                    .setPositiveButton(Tx.s(MainActivity.this, "ok"), (d, w) -> res.confirm()).setOnCancelListener(d -> res.confirm()).show();
                return true;
            }
            /* <input type="file"> do app (0.44.5: foto do perfil): abre o seletor de imagens do Android */
            @Override public boolean onShowFileChooser(WebView v, android.webkit.ValueCallback<Uri[]> cb, FileChooserParams fp) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                try { startActivityForResult(fp.createIntent(), REQ_FILE); }
                catch (Exception e) { fileCb = null; cb.onReceiveValue(null); return false; }
                return true;
            }
        });
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                /* segurança: o WebView só mostra as páginas do próprio app (assets). Links da web abrem no navegador;
                   qualquer outro esquema (file:, intent:, javascript:, data:, content:…) é bloqueado, para que nenhuma página
                   de fora fique com acesso à ponte TmAndroid (cofre das chaves, chamadas às corretoras). */
                Uri u = r.getUrl(); String sc = u.getScheme() == null ? "" : u.getScheme().toLowerCase();
                if (isAppUrl(u.toString())) return false;
                if (r.isForMainFrame() && ("https".equals(sc) || "http".equals(sc))) { try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) {} }
                return true;
            }
            @Override public void onPageStarted(WebView v, String url, android.graphics.Bitmap f) { curUrl = url; super.onPageStarted(v, url, f); }
            @Override public void onPageFinished(WebView v, String url) { pageReady = true; flushAuth(); flushMe(); }
        });
        /* 0.53.7: telas grandes (Samsung DeX, tablets) usam o layout do computador (desktop.html) */
        curBig = wantBig();
        if (b != null && b.getBoolean("tm_big", curBig) == curBig) web.restoreState(b); else web.loadUrl(pageUrl(curBig));
        takeAuth(getIntent());
        takeOpenMe(getIntent());
    }

    /* volta do login social no navegador: tradingmiu://auth?code=… (ou ?error=…) */
    private volatile boolean pageReady = false;
    private String pendingAuth = null;
    private static volatile boolean fg;
    static boolean inForeground() { return fg; }
    @Override protected void onResume() { super.onResume(); fg = true; if (appUpdate != null) appUpdate.onResume(); }
    @Override protected void onPause() { fg = false; super.onPause(); }
    private static final int REQ_FILE = 7311;
    private android.webkit.ValueCallback<Uri[]> fileCb;
    @Override protected void onActivityResult(int req, int code, Intent data) {
        if (req == REQ_FILE && fileCb != null){ fileCb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(code, data)); fileCb = null; return; }
        super.onActivityResult(req, code, data);
    }
    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); takeAuth(i); takeOpenMe(i); }
    private void takeAuth(Intent i) {
        Uri u = i == null ? null : i.getData();
        if (u == null || !"tradingmiu".equals(u.getScheme()) || !"auth".equals(u.getHost())) return;
        String code = u.getQueryParameter("code"), err = u.getQueryParameter("error");
        pendingAuth = "window.tmAuth && tmAuth.oauthDone(" + (code == null ? "null" : JSONObject.quote(code)) + "," + (err == null ? "null" : JSONObject.quote(err)) + ")";
        i.setData(null);
        if (pageReady) flushAuth();
    }
    private void flushAuth() { if (pendingAuth == null) return; final String js = pendingAuth; pendingAuth = null; web.post(() -> web.evaluateJavascript(js, null)); }

    @Override protected void onSaveInstanceState(Bundle out) { super.onSaveInstanceState(out); web.saveState(out); out.putBoolean("tm_big", curBig); }

    /* ---- layout: celular ou tela grande (DeX / tablet). Preferência "layout": auto | phone | big ---- */
    private boolean curBig = false;
    /** página carregada agora (a ponte só atende as páginas do app) */
    private volatile String curUrl = "";
    static boolean isAppUrl(String u) { return u != null && u.startsWith("file:///android_asset/www/") && !u.contains(".."); }
    private boolean trusted() { return isAppUrl(curUrl); }
    static String pageUrl(boolean big) { return "file:///android_asset/www/" + (big ? "desktop.html" : "index.html"); }
    private boolean wantBig() {
        String m = getSharedPreferences("tm", MODE_PRIVATE).getString("layout", "auto");
        if ("big".equals(m)) return true;
        if ("phone".equals(m)) return false;
        android.content.res.Configuration c = getResources().getConfiguration();
        boolean desk = (c.uiMode & android.content.res.Configuration.UI_MODE_TYPE_MASK) == android.content.res.Configuration.UI_MODE_TYPE_DESK;
        boolean dex = false; try { dex = c.getClass().getField("semDesktopModeEnabled").getInt(c) == c.getClass().getField("SEM_DESKTOP_MODE_ENABLED").getInt(c); } catch (Throwable ignored) {}
        return desk || dex || c.smallestScreenWidthDp >= 600;
    }
    private void applyLayout() {
        boolean big = wantBig(); if (big == curBig || web == null) return;
        curBig = big; pageReady = false; web.loadUrl(pageUrl(big));   // o estado (listas, layouts, contas) fica no armazenamento da página
    }
    @Override public void onConfigurationChanged(@androidx.annotation.NonNull android.content.res.Configuration nc) { super.onConfigurationChanged(nc); applyLayout(); }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        web.evaluateJavascript("window.tmBack ? tmBack() : false", v -> { if (!"true".equals(v)) MainActivity.super.onBackPressed(); });
    }

    @Override protected void onDestroy() { if (current == this) current = null; if (appUpdate != null) appUpdate.destroy(); pool.shutdownNow(); web.destroy(); super.onDestroy(); }

    /** Notificação "captura salva" na barra do Android; tocar abre a imagem. */
    private void notifySaved(Uri u, byte[] png) {
        try {
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                runOnUiThread(() -> requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 7));
            }
            android.app.NotificationManager nm = (android.app.NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            nm.createNotificationChannel(new android.app.NotificationChannel("shots", Tx.s(this, "shots"), android.app.NotificationManager.IMPORTANCE_DEFAULT));
            Intent v = new Intent(Intent.ACTION_VIEW); v.setDataAndType(u, "image/png"); v.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            android.app.PendingIntent pi = android.app.PendingIntent.getActivity(this, (int) (System.currentTimeMillis() & 0xffff), v, android.app.PendingIntent.FLAG_IMMUTABLE | android.app.PendingIntent.FLAG_UPDATE_CURRENT);
            android.graphics.Bitmap bmp = android.graphics.BitmapFactory.decodeByteArray(png, 0, png.length);
            android.app.Notification.Builder nb = new android.app.Notification.Builder(this, "shots")
                .setSmallIcon(android.R.drawable.ic_menu_gallery)
                .setContentTitle(Tx.s(this, "shotTitle"))
                .setContentText(Tx.s(this, "shotText"))
                .setContentIntent(pi).setAutoCancel(true);
            if (bmp != null) nb.setLargeIcon(bmp).setStyle(new android.app.Notification.BigPictureStyle().bigPicture(bmp).bigLargeIcon((android.graphics.Bitmap) null));
            nm.notify((int) (System.currentTimeMillis() & 0x7fffffff), nb.build());
        } catch (Exception e) { }
    }

    /** Funções chamadas pelo JavaScript. */
    class Bridge {
        /** idioma escolhido no app: notificações, Android Auto e diálogos nativos usam o mesmo (0.55.6) */
        @JavascriptInterface public void setLang(String l) {
            if (l == null || !l.matches("[A-Za-z-]{2,8}")) return;
            if (!l.equals(getSharedPreferences("tm", MODE_PRIVATE).getString("lang", ""))) {
                getSharedPreferences("tm", MODE_PRIVATE).edit().putString("lang", l).apply();
                try { PushService.channel(MainActivity.this); } catch (Exception ignored) {}
            }
        }
        /** GET para as APIs públicas das corretoras (sem bloqueio de CORS). Responde em window.__tmRes(id, status, body, retryAfter). */
        /** "direct" (APK) ou "play" (Google Play): na Play a assinatura não pode ser vendida pela Stripe dentro do app */
        @JavascriptInterface public String store() { return AppUpdate.SUPPORTS_SELF_UPDATE ? "direct" : "play"; }
        @JavascriptInterface public String updGet() { return appUpdate != null ? appUpdate.stateJson() : "{\"state\":\"idle\"}"; }
        @JavascriptInterface public void updCheck() { if (appUpdate != null) appUpdate.check(); }
        @JavascriptInterface public void updInstall() { if (appUpdate != null) appUpdate.install(); }
        /* 0.45.0 — trade: cofre das chaves (só neste aparelho, Android Keystore) e chamadas às corretoras */
        @JavascriptInterface public boolean vaultPut(String name, String value) { return trusted() && Vault.put(MainActivity.this, name, value); }
        @JavascriptInterface public String vaultGet(String name) { return trusted() ? Vault.get(MainActivity.this, name) : null; }
        @JavascriptInterface public boolean vaultDel(String name) { return trusted() && Vault.del(MainActivity.this, name); }
        @JavascriptInterface public void xfetch(final int id, final String url, final String method, final String headers, final String body) {
            if (!trusted()) return;
            pool.execute(() -> {
                Http.loadHosts(MainActivity.this);
                Http.Res r = Http.xfetch(url, method, headers, body);
                final String js = "window.__tmXRes&&window.__tmXRes(" + id + "," + r.status + "," + JSONObject.quote(r.body) + ")";
                runOnUiThread(() -> web.evaluateJavascript(js, null));
            });
        }
        @JavascriptInterface public void get(final String url, final int id) {
            if (!trusted()) return;
            pool.execute(() -> {
                Http.Res r = Http.get(url);
                final String js = "window.__tmRes(" + id + "," + r.status + "," + JSONObject.quote(r.body) + "," + r.retryAfter + ")";
                runOnUiThread(() -> web.evaluateJavascript(js, null));
            });
        }
        /** Manter a tela ligada enquanto o app estiver aberto (opção nas configurações). */
        /* login social: abre a página do provedor no navegador (o Google não aceita login dentro de WebView) */
        /** push disponível neste APK? (precisa do google-services.json na hora de gerar o APK) */
        /* 0.47.1 — Android Auto: diagnóstico (app do Android Auto instalado? versão? serviço do TradingMiu ativo?) e atalhos */
        @JavascriptInterface public String autoDiag() {
            try {
                org.json.JSONObject o = new org.json.JSONObject(); android.content.pm.PackageManager pm = getPackageManager();
                try { android.content.pm.PackageInfo pi = pm.getPackageInfo("com.google.android.projection.gearhead", 0); o.put("aa", true); o.put("aaVer", pi.versionName); }
                catch (android.content.pm.PackageManager.NameNotFoundException e) { o.put("aa", false); }
                android.content.ComponentName cn = new android.content.ComponentName(MainActivity.this, CarService.class);
                int st = pm.getComponentEnabledSetting(cn); o.put("svc", st != android.content.pm.PackageManager.COMPONENT_ENABLED_STATE_DISABLED);
                String inst = null; try { inst = android.os.Build.VERSION.SDK_INT >= 30 ? pm.getInstallSourceInfo(getPackageName()).getInstallingPackageName() : pm.getInstallerPackageName(getPackageName()); } catch (Exception ignored) {}
                o.put("installer", inst == null ? "" : inst); o.put("sdk", android.os.Build.VERSION.SDK_INT);
                o.put("lastCar", getSharedPreferences("tm", MODE_PRIVATE).getLong("car_last", 0));
                return o.toString();
            } catch (Exception e) { return "{}"; }
        }
        @JavascriptInterface public boolean openAndroidAuto() {
            try { Intent i = new Intent("com.google.android.projection.gearhead.SETTINGS"); i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); startActivity(i); return true; } catch (Exception e1) {
              try { Intent i = getPackageManager().getLaunchIntentForPackage("com.google.android.projection.gearhead"); if (i == null) return false; i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); startActivity(i); return true; } catch (Exception e2) { return false; } }
        }
        /** mensagem de teste (aparece no Android Auto se o celular estiver conectado ao carro) */
        @JavascriptInterface public boolean autoTest(String title, String body) { return PushService.show(MainActivity.this, title, body); }
        @JavascriptInterface public boolean pushAvailable() { return pushReady(MainActivity.this); }
        /** diagnóstico do push: notificação local (sem servidor), canal bloqueado?, otimização de bateria, último push recebido */
        @JavascriptInterface public boolean pushLocalTest(String title, String body) { return PushService.show(MainActivity.this, title, body); }
        @JavascriptInterface public String pushDiag() {
            try {
                org.json.JSONObject j = new org.json.JSONObject();
                android.app.NotificationManager nm = (android.app.NotificationManager) getSystemService(NOTIFICATION_SERVICE);
                j.put("allowed", nm.areNotificationsEnabled());
                android.app.NotificationChannel ch = nm.getNotificationChannel(PushService.CH);
                j.put("channel", ch == null ? -1 : ch.getImportance());
                android.os.PowerManager pm = (android.os.PowerManager) getSystemService(POWER_SERVICE);
                j.put("battery", pm != null && pm.isIgnoringBatteryOptimizations(getPackageName()) ? "livre" : "otimizada");
                j.put("token", getSharedPreferences("tm", MODE_PRIVATE).getString("push_token", ""));
                j.put("last", getSharedPreferences("tm", MODE_PRIVATE).getLong("push_last", 0));
                j.put("sdk", Build.VERSION.SDK_INT); j.put("maker", Build.MANUFACTURER);
                try { j.put("project", com.google.firebase.FirebaseApp.getInstance().getOptions().getProjectId()); } catch (Throwable ignored) {}
                return j.toString();
            } catch (Exception e) { return "{}"; }
        }
        /** abre as configurações de notificação do app (canal bloqueado) */
        @JavascriptInterface public void pushSettings() {
            runOnUiThread(() -> { try { startActivity(new Intent(android.provider.Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(android.provider.Settings.EXTRA_APP_PACKAGE, getPackageName())); } catch (Exception ignored) {} });
        }
        /** pede o token do Firebase; a resposta vem em tmPushToken(token). Também pede a permissão de notificação (Android 13+). */
        @JavascriptInterface public void pushToken() {
            if (!pushReady(MainActivity.this)) return;
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != android.content.pm.PackageManager.PERMISSION_GRANTED)
                runOnUiThread(() -> requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 8));
            try {
                com.google.firebase.messaging.FirebaseMessaging.getInstance().getToken().addOnCompleteListener(t -> {
                    if (t.isSuccessful() && t.getResult() != null) { getSharedPreferences("tm", MODE_PRIVATE).edit().putString("push_token", t.getResult()).apply(); onPushToken(t.getResult()); }
                });
            } catch (Throwable e) { android.util.Log.w("TradingMiuPush", "token: " + e); }
        }
        /** notificações permitidas pelo sistema? */
        /* disparo lido em qualquer aparelho: sai da bandeja deste */
        @JavascriptInterface public void readCancel(String key) { try { ((android.app.NotificationManager) getSystemService(NOTIFICATION_SERVICE)).cancel(ReadReceiver.nid(key)); } catch (Exception ignored) {} }
        @JavascriptInterface public boolean pushAllowed() { return ((android.app.NotificationManager) getSystemService(NOTIFICATION_SERVICE)).areNotificationsEnabled(); }
        @JavascriptInterface public void openUrl(final String url) {
            /* só a nossa API de login, as páginas de autorização dos provedores (vincular conta abre direto no provedor) e o link do bot do Telegram */
            if (url == null) return;
            final String[] ok = {"https://tradingmiu.steify.com/api/auth/oauth/", "https://accounts.google.com/", "https://github.com/login/oauth/",
                "https://x.com/i/oauth2/", "https://twitter.com/i/oauth2/", "https://login.microsoftonline.com/", "https://www.facebook.com/",
                "https://oauth.telegram.org/", "https://appleid.apple.com/",
                /* assinatura: páginas de pagamento e do portal da Stripe */
                "https://checkout.stripe.com/", "https://billing.stripe.com/"};
            boolean allowed = false; for (String p : ok) if (url.startsWith(p)) { allowed = true; break; }
            /* "Conectar Telegram": só o link de início do bot (t.me/<bot>?start=<código>), que abre o app do Telegram */
            if (!allowed && url.matches("^https://t\\.me/[A-Za-z0-9_]{5,32}\\?start=[A-Za-z0-9_-]{1,64}$")) allowed = true;
            if (!allowed) return;
            runOnUiThread(() -> { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception e) { /* sem navegador */ } });
        }
        @JavascriptInterface public String getLayout() { return getSharedPreferences("tm", MODE_PRIVATE).getString("layout", "auto") + (curBig ? ":big" : ":phone"); }
        @JavascriptInterface public void setLayout(final String m) {
            final String v = "big".equals(m) || "phone".equals(m) ? m : "auto";
            getSharedPreferences("tm", MODE_PRIVATE).edit().putString("layout", v).apply();
            runOnUiThread(MainActivity.this::applyLayout);
        }
        @JavascriptInterface public void setKeepScreenOn(final boolean on) {
            runOnUiThread(() -> { if (on) getWindow().addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else getWindow().clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); });
        }
        /** Lista exibida no Android Auto. */
        /** vibração curta e firme ao girar as rodas e ao abrir a mira */
        /** Som de alerta pelo volume de mídia (arquivo de www/sounds). */
        @JavascriptInterface public boolean playSound(String file, float vol, int times) { return SoundPlayer.play(MainActivity.this, file, vol, times); }
        /** Preferências de som para o push com o app fechado: volume (0,5 = original), sem som, som padrão e repetições. */
        @JavascriptInterface public void setSoundMap(String json) { SoundPlayer.saveMap(MainActivity.this, json); }
        @JavascriptInterface public void setSoundPrefs(float vol, boolean mute) { SoundPlayer.savePrefs(MainActivity.this, vol, mute, null, 0); }
        @JavascriptInterface public void setSoundDefault(String file, int times) { SoundPlayer.savePrefs(MainActivity.this, SoundPlayer.prefs(MainActivity.this).getFloat("snd_vol", 0.5f), SoundPlayer.prefs(MainActivity.this).getBoolean("snd_mute", false), file, times); }
        @JavascriptInterface public void tick() {
            try {
                android.os.Vibrator vb = (android.os.Vibrator) getSystemService(VIBRATOR_SERVICE);
                if (vb != null && vb.hasVibrator()) vb.vibrate(android.os.VibrationEffect.createOneShot(22, 200));
            } catch (Exception e) {
                runOnUiThread(() -> web.performHapticFeedback(android.view.HapticFeedbackConstants.VIRTUAL_KEY, android.view.HapticFeedbackConstants.FLAG_IGNORE_VIEW_SETTING));
            }
        }
        /** altura (dp) da barra de gestos do Android, para a barra de baixo do app ficar logo acima dela */
        @JavascriptInterface public int navInset() { return navInsetDp; }
        /** tela cheia: esconde as barras de status e de navegação do Android (voltam deslizando da borda) */
        @JavascriptInterface public void setFullscreen(final boolean on) {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT >= 30) {
                    android.view.WindowInsetsController c = getWindow().getInsetsController(); if (c == null) return;
                    if (on) { c.setSystemBarsBehavior(android.view.WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE); c.hide(WindowInsets.Type.systemBars()); }
                    else c.show(WindowInsets.Type.systemBars());
                } else {
                    getWindow().getDecorView().setSystemUiVisibility(on ? (android.view.View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | android.view.View.SYSTEM_UI_FLAG_FULLSCREEN | android.view.View.SYSTEM_UI_FLAG_HIDE_NAVIGATION) : 0);
                }
            });
        }
        /** imagem do gráfico (PNG em base64): salvar na galeria (Imagens/TradingMiu) */
        @JavascriptInterface public boolean saveImage(String b64, String name) {
            try {
                byte[] png = android.util.Base64.decode(b64, android.util.Base64.DEFAULT);
                if (Build.VERSION.SDK_INT >= 29) {
                    android.content.ContentValues cv = new android.content.ContentValues();
                    cv.put(android.provider.MediaStore.Images.Media.DISPLAY_NAME, name);
                    cv.put(android.provider.MediaStore.Images.Media.MIME_TYPE, "image/png");
                    cv.put(android.provider.MediaStore.Images.Media.RELATIVE_PATH, android.os.Environment.DIRECTORY_PICTURES + "/TradingMiu");
                    Uri u = getContentResolver().insert(android.provider.MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv);
                    if (u == null) return false;
                    try (java.io.OutputStream o = getContentResolver().openOutputStream(u)) { o.write(png); }
                    notifySaved(u, png);
                    return true;
                }
                return false;   // Android 8 e 9: usar "Compartilhar"
            } catch (Exception e) { return false; }
        }
        /** arquivo de texto (CSV etc.): abrir o compartilhamento do Android (salvar, Telegram, e-mail...) — o download por
         *  link do WebView não funciona no app */
        @JavascriptInterface public void shareText(String text, String name, String mime) {
            try {
                java.io.File dir = new java.io.File(getCacheDir(), "shots"); dir.mkdirs();
                java.io.File f = new java.io.File(dir, name.replaceAll("[^A-Za-z0-9._-]", "_"));
                try (java.io.FileOutputStream o = new java.io.FileOutputStream(f)) { o.write(text.getBytes(java.nio.charset.StandardCharsets.UTF_8)); }
                Uri u = androidx.core.content.FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
                Intent it = new Intent(Intent.ACTION_SEND); it.setType(mime == null || mime.isEmpty() ? "text/plain" : mime); it.putExtra(Intent.EXTRA_STREAM, u); it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> startActivity(Intent.createChooser(it, "TradingMiu")));
            } catch (Exception e) { }
        }
        /** imagem do gráfico: abrir o compartilhamento do Android (WhatsApp, Telegram, salvar etc.) */
        @JavascriptInterface public void shareImage(String b64, String name) {
            try {
                byte[] png = android.util.Base64.decode(b64, android.util.Base64.DEFAULT);
                java.io.File dir = new java.io.File(getCacheDir(), "shots"); dir.mkdirs();
                java.io.File f = new java.io.File(dir, name.replaceAll("[^A-Za-z0-9._-]", "_"));
                try (java.io.FileOutputStream o = new java.io.FileOutputStream(f)) { o.write(png); }
                Uri u = androidx.core.content.FileProvider.getUriForFile(MainActivity.this, getPackageName() + ".files", f);
                Intent it = new Intent(Intent.ACTION_SEND); it.setType("image/png"); it.putExtra(Intent.EXTRA_STREAM, u); it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                runOnUiThread(() -> startActivity(Intent.createChooser(it, "TradingMiu")));
            } catch (Exception e) { }
        }
        /* 0.54.4: exibição no carro: "grid" (cartões coloridos) ou "list" */
        @JavascriptInterface public String getCarStyle() { return getSharedPreferences("car", MODE_PRIVATE).getString("style", "grid"); }
        @JavascriptInterface public void setCarStyle(String v) { getSharedPreferences("car", MODE_PRIVATE).edit().putString("style", "list".equals(v) ? "list" : "grid").apply(); }
        @JavascriptInterface public void setCarList(String json) {
            SharedPreferences p = getSharedPreferences("car", MODE_PRIVATE);
            p.edit().putString("list", json).apply();
        }
    }
}
