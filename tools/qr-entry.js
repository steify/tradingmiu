/* QR code (qrcode-generator, MIT) para as doações (Sobre › Apoie o projeto) — vira window.tmQR no index.html */
import qrcode from 'qrcode-generator';
/** matriz de módulos (true = escuro) com nível de correção M */
window.tmQR = (text) => { const q = qrcode(0, 'M'); q.addData(text, 'Byte'); q.make(); const n = q.getModuleCount(), m = [];
  for (let r = 0; r < n; r++){ const row = []; for (let c = 0; c < n; c++) row.push(q.isDark(r, c)); m.push(row); } return m; };
