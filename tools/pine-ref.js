/* Referência do Pine para as sugestões do editor (v5/23u.ts): funções com os parâmetros, variáveis, constantes e cores.
   Funções e parâmetros saem do próprio compilador (compiler/dist), então só aparece o que ele reconhece, e uma função nova do
   Pineapple entra sozinha. Abaixo ficam à mão só as que o compilador trata fora dessa tabela; o build confere que existem. */
const path = require('path');
/* parâmetros aceitos também pelo nome (nome = valor) */
const SIG = {
  plot: 'series title color linewidth style trackprice histbase offset join editable show_last display format precision force_overlay linestyle',
  plotshape: 'series title style location color offset text textcolor editable size show_last display',
  plotchar: 'series title char location color offset text textcolor editable size show_last display',
  plotarrow: 'series title colorup colordown offset minheight maxheight editable show_last display',
  plotcandle: 'open high low close title color wickcolor editable show_last bordercolor display',
  plotbar: 'open high low close title color editable show_last display',
  hline: 'price title color linestyle linewidth editable display',
  fill: 'plot1 plot2 color title editable show_last fillgaps display',
  bgcolor: 'color offset editable show_last title display',
  barcolor: 'color offset editable show_last title display',
  alertcondition: 'condition title message',
  indicator: 'title shorttitle overlay format precision scale max_bars_back timeframe timeframe_gaps explicit_plot_zorder max_lines_count max_labels_count max_boxes_count calc_bars_count max_polylines_count',
  library: 'title overlay',
  strategy: 'title shorttitle overlay format precision scale pyramiding calc_on_order_fills calc_on_every_tick max_bars_back backtest_fill_limits_assumption default_qty_type default_qty_value initial_capital currency slippage commission_type commission_value process_orders_on_close close_entries_rule margin_long margin_short explicit_plot_zorder max_lines_count max_labels_count max_boxes_count calc_bars_count risk_free_rate use_bar_magnifier fill_orders_on_standard_ohlc max_polylines_count dynamic_requests behind_chart',
  time: 'timeframe session timezone bars_back timeframe_bars_back', time_close: 'timeframe session timezone bars_back timeframe_bars_back',
  input: 'defval title tooltip inline group display active confirm',
  'input.int': 'defval title minval maxval step tooltip inline group confirm display active options', 'input.float': 'defval title minval maxval step tooltip inline group confirm display active options',
  'input.string': 'defval title options tooltip inline group confirm display active', 'input.timeframe': 'defval title options tooltip inline group confirm display active',
  'input.session': 'defval title options tooltip inline group confirm display active', 'input.enum': 'defval title options tooltip inline group confirm display active',
  'input.bool': 'defval title tooltip inline group confirm display active', 'input.symbol': 'defval title tooltip inline group confirm display active',
  'input.color': 'defval title tooltip inline group confirm display active', 'input.price': 'defval title tooltip inline group confirm display active',
  'input.time': 'defval title tooltip inline group confirm display active', 'input.source': 'defval title tooltip inline group display active confirm',
  'input.text_area': 'defval title tooltip group confirm display active',
};
/* tratadas na geração de código (compiler/src/codegen.ts), sem função correspondente em F */
const GEN = {
  'request.security': 'symbol timeframe expression gaps lookahead ignore_invalid_symbol currency calc_bars_count',
  'request.security_lower_tf': 'symbol timeframe expression ignore_invalid_symbol currency ignore_invalid_timeframe calc_bars_count',
};
/* só na ordem, sem nome = */
const POS = {'math.max': 'number0 number1', 'math.min': 'number0 number1', 'math.avg': 'number0 number1', 'str.format': 'formatString arg0', 'array.from': 'arg0',
  'log.info': 'message', 'log.warning': 'message', 'log.error': 'message', 'chart.point.copy': 'id', 'linefill.set_color': 'id color', 'linefill.get_line1': 'id', 'linefill.get_line2': 'id',
  'table.merge_cells': 'table_id start_column start_row end_column end_row', 'table.clear': 'table_id start_column start_row end_column end_row', 'table.delete': 'table_id'};
const many = (k, id, o) => Object.entries(o).forEach(([n, p]) => { POS[k + '.' + n] = (id + ' ' + p).trim(); });
many('label', 'id', {delete: '', copy: '', get_x: '', get_y: '', get_text: '', set_x: 'x', set_y: 'y', set_xy: 'x y', set_text: 'text', set_textcolor: 'textcolor', set_color: 'color', set_style: 'style', set_size: 'size', set_tooltip: 'tooltip', set_xloc: 'x xloc', set_yloc: 'yloc', set_textalign: 'textalign', set_text_font_family: 'text_font_family', set_text_formatting: 'text_formatting', set_point: 'point'});
many('line', 'id', {delete: '', copy: '', get_x1: '', get_x2: '', get_y1: '', get_y2: '', get_price: 'x', set_x1: 'x', set_x2: 'x', set_y1: 'y', set_y2: 'y', set_xy1: 'x y', set_xy2: 'x y', set_color: 'color', set_style: 'style', set_width: 'width', set_extend: 'extend', set_xloc: 'x1 x2 xloc', set_first_point: 'point', set_second_point: 'point'});
many('box', 'id', {delete: '', copy: '', get_left: '', get_right: '', get_top: '', get_bottom: '', set_left: 'left', set_right: 'right', set_top: 'top', set_bottom: 'bottom', set_lefttop: 'left top', set_rightbottom: 'right bottom', set_top_left_point: 'point', set_bottom_right_point: 'point', set_bgcolor: 'color', set_border_color: 'color', set_border_width: 'width', set_border_style: 'style', set_extend: 'extend', set_xloc: 'left right xloc', set_text: 'text', set_text_color: 'text_color', set_text_size: 'text_size', set_text_halign: 'text_halign', set_text_valign: 'text_valign', set_text_wrap: 'text_wrap', set_text_font_family: 'text_font_family', set_text_formatting: 'text_formatting'});
many('table', 'table_id', {set_position: 'position', set_bgcolor: 'bgcolor', set_frame_color: 'frame_color', set_frame_width: 'frame_width', set_border_color: 'border_color', set_border_width: 'border_width',
  cell_set_text: 'column row text', cell_set_bgcolor: 'column row bgcolor', cell_set_text_color: 'column row text_color', cell_set_tooltip: 'column row tooltip', cell_set_text_size: 'column row text_size', cell_set_width: 'column row width', cell_set_height: 'column row height', cell_set_text_halign: 'column row text_halign', cell_set_text_valign: 'column row text_valign'});
many('polyline', 'id', {delete: ''}); many('linefill', 'id', {delete: ''});

/* constantes (o compilador aceita qualquer nome destes espaços; a lista é a do Manual de Referência do Pine v6) */
const CONST = {
  plot: 'style_line style_linebr style_stepline style_stepline_diamond style_steplinebr style_histogram style_columns style_area style_areabr style_circles style_cross linestyle_solid linestyle_dashed linestyle_dotted',
  hline: 'style_solid style_dashed style_dotted',
  shape: 'xcross cross circle triangleup triangledown flag arrowup arrowdown labelup labeldown square diamond',
  location: 'abovebar belowbar top bottom absolute', size: 'auto tiny small normal large huge',
  label: 'style_none style_xcross style_cross style_triangleup style_triangledown style_flag style_circle style_arrowup style_arrowdown style_label_up style_label_down style_label_left style_label_right style_label_lower_left style_label_lower_right style_label_upper_left style_label_upper_right style_label_center style_square style_diamond style_text_outline',
  line: 'style_solid style_dashed style_dotted style_arrow_left style_arrow_right style_arrow_both',
  extend: 'none left right both', xloc: 'bar_index bar_time', yloc: 'price abovebar belowbar',
  position: 'top_left top_center top_right middle_left middle_center middle_right bottom_left bottom_center bottom_right',
  text: 'align_left align_center align_right align_top align_bottom wrap_auto wrap_none format_none format_bold format_italic',
  font: 'family_default family_monospace', display: 'all none pane data_window price_scale status_line',
  format: 'inherit price percent volume mintick', scale: 'left right none', order: 'ascending descending',
  alert: 'freq_once_per_bar freq_once_per_bar_close freq_all', barmerge: 'gaps_off gaps_on lookahead_off lookahead_on',
  session: 'regular extended', dayofweek: 'sunday monday tuesday wednesday thursday friday saturday', math: 'pi e phi rphi',
  strategy: 'long short fixed cash percent_of_equity direction.all direction.long direction.short oca.none oca.cancel oca.reduce commission.percent commission.cash_per_contract commission.cash_per_order',
  currency: 'NONE USD USDT EUR BTC ETH AUD CAD CHF EGP GBP HKD INR JPY KRW MYR NOK NZD PKR PLN RUB SEK SGD TRY ZAR',
};
module.exports = function pineRef(){
  require('./bundle-pineapple')();   // garante o compiler/dist em dia
  const dist = path.join(__dirname, '..', 'compiler', 'dist', 'src'), core = require(path.join(dist, 'rt/core')), args0 = core.args;
  /* cada função pede os parâmetros a args(pos, named, nomes): troca args por uma que só devolve os nomes */
  class Names { constructor(n){ this.n = n; } }
  const lib0 = require.resolve(path.join(dist, 'rt/lib'));
  Object.keys(require.cache).filter(k => k.startsWith(path.join(dist, 'rt')) && !k.endsWith('core.js')).forEach(k => delete require.cache[k]);
  core.args = (p, n, names) => { throw new Names(names); };
  let F, V, COLORS;
  try { ({F, V, COLORS} = require(lib0)); } finally { core.args = args0; }
  const f = {}, words = s => s.split(' ').filter(Boolean);
  for (const k of Object.keys(F)){ try { F[k]({syminfo: {}}, {}, [], {}); } catch(e){ if (e instanceof Names && /^[a-z]/.test(k)) f[k] = e.n.slice(); } }
  Object.keys(require.cache).filter(k => k.startsWith(path.join(dist, 'rt'))).forEach(k => delete require.cache[k]);
  if (Object.keys(f).length < 250 || !(f['ta.ema'] || []).includes('length')) throw new Error('pine-ref: não consegui ler as funções do compilador (mudou a forma de def/args?)');
  const need = k => { if (!F[k]) throw new Error('pine-ref: o compilador não tem ' + k + '()'); };
  for (const [k, s] of Object.entries(SIG)){ need(k); f[k] = words(s); }
  for (const [k, s] of Object.entries(GEN)) f[k] = words(s);
  const pos = []; for (const [k, s] of Object.entries(POS)){ need(k); f[k] = words(s); pos.push(k); }
  /* variáveis: os nomes que V() e a parte de estratégia conhecem */
  const strat = require('fs').readFileSync(path.join(dist, 'rt/strategy.js'), 'utf8'), v = new Set('ta.tr ta.accdist ta.nvi ta.pvi ta.obv ta.pvt ta.wad ta.wvad ta.iii ta.vwap line.all label.all box.all table.all linefill.all polyline.all session.isfirstbar session.islastbar session.isfirstbar_regular session.islastbar_regular session.ismarket session.ispremarket session.ispostmarket'.split(' '));
  for (const m of (V.toString() + strat).matchAll(/case '([a-z]\w*(?:\.\w+)*)'/g)) if (!m[1].includes('.') ? V.toString().includes("case '" + m[1] + "'") : /^(barstate|syminfo|chart|timeframe|strategy|dividends|earnings)\./.test(m[1])) v.add(m[1]);
  v.delete('na');
  const c = {}; for (const [k, s] of Object.entries(CONST)) c[k] = words(s);
  c.color = Object.keys(COLORS);
  const c5 = {}; { const m = /COLORS_V5 = \{([^}]*)\}/.exec(require('fs').readFileSync(lib0, 'utf8')); if (m) for (const x of m[1].matchAll(/(\w+):\s*'(#\w+)'/g)) c5[x[1]] = x[2]; }
  return {f, pos, v: [...v], c, col: COLORS, col5: c5};
};
if (require.main === module) console.log(JSON.stringify(module.exports(), null, 1));
