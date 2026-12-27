// TradingMiu — app de desktop em Rust (Tauri 2). Sem janela de console no Windows.
#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

fn main() {
    tradingmiu_lib::run()
}
