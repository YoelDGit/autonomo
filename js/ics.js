// Archivo de calendario (.ics) con los plazos y avisos, para el Calendario del iPhone.
import { pad, MESES, fmtDate, eur } from './util.js';
import { deadlinesFor, invoiceReminderDate } from './tax.js';

const escText = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const d8 = (iso) => iso.replace(/-/g, '');
function nextDay(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d + 1);
  return `${dt.getFullYear()}${pad(dt.getMonth() + 1)}${pad(dt.getDate())}`;
}

// Las líneas de un .ics no deben pasar de 75 bytes
function fold(line) {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts = [];
  let cur = '', bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > (parts.length ? 74 : 75)) { parts.push(cur); cur = ''; bytes = 0; }
    cur += ch;
    bytes += b;
  }
  parts.push(cur);
  return parts.join('\r\n ');
}

function vevent({ uid, date, title, desc, alarms }) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const L = [
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${d8(date)}`,
    `DTEND;VALUE=DATE:${nextDay(date)}`,
    `SUMMARY:${escText(title)}`,
    `DESCRIPTION:${escText(desc)}`,
    'TRANSP:TRANSPARENT',
  ];
  // Avisos: PT9H = el mismo día a las 9:00; -PT15H = el día anterior a las 9:00
  for (const a of alarms) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escText(title)}`, `TRIGGER:${a}`, 'END:VALARM');
  L.push('END:VEVENT');
  return L;
}

export function buildICS(state, year, { incluirFacturas = true } = {}) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Autonomo PWA//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:Autónomo · plazos ${year}`,
  ];
  for (const d of deadlinesFor(state, year)) {
    const extra390 = d.q === 4 ? '\nEn enero también suele tocar el modelo 390 (resumen anual de IVA).' : '';
    const domic = `Si domicilias el pago en el banco, el plazo acaba antes: el ${fmtDate(d.domiciliacion)}.`;
    lines.push(...vevent({
      uid: `plazo-${year}-${d.q}-inicio@autonomo-pwa`,
      date: d.start,
      title: `🟢 Empieza el plazo: modelos ${d.modelos} (${d.label})`,
      desc: `Hasta el ${fmtDate(d.end)}. Abre la app > Impuestos > ${d.q}T para ver los números.\n${domic}${extra390}`,
      alarms: ['PT9H'],
    }));
    lines.push(...vevent({
      uid: `plazo-${year}-${d.q}-fin@autonomo-pwa`,
      date: d.end,
      title: `🔴 Último día: modelos ${d.modelos} (${d.label})`,
      desc: `Hoy termina el plazo del ${d.label}. ${domic}${extra390}`,
      alarms: ['-P4DT15H', '-PT15H', 'PT9H'],
    }));
  }
  if (incluirFacturas) {
    const alta = (state.impuestos.alta || '1900-01').slice(0, 7);
    const cli = state.client.nombre || 'el cliente';
    for (let m = 1; m <= 12; m++) {
      const ym = `${year}-${pad(m)}`;
      if (ym < alta) continue;
      lines.push(...vevent({
        uid: `factura-${ym}@autonomo-pwa`,
        date: invoiceReminderDate(state, ym),
        title: `🧾 Hacer la factura de ${MESES[m - 1]} (${cli})`,
        desc: `Importe habitual: ${eur(state.facturacion.importeMensual)} + horas extra si las hay.\nPlazo legal: antes del día 16 del mes siguiente.\nAbre la app > Facturas > Nueva.`,
        alarms: ['PT9H'],
      }));
    }
  }
  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}
