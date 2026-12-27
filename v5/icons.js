/* Ícones de controle. Phosphor regular, currentColor. O build troca o objeto vazio pelo miolo dos SVG. */
const PH = /*@@PH@@*/{};
function ph(name, label){
  const d = PH[name];
  if (!d) return "";
  const aria = label ? ' role="img" aria-label="' + String(label).replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c])) + '"' : ' aria-hidden="true"';
  return '<svg class="ph" viewBox="0 0 256 256" fill="currentColor"' + aria + '>' + d + '</svg>';
}
