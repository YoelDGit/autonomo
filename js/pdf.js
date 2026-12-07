// Generador de PDF propio (sin librerías externas): funciona sin conexión.
import { fmtNum, fmtQty, fmtDate, fmtIBAN, monthName, capitalize } from './util.js';
import { lineAmount, invoiceTotal } from './tax.js';

// Anchos de las fuentes estándar Helvetica / Helvetica-Bold (unidades de 1/1000).
const R_ASCII = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
const B_ASCII = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
const R_LATIN = [278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500];
const B_LATIN = [278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556];
const R_EXTRA = {128:556,130:222,131:556,132:333,133:1000,134:556,135:556,136:333,137:1000,138:667,139:333,140:1000,142:611,145:222,146:222,147:333,148:333,149:350,150:556,151:1000,152:333,153:1000,154:500,155:333,156:944,158:500,159:667};
const B_EXTRA = {128:556,130:278,131:556,132:500,133:1000,134:556,135:556,136:333,137:1000,138:667,139:333,140:1000,142:611,145:278,146:278,147:500,148:500,149:350,150:556,151:1000,152:333,153:1000,154:556,155:333,156:944,158:500,159:667};

// Caracteres Unicode -> WinAnsiEncoding
const WIN = {0x20AC:128,0x201A:130,0x0192:131,0x201E:132,0x2026:133,0x2020:134,0x2021:135,0x02C6:136,0x2030:137,0x0160:138,0x2039:139,0x0152:140,0x017D:142,0x2018:145,0x2019:146,0x201C:147,0x201D:148,0x2022:149,0x2013:150,0x2014:151,0x02DC:152,0x2122:153,0x0161:154,0x203A:155,0x0153:156,0x017E:158,0x0178:159,0x2212:45};

function encode(str) {
  let out = '';
  for (const ch of String(str ?? '').normalize('NFC')) {
    const cp = ch.codePointAt(0);
    let b;
    if (cp >= 32 && cp <= 126) b = cp;
    else if (cp >= 160 && cp <= 255) b = cp;
    else if (WIN[cp]) b = WIN[cp];
    else if (cp === 9 || cp === 10 || cp === 13) b = 32;
    else b = 63; // "?"
    out += String.fromCharCode(b);
  }
  return out;
}

function charWidth(code, bold) {
  if (code >= 32 && code <= 126) return (bold ? B_ASCII : R_ASCII)[code - 32];
  if (code >= 160) return (bold ? B_LATIN : R_LATIN)[code - 160];
  return (bold ? B_EXTRA : R_EXTRA)[code] || 556;
}

export function textWidth(str, size, bold = false, spacing = 0) {
  const e = encode(str);
  let w = 0;
  for (let i = 0; i < e.length; i++) w += charWidth(e.charCodeAt(i), bold);
  return (w * size) / 1000 + spacing * Math.max(0, e.length - 1);
}

export function wrapText(str, size, bold, maxW) {
  const out = [];
  for (const para of String(str ?? '').split(/\r?\n/)) {
    const words = para.split(/\s+/).filter(Boolean);
    let line = '';
    for (const w of words) {
      const t = line ? line + ' ' + w : w;
      if (textWidth(t, size, bold) <= maxW) { line = t; continue; }
      if (line) out.push(line);
      if (textWidth(w, size, bold) > maxW) {
        let part = '';
        for (const ch of w) {
          if (textWidth(part + ch, size, bold) > maxW) { out.push(part); part = ch; } else part += ch;
        }
        line = part;
      } else line = w;
    }
    out.push(line);
  }
  return out;
}

function fitText(str, size, bold, maxW) {
  let s = String(str ?? '');
  if (textWidth(s, size, bold) <= maxW) return s;
  while (s.length > 1 && textWidth(s + '…', size, bold) > maxW) s = s.slice(0, -1);
  return s + '…';
}

const num = (v) => String(Math.round(v * 100) / 100);
const pdfEsc = (s) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
const col = (c) => c.map((v) => num(v / 255)).join(' ');

class PDFDoc {
  constructor() {
    this.W = 595.28; // A4
    this.H = 841.89;
    this.pages = [];
    this.ops = null;
  }
  addPage() { this.ops = []; this.pages.push(this.ops); }
  op(s) { this.ops.push(s); }
  fill(c) { this.op(`${col(c)} rg`); }
  stroke(c) { this.op(`${col(c)} RG`); }
  rect(x, y, w, h) { this.op(`${num(x)} ${num(this.H - y - h)} ${num(w)} ${num(h)} re f`); }
  line(x1, y1, x2, y2, width = 0.6) {
    this.op(`${num(width)} w ${num(x1)} ${num(this.H - y1)} m ${num(x2)} ${num(this.H - y2)} l S`);
  }
  roundRect(x, y, w, h, r) {
    const X = x, Y = this.H - y - h, k = 0.5523 * r;
    this.op([
      `${num(X + r)} ${num(Y)} m`,
      `${num(X + w - r)} ${num(Y)} l`,
      `${num(X + w - r + k)} ${num(Y)} ${num(X + w)} ${num(Y + r - k)} ${num(X + w)} ${num(Y + r)} c`,
      `${num(X + w)} ${num(Y + h - r)} l`,
      `${num(X + w)} ${num(Y + h - r + k)} ${num(X + w - r + k)} ${num(Y + h)} ${num(X + w - r)} ${num(Y + h)} c`,
      `${num(X + r)} ${num(Y + h)} l`,
      `${num(X + r - k)} ${num(Y + h)} ${num(X)} ${num(Y + h - r + k)} ${num(X)} ${num(Y + h - r)} c`,
      `${num(X)} ${num(Y + r)} l`,
      `${num(X)} ${num(Y + r - k)} ${num(X + r - k)} ${num(Y)} ${num(X + r)} ${num(Y)} c`,
      'h f',
    ].join(' '));
  }
  /** y = línea base medida desde arriba */
  text(str, x, y, { size = 10, bold = false, color = [0, 0, 0], align = 'left', spacing = 0 } = {}) {
    const e = encode(str);
    if (!e) return;
    const w = textWidth(str, size, bold, spacing);
    const tx = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x;
    // El espaciado (Tc) se mantiene entre bloques de texto: se fija siempre.
    this.op(`BT /${bold ? 'F2' : 'F1'} ${num(size)} Tf ${num(spacing)} Tc ${col(color)} rg ${num(tx)} ${num(this.H - y)} Td (${pdfEsc(e)}) Tj ET`);
  }
  output(title = 'Factura') {
    const objs = [];
    const n = this.pages.length;
    const pageIds = [], contentIds = [];
    let next = 6;
    for (let i = 0; i < n; i++) { pageIds.push(next++); contentIds.push(next++); }
    const d = new Date();
    const p2 = (v) => String(v).padStart(2, '0');
    const date = `D:${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
    objs[1] = '<< /Type /Catalog /Pages 2 0 R >>';
    objs[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => id + ' 0 R').join(' ')}] /Count ${n} >>`;
    objs[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
    objs[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
    objs[5] = `<< /Title (${pdfEsc(encode(title))}) /Creator (Autonomo PWA) /Producer (Autonomo PWA) /CreationDate (${date}) >>`;
    this.pages.forEach((ops, i) => {
      const content = ops.join('\n');
      objs[pageIds[i]] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${num(this.W)} ${num(this.H)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentIds[i]} 0 R >>`;
      objs[contentIds[i]] = `<< /Length ${content.length} >>\nstream\n${content}\nendstream`;
    });
    let out = '%PDF-1.4\n%âãÏÓ\n';
    const offsets = [];
    for (let i = 1; i < objs.length; i++) {
      offsets[i] = out.length;
      out += `${i} 0 obj\n${objs[i]}\nendobj\n`;
    }
    const xref = out.length;
    out += `xref\n0 ${objs.length}\n0000000000 65535 f \n`;
    for (let i = 1; i < objs.length; i++) out += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    out += `trailer\n<< /Size ${objs.length} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    const bytes = new Uint8Array(out.length);
    for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
    return bytes;
  }
}

const C = {
  brand: [15, 118, 110],
  brandSoft: [231, 246, 244],
  dark: [17, 24, 39],
  text: [55, 65, 81],
  muted: [107, 114, 128],
  line: [226, 232, 240],
  soft: [244, 246, 248],
  white: [255, 255, 255],
};

const PAGO_EN = { 'Transferencia bancaria': 'Bank transfer', 'Transferencia': 'Bank transfer' };
const euro = (n) => fmtNum(n) + ' €';

/** Crea el PDF de una factura y devuelve los bytes (Uint8Array). */
export function invoicePdf(inv) {
  const doc = new PDFDoc();
  doc.addPage();
  const { W, H } = doc;
  const M = 46, R = W - M, CW = R - M;
  const bi = !!inv.bilingue;
  const lab = (es, en) => (bi ? `${es} / ${en}` : es);
  const e = inv.emisor || {};
  const c = inv.cliente || {};
  const total = invoiceTotal(inv);
  const bottomLimit = H - 70;

  const header = () => {
    doc.fill(C.brand);
    doc.rect(0, 0, W, 8);
  };
  header();

  // Título
  doc.text('FACTURA', M, 64, { size: 26, bold: true, color: C.dark });
  if (bi) doc.text('INVOICE', M, 81, { size: 9.5, bold: true, color: C.brand, spacing: 2.2 });
  // Nombre del emisor a la derecha
  doc.text(fitText(e.nombre || '', 12, true, 250), R, 56, { size: 12, bold: true, color: C.dark, align: 'right' });
  if (e.nif) doc.text(`NIF ${e.nif}`, R, 71, { size: 9, color: C.muted, align: 'right' });

  // Franja con número, fecha, periodo y vencimiento
  let y = 102;
  const stripH = 46;
  doc.fill(C.soft);
  doc.roundRect(M, y, CW, stripH, 8);
  const periodo = inv.periodo ? (bi ? inv.periodo.slice(5, 7) + '/' + inv.periodo.slice(0, 4) : capitalize(monthName(inv.periodo))) : '-';
  const cols = [
    [lab('Nº factura', 'Invoice no.'), inv.numero || '-'],
    [lab('Fecha', 'Date'), fmtDate(inv.fecha) || '-'],
    [lab('Periodo', 'Period'), periodo],
    [lab('Vencimiento', 'Due date'), fmtDate(inv.vencimiento) || '-'],
  ];
  const colW = CW / cols.length;
  cols.forEach(([l, v], i) => {
    const x = M + 14 + i * colW;
    doc.text(fitText(l.toUpperCase(), 6.8, true, colW - 18), x, y + 18, { size: 6.8, bold: true, color: C.muted, spacing: 0.3 });
    doc.text(fitText(v, 11, true, colW - 18), x, y + 34, { size: 11, bold: true, color: i === 0 ? C.brand : C.dark });
  });

  // Emisor y cliente
  y += stripH + 30;
  const pw = (CW - 28) / 2;
  const party = (x, label, name, lines) => {
    let yy = y;
    doc.text(label, x, yy, { size: 7.5, bold: true, color: C.brand, spacing: 0.9 });
    yy += 17;
    for (const ln of wrapText(name || '-', 11.5, true, pw)) { doc.text(ln, x, yy, { size: 11.5, bold: true, color: C.dark }); yy += 14.5; }
    yy += 1;
    for (const l of lines.filter((s) => s && String(s).trim())) {
      for (const ln of wrapText(l, 9.3, false, pw)) { doc.text(ln, x, yy, { size: 9.3, color: C.text }); yy += 12.8; }
    }
    return yy;
  };
  const cityLine = (o) => [[o.cp, o.ciudad].filter(Boolean).join(' '), o.provincia ? `(${o.provincia})` : ''].filter(Boolean).join(' ');
  const y1 = party(M, lab('EMISOR', 'FROM'), e.nombre, [
    e.nif && `NIF: ${e.nif}`, e.direccion, cityLine(e), e.pais, e.email, e.telefono,
  ]);
  const y2 = party(M + pw + 28, lab('CLIENTE', 'BILL TO'), c.nombre, [
    c.nifIva && `${lab('NIF-IVA', 'VAT ID')}: ${c.nifIva}`, c.direccion, cityLine(c), c.pais, c.email,
  ]);
  y = Math.max(y1, y2) + 16;

  // Tabla de conceptos
  const xQty = M + CW * 0.6, xPrice = M + CW * 0.79, xAmt = R - 12;
  const descW = xQty - 54 - (M + 12);
  const tableHeader = () => {
    doc.fill(C.brand);
    doc.roundRect(M, y, CW, 26, 6);
    const o = { size: 7.6, bold: true, color: C.white, spacing: 0.3 };
    doc.text(lab('Concepto', 'Description').toUpperCase(), M + 12, y + 16.5, o);
    doc.text(lab('Cant.', 'Qty').toUpperCase(), xQty, y + 16.5, { ...o, align: 'right' });
    doc.text(lab('Precio', 'Price').toUpperCase(), xPrice, y + 16.5, { ...o, align: 'right' });
    doc.text(lab('Importe', 'Amount').toUpperCase(), xAmt, y + 16.5, { ...o, align: 'right' });
    y += 26;
  };
  tableHeader();
  for (const l of inv.lineas || []) {
    const lines = wrapText(l.concepto || '', 9.5, false, descW);
    const rowH = lines.length * 13 + 15;
    if (y + rowH > bottomLimit) {
      doc.addPage(); header(); y = 50; tableHeader();
    }
    const ty = y + 18;
    lines.forEach((ln, i) => doc.text(ln, M + 12, ty + i * 13, { size: 9.5, color: C.dark }));
    doc.text(fmtQty(l.cantidad), xQty, ty, { size: 9.5, color: C.text, align: 'right' });
    doc.text(euro(l.precio), xPrice, ty, { size: 9.5, color: C.text, align: 'right' });
    doc.text(euro(lineAmount(l)), xAmt, ty, { size: 9.5, bold: true, color: C.dark, align: 'right' });
    y += rowH;
    doc.stroke(C.line);
    doc.line(M, y, R, y, 0.7);
  }

  // Totales
  const need = (h) => { if (y + h > bottomLimit) { doc.addPage(); header(); y = 50; } };
  need(110);
  y += 20;
  const tw = 240, tx = R - tw;
  const trow = (l, v) => {
    doc.text(l, tx + 12, y, { size: 9.5, color: C.text });
    doc.text(v, R - 12, y, { size: 9.5, color: C.dark, align: 'right' });
    y += 18;
  };
  trow(lab('Base imponible', 'Tax base'), euro(total));
  trow(lab('IVA (0 %)', 'VAT (0 %)'), euro(0));
  doc.fill(C.brand);
  doc.roundRect(tx, y - 6, tw, 36, 8);
  doc.text('TOTAL', tx + 12, y + 16, { size: 10.5, bold: true, color: C.white, spacing: 1 });
  doc.text(euro(total), R - 12, y + 17, { size: 15, bold: true, color: C.white, align: 'right' });
  y += 52;

  // Mención de inversión del sujeto pasivo
  const mES = wrapText(inv.mencionIVA || '', 9, true, CW - 34);
  const mEN = bi && inv.mencionIVAen ? wrapText(inv.mencionIVAen, 8.5, false, CW - 34) : [];
  const mh = 16 + mES.length * 12 + (mEN.length ? 3 + mEN.length * 11.5 : 0) + 8;
  need(mh + 20);
  doc.fill(C.brandSoft);
  doc.roundRect(M, y, CW, mh, 8);
  doc.fill(C.brand);
  doc.roundRect(M, y, 4, mh, 2);
  let my = y + 19;
  for (const ln of mES) { doc.text(ln, M + 18, my, { size: 9, bold: true, color: C.dark }); my += 12; }
  my += 3;
  for (const ln of mEN) { doc.text(ln, M + 18, my, { size: 8.5, color: C.text }); my += 11.5; }
  y += mh + 26;

  // Datos de pago
  const pago = inv.formaPago || 'Transferencia bancaria';
  const pagoTxt = bi && PAGO_EN[pago] ? `${pago} / ${PAGO_EN[pago]}` : pago;
  const prows = [
    [lab('Forma de pago', 'Payment method'), pagoTxt, false],
    ['IBAN', fmtIBAN(e.iban), true],
    ['BIC / SWIFT', e.bic, false],
    [lab('Banco', 'Bank'), e.banco, false],
    [lab('Titular', 'Account holder'), e.nombre, false],
  ].filter((r) => r[1]);
  need(30 + prows.length * 14);
  doc.text(lab('DATOS DE PAGO', 'PAYMENT DETAILS'), M, y, { size: 7.5, bold: true, color: C.brand, spacing: 0.9 });
  y += 17;
  const lw = Math.max(...prows.map((r) => textWidth(r[0], 9.3))) + 18;
  for (const [l, v, b] of prows) {
    doc.text(l, M, y, { size: 9.3, color: C.muted });
    doc.text(fitText(v, 9.3, b, CW - lw), M + lw, y, { size: 9.3, bold: b, color: C.dark });
    y += 14;
  }

  // Notas
  if (inv.notas && inv.notas.trim()) {
    const nl = wrapText(inv.notas, 9, false, CW);
    need(30 + nl.length * 12);
    y += 12;
    doc.text(lab('NOTAS', 'NOTES'), M, y, { size: 7.5, bold: true, color: C.brand, spacing: 0.9 });
    y += 16;
    for (const ln of nl) { doc.text(ln, M, y, { size: 9, color: C.text }); y += 12; }
  }

  // Pie de página en todas las hojas
  const pages = doc.pages.length;
  doc.pages.forEach((ops, i) => {
    doc.ops = ops;
    const fy = H - 32;
    doc.stroke(C.line);
    doc.line(M, fy - 14, R, fy - 14, 0.6);
    const left = [e.nombre, e.nif && `NIF ${e.nif}`, e.email].filter(Boolean).join('  ·  ');
    doc.text(fitText(left, 7.5, false, CW - 120), M, fy, { size: 7.5, color: C.muted });
    doc.text(`${lab('Factura', 'Invoice')} ${inv.numero}${pages > 1 ? `  ·  ${i + 1}/${pages}` : ''}`, R, fy, { size: 7.5, color: C.muted, align: 'right' });
  });

  return doc.output(`Factura ${inv.numero}`);
}

export const pdfFileName = (inv) => {
  const cli = String((inv.cliente && inv.cliente.nombre) || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_|_$/g, '');
  return `Factura_${inv.numero}${cli ? '_' + cli : ''}.pdf`;
};
