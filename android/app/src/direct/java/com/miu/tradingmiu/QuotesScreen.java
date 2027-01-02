package com.miu.tradingmiu;

import android.content.SharedPreferences;
import android.os.Handler;
import android.os.Looper;
import android.text.SpannableString;
import android.text.Spanned;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.Screen;
import androidx.car.app.constraints.ConstraintManager;
import androidx.car.app.model.Action;
import androidx.car.app.model.CarColor;
import androidx.car.app.model.ForegroundCarColorSpan;
import androidx.car.app.model.ItemList;
import androidx.car.app.model.ListTemplate;
import androidx.car.app.model.Row;
import androidx.car.app.model.Template;
import androidx.lifecycle.DefaultLifecycleObserver;
import androidx.lifecycle.LifecycleOwner;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.NumberFormat;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

import android.util.Log;

/** Lista de cotações no carro: a mesma lista aberta no celular, com preço e variação do dia (vela diária, como no app). */
public class QuotesScreen extends Screen implements DefaultLifecycleObserver {
    private static final long REFRESH_MS = 10_000;
    static final class Q { String sym, name, src, s; JSONObject car; String price = "…"; double pct = Double.NaN; }

    private final Handler main = new Handler(Looper.getMainLooper());
    static final String TAG = "TradingMiuCar";
    /* buscas em paralelo num grupo de threads; a rodada é coordenada por outra thread (a coordenadora nunca ocupa o grupo
       e espera com prazo — antes ela rodava dentro do mesmo grupo e esperava sem prazo, o que podia travar a lista) */
    private final ExecutorService pool = Executors.newFixedThreadPool(6);
    private final ExecutorService coord = Executors.newSingleThreadExecutor();
    private volatile boolean busy;
    private final Runnable tickR = this::tick;
    private final List<Q> items = new ArrayList<>();
    private String listName = "TradingMiu";
    private boolean running;

    QuotesScreen(@NonNull CarContext c) { super(c); getLifecycle().addObserver(this); }

    @Override public void onStart(@NonNull LifecycleOwner o) { Log.i(TAG, "tela de cotações aberta no carro"); running = true; main.removeCallbacks(tickR); loadList(); tick(); }
    @Override public void onStop(@NonNull LifecycleOwner o) { Log.i(TAG, "tela de cotações fechada"); running = false; main.removeCallbacksAndMessages(null); }
    @Override public void onDestroy(@NonNull LifecycleOwner o) { pool.shutdownNow(); coord.shutdownNow(); }

    private int limit() {
        try { return Math.min(40, getCarContext().getCarService(ConstraintManager.class).getContentLimit(ConstraintManager.CONTENT_LIMIT_TYPE_LIST)); }
        catch (Exception e) { return 6; }
    }

    private void loadList() {
        Map<String, Q> old = new HashMap<>(); for (Q q : items) old.put(q.sym, q);   // mantém o último preço enquanto a nova rodada não chega
        items.clear();
        SharedPreferences p = getCarContext().getSharedPreferences("car", CarContext.MODE_PRIVATE);
        try {
            JSONObject j = new JSONObject(p.getString("list", "{}"));
            listName = j.optString("name", "TradingMiu");
            JSONArray a = j.optJSONArray("symbols"); if (a == null) return;
            int max = limit();
            for (int i = 0; i < a.length() && items.size() < max; i++) {
                JSONObject o = a.getJSONObject(i), f = o.optJSONObject("feed");
                Q q = new Q(); q.sym = o.optString("sym"); q.name = o.optString("name", q.sym);
                if (f != null) { q.src = f.optString("src"); q.s = f.optString("s"); q.car = f.optJSONObject("car"); }
                Q pv = old.get(q.sym); if (pv != null) { q.price = pv.price; q.pct = pv.pct; }
                items.add(q);
            }
        } catch (Exception ignored) {}
    }

    private void tick() {
        if (!running) return;
        loadList();   // acompanha a lista escolhida no celular
        if (busy) { main.postDelayed(tickR, REFRESH_MS); return; }   // a rodada anterior ainda não terminou: não sobrepõe
        busy = true;
        final List<Q> snap = new ArrayList<>(items);
        try {
            coord.execute(() -> {
                List<Callable<Void>> cs = new ArrayList<>();
                for (Q q : snap) cs.add(() -> { fetch(q); return null; });
                try { pool.invokeAll(cs, 8, TimeUnit.SECONDS); } catch (Exception e) { Log.w(TAG, "rodada de cotações interrompida: " + e); }
                finally { busy = false; }
                main.post(() -> { if (running) { items.clear(); items.addAll(snap); invalidate(); main.removeCallbacks(tickR); main.postDelayed(tickR, REFRESH_MS); } });
            });
        } catch (Exception e) { busy = false; Log.w(TAG, "não foi possível agendar as cotações: " + e); }
    }

    /** Vela diária atual: abertura e último preço → variação do dia. */
    static void fetch(Q q) {
        if (q.src == null || q.s == null) { q.price = "—"; return; }
        try {
            String url; boolean bybit = false;
            switch (q.src) {
                case "bf": url = "https://fapi.binance.com/fapi/v1/klines?interval=1d&limit=1&symbol=" + q.s; break;
                case "bd": url = "https://dapi.binance.com/dapi/v1/klines?interval=1d&limit=1&symbol=" + q.s; break;   // COIN-M
                case "bs": url = "https://api.binance.com/api/v3/klines?interval=1d&limit=1&symbol=" + q.s; break;
                case "bu": url = "https://api.binance.us/api/v3/klines?interval=1d&limit=1&symbol=" + q.s; break;
                case "cb": {   // Coinbase Advanced: vela diária mais recente (a primeira da lista)
                    long now = System.currentTimeMillis() / 1000;
                    Http.Res y = Http.get("https://api.coinbase.com/api/v3/brokerage/market/products/" + q.s + "/candles?granularity=ONE_DAY&limit=2&start=" + (now - 2 * 86400) + "&end=" + now);
                    if (y.status != 200) return;
                    JSONObject k = new JSONObject(y.body).getJSONArray("candles").getJSONObject(0);
                    double o = k.getDouble("open"), c = k.getDouble("close");
                    q.price = fmt(c, decimals(k.getString("close"))); q.pct = o != 0 ? (c - o) / o * 100 : Double.NaN;
                    return;
                }
                case "pm": {   // Polymarket: probabilidade em %
                    Http.Res y = Http.get("https://clob.polymarket.com/midpoint?token_id=" + q.s);
                    if (y.status != 200) return;
                    q.price = fmt(new JSONObject(y.body).getDouble("mid") * 100, 1) + "%"; return;
                }
                case "ks": {   // Kalshi: meio entre compra e venda do "Sim" (centavos = %)
                    Http.Res y = Http.get("https://api.elections.kalshi.com/trade-api/v2/markets/" + q.s);
                    if (y.status != 200) return;
                    JSONObject m = new JSONObject(y.body).getJSONObject("market");
                    double v = m.optDouble("yes_ask", 0) > 0 ? (m.optDouble("yes_bid", 0) + m.optDouble("yes_ask", 0)) / 2 : m.optDouble("last_price", Double.NaN);
                    double pv = m.optDouble("previous_price", Double.NaN);
                    q.price = fmt(v, 1) + "%"; q.pct = !Double.isNaN(pv) && pv != 0 ? (v - pv) / pv * 100 : Double.NaN; return;
                }
                case "bc": {   // Banco Central: último valor da série
                    String code = "SELIC".equals(q.s) ? "432" : "CDI".equals(q.s) ? "4389" : "13522";
                    Http.Res y = Http.get("https://api.bcb.gov.br/dados/serie/bcdata.sgs." + code + "/dados/ultimos/2?formato=json");
                    if (y.status != 200) return;
                    JSONArray d = new JSONArray(y.body);
                    double c = Double.parseDouble(d.getJSONObject(d.length() - 1).getString("valor").replace(",", ".")), o = Double.parseDouble(d.getJSONObject(0).getString("valor").replace(",", "."));
                    q.price = fmt(c, 2) + "%"; q.pct = o != 0 ? (c - o) / o * 100 : Double.NaN; return;
                }
                case "fg": {   // Medo e Ganância: valor de hoje e variação sobre ontem
                    Http.Res y = Http.get("https://api.alternative.me/fng/?limit=2");
                    if (y.status != 200) return;
                    JSONArray d = new JSONObject(y.body).getJSONArray("data");
                    double c = d.getJSONObject(0).getDouble("value"), o = d.length() > 1 ? d.getJSONObject(1).getDouble("value") : c;
                    q.price = fmt(c, 0); q.pct = o != 0 ? (c - o) / o * 100 : Double.NaN;
                    return;
                }
                case "yi": url = "https://api.bybit.com/v5/market/kline?category=inverse&interval=D&limit=1&symbol=" + q.s; bybit = true; break;   // COIN-M
                case "yl": url = "https://api.bybit.com/v5/market/kline?category=linear&interval=D&limit=1&symbol=" + q.s; bybit = true; break;
                case "ys": url = "https://api.bybit.com/v5/market/kline?category=spot&interval=D&limit=1&symbol=" + q.s; bybit = true; break;
                case "yh": {   // Yahoo: último preço e variação sobre o fechamento anterior
                    Http.Res y = Http.get("https://query1.finance.yahoo.com/v8/finance/chart/" + java.net.URLEncoder.encode(q.s, "UTF-8") + "?interval=1d&range=1d");
                    if (y.status != 200) return;
                    JSONObject m = new JSONObject(y.body).getJSONObject("chart").getJSONArray("result").getJSONObject(0).getJSONObject("meta");
                    double c = m.getDouble("regularMarketPrice"), pc = m.optDouble("chartPreviousClose", Double.NaN);
                    q.price = fmt(c, Math.min(6, m.optInt("priceHint", 2))); q.pct = !Double.isNaN(pc) && pc != 0 ? (c - pc) / pc * 100 : Double.NaN;
                    return;
                }
                case "hl": {   // Hyperliquid (Brent, WTI, índices…): vela diária mais recente
                    long now = System.currentTimeMillis();
                    Http.Res y = Http.hyperliquid(new JSONObject().put("type", "candleSnapshot").put("req", new JSONObject().put("coin", q.s).put("interval", "1d").put("startTime", now - 2 * 86400_000L).put("endTime", now)).toString());
                    if (y.status != 200) return;
                    JSONArray d = new JSONArray(y.body); if (d.length() == 0) return;
                    JSONObject k = d.getJSONObject(d.length() - 1); day(q, k.getString("o"), k.getString("c")); return;
                }
                case "ok": case "oks": {   // OKX
                    Http.Res y = Http.get("https://www.okx.com/api/v5/market/candles?bar=1Dutc&limit=1&instId=" + q.s);
                    if (y.status != 200) return;
                    JSONArray k = new JSONObject(y.body).getJSONArray("data").getJSONArray(0); day(q, k.getString(1), k.getString(4)); return;
                }
                case "bg": case "bgs": {   // Bitget
                    boolean fut = "bg".equals(q.src);
                    Http.Res y = Http.get("https://api.bitget.com/api/v2/" + (fut ? "mix" : "spot") + "/market/candles?limit=2&symbol=" + q.s + (fut ? "&productType=usdt-futures&granularity=1Dutc" : "&granularity=1Dutc"));
                    if (y.status != 200) return;
                    newest(q, new JSONObject(y.body).getJSONArray("data")); return;
                }
                case "bx": {   // BingX
                    Http.Res y = Http.get("https://open-api.bingx.com/openApi/swap/v3/quote/klines?interval=1d&limit=2&symbol=" + q.s);
                    if (y.status != 200) return;
                    newest(q, new JSONObject(y.body).getJSONArray("data")); return;
                }
                case "cg": {   // CoinGecko: dominância em % e capitalização em US$
                    JSONObject g = global(); if (g == null) return;
                    JSONObject mp = g.getJSONObject("market_cap_percentage"); double tot = g.getJSONObject("total_market_cap").getDouble("usd"), btc = mp.getDouble("btc"), eth = mp.getDouble("eth");
                    if (q.s.endsWith(".D")) { q.price = fmt("BTC.D".equals(q.s) ? btc : "ETH.D".equals(q.s) ? eth : mp.getDouble("usdt"), 2); return; }
                    double v = "TOTAL2".equals(q.s) ? tot * (1 - btc / 100) : "TOTAL3".equals(q.s) ? tot * (1 - (btc + eth) / 100) : tot;
                    q.price = fmt(v / 1e9, 2) + "B";
                    if ("TOTAL".equals(q.s)) q.pct = g.optDouble("market_cap_change_percentage_24h_usd", Double.NaN);
                    return;
                }
                default: if (q.car != null) recipe(q); else q.price = "—"; return;
            }
            Http.Res r = Http.get(url);
            if ((r.status == 418 || r.status == 429) && ("bf".equals(q.src) || "bs".equals(q.src))) {   // Binance recusou o aparelho: usa a Bybit, como o app
                r = Http.get("https://api.bybit.com/v5/market/kline?category=" + ("bf".equals(q.src) ? "linear" : "spot") + "&interval=D&limit=1&symbol=" + q.s); bybit = true;
            }
            if (r.status != 200) return;
            JSONArray k = bybit ? new JSONObject(r.body).getJSONObject("result").getJSONArray("list").getJSONArray(0) : new JSONArray(r.body).getJSONArray(0);
            String close = k.getString(4); double o = Double.parseDouble(k.getString(1)), c = Double.parseDouble(close);
            q.price = fmt(c, decimals(close)); q.pct = o != 0 ? (c - o) / o * 100 : Double.NaN;
        } catch (Exception e) { Log.w(TAG, "cotação de " + q.sym + " falhou: " + e); }
    }

    /** casas decimais como na lista do app: as que a corretora usa, até um limite pelo tamanho do preço */
    private static void day(Q q, String open, String close) {
        double o = Double.parseDouble(open), c = Double.parseDouble(close), a = Math.abs(c);
        int lim = a >= 1000 ? 2 : a >= 10 ? 3 : a >= 1 ? 4 : a >= 0.01 ? 5 : a >= 0.0001 ? 7 : 8;
        q.price = fmt(c, Math.min(lim, Math.max(decimals(plain(open)), decimals(plain(close))))); q.pct = o != 0 ? (c - o) / o * 100 : Double.NaN;
    }
    private static String plain(String s) { return new java.math.BigDecimal(s).toPlainString(); }

    /** demais corretoras: segue a receita montada pelo app (carSpec em shared/exchanges.js) */
    private static final Map<String, Long> LAST = new java.util.concurrent.ConcurrentHashMap<>();
    private static void recipe(Q q) throws org.json.JSONException {
        long now = System.currentTimeMillis(), every = q.car.optLong("every", 0) * 1000; Long was = LAST.get(q.sym);
        if (every > 0 && was != null && now - was < every && !"…".equals(q.price)) return;   // fonte com limite baixo de consultas
        LAST.put(q.sym, now);
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("\\{(ms|s)-(\\d+)\\}").matcher(q.car.getString("u")); StringBuffer u = new StringBuffer();
        while (m.find()) m.appendReplacement(u, String.valueOf(("ms".equals(m.group(1)) ? now : now / 1000) - Long.parseLong(m.group(2))));
        Http.Res y = Http.get(m.appendTail(u).toString()); if (y.status != 200) return;
        String body = y.body.trim(), t = q.car.getString("t"), o = q.car.getString("o"), c = q.car.getString("c");
        Object d = body.startsWith("[") ? new JSONArray(body) : new JSONObject(body);
        for (String k : q.car.optString("p", "").split("\\.")) {
            if (k.isEmpty()) continue;
            if ("*".equals(k)) { JSONObject j = (JSONObject) d; Iterator<String> it = j.keys(); while (it.hasNext()) { String n = it.next(); if (!"last".equals(n)) { d = j.get(n); break; } } }
            else d = ((JSONObject) d).get(k);
        }
        boolean cols = q.car.optBoolean("k", false); JSONArray ts = cols ? ((JSONObject) d).getJSONArray(t) : (JSONArray) d;
        String bo = null, bc = null; double best = -1;
        for (int i = 0; i < ts.length(); i++) {
            double at = Double.parseDouble((cols ? ts.getString(i) : cell(ts.get(i), t)).replaceAll("[-T:Z]", ""));   // número ou data ISO: as duas crescem com o tempo
            if (at <= best) continue;
            best = at; bo = cols ? ((JSONObject) d).getJSONArray(o).getString(i) : cell(ts.get(i), o); bc = cols ? ((JSONObject) d).getJSONArray(c).getString(i) : cell(ts.get(i), c);
        }
        if (bo != null) day(q, bo, bc);
    }
    private static String cell(Object row, String k) throws org.json.JSONException { return row instanceof JSONArray ? ((JSONArray) row).getString(Integer.parseInt(k)) : ((JSONObject) row).getString(k); }

    /** usa a vela de horário mais recente, venha ela no começo ou no fim, como lista ou como objeto */
    private static void newest(Q q, JSONArray d) throws org.json.JSONException {
        long best = -1; String o = null, c = null;
        for (int i = 0; i < d.length(); i++) {
            JSONArray a = d.optJSONArray(i); JSONObject k = a == null ? d.getJSONObject(i) : null;
            long t = a != null ? a.getLong(0) : k.getLong("time"); if (t <= best) continue;
            best = t; o = a != null ? a.getString(1) : k.getString("open"); c = a != null ? a.getString(4) : k.getString("close");
        }
        if (o != null) day(q, o, c);
    }

    /* a mesma resposta serve para dominância e capitalização: uma consulta por minuto, por causa do limite do CoinGecko */
    private static JSONObject globalData; private static long globalAt;
    private static synchronized JSONObject global() throws org.json.JSONException {
        if (System.currentTimeMillis() - globalAt < 60_000) return globalData;
        globalAt = System.currentTimeMillis(); Http.Res y = Http.get("https://api.coingecko.com/api/v3/global");
        if (y.status == 200) globalData = new JSONObject(y.body).getJSONObject("data");
        return globalData;
    }

    private static int decimals(String s) { int i = s.indexOf('.'); return i < 0 ? 0 : s.substring(i + 1).replaceAll("0+$", "").length(); }
    static String fmt(double v, int d) { NumberFormat f = NumberFormat.getNumberInstance(Locale.getDefault()); f.setMinimumFractionDigits(d); f.setMaximumFractionDigits(d); return f.format(v); }

    @NonNull @Override public Template onGetTemplate() {
        ItemList.Builder list = new ItemList.Builder();
        for (Q q : items) {
            Row.Builder row = new Row.Builder().setTitle(q.name + "   " + q.price);
            if (!Double.isNaN(q.pct)) {
                String t = (q.pct > 0 ? "+" : "") + fmt(q.pct, 2) + "%";
                SpannableString sp = new SpannableString(t);
                sp.setSpan(ForegroundCarColorSpan.create(q.pct >= 0 ? CarColor.GREEN : CarColor.RED), 0, t.length(), Spanned.SPAN_INCLUSIVE_EXCLUSIVE);
                row.addText(sp);
            } else row.addText(q.sym);
            list.addItem(row.build());
        }
        if (items.isEmpty()) list.setNoItemsMessage(Tx.s(getCarContext(), "carEmpty"));
        return new ListTemplate.Builder().setSingleList(list.build()).setTitle(listName).setHeaderAction(Action.APP_ICON).build();
    }
}
