/* ======================================================================
   Layouts
   ====================================================================== */
function U(c?, r?){ const cells = []; for (let y = 0; y < r; y++) for (let x = 0; x < c; x++) cells.push([y, x, 1, 1]); return {c, r, cells}; }
const LAYOUTS = {
  "1":U(1,1), "2v":U(2,1), "2h":U(1,2), "3v":U(3,1), "3h":U(1,3),
  "3L":{c:2,r:2,cells:[[0,0,2,1],[0,1,1,1],[1,1,1,1]]}, "3T":{c:2,r:2,cells:[[0,0,1,2],[1,0,1,1],[1,1,1,1]]},
  "4":U(2,2), "4v":U(4,1), "4h":U(1,4),
  "4L":{c:2,r:3,cells:[[0,0,3,1],[0,1,1,1],[1,1,1,1],[2,1,1,1]]}, "4T":{c:3,r:2,cells:[[0,0,1,3],[1,0,1,1],[1,1,1,1],[1,2,1,1]]},
  "5L":{c:3,r:2,cells:[[0,0,2,1],[0,1,1,1],[0,2,1,1],[1,1,1,1],[1,2,1,1]]},
  "5T":{c:6,r:2,cells:[[0,0,1,3],[0,3,1,3],[1,0,1,2],[1,2,1,2],[1,4,1,2]]}, "5v":U(5,1),
  "6":U(3,2), "6b":U(2,3), "6v":U(6,1), "8":U(4,2), "8b":U(2,4), "9":U(3,3), "10":U(5,2),
  "12":U(4,3), "12b":U(3,4), "12c":U(6,2), "14":U(7,2), "16":U(4,4), "16b":U(8,2)
};
const MAX_SLOTS = 16;
const KEY = "mgapp-v1";
const SVG_ST = {
  bar:'<path d="M9 6v16M6 10h3M9 18h3M19 4v18M16 8h3M19 16h3"/>',
  candle:'<path d="M9 4v4M9 20v4M19 5v4M19 19v4"/><rect x="6.5" y="8" width="5" height="12"/><rect x="16.5" y="9" width="5" height="10" fill="currentColor"/>',
  hollow:'<path d="M9 4v4M9 20v4M19 5v4M19 19v4"/><rect x="6.5" y="8" width="5" height="12"/><rect x="16.5" y="9" width="5" height="10"/><path d="M7 11l4 4M7 15l4 4" opacity=".5"/>',
  line:'<path d="M4 20l6-7 5 4 9-10"/>',
  linemk:'<path d="M4 20l6-7 5 4 9-10"/><circle cx="10" cy="13" r="2"/><circle cx="15" cy="17" r="2"/>',
  step:'<path d="M4 21h6v-8h6v-6h8"/>',
  area:'<path d="M4 20l6-7 5 4 9-10"/><path d="M4 24l6-7 5 4 9-10" opacity=".35"/><path d="M4 22h20" opacity=".35"/>',
  baseline:'<path d="M3 14h22" stroke-dasharray="2 2"/><path d="M4 18l5-8 5 6 5-9 5 7"/>',
  columns:'<path d="M7 14v10M12 10v14M17 16v8M22 6v18" stroke-width="3"/>',
  hilo:'<rect x="6" y="6" width="4" height="14"/><rect x="16" y="9" width="4" height="13"/>',
  ha:'<path d="M9 4v5M9 19v5M19 6v4M19 20v3"/><rect x="6.5" y="9" width="5" height="10"/><rect x="16.5" y="10" width="5" height="10"/>'
};
const STYLES = [["bar","Barras"],["candle","Velas"],["hollow","Velas vazadas"],null,["line","Linha"],["linemk","Linha com marcadores"],["step","Step line"],null,
  ["area","Área"],["baseline","Linha Base"],null,["columns","Colunas"],["hilo","Máxima-Mínima"],null,["ha","Heiken Ashi"]];
const styleIcon = (id?) => '<svg viewBox="0 0 28 28" class="sti">' + (SVG_ST[id] || SVG_ST.candle) + "</svg>";
const DEFAULT_LOOK = {
  /* símbolo */ up:"#26a69a", down:"#ef5350", borderVisible:false, borderUp:"#26a69a", borderDown:"#ef5350", wickVisible:true, wickUp:"#26a69a", wickDown:"#ef5350", precision:"auto",
  /* linha de status */ legend:true, legendSym:true, legendChg:true, legendVol:true, legendInd:true, legendInputs:false, legendLabels:false, legendVals:true, legendCollapsed:false,
  /* escalas */ lastLabel:true, lastLine:true, countdown:true, indLabels:true, symLabel:false, indNames:false, prevLabel:false, prevLine:false, hiloLabel:false, hiloLine:false, priceOnly:true, invert:false, mode:"normal", scaleLeft:false, marginTop:10, marginBottom:8,
  /* aparência */ bg:"#151924", bg2:"", gridV:true, gridH:true, gridColor:"#2a2e39", crossColor:"#9598a1", crossStyle:"dashed", textColor:"#b2b5be", fontSize:12, rightOffset:10,
  /* outros */ volume:true, magnet:false, watermark:true,
  /* 0.51.0: abas como no TradingView */ legendLogo:true, legendTitle:"name", legendDay:false, legendBg:false, legendBgColor:"rgba(21,25,36,0.75)",
  gridColorV:"", gridColorH:"", crossWidth:1, scaleLine:"#1f222b", navBtns:"hover", paneBtns:"hover",
  tsDow:true, dateFmt:"dd/MM/yy", timeFmt:"24", alertLines:true, alertOnly:true, alertColor:"#ff9800", sessBreaks:false, sessColor:"#555555", sessStyle:"dashed",
  /* 0.51.1 (Bloco B): opções de cada tipo de gráfico e aba Negociação */
  prevColor:false, hlcBars:false, thinBars:true, haReal:false, lineSrc:"close", lineColor:"#2962ff", lineWidth:2, areaTop:"rgba(41,98,255,0.28)", areaBottom:"rgba(41,98,255,0)",
  blTopLine:"", blBotLine:"", blTF1:"", blTF2:"", blBF1:"", blBF2:"", blLevel:50, colUp:"", colDown:"", colPrev:true, hiloColor:"#2962ff",
  trShow:true, trPnl:true, trPnlPos:"money", trPnlBr:"money", trExec:false, trExecLbl:false};
const LOOK_MIGRATE = (l?) => { if (!l) return l; if (!l._m6){ l._m6 = 1; if (+l.rightOffset === 6) l.rightOffset = 10; } if (!l._m7){ l._m7 = 1; if (String(l.bg).toLowerCase() === "#000000") delete l.bg; } if (!l._m8){ l._m8 = 1; ["up","borderUp","wickUp","down","borderDown","wickDown"].forEach((k?) => { const v = String(l[k] || "").toLowerCase(); if (v === "#089981" || v === "#f23645") delete l[k]; }); } if (l.log !== undefined){ if (l.log) l.mode = "log"; delete l.log; } if (l.grid !== undefined){ l.gridV = l.gridH = l.grid; delete l.grid; } return l; };

