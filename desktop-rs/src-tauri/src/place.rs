//! Onde cada janela estava: posição, tamanho e MONITOR, para reabrir no mesmo lugar com mais de uma tela.
//! Posições em pixels físicos: a posição lógica é ambígua quando os monitores têm escalas diferentes (100% e 150%).
use serde::{Deserialize, Serialize};
use tauri::window::Monitor;

/// monitor em pixels físicos da área de trabalho
#[derive(Clone, Default, Debug, PartialEq, Serialize, Deserialize)]
pub struct Mon { #[serde(default)] pub name: String, pub x: f64, pub y: f64, pub width: f64, pub height: f64, pub scale: f64 }
/// x/y: físicos, canto da janela; width/height: lógicos, área interna. São os da janela normal (não maximizada);
/// `mon` é o monitor em que ela está agora, maximizada ou não.
#[derive(Clone, Default, Debug, PartialEq, Serialize, Deserialize)]
pub struct Place { pub x: f64, pub y: f64, pub width: f64, pub height: f64, pub mon: Mon }
/// formato da sessão até a 1.0.3: tudo lógico e sem o monitor
#[derive(Clone, Default, Serialize, Deserialize)]
pub struct Bounds { pub x: f64, pub y: f64, pub width: f64, pub height: f64 }

impl From<&Monitor> for Mon {
    fn from(m: &Monitor) -> Self {
        let (p, s) = (m.position(), m.size());
        Mon { name: m.name().cloned().unwrap_or_default(), x: p.x as f64, y: p.y as f64, width: s.width as f64, height: s.height as f64, scale: m.scale_factor() }
    }
}
impl Mon {
    fn same_area(&self, o: &Mon) -> bool { self.x == o.x && self.y == o.y && self.width == o.width && self.height == o.height }
    /// área da janela (físicos) que cai neste monitor
    fn overlap(&self, x: f64, y: f64, w: f64, h: f64) -> f64 {
        ((x + w).min(self.x + self.width) - x.max(self.x)).max(0.0) * ((y + h).min(self.y + self.height) - y.max(self.y)).max(0.0)
    }
    /// dá para alcançar a barra de título neste monitor?
    fn reaches_title(&self, x: f64, y: f64, w: f64) -> bool {
        (x + w).min(self.x + self.width) - x.max(self.x) >= 100.0 && y >= self.y && y <= self.y + self.height - 40.0
    }
}
impl Place {
    /// sessão antiga: descobre o monitor pela maior sobreposição, com a escala de cada um
    pub fn from_old(b: &Bounds, mons: &[Mon]) -> Option<Place> {
        let area = |m: &Mon| m.overlap(b.x * m.scale, b.y * m.scale, b.width * m.scale, b.height * m.scale) / (m.scale * m.scale);
        let m = mons.iter().rev().max_by(|p, q| area(p).total_cmp(&area(q)))?;
        Some(Place { x: b.x * m.scale, y: b.y * m.scale, width: b.width, height: b.height, mon: m.clone() })
    }
    /// ajusta aos monitores ligados agora (o de antes pode ter saído ou mudado de lugar); o 1º da lista é o principal
    pub fn fit(&self, mons: &[Mon], max: bool) -> Option<Place> {
        let same = mons.iter().find(|m| m.same_area(&self.mon));
        let m = same.or_else(|| mons.iter().find(|m| !m.name.is_empty() && m.name == self.mon.name)).or_else(|| mons.first())?;
        let mut p = Place { mon: m.clone(), ..self.clone() };
        if same.is_none() { p.x += m.x - self.mon.x; p.y += m.y - self.mon.y; }
        // janela normal no mesmo monitor: exatamente onde estava, mesmo com um pedaço para fora
        if same.is_some() && !max && mons.iter().any(|m| m.reaches_title(p.x, p.y, p.width * m.scale)) { return Some(p); }
        // maximizada (abre no monitor onde o canto estiver) ou fora da tela: puxa para dentro do monitor
        p.width = p.width.min(m.width / m.scale);
        p.height = p.height.min(m.height / m.scale);
        p.x = p.x.min(m.x + m.width - p.width * m.scale).max(m.x);
        p.y = p.y.min(m.y + m.height - p.height * m.scale).max(m.y);
        Some(p)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn mon(name: &str, x: f64, y: f64, w: f64, h: f64, scale: f64) -> Mon { Mon { name: name.into(), x, y, width: w, height: h, scale } }
    fn two() -> Vec<Mon> { vec![mon("A", 0.0, 0.0, 1920.0, 1080.0, 1.0), mon("B", 1920.0, 0.0, 1920.0, 1080.0, 1.0)] }
    fn at(x: f64, y: f64, m: &Mon) -> Place { Place { x, y, width: 1200.0, height: 700.0, mon: m.clone() } }

    #[test]
    fn normal_window_reopens_exactly_where_it_was() {
        let ms = two();
        for p in [at(100.0, 80.0, &ms[0]), at(2100.0, 50.0, &ms[1]), at(3500.0, 50.0, &ms[1]), at(1800.0, 50.0, &ms[1])] { assert_eq!(p.fit(&ms, false), Some(p)); }
    }
    #[test]
    fn maximized_window_goes_to_its_monitor_even_if_the_normal_position_is_on_the_other() {
        let ms = two();
        let p = at(100.0, 80.0, &ms[1]).fit(&ms, true).unwrap();
        assert!(p.x >= 1920.0 && p.x + p.width <= 3840.0, "{p:?}");
        let ms = vec![mon("A", 0.0, 0.0, 1920.0, 1080.0, 1.0), mon("B", -2560.0, -200.0, 2560.0, 1440.0, 1.5)];
        let p = at(100.0, 80.0, &ms[1]).fit(&ms, true).unwrap();
        assert!(p.x >= -2560.0 && p.x + p.width * 1.5 <= 0.0, "{p:?}");
    }
    #[test]
    fn old_session_with_the_maximized_rectangle_stays_on_the_second_monitor() {
        // o que a 1.0.3 grava ao maximizar no 2º monitor: o canto fica 8 px acima da tela
        let ms = two();
        let b = Bounds { x: 1912.0, y: -8.0, width: 1920.0, height: 1080.0 };
        let p = Place::from_old(&b, &ms).unwrap().fit(&ms, true).unwrap();
        assert_eq!((p.x, p.y, p.mon.name.as_str()), (1920.0, 0.0, "B"));
    }
    #[test]
    fn monitor_unplugged_or_moved() {
        let ms = two();
        let p = at(2100.0, 50.0, &ms[1]).fit(&ms[..1], false).unwrap();
        assert_eq!((p.x, p.y), (180.0, 50.0));
        let moved = vec![ms[0].clone(), mon("B", -1920.0, 0.0, 1920.0, 1080.0, 1.0)];
        assert_eq!(at(2100.0, 50.0, &ms[1]).fit(&moved, false).unwrap().x, -1740.0);
        assert_eq!(at(0.0, 0.0, &ms[0]).fit(&[], false), None);
    }
    #[test]
    fn position_off_every_screen_is_pulled_back() {
        // -32000 é onde o Windows põe a janela minimizada
        let ms = two();
        let p = at(-32000.0, -32000.0, &ms[1]).fit(&ms, false).unwrap();
        assert_eq!((p.x, p.y), (1920.0, 0.0));
    }
}
