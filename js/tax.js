// Cálculos fiscales orientativos (modelos 130, 303 y 349) y plazos.
import { pad, round2, sum, daysInMonth, addMonths, toISO, fromISO, lastDayOf } from './util.js';

export function quarterRange(year, q) {
  const m1 = (q - 1) * 3 + 1;
  const m3 = m1 + 2;
  return { start: `${year}-${pad(m1)}-01`, end: `${year}-${pad(m3)}-${pad(daysInMonth(year, m3))}` };
}

export const quarterOf = (iso) => Math.floor((Number(iso.slice(5, 7)) - 1) / 3) + 1;
const inRange = (d, a, b) => !!d && d >= a && d <= b;

/** Fecha de devengo: último día del mes del servicio (o la fecha de la factura si no hay mes). */
export function invoiceDevengo(f) {
  if (f.periodo && /^\d{4}-\d{2}$/.test(f.periodo)) return lastDayOf(f.periodo);
  return f.fecha;
}

export const lineAmount = (l) => round2((Number(l.cantidad) || 0) * (Number(l.precio) || 0));
export const invoiceTotal = (f) => sum(f.lineas || [], lineAmount);

/** Importes de un gasto: base, cuota, lo deducible en IRPF y el IVA deducible. */
export function expenseCalc(g) {
  const pct = Math.min(100, Math.max(0, Number(g.deduciblePct ?? 100))) / 100;
  const total = round2(g.total);
  const cuota = round2(g.cuotaIva);
  const base = round2(total - cuota);
  const conIva = g.ivaDeducible !== false && cuota > 0;
  return {
    total,
    base,
    cuota,
    ivaDed: conIva ? round2(cuota * pct) : 0,
    baseDed: conIva ? round2(base * pct) : 0,
    // Si el IVA no se puede deducir, forma parte del gasto en el IRPF
    gastoIrpf: round2((conIva ? base : total) * pct),
  };
}

const altaOf = (state) => state.impuestos.alta || '1900-01-01';
const quarterActive = (state, year, q) => quarterRange(year, q).end >= altaOf(state);

export function deduccion13(rendimientoAnterior) {
  const r = Number(rendimientoAnterior) || 0;
  if (r <= 9000) return 100;
  if (r <= 10000) return 75;
  if (r <= 11000) return 50;
  if (r <= 12000) return 25;
  return 0;
}

/** Modelo 130 (pago fraccionado IRPF, estimación directa). Importes acumulados del año. */
export function calc130(state, year, q) {
  const cfg = state.impuestos;
  const ded = cfg.aplicarDeduccion13 ? deduccion13(cfg.rendimientoAnterior) : 0;
  let prevPos07 = 0; // casilla 05: suma de las casillas 07 positivas anteriores
  let pendNeg = 0; // resultados negativos (casilla 19) pendientes de deducir
  let res = null;
  for (let i = 1; i <= q; i++) {
    if (!quarterActive(state, year, i)) continue;
    const start = `${year}-01-01`;
    const end = quarterRange(year, i).end;
    const c01 = sum(state.facturas.filter((f) => inRange(invoiceDevengo(f), start, end)), invoiceTotal);
    const gastos = sum(state.gastos.filter((g) => inRange(g.fecha, start, end)), (g) => expenseCalc(g).gastoIrpf);
    let gdj = 0;
    if (cfg.gdj) {
      const previo = c01 - gastos;
      gdj = previo > 0 ? round2(Math.min(previo * 0.05, 2000)) : 0;
    }
    const c02 = round2(gastos + gdj);
    const c03 = round2(c01 - c02);
    const c04 = c03 > 0 ? round2(c03 * 0.2) : 0;
    const c05 = round2(prevPos07);
    const c06 = 0;
    const c07 = round2(c04 - c05 - c06);
    const c12 = Math.max(0, c07);
    const c13 = ded;
    const c14 = round2(c12 - c13);
    const c15 = c14 > 0 ? round2(Math.min(pendNeg, c14)) : 0;
    const c16 = 0;
    const c17 = round2(c14 - c15 - c16);
    const c18 = 0;
    const c19 = round2(c17 - c18);
    res = { q: i, start, end, gastos, gdj, c01, c02, c03, c04, c05, c06, c07, c12, c13, c14, c15, c16, c17, c18, c19 };
    if (c07 > 0) prevPos07 += c07;
    pendNeg = round2(pendNeg - c15 + (c19 < 0 ? -c19 : 0));
  }
  if (!res) return null;
  res.estado = res.c19 > 0 ? 'ingresar' : res.c19 < 0 && q < 4 ? 'deducir' : 'negativa';
  return res;
}

function base303(state, year, q) {
  const { start, end } = quarterRange(year, q);
  const facts = state.facturas.filter((f) => inRange(invoiceDevengo(f), start, end));
  const gastos = state.gastos.filter((g) => inRange(g.fecha, start, end)).map(expenseCalc);
  const c59 = sum(facts, invoiceTotal);
  const c28 = sum(gastos, (g) => g.baseDed);
  const c29 = sum(gastos, (g) => g.ivaDed);
  const c27 = 0; // sin IVA repercutido: todas las facturas son intracomunitarias
  const c45 = c29;
  const c46 = round2(c27 - c45);
  return { start, end, c59, c28, c29, c27, c45, c46, c64: c46, c65: 100, c66: c46 };
}

/** Modelo 303 (IVA trimestral). */
export function calc303(state, year, q) {
  if (!quarterActive(state, year, q)) return null;
  const r = base303(state, year, q);
  let c110 = 0;
  for (let i = 1; i < q; i++) {
    if (!quarterActive(state, year, i)) continue;
    const p = base303(state, year, i);
    if (p.c66 < 0) c110 += -p.c66;
  }
  c110 = round2(c110);
  const c78 = q === 4 ? c110 : 0; // en el 4T se aplican todas para pedir la devolución
  const c87 = round2(c110 - c78);
  const c69 = round2(r.c66 - c78);
  const c71 = c69;
  const estado = c71 > 0 ? 'ingresar' : c71 < 0 ? (q === 4 ? 'devolver' : 'compensar') : 'cero';
  return { ...r, c110, c78, c87, c69, c71, estado };
}

/** Modelo 349 (operaciones intracomunitarias), clave S = prestaciones de servicios. */
export function calc349(state, year, q) {
  const { start, end } = quarterRange(year, q);
  const facts = state.facturas.filter((f) => inRange(invoiceDevengo(f), start, end));
  const map = new Map();
  for (const f of facts) {
    const c = f.cliente || state.client;
    const nif = String(c.nifIva || '').replace(/[\s.-]/g, '').toUpperCase();
    const key = nif || c.nombre;
    if (!map.has(key)) {
      map.set(key, {
        nombre: c.nombre,
        nifIva: nif,
        pais: /^[A-Z]{2}/.test(nif) ? nif.slice(0, 2) : '',
        nifSinPais: /^[A-Z]{2}/.test(nif) ? nif.slice(2) : nif,
        clave: 'S',
        base: 0,
      });
    }
    map.get(key).base = round2(map.get(key).base + invoiceTotal(f));
  }
  const operadores = [...map.values()];
  return { start, end, operadores, total: sum(operadores, (o) => o.base) };
}

/** Plazo de presentación de un trimestre. Si el último día cae en fin de semana, pasa al lunes. */
export function deadline(year, q) {
  const q4 = q === 4;
  const y = q4 ? year + 1 : year;
  const m = q4 ? 1 : q * 3 + 1;
  const lastDay = q4 ? 30 : 20;
  const end = new Date(y, m - 1, lastDay);
  while (end.getDay() === 0 || end.getDay() === 6) end.setDate(end.getDate() + 1);
  return {
    year, q,
    label: `${q}T ${year}`,
    start: `${y}-${pad(m)}-01`,
    end: toISO(end),
    domiciliacion: `${y}-${pad(m)}-${q4 ? '25' : '15'}`,
    modelos: q4 ? '130, 303, 349 y 390' : '130, 303 y 349',
  };
}

export function deadlinesFor(state, year) {
  return [1, 2, 3, 4]
    .filter((q) => quarterActive(state, year, q))
    .map((q) => ({ ...deadline(year, q), presentado: state.presentados[`${year}-${q}`] || null }));
}

function yearsAround(state, today) {
  const ty = Number(today.slice(0, 4));
  const ay = Number(altaOf(state).slice(0, 4)) || ty;
  const out = [];
  for (let y = Math.max(ay, ty - 2); y <= Math.max(ty, ay) + 1; y++) out.push(y);
  return out;
}

/** Próximo plazo sin presentar (incluye el que está abierto hoy). */
export function nextDeadline(state, today) {
  for (const y of yearsAround(state, today)) {
    for (const d of deadlinesFor(state, y)) if (d.end >= today && !d.presentado) return d;
  }
  return null;
}

/** Plazos ya vencidos que no se han marcado como presentados (últimos 60 días). */
export function overdueDeadlines(state, today) {
  const out = [];
  for (const y of yearsAround(state, today)) {
    for (const d of deadlinesFor(state, y)) {
      const diff = (fromISO(today) - fromISO(d.end)) / 86400000;
      if (diff > 0 && diff <= 60 && !d.presentado) out.push(d);
    }
  }
  return out;
}

export function pagadoHacienda(state, year) {
  return sum(Object.entries(state.presentados).filter(([k]) => k.startsWith(`${year}-`)), ([, v]) => (v.importe130 || 0) + (v.importe303 || 0));
}

/** ¿Toca hacer la factura del mes? Devuelve el mes pendiente o null. */
export function invoiceReminder(state, today) {
  const r = state.facturacion.recordatorio || { modo: 'fin', dia: 1 };
  const altaYM = altaOf(state).slice(0, 7);
  const cur = today.slice(0, 7);
  for (const P of [addMonths(cur, -1), cur]) {
    if (P < altaYM) continue;
    if (state.facturas.some((f) => f.periodo === P)) continue;
    const next = addMonths(P, 1);
    const dia = Math.min(28, Math.max(1, Number(r.dia) || 1));
    const avisar = r.modo === 'inicio' ? `${next}-${pad(dia)}` : addDaysISO(lastDayOf(P), -2);
    if (today >= avisar && today <= `${next}-25`) return { periodo: P, limite: `${next}-15` };
  }
  return null;
}

function addDaysISO(iso, n) {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

/** Día en que se recuerda hacer la factura de un mes (para el calendario). */
export function invoiceReminderDate(state, ym) {
  const r = state.facturacion.recordatorio || { modo: 'fin', dia: 1 };
  if (r.modo === 'inicio') return `${addMonths(ym, 1)}-${pad(Math.min(28, Math.max(1, Number(r.dia) || 1)))}`;
  return lastDayOf(ym);
}

export function nextInvoiceNumber(state, year, excludeId) {
  let max = 0;
  for (const f of state.facturas) {
    if (f.id === excludeId) continue;
    const m = String(f.numero || '').match(/^(\d{4})-(\d+)$/);
    if (m && Number(m[1]) === Number(year)) max = Math.max(max, Number(m[2]));
  }
  return `${year}-${pad(max + 1, 3)}`;
}
