package com.miu.tradingmiu;

import android.app.AlertDialog;
import android.content.Intent;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.method.ScrollingMovementMethod;
import android.view.View;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ProgressBar;
import android.widget.TextView;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import org.json.JSONObject;

import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Atualização do app Android (0.43.11): consulta /api/app/android/latest ao abrir, ao voltar para o app (no máximo a cada
 * 10 min) e a cada 4 h. Havendo versão maior, mostra uma janela nativa que não fecha ("Nova versão X disponível", notas e
 * "Atualizar agora"); o botão baixa o APK aqui mesmo (com progresso), confere o sha256 e abre o instalador. Se o Android
 * pedir a permissão de instalar apps desta fonte, leva até ela e, ao voltar, abre o instalador sozinho. Se a pessoa sair
 * sem instalar, a janela volta quando o app reabre.
 * 0.50.0: não força mais. Achando versão nova, só avisa o web (aba Perfil com aviso e ponto na barra de
 * baixo) e a janela nativa aparece quando a pessoa toca em "Atualizar"; ela pode fechar ("Depois") e o aviso continua.
 * Antes (0.43.9/0.43.10) só conferia 8 s depois de o app ser criado e a cada 4 h (voltar ao app não conferia), baixava
 * calado pelo DownloadManager e, só depois de o aviso de "download concluído" chegar, mostrava uma barra no rodapé do web.
 */
final class AppUpdate {
    static final boolean SUPPORTS_SELF_UPDATE = true;
    private static final String API = "https://tradingmiu.steify.com/api/app/android/latest";
    private static final String HOST = "tradingmiu.steify.com";
    private static final long RESUME_GAP = 10L * 60 * 1000, PERIOD = 4L * 3600 * 1000;
    private final MainActivity act;
    private final WebView web;
    private final ExecutorService pool = Executors.newSingleThreadExecutor();
    private final Handler main = new Handler(Looper.getMainLooper());
    private volatile JSONObject state = new JSONObject();
    private volatile long lastCheck = 0;
    private volatile boolean busy = false, wantInstall = false, destroyed = false;
    /* versão nova encontrada */
    private volatile String nextVer, nextUrl, nextSha, nextNotes;
    private volatile File apk;
    /* janela */
    private AlertDialog dlg;
    private TextView dlgMsg, dlgStatus;
    private ProgressBar dlgBar;
    private final boolean pt = Locale.getDefault().getLanguage().equals("pt");

    AppUpdate(MainActivity act, WebView web) {
        this.act = act;
        this.web = web;
        setState("idle", null, null, null);
        main.postDelayed(this::periodic, PERIOD);
    }

    void destroy() {
        destroyed = true;
        main.removeCallbacksAndMessages(null);
        if (dlg != null) try { dlg.dismiss(); } catch (Exception ignored) {}
        dlg = null;
        pool.shutdownNow();
    }

    String stateJson() { synchronized (this) { return state.toString(); } }

    /** chamado pelo onResume da MainActivity */
    void onResume() {
        if (destroyed) return;
        if (wantInstall && canInstall() && apk != null && apk.isFile()) { wantInstall = false; openInstaller(); return; }
        if (System.currentTimeMillis() - lastCheck > RESUME_GAP) check();
    }

    private void periodic() { if (destroyed) return; check(); main.postDelayed(this::periodic, PERIOD); }

    void check() {
        if (busy || destroyed) return;
        lastCheck = System.currentTimeMillis();
        if (nextVer == null) setState("checking", null, null, null);
        pool.execute(() -> {
            try {
                Http.Res r = Http.get(API);
                if (r.status != 200) throw new Exception("HTTP " + r.status);
                JSONObject b = new JSONObject(r.body);
                int remote = b.getInt("versionCode");
                if (!PushService.newer(remote, localVersionCode(), localVersionName())) { nextVer = null; setState("latest", null, null, null); main.post(this::hideDialog); return; }
                String ver = b.getString("version");
                if (!ver.matches("[0-9A-Za-z.-]{1,40}")) throw new Exception(pt ? "versão inválida" : "invalid version");   // vira nome de arquivo
                if (!ver.equals(nextVer)) apk = null;
                nextVer = ver;
                nextUrl = b.getString("url");
                String sha = b.optString("sha256", "");
                nextSha = sha.matches("[0-9a-fA-F]{64}") ? sha : null;
                nextNotes = b.optString("notes", "").replaceAll("(?m)^\\s*tm-assinatura:.*$", "").trim();
                File f = apkFile(ver);
                if (apk == null && f.isFile() && nextSha != null && nextSha.equalsIgnoreCase(sha256(f))) apk = f;
                setState(apk != null ? "ready" : "available", ver, apk != null ? 100 : null, null);
            } catch (Exception e) {
                if (nextVer == null) setState("error", null, null, shortMsg(e));
            }
        });
    }

    /** botão "Instalar" da barra do web / Configurações › Atualizações */
    void install() {
        main.post(() -> {
            if (apk != null && apk.isFile()) openInstaller();
            else if (nextVer != null) { showDialog(); download(); }
            else check();
        });
    }

    /* ---------- janela nativa ---------- */
    private void showDialog() {
        if (destroyed || nextVer == null || act.isFinishing() || act.isDestroyed()) return;
        if (dlg == null) {
            float d = act.getResources().getDisplayMetrics().density;
            int p = Math.round(20 * d);
            LinearLayout box = new LinearLayout(act);
            box.setOrientation(LinearLayout.VERTICAL);
            box.setPadding(p, Math.round(8 * d), p, 0);
            dlgMsg = new TextView(act);
            dlgMsg.setTextSize(14);
            dlgMsg.setMaxLines(12);
            dlgMsg.setVerticalScrollBarEnabled(true);
            dlgMsg.setMovementMethod(new ScrollingMovementMethod());
            box.addView(dlgMsg);
            dlgBar = new ProgressBar(act, null, android.R.attr.progressBarStyleHorizontal);
            dlgBar.setMax(100);
            dlgBar.setVisibility(View.GONE);
            LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-1, -2);
            lp.topMargin = Math.round(14 * d);
            box.addView(dlgBar, lp);
            dlgStatus = new TextView(act);
            dlgStatus.setTextSize(13);
            dlgStatus.setVisibility(View.GONE);
            box.addView(dlgStatus);
            dlg = new AlertDialog.Builder(act, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                .setView(box)
                .setCancelable(true)
                .setPositiveButton(pt ? "Atualizar agora" : "Update now", null)
                .setNegativeButton(pt ? "Depois" : "Later", (x, w) -> hideDialog())
                .create();
            dlg.setCanceledOnTouchOutside(true);
            dlg.setOnShowListener(x -> {
                Button b = dlg.getButton(AlertDialog.BUTTON_POSITIVE);
                if (b != null) b.setOnClickListener(v -> onButton());
            });
        }
        dlg.setTitle(pt ? "Nova versão " + nextVer + " disponível" : "New version " + nextVer + " available");
        String notes = nextNotes == null || nextNotes.isEmpty() ? "" : nextNotes + "\n\n";
        dlgMsg.setText(notes + (pt ? "Seus layouts, listas e alertas continuam depois de atualizar." : "Your layouts, lists and alerts are kept after updating."));
        if (!dlg.isShowing()) try { dlg.show(); } catch (Exception ignored) { return; }
        paintDialog();
    }

    private void hideDialog() { if (dlg != null && dlg.isShowing()) try { dlg.dismiss(); } catch (Exception ignored) {} }

    private void onButton() {
        if (busy) return;
        if (apk != null && apk.isFile()) openInstaller(); else download();
    }

    private void paintDialog() {
        if (dlg == null || !dlg.isShowing()) return;
        String st = opt("state");
        Button b = dlg.getButton(AlertDialog.BUTTON_POSITIVE);
        boolean dl = "downloading".equals(st);
        dlgBar.setVisibility(dl ? View.VISIBLE : View.GONE);
        int pct = state.optInt("pct", 0);
        dlgBar.setIndeterminate(dl && pct <= 0);
        dlgBar.setProgress(pct);
        String s = dl ? (pt ? "Baixando… " : "Downloading… ") + (pct > 0 ? pct + "%" : "")
            : "error".equals(st) ? (pt ? "Não foi possível baixar: " : "Download failed: ") + opt("msg")
            : "ready".equals(st) ? (pt ? "Pronto. Toque em Instalar." : "Ready. Tap Install.") : "";
        dlgStatus.setText(s);
        dlgStatus.setVisibility(s.isEmpty() ? View.GONE : View.VISIBLE);
        if (b != null) {
            b.setEnabled(!dl);
            b.setText("ready".equals(st) ? (pt ? "Instalar" : "Install") : "error".equals(st) ? (pt ? "Tentar de novo" : "Try again") : (pt ? "Atualizar agora" : "Update now"));
        }
    }

    /* ---------- download (aqui mesmo, sem DownloadManager) ---------- */
    private void download() {
        if (busy || nextUrl == null) return;
        busy = true;
        final String ver = nextVer, url = nextUrl, sha = nextSha;
        setState("downloading", ver, 0, null);
        pool.execute(() -> {
            File f = apkFile(ver), part = new File(f.getPath() + ".part");
            try {
                URL u = new URL(url);
                if (!"https".equals(u.getProtocol()) || !HOST.equals(u.getHost())) throw new Exception(pt ? "endereço não permitido" : "address not allowed");
                if (sha == null) throw new Exception(pt ? "sem SHA-256 para conferir o arquivo" : "no SHA-256 to check the file");
                HttpURLConnection c = (HttpURLConnection) u.openConnection();
                c.setInstanceFollowRedirects(false);   // o arquivo só vem do próprio servidor
                c.setConnectTimeout(15000); c.setReadTimeout(30000);
                c.setRequestProperty("User-Agent", "TradingMiu");
                int code = c.getResponseCode();
                if (code != 200) throw new Exception("HTTP " + code);
                long total = c.getContentLengthLong(), done = 0; int last = -1;
                f.getParentFile().mkdirs();
                try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(part)) {
                    byte[] buf = new byte[65536]; int n;
                    while ((n = in.read(buf)) > 0) {
                        out.write(buf, 0, n); done += n;
                        if (total > 0) { int pct = (int) Math.min(99, done * 100 / total); if (pct != last) { last = pct; setState("downloading", ver, pct, null); } }
                    }
                } finally { c.disconnect(); }
                String got = sha256(part);
                if (got == null || !sha.equalsIgnoreCase(got)) { part.delete(); throw new Exception(pt ? "arquivo corrompido (sha256)" : "corrupted file (sha256)"); }
                if (f.exists()) f.delete();
                if (!part.renameTo(f)) throw new Exception(pt ? "arquivo" : "file");
                apk = f;
                busy = false;
                setState("ready", ver, 100, null);
                main.post(this::openInstaller);
            } catch (Exception e) {
                part.delete();
                busy = false;
                setState("error", ver, null, shortMsg(e));
            }
        });
    }

    private File apkFile(String ver) { return new File(new File(act.getCacheDir(), "updates"), "TradingMiu-" + ver + ".apk"); }

    private boolean canInstall() { return Build.VERSION.SDK_INT < 26 || act.getPackageManager().canRequestPackageInstalls(); }

    private void openInstaller() {
        if (apk == null || !apk.isFile()) { apk = null; setState("available", nextVer, null, null); showDialog(); return; }
        if (!canInstall()) {
            wantInstall = true;
            try {
                Intent s = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + act.getPackageName()));
                act.startActivity(s);
                Toast.makeText(act, pt ? "Permita instalar apps desta fonte e volte ao TradingMiu." : "Allow installing apps from this source, then come back.", Toast.LENGTH_LONG).show();
            } catch (Exception e) {
                setState("error", nextVer, null, pt ? "permissão para instalar" : "install permission");
            }
            return;
        }
        try {
            Uri uri = FileProvider.getUriForFile(act, act.getPackageName() + ".files", apk);
            Intent it = new Intent(Intent.ACTION_VIEW);
            it.setDataAndType(uri, "application/vnd.android.package-archive");
            it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            act.startActivity(it);
        } catch (Exception e) {
            setState("error", nextVer, null, shortMsg(e));
        }
    }

    /* ---------- estado (também vai para o web: barra e Configurações › Atualizações) ---------- */
    private String localVersionName() {
        try { return act.getPackageManager().getPackageInfo(act.getPackageName(), 0).versionName; } catch (Exception e) { return ""; }
    }

    private int localVersionCode() {
        try {
            PackageInfo pi = act.getPackageManager().getPackageInfo(act.getPackageName(), 0);
            if (Build.VERSION.SDK_INT >= 28) return (int) pi.getLongVersionCode();
            return pi.versionCode;
        } catch (Exception e) { return 0; }
    }

    private String opt(String k) { synchronized (this) { return state.optString(k, ""); } }

    private void setState(String st, String next, Integer pct, String msg) {
        synchronized (this) {
            try {
                JSONObject j = new JSONObject();
                j.put("state", st);
                PackageInfo pi = act.getPackageManager().getPackageInfo(act.getPackageName(), 0);
                j.put("version", pi.versionName);
                if (next != null) j.put("next", next);
                if (pct != null) j.put("pct", pct);
                if (msg != null) j.put("msg", msg);
                state = j;
            } catch (Exception ignored) {}
        }
        final String js = "window.__tmUpd && __tmUpd(" + stateJson() + ")";
        main.post(() -> {
            if (destroyed) return;
            try { web.evaluateJavascript(js, null); } catch (Exception ignored) {}
            paintDialog();
        });
    }

    private static String shortMsg(Throwable e) {
        String m = e == null ? "" : e.getMessage();
        if (m == null) m = String.valueOf(e);
        return m.length() > 200 ? m.substring(0, 200) : m;
    }

    private static String sha256(File f) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            try (FileInputStream in = new FileInputStream(f)) {
                byte[] buf = new byte[65536];
                int n;
                while ((n = in.read(buf)) > 0) md.update(buf, 0, n);
            }
            StringBuilder sb = new StringBuilder();
            for (byte b : md.digest()) sb.append(String.format("%02x", b));
            return sb.toString();
        } catch (Exception e) { return null; }
    }
}
