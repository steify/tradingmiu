package com.miu.tradingmiu;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;

import java.util.ArrayList;
import java.util.List;

/**
 * Figuras da grade de cotações no Android Auto.
 * O Android Auto dá a cada item da grade uma célula quadrada, da largura da coluna, e o app não controla essa altura. Por isso cada
 * figura leva 3 cards baixos empilhados: com 3 colunas, a tela mostra 3 × 3 ativos.
 */
final class CarCards {
    static final int ROWS = 3, COLS = 3;
    private static final int S = 480, GAP = 12;
    private static final int UP = 0xFF089981, DOWN = 0xFFF23645, BG = 0xFF131722, FG = 0xFFE6E9F0, MUTED = 0xFF9AA0AE;

    private CarCards() {}

    /** Separa a lista em figuras, de modo que a leitura siga por linha: 1 2 3 em cima, 4 5 6 no meio, 7 8 9 embaixo. */
    static <T> List<List<T>> blocks(List<T> items) {
        List<List<T>> out = new ArrayList<>();
        for (int page = 0; page < items.size(); page += ROWS * COLS)
            for (int c = 0; c < COLS && page + c < items.size(); c++) {
                List<T> b = new ArrayList<>();
                for (int r = 0; r < ROWS && page + r * COLS + c < items.size(); r++) b.add(items.get(page + r * COLS + c));
                out.add(b);
            }
        return out;
    }

    static String pct(double v) { return Double.isNaN(v) ? "" : (v >= 0 ? "▲ +" : "▼ ") + QuotesScreen.fmt(v, 2) + "%"; }

    static Bitmap draw(List<QuotesScreen.Q> block) {
        Bitmap b = Bitmap.createBitmap(S, S, Bitmap.Config.ARGB_8888); Canvas c = new Canvas(b);
        float h = (S - GAP * (ROWS - 1)) / (float) ROWS;
        for (int i = 0; i < block.size() && i < ROWS; i++) card(c, block.get(i), i * (h + GAP), h);
        return b;
    }

    /** figura quadrada de um ativo só, para o modo lista */
    static Bitmap single(QuotesScreen.Q q) {
        final int W = 256; Bitmap b = Bitmap.createBitmap(W, W, Bitmap.Config.ARGB_8888); Canvas c = new Canvas(b);
        boolean na = Double.isNaN(q.pct); int col = na ? MUTED : (q.pct >= 0 ? UP : DOWN); RectF box = new RectF(0, 0, W, W);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setColor(BG); c.drawRoundRect(box, 28, 28, p);
        p.setColor((col & 0x00FFFFFF) | 0x33000000); c.drawRoundRect(box, 28, 28, p);
        p.setColor(col); c.drawRoundRect(new RectF(0, W - 18, W, W), 9, 9, p);
        p.setTextAlign(Paint.Align.CENTER);
        p.setTypeface(Typeface.DEFAULT_BOLD); p.setColor(FG); fit(p, q.name, 64, W - 24); c.drawText(q.name, W / 2f, 84, p);
        p.setTypeface(Typeface.DEFAULT); fit(p, q.price, 52, W - 24); c.drawText(q.price, W / 2f, 154, p);
        String pc = na ? "—" : pct(q.pct); p.setTypeface(Typeface.DEFAULT_BOLD); p.setColor(col); fit(p, pc, 46, W - 24); c.drawText(pc, W / 2f, 218, p);
        return b;
    }

    private static void card(Canvas c, QuotesScreen.Q q, float y, float h) {
        boolean na = Double.isNaN(q.pct); int col = na ? MUTED : (q.pct >= 0 ? UP : DOWN);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); RectF box = new RectF(0, y, S, y + h);
        p.setColor(BG); c.drawRoundRect(box, 22, 22, p);
        p.setColor((col & 0x00FFFFFF) | 0x33000000); c.drawRoundRect(box, 22, 22, p);
        p.setColor(col); c.drawRoundRect(new RectF(12, y + 22, 20, y + h - 22), 4, 4, p);
        final float left = 36, right = S - 20; float room = right - left, low = room;
        String pc = pct(q.pct);
        /* nome comprido: a variação desce para a linha do preço, em vez de encolher o nome */
        p.setTypeface(Typeface.DEFAULT_BOLD); p.setTextSize(42); float pw = pc.isEmpty() ? 0 : p.measureText(pc) + 18;
        p.setTextSize(52); boolean below = p.measureText(q.name) * 0.8f > room - pw;
        if (!pc.isEmpty()) {
            p.setTypeface(Typeface.DEFAULT_BOLD); p.setTextAlign(Paint.Align.RIGHT); p.setColor(col); fit(p, pc, 42, room * 0.55f);
            c.drawText(pc, right, y + (below ? 124 : 58), p); if (below) low -= p.measureText(pc) + 18; else room -= p.measureText(pc) + 18;
        }
        p.setTextAlign(Paint.Align.LEFT); p.setColor(FG);
        p.setTypeface(Typeface.DEFAULT_BOLD); fit(p, q.name, 52, room); c.drawText(q.name, left, y + 60, p);
        p.setTypeface(Typeface.DEFAULT); fit(p, q.price, 64, low); c.drawText(q.price, left, y + 128, p);
    }

    private static void fit(Paint p, String s, float size, float max) { p.setTextSize(size); float w = p.measureText(s); if (w > max) p.setTextSize(size * max / w); }
}
