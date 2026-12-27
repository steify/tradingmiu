package com.miu.tradingmiu;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;

import java.io.File;
import java.io.FileNotFoundException;

/**
 * 0.54.4: entrega ao Android Auto as figuras dos cartões de cotação (PNG gerados pelo QuotesMediaService
 * em cache/car). Só lê arquivos dessa pasta; o nome do arquivo muda junto com o preço, para o carro não usar figura velha.
 */
public class CarIconProvider extends ContentProvider {
    static final String AUTH = "com.miu.tradingmiu.caricons";
    @Override public boolean onCreate() { return true; }
    @Nullable @Override public ParcelFileDescriptor openFile(@NonNull Uri uri, @NonNull String mode) throws FileNotFoundException {
        String n = uri.getLastPathSegment();
        if (n == null || !n.matches("[A-Za-z0-9_.-]+\\.png")) throw new FileNotFoundException();
        File f = new File(new File(getContext().getCacheDir(), "car"), n);
        if (!f.exists()) throw new FileNotFoundException();
        return ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY);
    }
    @Nullable @Override public String getType(@NonNull Uri uri) { return "image/png"; }
    @Nullable @Override public Cursor query(@NonNull Uri u, @Nullable String[] p, @Nullable String s, @Nullable String[] a, @Nullable String o) { return null; }
    @Nullable @Override public Uri insert(@NonNull Uri u, @Nullable ContentValues v) { return null; }
    @Override public int delete(@NonNull Uri u, @Nullable String s, @Nullable String[] a) { return 0; }
    @Override public int update(@NonNull Uri u, @Nullable ContentValues v, @Nullable String s, @Nullable String[] a) { return 0; }
}
