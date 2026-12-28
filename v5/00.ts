
/*@@DATA@@*/

const FLAG_COLORS = {red:"#f23645",orange:"#ff9800",yellow:"#fdd835",green:"#4caf50",blue:"#2962ff",purple:"#9c27b0",cyan:"#00bcd4",pink:"#e91e63"};
const FLAG_NAMES = {red:"Vermelha",orange:"Laranja",yellow:"Amarela",green:"Verde",blue:"Azul",purple:"Roxa",cyan:"Ciano",pink:"Rosa"};
const FLAG_OF: any = {};

const LC = window.LightweightCharts;
const $ = (id?) => document.getElementById(id);
const IS_APP = !!(window.mgApi && window.mgApi.get);
/* app de computador (Windows/macOS): o Android também tem mgApi (shim), mas sem as funções do Windows */
const IS_WINAPP = IS_APP && !window.mgApi.android;
/* site no navegador: sem a barra de abas do app (quem quer outro layout ao lado abre outra aba do próprio navegador) */
document.documentElement.classList.toggle("web", !IS_APP);

