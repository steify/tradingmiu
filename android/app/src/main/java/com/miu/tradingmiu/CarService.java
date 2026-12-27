package com.miu.tradingmiu;

import android.content.Intent;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.car.app.CarAppService;
import androidx.car.app.Screen;
import androidx.car.app.Session;
import androidx.car.app.validation.HostValidator;

/** Entrada do Android Auto. Instalado fora da Play Store, só aparece com "Fontes desconhecidas" ligado nas opções de desenvolvedor do Android Auto. */
public class CarService extends CarAppService {
    @NonNull @Override public HostValidator createHostValidator() { return HostValidator.ALLOW_ALL_HOSTS_VALIDATOR; }

    @Override public void onCreate() { super.onCreate(); getSharedPreferences("tm", MODE_PRIVATE).edit().putLong("car_last", System.currentTimeMillis()).apply(); Log.i(QuotesScreen.TAG, "CarService criado (Android Auto conectou ao app)"); }

    @NonNull @Override public Session onCreateSession() {
        Log.i(QuotesScreen.TAG, "sessão do Android Auto criada");
        return new Session() {
            @NonNull @Override public Screen onCreateScreen(@NonNull Intent intent) { return new QuotesScreen(getCarContext()); }
        };
    }
}
