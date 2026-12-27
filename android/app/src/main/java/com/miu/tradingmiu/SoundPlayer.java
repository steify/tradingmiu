package com.miu.tradingmiu;

import android.content.Context;
import android.content.SharedPreferences;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.media.audiofx.LoudnessEnhancer;

/**
 * Sons dos alertas pelo volume de MÍDIA (tocam mesmo com o celular no vibrar).
 * Volume: 1 = original, 2 = dobro (acima de 1 usa LoudnessEnhancer). Preferências gravadas pelo app (setSoundPrefs)
 * valem também para o push com o app fechado.
 */
final class SoundPlayer {
    private SoundPlayer() {}
    static SharedPreferences prefs(Context c) { return c.getSharedPreferences("tm", Context.MODE_PRIVATE); }

    static void savePrefs(Context c, float vol, boolean mute, String file, int times) {
        SharedPreferences.Editor e = prefs(c).edit().putFloat("snd_vol", vol).putBoolean("snd_mute", mute);
        if (file != null && !file.isEmpty()) e.putString("snd_file", file);
        if (times > 0) e.putInt("snd_times", times);
        e.apply();
    }

    /** Som do push (app fechado): usa o som/volume/repetição padrão escolhidos no app. Devolve false se "sem som". */
    static boolean playDefault(Context c) {
        SharedPreferences p = prefs(c);
        if (p.getBoolean("snd_mute", false)) return false;
        float vol = p.getFloat("snd_vol", 0.5f) * 2f;
        if (vol <= 0) return false;
        return play(c, p.getString("snd_file", "classic-1-thin.mp3"), vol, p.getInt("snd_times", 1));
    }

    /** Som escolhido no alerta (vem no push): chave do app → arquivo pelo mapa que o app guarda (setSoundMap). */
    static boolean playKey(Context c, String key, boolean on, int times) {
        SharedPreferences p = prefs(c);
        if (!on || p.getBoolean("snd_mute", false)) return false;
        float vol = p.getFloat("snd_vol", 0.5f) * 2f;
        if (vol <= 0) return false;
        String file = null;
        try { org.json.JSONObject m = new org.json.JSONObject(p.getString("snd_map", "{}")); file = m.optString(key, null); } catch (Exception ignored) {}
        if (file == null || file.isEmpty()) return playDefault(c);
        return play(c, file, vol, times);
    }
    static void saveMap(Context c, String json) { prefs(c).edit().putString("snd_map", json).apply(); }

    static boolean play(final Context c, final String file, final float vol, final int times) {
        if (file == null || !file.matches("[a-zA-Z0-9._-]+\\.mp3")) return false;
        try {
            final Context app = c.getApplicationContext();
            final int[] left = {Math.max(1, Math.min(5, times))};
            final MediaPlayer mp = new MediaPlayer();
            mp.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
            AssetFileDescriptor fd = app.getAssets().openFd("www/sounds/" + file);
            mp.setDataSource(fd.getFileDescriptor(), fd.getStartOffset(), fd.getLength()); fd.close();
            mp.prepare();
            float v = Math.min(1f, vol); mp.setVolume(v, v);
            LoudnessEnhancer le = null;
            if (vol > 1f) { try { le = new LoudnessEnhancer(mp.getAudioSessionId()); le.setTargetGain((int) (2000 * Math.log10(vol))); le.setEnabled(true); } catch (Exception e) { le = null; } }
            final LoudnessEnhancer fle = le;
            mp.setOnCompletionListener(m -> {
                if (--left[0] > 0) { new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> { try { m.seekTo(0); m.start(); } catch (Exception e) { m.release(); } }, 250); }
                else { try { if (fle != null) fle.release(); } catch (Exception e) {} m.release(); }
            });
            mp.start();
            return true;
        } catch (Exception e) { return false; }
    }
}
