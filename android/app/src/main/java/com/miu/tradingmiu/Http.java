package com.miu.tradingmiu;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

/** HTTP simples para as APIs públicas, com o mesmo cuidado do app Windows com os limites da Binance. */
final class Http {
    static final class Res { int status; String body = ""; int retryAfter; }
    private static final Set<String> ALLOWED = new HashSet<>(Arrays.asList(
        "fapi.binance.com", "dapi.binance.com", "api.binance.com", "api.bybit.com", "www.okx.com", "api.bitget.com", "open-api.bingx.com", "api.coingecko.com",
        "query1.finance.yahoo.com", "economic-calendar.tradingview.com",
        "api.coinbase.com", "api.binance.us", "api.alternative.me", "gamma-api.polymarket.com", "clob.polymarket.com", "api.elections.kalshi.com", "api.bcb.gov.br",
        "api.upbit.com", "api.gateio.ws", "api.kucoin.com", "api.mexc.com", "contract.mexc.com", "api.huobi.pro", "api.crypto.com", "api-pub.bitfinex.com", "api.kraken.com", "api.gemini.com", "api.deepcoin.com", "api.poloniex.com", "api.foxbit.com.br", "api.mercadobitcoin.net", "sapi.xt.com", "www.deribit.com", "api.geckoterminal.com", "fapi.asterdex.com", "api.primexbt.com",
        "tradingmiu.steify.com"));
    private static volatile long binanceBlockedUntil = 0;

    static Res get(String url) {
        Res r = new Res();
        try {
            URL u = new URL(url);
            String host = u.getHost();
            if (!"https".equals(u.getProtocol()) || !ALLOWED.contains(host)) { r.status = 403; return r; }
            boolean bn = host.endsWith("binance.com");
            if (bn && System.currentTimeMillis() < binanceBlockedUntil) { r.status = 418; r.retryAfter = (int) ((binanceBlockedUntil - System.currentTimeMillis()) / 1000); return r; }
            HttpURLConnection c = (HttpURLConnection) u.openConnection();
            c.setConnectTimeout(10000); c.setReadTimeout(15000);
            if (host.equals("economic-calendar.tradingview.com")) {   // o calendário do TradingView só responde a pedidos com essa origem
                c.setRequestProperty("Origin", "https://www.tradingview.com"); c.setRequestProperty("Referer", "https://www.tradingview.com/");
                c.setRequestProperty("User-Agent", "Mozilla/5.0");
            } else c.setRequestProperty("User-Agent", host.endsWith("yahoo.com") ? "Mozilla/5.0" : "TradingMiu");
            r.status = c.getResponseCode();
            if (bn && (r.status == 418 || r.status == 429)) {
                int ra = 60; try { ra = Integer.parseInt(c.getHeaderField("Retry-After")); } catch (Exception ignored) {}
                binanceBlockedUntil = System.currentTimeMillis() + ra * 1000L; r.retryAfter = ra; c.disconnect(); return r;
            }
            InputStream in = r.status >= 400 ? c.getErrorStream() : c.getInputStream();
            if (in != null) {
                ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] buf = new byte[16384]; int n;
                while ((n = in.read(buf)) > 0) o.write(buf, 0, n);
                in.close(); r.body = o.toString("UTF-8");
            }
            c.disconnect();
        } catch (Exception e) { r.status = 0; r.body = String.valueOf(e.getMessage()); }
        return r;
    }

    /** consulta pública da Hyperliquid (só aceita POST) */
    static Res hyperliquid(String json) {
        Res r = new Res();
        try {
            HttpURLConnection c = (HttpURLConnection) new URL("https://api.hyperliquid.xyz/info").openConnection();
            c.setConnectTimeout(10000); c.setReadTimeout(15000); c.setRequestMethod("POST"); c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json"); c.setRequestProperty("User-Agent", "TradingMiu");
            try (java.io.OutputStream o = c.getOutputStream()) { o.write(json.getBytes("UTF-8")); }
            r.status = c.getResponseCode(); InputStream in = r.status >= 400 ? c.getErrorStream() : c.getInputStream();
            if (in != null) { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] buf = new byte[16384]; int n; while ((n = in.read(buf)) > 0) o.write(buf, 0, n); in.close(); r.body = o.toString("UTF-8"); }
            c.disconnect();
        } catch (Exception e) { r.status = 0; r.body = String.valueOf(e.getMessage()); }
        return r;
    }

    /* 0.45.0 — trade: chamada assinada às corretoras (CCXT no app). Só HTTPS e só domínios das corretoras suportadas.
       A chave vai nos cabeçalhos que o próprio app montou; nada passa pelo servidor do TradingMiu. */
    /* 0.46.0: todas as corretoras do CCXT — domínios das APIs vêm de www/vendor/ccxt-hosts.json (gerado do CCXT) */
    private static java.util.Set<String> XHOSTS = null;
    static synchronized void loadHosts(android.content.Context c) {
        if (XHOSTS != null) return; XHOSTS = new java.util.HashSet<>();
        try (InputStream in = c.getAssets().open("www/vendor/ccxt-hosts.json")) {
            ByteArrayOutputStream out = new ByteArrayOutputStream(); byte[] buf = new byte[8192]; int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            org.json.JSONArray a = new org.json.JSONArray(out.toString("UTF-8"));
            for (int i = 0; i < a.length(); i++) XHOSTS.add(a.getString(i).toLowerCase());
        } catch (Exception e) { /* sem lista: nenhuma corretora */ }
    }
    static Res xfetch(String url, String method, String headersJson, String body) {
        Res r = new Res();
        try {
            URL u = new URL(url);
            if (!"https".equals(u.getProtocol()) || XHOSTS == null || !XHOSTS.contains(u.getHost().toLowerCase())) { r.status = 0; r.body = "corretora não permitida"; return r; }
            String m = method == null ? "GET" : method.toUpperCase();
            if (!m.matches("GET|POST|PUT|DELETE")) { r.status = 0; r.body = "método inválido"; return r; }
            HttpURLConnection c = (HttpURLConnection) u.openConnection();
            c.setConnectTimeout(10000); c.setReadTimeout(20000); c.setRequestMethod(m);
            c.setInstanceFollowRedirects(false);   // a chave da API vai em cabeçalhos: num redirecionamento ela iria junto para outro servidor
            if (headersJson != null && !headersJson.isEmpty()) {
                org.json.JSONObject h = new org.json.JSONObject(headersJson);
                java.util.Iterator<String> it = h.keys();
                while (it.hasNext()) { String k = it.next(); c.setRequestProperty(k, h.optString(k)); }
            }
            if (body != null && !body.isEmpty() && !"GET".equals(m)) {
                c.setDoOutput(true);
                try (java.io.OutputStream os = c.getOutputStream()) { os.write(body.getBytes(java.nio.charset.StandardCharsets.UTF_8)); }
            }
            r.status = c.getResponseCode();
            InputStream in = r.status >= 400 ? c.getErrorStream() : c.getInputStream();
            if (in != null) {
                ByteArrayOutputStream out = new ByteArrayOutputStream(); byte[] buf = new byte[8192]; int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                r.body = out.toString("UTF-8"); in.close();
            }
            c.disconnect();
        } catch (Exception e) { r.status = 0; r.body = String.valueOf(e.getMessage()); }
        return r;
    }
}
