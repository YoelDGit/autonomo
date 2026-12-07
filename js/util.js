// Utilidades generales: formato de números, fechas y validaciones.

export const pad = (n, l = 2) => String(n).padStart(l, '0');

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const MESES_CORTO = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export const MONTHS_EN = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export function round2(n) {
  n = Number(n) || 0;
  const r = Math.round(Math.abs(n) * 100 + 1e-7) / 100;
  return n < 0 ? -r : r;
}

export const sum = (arr, fn = (x) => x) => round2(arr.reduce((s, x) => s + (Number(fn(x)) || 0), 0));

/** 2500 -> "2.500,00" */
export function fmtNum(n, dec = 2) {
  const v = round2(n);
  const neg = v < 0;
  let [i, f] = Math.abs(v).toFixed(dec).split('.');
  i = i.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return (neg ? '-' : '') + i + (dec ? ',' + f : '');
}

/** Cantidades: 1 -> "1", 7.5 -> "7,5" */
export function fmtQty(n) {
  const v = round2(n);
  return Number.isInteger(v) ? fmtNum(v, 0) : fmtNum(v, 2).replace(/0$/, '');
}

export const eur = (n) => fmtNum(n) + ' €';

/** Formato para pegar en los formularios de Hacienda: 2500,00 (sin puntos de miles) */
export const copyFmt = (n) => round2(n).toFixed(2).replace('.', ',');

/** Acepta "2.500,50", "2500,5", "2500.50", "2.500" ... */
export function parseNum(v) {
  if (typeof v === 'number') return v;
  let s = String(v ?? '').trim().replace(/[\s€ ]/g, '');
  if (!s) return 0;
  const hasC = s.includes(','), hasD = s.includes('.');
  if (hasC && hasD) {
    if (s.lastIndexOf(',') > s.lastIndexOf('.')) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (hasC) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (hasD && /^-?\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  }
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

/** Valor numérico para mostrar dentro de un <input> */
export const numIn = (v) => (v === '' || v === null || v === undefined ? '' : String(round2(v)).replace('.', ','));

export const toISO = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayISO = () => toISO(new Date());
export function fromISO(s) {
  const [y, m, d] = String(s).split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}
export const fmtDate = (s) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '');
export function fmtDateLong(s) {
  const d = fromISO(s);
  return `${d.getDate()} de ${MESES[d.getMonth()]} de ${d.getFullYear()}`;
}
export function fmtDateShort(s) {
  const d = fromISO(s);
  return `${d.getDate()} ${MESES_CORTO[d.getMonth()]}`;
}
export const daysInMonth = (y, m) => new Date(y, m, 0).getDate();
export function addDays(iso, n) {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}
export function addMonths(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}
export function monthName(ym, en = false) {
  if (!ym) return '';
  const [y, m] = ym.split('-').map(Number);
  return `${(en ? MONTHS_EN : MESES)[m - 1]} ${y}`;
}
export const lastDayOf = (ym) => {
  const [y, m] = ym.split('-').map(Number);
  return `${ym}-${pad(daysInMonth(y, m))}`;
};
export const daysUntil = (iso, from = todayISO()) => Math.round((fromISO(iso) - fromISO(from)) / 86400000);
export const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const fmtIBAN = (s) => String(s || '').replace(/\s+/g, '').toUpperCase().replace(/(.{4})/g, '$1 ').trim();

export function validIBAN(s) {
  const v = String(s || '').replace(/\s+/g, '').toUpperCase();
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(v)) return false;
  const r = (v.slice(4) + v.slice(0, 4)).replace(/[A-Z]/g, (c) => c.charCodeAt(0) - 55);
  let rem = 0;
  for (const ch of r) rem = (rem * 10 + Number(ch)) % 97;
  return rem === 1;
}

/** DNI / NIE español */
export function validNIF(s) {
  const v = String(s || '').toUpperCase().replace(/[\s-]/g, '');
  const L = 'TRWAGMYFPDXBNJZSQVHLCKE';
  let m = v.match(/^(\d{8})([A-Z])$/);
  if (m) return L[Number(m[1]) % 23] === m[2];
  m = v.match(/^([XYZ])(\d{7})([A-Z])$/);
  if (m) return L[Number('XYZ'.indexOf(m[1]) + m[2]) % 23] === m[3];
  return false;
}

export const validVAT = (s) => /^[A-Z]{2}[0-9A-Z]{2,13}$/.test(String(s || '').replace(/[\s.-]/g, '').toUpperCase());
