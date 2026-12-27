package com.miu.tradingmiu;

import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.support.v4.media.MediaBrowserCompat;
import android.support.v4.media.MediaDescriptionCompat;
import android.support.v4.media.MediaMetadataCompat;
import android.support.v4.media.session.MediaSessionCompat;
import android.support.v4.media.session.PlaybackStateCompat;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.media.MediaBrowserServiceCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.Callable;

/**
 * 0.54.0: cotações no Android Auto como "app de mídia".
 * O Android Auto atual só mostra apps de fora da Play Store (com "Fontes desconhecidas") se forem de mídia, de mensagem
 * ou "estacionado"; apps feitos com a biblioteca de carros (CarService/QuotesScreen) só aparecem instalados pela Play.
 * Aqui a lista escolhida no celular vira uma grade de figuras com 3 cards cada (CarCards) ou uma lista de "faixas":
 * título = ativo e preço, subtítulo = variação do dia.
 * Tocar num ativo mostra-o na tela "tocando agora", atualizado a cada 10 s. Nada é reproduzido.
 */
public class QuotesMediaService extends MediaBrowserServiceCompat {
    static final String ROOT = "tm_root", TAG = "TradingMiuCarMedia";
    /** id dos grupos da grade; título em branco (espaço rígido: vazio faria o carro escrever um texto padrão) */
    private static final String BLOCK = "tm-block:", BLANK = "\u00A0";
    private static final long REFRESH_MS = 10_000;
    private MediaSessionCompat session;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final ExecutorService pool = Executors.newFixedThreadPool(6), coord = Executors.newSingleThreadExecutor();
    private final List<QuotesScreen.Q> items = new ArrayList<>();
    private String listName = "TradingMiu", current = null;
    private volatile boolean busy;
    private final Runnable tickR = this::tick;

    @Override public void onCreate() {
        super.onCreate();
        session = new MediaSessionCompat(this, "TradingMiuQuotes");
        session.setCallback(new MediaSessionCompat.Callback() {
            @Override public void onPlayFromMediaId(String id, Bundle extras) { current = id; showCurrent(); }
            @Override public void onPlay() { showCurrent(); }
            @Override public void onPause() { setState(PlaybackStateCompat.STATE_PAUSED); }
            @Override public void onStop() { current = null; setState(PlaybackStateCompat.STATE_STOPPED); }
        });
        setState(PlaybackStateCompat.STATE_NONE);
        session.setActive(true);
        setSessionToken(session.getSessionToken());
        loadList(); tick();
        Log.i(TAG, "serviço de cotações para o carro iniciado");
    }

    @Override public void onDestroy() { main.removeCallbacksAndMessages(null); pool.shutdownNow(); coord.shutdownNow(); session.release(); super.onDestroy(); }

    @Nullable @Override public BrowserRoot onGetRoot(@NonNull String pkg, int uid, @Nullable Bundle hints) {
        Bundle ex = new Bundle();
        /* 0.54.4: grade de cartões coloridos (padrão; mais ativos por tela, linhas mais baixas) ou lista */
        int st = grid() ? 2 : 1;
        ex.putInt("android.media.browse.CONTENT_STYLE_PLAYABLE_HINT", st);
        ex.putInt("android.media.browse.CONTENT_STYLE_BROWSABLE_HINT", st);
        return new BrowserRoot(ROOT, ex);
    }

    @Override public void onLoadChildren(@NonNull String parentId, @NonNull Result<List<MediaBrowserCompat.MediaItem>> result) {
        List<MediaBrowserCompat.MediaItem> out = new ArrayList<>();
        if (ROOT.equals(parentId)) {
            synchronized (items) {
                if (grid()) {   // 3 cards por figura; o texto embaixo sairia repetido, então o título vai em branco
                    int n = 0;
                    for (List<QuotesScreen.Q> b : CarCards.blocks(items)) {
                        MediaDescriptionCompat.Builder d = new MediaDescriptionCompat.Builder().setMediaId(BLOCK + n).setTitle(BLANK);
                        Uri ic = figure(b, n++); if (ic != null) d.setIconUri(ic); else d.setTitle(names(b));
                        out.add(new MediaBrowserCompat.MediaItem(d.build(), MediaBrowserCompat.MediaItem.FLAG_PLAYABLE));
                    }
                } else for (QuotesScreen.Q q : items) {
                    MediaDescriptionCompat.Builder d = new MediaDescriptionCompat.Builder().setMediaId(q.sym).setTitle(title(q)).setSubtitle(sub(q));
                    Uri ic = figure(java.util.Collections.singletonList(q), -1); if (ic != null) d.setIconUri(ic);
                    out.add(new MediaBrowserCompat.MediaItem(d.build(), MediaBrowserCompat.MediaItem.FLAG_PLAYABLE));
                }
            }
            if (out.isEmpty()) out.add(new MediaBrowserCompat.MediaItem(new MediaDescriptionCompat.Builder().setMediaId("empty")
                .setTitle(Tx.s(this, "noSyms")).setSubtitle(Tx.s(this, "noSymsSub")).build(), 0));
        }
        result.sendResult(out);
    }

    private boolean grid() { return !"list".equals(getSharedPreferences("car", MODE_PRIVATE).getString("style", "grid")); }
    private static String title(QuotesScreen.Q q) { return q.name + "   " + q.price; }

    private static String names(List<QuotesScreen.Q> b) { StringBuilder o = new StringBuilder(); for (QuotesScreen.Q q : b) o.append(o.length() > 0 ? " · " : "").append(q.name); return o.toString(); }

    /** figura de um grupo de ativos (n = posição na grade) ou de um ativo só, no modo lista (n = -1); o nome do arquivo muda com os preços, para o carro não usar figura velha */
    @Nullable private Uri figure(List<QuotesScreen.Q> block, int n) {
        try {
            File dir = new File(getCacheDir(), "car"); if (!dir.exists() && !dir.mkdirs()) return null;
            StringBuilder key = new StringBuilder(); for (QuotesScreen.Q q : block) key.append(q.sym).append('|').append(q.name).append('|').append(q.price).append('|').append(CarCards.pct(q.pct)).append('\n');
            String pre = (n < 0 ? "s_" + block.get(0).sym.replaceAll("[^A-Za-z0-9]", "_") : "g" + n) + "-", fn = pre + Integer.toHexString(key.toString().hashCode()) + ".png";
            File f = new File(dir, fn);
            if (!f.exists()) {
                Bitmap b = n < 0 ? CarCards.single(block.get(0)) : CarCards.draw(block); File tmp = new File(dir, fn + ".tmp");
                try (FileOutputStream o = new FileOutputStream(tmp)) { b.compress(Bitmap.CompressFormat.PNG, 100, o); }
                b.recycle(); if (!tmp.renameTo(f)) return null;
            }
            /* apaga as figuras antigas deste grupo e as de versões anteriores do app */
            File[] old = dir.listFiles();
            if (old != null) for (File x : old) if (!x.getName().equals(fn) && (x.getName().startsWith(pre) || !x.getName().matches("(g\\d+|s_.*)-.*")) && System.currentTimeMillis() - x.lastModified() > 120_000) x.delete();
            return Uri.parse("content://" + CarIconProvider.AUTH + "/" + fn);
        } catch (Exception e) { Log.w(TAG, "figura do cartão: " + e); return null; }
    }
    private static String sub(QuotesScreen.Q q) {
        if (Double.isNaN(q.pct)) return q.sym;
        return (q.pct >= 0 ? "▲ +" : "▼ ") + QuotesScreen.fmt(q.pct, 2) + "%   " + q.sym;
    }

    private void setState(int st) {
        session.setPlaybackState(new PlaybackStateCompat.Builder()
            .setActions(PlaybackStateCompat.ACTION_PLAY_FROM_MEDIA_ID | PlaybackStateCompat.ACTION_PLAY | PlaybackStateCompat.ACTION_PAUSE | PlaybackStateCompat.ACTION_STOP)
            .setState(st, 0, 0f).build());
    }

    private void showCurrent() {
        if (current == null) return;
        MediaMetadataCompat.Builder m = new MediaMetadataCompat.Builder().putString(MediaMetadataCompat.METADATA_KEY_MEDIA_ID, current);
        synchronized (items) {
            if (current.startsWith(BLOCK)) {   // figura com 3 cards: um ativo por linha
                List<List<QuotesScreen.Q>> bs = CarCards.blocks(items); int n = Integer.parseInt(current.substring(BLOCK.length()));
                if (n >= bs.size()) return;
                List<QuotesScreen.Q> b = bs.get(n); String[] keys = {MediaMetadataCompat.METADATA_KEY_TITLE, MediaMetadataCompat.METADATA_KEY_ARTIST, MediaMetadataCompat.METADATA_KEY_ALBUM};
                for (int i = 0; i < b.size(); i++) m.putString(keys[i], title(b.get(i)) + "   " + CarCards.pct(b.get(i).pct));
                Uri ic = figure(b, n); if (ic != null) m.putString(MediaMetadataCompat.METADATA_KEY_ALBUM_ART_URI, ic.toString());
            } else {
                QuotesScreen.Q f = null; for (QuotesScreen.Q q : items) if (q.sym.equals(current)) f = q;
                if (f == null) return;
                m.putString(MediaMetadataCompat.METADATA_KEY_TITLE, title(f)).putString(MediaMetadataCompat.METADATA_KEY_ARTIST, sub(f)).putString(MediaMetadataCompat.METADATA_KEY_ALBUM, listName);
            }
        }
        session.setMetadata(m.build());
        setState(PlaybackStateCompat.STATE_PAUSED);
    }

    /** a mesma lista que o celular envia para o carro (preferência "car" → "list") */
    private void loadList() {
        SharedPreferences p = getSharedPreferences("car", MODE_PRIVATE);
        List<QuotesScreen.Q> nl = new ArrayList<>();
        try {
            JSONObject j = new JSONObject(p.getString("list", "{}"));
            listName = j.optString("name", "TradingMiu");
            JSONArray a = j.optJSONArray("symbols");
            if (a != null) for (int i = 0; i < a.length() && nl.size() < 60; i++) {
                JSONObject o = a.getJSONObject(i), fd = o.optJSONObject("feed");
                QuotesScreen.Q q = new QuotesScreen.Q(); q.sym = o.optString("sym"); q.name = o.optString("name", q.sym);
                if (fd != null) { q.src = fd.optString("src"); q.s = fd.optString("s"); q.car = fd.optJSONObject("car"); }
                synchronized (items) { for (QuotesScreen.Q old : items) if (old.sym.equals(q.sym)) { q.price = old.price; q.pct = old.pct; } }
                nl.add(q);
            }
        } catch (Exception ignored) {}
        synchronized (items) { items.clear(); items.addAll(nl); }
    }

    private void tick() {
        loadList();
        if (busy) { main.postDelayed(tickR, REFRESH_MS); return; }
        busy = true;
        final List<QuotesScreen.Q> snap; synchronized (items) { snap = new ArrayList<>(items); }
        try {
            coord.execute(() -> {
                List<Callable<Void>> cs = new ArrayList<>();
                for (QuotesScreen.Q q : snap) cs.add(() -> { QuotesScreen.fetch(q); return null; });
                try { pool.invokeAll(cs, 8, TimeUnit.SECONDS); } catch (Exception e) { Log.w(TAG, "rodada interrompida: " + e); }
                finally { busy = false; }
                main.post(() -> { notifyChildrenChanged(ROOT); if (current != null) showCurrent(); main.removeCallbacks(tickR); main.postDelayed(tickR, REFRESH_MS); });
            });
        } catch (Exception e) { busy = false; main.postDelayed(tickR, REFRESH_MS); }
    }
}
