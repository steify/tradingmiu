package com.miu.tradingmiu;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.util.Log;

import androidx.annotation.NonNull;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

/**
 * Push dos alertas na nuvem (Firebase Cloud Messaging).
 * Com o app fechado/em segundo plano, o próprio Android mostra a notificação (canal "alerts");
 * com o app aberto, a mensagem chega aqui e a notificação é mostrada do mesmo jeito.
 */
public class PushService extends FirebaseMessagingService {
    /* canal novo sem som próprio: o som sai pelo app no volume de MÍDIA (SoundPlayer); o canal antigo "alerts" fica para
       mensagens de servidores antigos */
    static final String TAG = "TradingMiuPush", CH = "alerts_m";

    static void channel(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        NotificationChannel ch = new NotificationChannel(CH, Tx.s(c, "chAlerts"), NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription(Tx.s(c, "chAlertsDesc"));
        ch.setSound(null, null);
        ch.enableVibration(true);
        nm.createNotificationChannel(ch);
    }

    @Override public void onNewToken(@NonNull String token) {
        getSharedPreferences("tm", MODE_PRIVATE).edit().putString("push_token", token).apply();
        MainActivity.onPushToken(token);
    }

    @Override public void onMessageReceived(@NonNull RemoteMessage m) {
        String title = null, body = null;
        if (m.getNotification() != null) { title = m.getNotification().getTitle(); body = m.getNotification().getBody(); }
        Map<String, String> d = m.getData();
        /* 0.53.3: versão nova publicada → notificação "Atualização disponível"; tocar abre a aba Perfil */
        if ("update".equals(d.get("act"))) { if (AppUpdate.SUPPORTS_SELF_UPDATE) onUpdate(this, d.get("ver"), d.get("vc")); return; }
        if (title == null) title = d.get("title");
        if (body == null) body = d.get("body");
        if (body == null) return;
        getSharedPreferences("tm", MODE_PRIVATE).edit().putLong("push_last", System.currentTimeMillis()).apply();
        if (show(this, title, body, d.get("rk"), d.get("ru"), d.get("rs"))) {
            /* com o app aberto em primeiro plano o próprio app já toca o som do alerta (stream) — não tocar duas vezes */
            /* o som escolhido no alerta (o servidor manda junto); sem ele, o som padrão do app */
            if (!MainActivity.inForeground()) {
                String k = d.get("snd");
                if (k != null && !k.isEmpty()) { int rep = 1; try { rep = Integer.parseInt(d.get("rep")); } catch (Exception ignored) {} SoundPlayer.playKey(this, k, !"0".equals(d.get("sndOn")), rep); }
                else SoundPlayer.playDefault(this);
            }
        }
    }

    static final String CH_UPD = "updates", OPEN_ME = "tm_open_me";
    static final int NID_UPD = 0x7A11;
    /** a versão do servidor é mais nova? Quem está numa versão de teste (1.0.5a) também recebe a final de mesmo número (1.0.5) */
    static boolean newer(long remote, long local, String localName) {
        return remote > local || (remote == local && localName != null && localName.matches(".*[a-z]"));
    }
    static void onUpdate(Context c, String ver, String vcs) {
        try {
            long vc = 0; try { vc = Long.parseLong(vcs); } catch (Exception ignored) {}
            android.content.pm.PackageInfo pi = c.getPackageManager().getPackageInfo(c.getPackageName(), 0);
            long mine = android.os.Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode;
            if (vc > 0 && !newer(vc, mine, pi.versionName)) return;   // já está nesta versão (ou mais nova)
            NotificationManager nm = (NotificationManager) c.getSystemService(NOTIFICATION_SERVICE);
            NotificationChannel ch = new NotificationChannel(CH_UPD, Tx.s(c, "chUpd"), NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription(Tx.s(c, "chUpdDesc"));
            nm.createNotificationChannel(ch);
            Intent open = new Intent(c, MainActivity.class).putExtra(OPEN_ME, true).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent pi2 = PendingIntent.getActivity(c, NID_UPD, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            String v = ver == null ? "" : " " + ver;
            String body = Tx.s(c, "updBody");
            Notification.Builder nb = new Notification.Builder(c, CH_UPD).setSmallIcon(R.drawable.ic_stat_logo).setColor(0xFF1687E8)
                .setContentTitle(Tx.s(c, "updTitle") + v)
                .setContentText(body).setAutoCancel(true).setContentIntent(pi2);
            nm.notify(NID_UPD, nb.build());
            MainActivity.onUpdatePush();
        } catch (Exception e) { Log.w(TAG, "aviso de atualização falhou: " + e); }
    }

    /** mostra a notificação na bandeja (também usada pelo teste local do diagnóstico) */
    static boolean show(Context c, String title, String body) { return show(c, title, body, null, null, null); }
    static boolean show(Context c, String title, String body, String rk, String ru, String rs) {
        try {
            channel(c);
            Intent open = new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            PendingIntent pi = PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            int id = ReadReceiver.nid(rk);
            Notification.Builder nb = new Notification.Builder(c, CH).setSmallIcon(R.drawable.ic_stat_logo).setColor(0xFF1687E8).setContentTitle(title != null ? title : "TradingMiu")
                .setContentText(body).setStyle(new Notification.BigTextStyle().bigText(body)).setAutoCancel(true).setContentIntent(pi);
            /* "Marcar como lido": marca este disparo como lido na conta sem abrir o app */
            if (rk != null && ru != null && rs != null) {
                Intent ri = new Intent(c, ReadReceiver.class).setAction(ReadReceiver.ACT).putExtra("nid", id).putExtra("rk", rk).putExtra("ru", ru).putExtra("rs", rs);
                PendingIntent rp = PendingIntent.getBroadcast(c, id, ri, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
                nb.addAction(new Notification.Action.Builder(null, Tx.s(c, "markRead"), rp).build());
            }
            ((NotificationManager) c.getSystemService(NOTIFICATION_SERVICE)).notify(id, nb.build());
            return true;
        } catch (Exception e) { Log.w(TAG, "notificação falhou: " + e); return false; }
    }
}
