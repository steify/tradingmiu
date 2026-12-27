package com.miu.tradingmiu;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

import org.json.JSONObject;

import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * Botão "Marcar como lido" da notificação de alerta: tira a notificação da bandeja e marca aquele disparo
 * como lido na conta — vale para o registro de todos os aparelhos, mesmo com o app fechado. A notificação traz a conta, a
 * chave do disparo e uma assinatura do servidor que só serve para marcar esse disparo como lido (não dá acesso à conta).
 */
public class ReadReceiver extends BroadcastReceiver {
    static final String ACT = "com.miu.tradingmiu.READ", ACT_REPLY = "com.miu.tradingmiu.REPLY", KEY_REPLY = "tm_reply", URL_READ = "https://tradingmiu.steify.com/api/alerts/read-push";

    @Override public void onReceive(Context c, Intent i) {
        int id = i.getIntExtra("nid", 0);
        ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).cancel(id);
        final String u = i.getStringExtra("ru"), k = i.getStringExtra("rk"), s = i.getStringExtra("rs");
        if (u == null || k == null || s == null) return;
        final PendingResult pr = goAsync();
        new Thread(() -> {
            try {
                JSONObject b = new JSONObject(); b.put("u", u); b.put("k", k); b.put("s", s);
                HttpURLConnection h = (HttpURLConnection) new URL(URL_READ).openConnection();
                h.setRequestMethod("POST"); h.setDoOutput(true); h.setConnectTimeout(10000); h.setReadTimeout(10000);
                h.setRequestProperty("Content-Type", "application/json");
                try (OutputStream o = h.getOutputStream()) { o.write(b.toString().getBytes(StandardCharsets.UTF_8)); }
                int st = h.getResponseCode(); h.disconnect();
                if (st >= 300) Log.w(PushService.TAG, "marcar como lido: HTTP " + st);
            } catch (Exception e) { Log.w(PushService.TAG, "marcar como lido falhou: " + e); }
            finally { pr.finish(); }
        }).start();
    }

    /** id da notificação de um disparo: o app tira da bandeja quando o disparo é lido em qualquer aparelho */
    static int nid(String key) { return key == null ? (int) (System.currentTimeMillis() & 0x7fffffff) : (key.hashCode() & 0x7fffffff); }
}
