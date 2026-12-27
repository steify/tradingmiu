package com.miu.tradingmiu;

import android.content.Context;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import java.nio.charset.StandardCharsets;
import java.security.KeyStore;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Cofre das chaves de API das corretoras (0.45.0): ficam SÓ neste aparelho, criptografadas com AES-GCM por uma chave do
 * Android Keystore (não sai do aparelho e não vai no backup). O texto cifrado fica nas preferências privadas do app.
 */
final class Vault {
    private static final String ALIAS = "tm-vault-v1", PREFS = "tm-vault";
    private Vault() {}

    private static SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore"); ks.load(null);
        if (ks.containsAlias(ALIAS)) return ((KeyStore.SecretKeyEntry) ks.getEntry(ALIAS, null)).getSecretKey();
        KeyGenerator kg = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        kg.init(new KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256).build());
        return kg.generateKey();
    }

    static boolean ok(String name) { return name != null && name.matches("[\\w:.-]{1,80}"); }

    static boolean put(Context c, String name, String value) {
        if (!ok(name) || value == null || value.length() > 20000) return false;
        try {
            Cipher ci = Cipher.getInstance("AES/GCM/NoPadding"); ci.init(Cipher.ENCRYPT_MODE, key());
            byte[] iv = ci.getIV(), ct = ci.doFinal(value.getBytes(StandardCharsets.UTF_8));
            String v = Base64.encodeToString(iv, Base64.NO_WRAP) + ":" + Base64.encodeToString(ct, Base64.NO_WRAP);
            return prefs(c).edit().putString(name, v).commit();
        } catch (Exception e) { return false; }
    }

    static String get(Context c, String name) {
        if (!ok(name)) return null;
        String v = prefs(c).getString(name, null); if (v == null) return null;
        try {
            String[] p = v.split(":", 2);
            Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
            ci.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(p[0], Base64.NO_WRAP)));
            return new String(ci.doFinal(Base64.decode(p[1], Base64.NO_WRAP)), StandardCharsets.UTF_8);
        } catch (Exception e) { return null; }
    }

    static boolean del(Context c, String name) { return ok(name) && prefs(c).edit().remove(name).commit(); }

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }
}
