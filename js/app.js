// App principal: pantallas, formularios y acciones.
import {
  $, $$, esc, eur, fmtQty, copyFmt, parseNum, numIn, round2, sum, todayISO, fmtDate, fmtDateLong, fmtDateShort,
  monthName, addMonths, addDays, lastDayOf, daysUntil, uid, MESES_CORTO, capitalize, validIBAN, validNIF, validVAT,
} from './util.js';

/** Importe para mostrar dentro de un campo: 6.3 -> "6,30" */
const moneyIn = (v) => (Number(v) ? copyFmt(v) : '');
import { store, BACKUP_APP_ID } from './store.js';
import * as T from './tax.js';
import { invoicePdf, pdfFileName } from './pdf.js';
import { buildICS } from './ics.js';

const APP_VERSION = '1.0.0';

const AVISO = 'Los cálculos de esta app son orientativos: pueden contener errores o no reflejar cambios en la normativa. Revísalos antes de presentar nada o consúltalos con una gestoría. La app no presenta nada en Hacienda; solo te prepara los números.';

const CATS = {
  cuota: { l: 'Cuota de autónomos', i: '🏛️' },
  gestoria: { l: 'Gestoría / asesoría', i: '💼' },
  telefono: { l: 'Teléfono e internet', i: '📱' },
  herramientas: { l: 'Herramientas y material', i: '🧰' },
  ropa: { l: 'Ropa de trabajo / EPI', i: '🦺' },
  transporte: { l: 'Desplazamientos', i: '🚗' },
  formacion: { l: 'Formación', i: '🎓' },
  seguros: { l: 'Seguros', i: '🛡️' },
  banco: { l: 'Comisiones bancarias', i: '🏦' },
  otros: { l: 'Otros', i: '📦' },
};

const svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  home: svg('<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>'),
  invoice: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>'),
  expense: svg('<path d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21z"/><path d="M9.5 8h5M9.5 12h5"/>'),
  tax: svg('<path d="M3 9.5 12 4l9 5.5"/><path d="M5 10v8M9.7 10v8M14.3 10v8M19 10v8M3 20.5h18"/>'),
  cal: svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  gear: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.2"/><circle cx="9" cy="17" r="2.2"/>'),
  copy: svg('<rect x="9" y="9" width="11" height="11" rx="2.5"/><path d="M5 15V6a2 2 0 0 1 2-2h9"/>'),
  share: svg('<path d="M12 15V3M8 7l4-4 4 4"/><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1"/>'),
  download: svg('<path d="M12 3v12M7.5 10.5 12 15l4.5-4.5"/><path d="M5 20h14"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  camera: svg('<path d="M4 8.5h3.2L9 6h6l1.8 2.5H20v10.5H4z"/><circle cx="12" cy="13.5" r="3.3"/>'),
  back: svg('<path d="M15 5l-7 7 7 7"/>'),
  chevron: svg('<path d="M9 6l6 6-6 6"/>'),
};

const S = () => store.state;
const ui = { tab: 'inicio', from: 'inicio', year: new Date().getFullYear(), q: 1 };
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;

// ---------------------------------------------------------------- utilidades de interfaz

function toast(msg, action, ms) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
  if (action) t.querySelector('button').onclick = () => { t.classList.remove('show'); action.fn(); };
  t.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => t.classList.remove('show'), ms || (action ? 9000 : 2300));
}

async function copyText(v) {
  let ok = false;
  try {
    await navigator.clipboard.writeText(v);
    ok = true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = v;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, v.length);
    try { ok = document.execCommand('copy'); } catch { ok = false; }
    ta.remove();
  }
  toast(ok ? `Copiado: ${v}` : 'No se pudo copiar');
}

function downloadFile(file) {
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function shareOrDownload(file) {
  if (navigator.canShare && navigator.share) {
    let can = false;
    try { can = navigator.canShare({ files: [file] }); } catch { can = false; }
    if (can) {
      try {
        await navigator.share({ files: [file], title: file.name });
        return 'shared';
      } catch (e) {
        if (e && e.name === 'AbortError') return 'aborted';
      }
    }
  }
  downloadFile(file);
  return 'downloaded';
}

const readAsDataURL = (file) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(r.result);
  r.onerror = () => rej(r.error);
  r.readAsDataURL(file);
});

async function compressImage(file, max = 1600, quality = 0.72) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => {
      const i = new Image();
      i.onload = () => res(i);
      i.onerror = rej;
      i.src = url;
    });
    const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * s), h = Math.round(img.naturalHeight * s);
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return c.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function getPath(obj, path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), obj); }
function setPath(obj, path, val) {
  const keys = path.split('.');
  const last = keys.pop();
  const target = keys.reduce((o, k) => (o[k] = o[k] && typeof o[k] === 'object' ? o[k] : {}), obj);
  target[last] = val;
}

const banner = (kind, icon, title, text, action = '') =>
  `<div class="banner ${kind}"><div class="b-ico">${icon}</div><div class="b-body"><b>${title}</b>${text ? `<p>${text}</p>` : ''}${action ? `<div class="b-act">${action}</div>` : ''}</div></div>`;

const avisoHTML = () => `<p class="aviso">⚠️ ${AVISO}</p>`;

// ---------------------------------------------------------------- hojas (pantallas que suben desde abajo)

let sheetEl = null;

function openSheet({ title, body, saveLabel = 'Guardar', cancelLabel = 'Cancelar', noSave = false, dismissable = false, onSave, onMount }) {
  closeSheet(true);
  const root = document.createElement('div');
  root.className = 'sheet-backdrop';
  root.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="sheet-head">
        <button type="button" class="link" data-sheet="cancel">${esc(cancelLabel)}</button>
        <h2>${esc(title)}</h2>
        ${noSave ? '<span></span>' : `<button type="button" class="link strong" data-sheet="save">${esc(saveLabel)}</button>`}
      </div>
      <div class="sheet-body"><div class="form-error" hidden></div>${body}</div>
    </div>`;
  document.body.appendChild(root);
  document.body.classList.add('noscroll');
  sheetEl = root;
  root.addEventListener('click', async (e) => {
    if (dismissable && e.target === root) return closeSheet();
    const b = e.target.closest('[data-sheet]');
    if (!b) return;
    if (b.dataset.sheet === 'cancel') return closeSheet();
    if (b.dataset.sheet === 'save') {
      b.disabled = true;
      try {
        const ok = await onSave?.(root);
        if (ok !== false) closeSheet();
      } finally {
        b.disabled = false;
      }
    }
  });
  onMount?.(root);
  return root;
}

function closeSheet(immediate) {
  if (!sheetEl) return;
  const el = sheetEl;
  sheetEl = null;
  document.body.classList.remove('noscroll');
  if (immediate) el.remove();
  else {
    el.classList.add('closing');
    setTimeout(() => el.remove(), 220);
  }
}

function sheetError(root, msg) {
  const el = $('.form-error', root);
  el.textContent = msg;
  el.hidden = false;
  el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  return false;
}

// ---------------------------------------------------------------- cabecera

const yearSwitch = () => `<div class="year-switch" role="group" aria-label="Año"><button type="button" data-act="year" data-d="-1" aria-label="Año anterior">‹</button><span>${ui.year}</span><button type="button" data-act="year" data-d="1" aria-label="Año siguiente">›</button></div>`;
const gearBtn = () => `<a class="icon-btn" href="#ajustes" aria-label="Ajustes">${I.gear}</a>`;

function top({ title, sub = '', right = '', extra = '', back = false }) {
  return `<div class="top-in">
    <div class="top-row">
      ${back ? `<button type="button" class="icon-btn" data-act="back" aria-label="Volver">${I.back}</button>` : ''}
      <div class="top-titles"><h1>${title}</h1>${sub ? `<div class="sub">${sub}</div>` : ''}</div>
      <div class="top-right">${right}</div>
    </div>${extra}</div>`;
}

// ---------------------------------------------------------------- INICIO

function viewInicio() {
  const st = S(), y = ui.year, today = todayISO();
  const facts = st.facturas.filter((f) => (f.fecha || '').startsWith(String(y)));
  const facturado = sum(facts, T.invoiceTotal);
  const cobrado = sum(facts.filter((f) => f.cobrada), T.invoiceTotal);
  const pendiente = round2(facturado - cobrado);
  const pct = Number(st.impuestos.pctApartar) || 0;
  const apartar = round2((facturado * pct) / 100);
  const pagado = T.pagadoHacienda(st, y);
  const nd = T.nextDeadline(st, today);
  const nombre = (st.me.nombre || '').trim().split(/\s+/)[0];

  const alerts = [];
  if (isIOS && !isStandalone() && !st.ui.hideInstall) {
    alerts.push(banner('info', '📲', 'Instala la app en tu iPhone',
      'En Safari pulsa <b>Compartir</b> (el cuadrado con la flecha ⬆︎) y luego <b>«Añadir a pantalla de inicio»</b>. Hazlo antes de meter datos: la app instalada guarda sus datos aparte de Safari.',
      '<button type="button" class="btn sm ghost" data-act="hide-install">Ocultar</button>'));
  }
  if (!st.me.nombre || !st.me.nif || !st.me.iban || !st.client.nombre || !st.client.nifIva) {
    alerts.push(banner('brand', '👋', 'Empieza aquí',
      'Completa tus datos (nombre, NIF, dirección, IBAN) y los del cliente (nombre y NIF-IVA) para que las facturas salgan completas.',
      '<a class="btn sm" href="#ajustes">Completar datos</a>'));
  }
  if (nd) {
    const quedan = daysUntil(nd.end, today);
    const empieza = daysUntil(nd.start, today);
    if (empieza <= 0) {
      alerts.push(banner(quedan <= 5 ? 'bad' : 'warn', '⏰', `Plazo abierto: ${nd.label}`,
        `Presenta los modelos ${nd.modelos} antes del <b>${fmtDateLong(nd.end)}</b> (${quedan === 0 ? 'hoy es el último día' : `quedan ${quedan} días`}).`,
        `<button type="button" class="btn sm" data-act="goto-q" data-y="${nd.year}" data-q="${nd.q}">Ver números</button>`));
    } else if (empieza <= 10) {
      alerts.push(banner('info', '📅', `En ${empieza} días empieza el plazo del ${nd.label}`,
        `Del ${fmtDateShort(nd.start)} al ${fmtDateShort(nd.end)}: modelos ${nd.modelos}.`));
    }
  }
  for (const d of T.overdueDeadlines(st, today)) {
    alerts.push(banner('bad', '⚠️', `¿Presentaste el ${d.label}?`,
      `El plazo terminó el ${fmtDate(d.end)}. Si ya lo presentaste, márcalo como presentado para llevar la cuenta.`,
      `<button type="button" class="btn sm" data-act="goto-q" data-y="${d.year}" data-q="${d.q}">Revisar</button>`));
  }
  const ir = T.invoiceReminder(st, today);
  if (ir) {
    alerts.push(banner('brand', '🧾', `Toca hacer la factura de ${monthName(ir.periodo)}`,
      `Para ${esc(st.client.nombre || 'tu cliente')}. Plazo: hasta el ${fmtDate(ir.limite)}.`,
      `<button type="button" class="btn sm" data-act="new-invoice" data-periodo="${ir.periodo}">Crear factura</button>`));
  }
  if (st.facturas.length || st.gastos.length) {
    const dias = st.lastBackup ? daysUntil(today, st.lastBackup.slice(0, 10)) : null;
    if (dias === null || dias > 30) {
      alerts.push(banner('info', '💾', 'Haz una copia de seguridad',
        dias === null ? 'Aún no has guardado ninguna copia. Si borras la app o cambias de móvil, perderías los datos.' : `Tu última copia es de hace ${dias} días.`,
        '<button type="button" class="btn sm" data-act="export-json">Guardar copia</button>'));
    }
  }

  let plazoCard;
  if (nd) {
    const r130 = T.calc130(st, nd.year, nd.q);
    const r303 = T.calc303(st, nd.year, nd.q);
    const r349 = T.calc349(st, nd.year, nd.q);
    const p130 = Math.max(0, r130?.c19 || 0);
    const p303 = Math.max(0, r303?.c71 || 0);
    const quedan = daysUntil(nd.end, today);
    const enCurso = today <= T.quarterRange(nd.year, nd.q).end;
    plazoCard = `
      <div class="card">
        <div class="card-title">📅 Próximo plazo · ${nd.label}</div>
        <div class="plazo-big">${fmtDateShort(nd.start)} – ${fmtDateLong(nd.end)}</div>
        <span class="chip ${quedan <= 5 ? 'bad' : quedan <= 20 ? 'warn' : 'neutral'}">${quedan === 0 ? 'Hoy es el último día' : `Quedan ${quedan} días`}</span>
        <div class="mini-list">
          <div><span>Modelo 130 · IRPF</span><b>${r130 ? (r130.c19 > 0 ? eur(r130.c19) : 'Sin pago') : '—'}</b></div>
          <div><span>Modelo 303 · IVA</span><b>${r303 ? (r303.c71 > 0 ? eur(r303.c71) : r303.c71 < 0 ? `${r303.estado === 'devolver' ? 'A devolver' : 'A compensar'} ${eur(-r303.c71)}` : 'Sin pago') : '—'}</b></div>
          <div><span>Modelo 349 · informativo</span><b>${eur(r349.total)}</b></div>
        </div>
        <div class="total-line"><span>A pagar (aprox.)</span><b>${eur(p130 + p303)}</b></div>
        ${enCurso ? '<p class="note">El trimestre aún no ha terminado: es una estimación con los datos que hay hasta hoy.</p>' : ''}
        <button type="button" class="btn secondary block" data-act="goto-q" data-y="${nd.year}" data-q="${nd.q}">Ver números para Hacienda</button>
      </div>`;
  } else {
    plazoCard = `<div class="card"><div class="card-title">📅 Próximo plazo</div><p class="muted">No hay plazos pendientes. ¡Todo al día!</p></div>`;
  }

  const restante = Math.max(0, round2(apartar - pagado));
  const barPct = apartar > 0 ? Math.min(100, (pagado / apartar) * 100) : 0;
  const recientes = [...st.facturas].sort((a, b) => (b.fecha + b.numero).localeCompare(a.fecha + a.numero)).slice(0, 3);

  return {
    top: top({
      title: nombre ? `Hola, ${esc(nombre)}` : 'Hola 👋',
      sub: `Resumen de ${y}`,
      right: yearSwitch() + gearBtn(),
      extra: `<div class="hero">
        <div class="hero-lbl">Cobrado en ${y}</div>
        <div class="hero-big">${eur(cobrado)}</div>
        <div class="hero-grid">
          <div class="hero-pill"><span>Facturado</span><b>${eur(facturado)}</b></div>
          <div class="hero-pill"><span>Pendiente de cobro</span><b>${eur(pendiente)}</b></div>
        </div></div>`,
    }),
    body: `
      ${alerts.join('')}
      <div class="quick">
        <button type="button" class="quick-btn" data-act="new-invoice"><span class="q-ico">🧾</span>Nueva factura</button>
        <button type="button" class="quick-btn" data-act="new-expense"><span class="q-ico">💳</span>Nuevo gasto</button>
        <a class="quick-btn" href="#impuestos"><span class="q-ico">🏛️</span>Impuestos</a>
      </div>
      ${plazoCard}
      <div class="card">
        <div class="card-title">🐷 Apartado para Hacienda</div>
        <div class="kpi"><span>Sugerido: ${pct} % de lo facturado en ${y}</span><b>${eur(apartar)}</b></div>
        <div class="bar" aria-hidden="true"><i style="width:${barPct}%"></i></div>
        <div class="split"><span>Ya pagado<b>${eur(pagado)}</b></span><span class="r">Mantener apartado<b>${eur(restante)}</b></span></div>
        <p class="note">Guarda el ${pct} % de cada factura en otra cuenta. Con eso cubres los pagos del modelo 130 y la Renta de final de año.</p>
      </div>
      <div class="section-h"><span>Últimas facturas</span><a href="#facturas">Ver todas</a></div>
      ${recientes.length ? `<div class="card list">${recientes.map(invoiceRow).join('')}</div>` : `<div class="card empty"><div class="empty-ico">🧾</div><b>Aún no hay facturas</b><p>Pulsa «Nueva factura» para crear la primera.</p></div>`}
      ${avisoHTML()}`,
  };
}

// ---------------------------------------------------------------- FACTURAS

function invoiceRow(f) {
  const m = f.periodo ? MESES_CORTO[Number(f.periodo.slice(5, 7)) - 1] : '—';
  return `<button type="button" class="row" data-act="open-invoice" data-id="${f.id}">
    <div class="avatar">${m}</div>
    <div class="row-main"><div class="row-title">${esc(f.numero)}</div><div class="row-sub">${f.periodo ? capitalize(monthName(f.periodo)) + ' · ' : ''}${fmtDate(f.fecha)}</div></div>
    <div class="row-end"><div class="row-amt">${eur(T.invoiceTotal(f))}</div><span class="chip ${f.cobrada ? 'ok' : 'warn'}">${f.cobrada ? 'Cobrada' : 'Pendiente'}</span></div>
  </button>`;
}

function viewFacturas() {
  const st = S(), y = ui.year;
  const list = st.facturas.filter((f) => (f.fecha || '').startsWith(String(y))).sort((a, b) => (b.fecha + b.numero).localeCompare(a.fecha + a.numero));
  const facturado = sum(list, T.invoiceTotal);
  const cobrado = sum(list.filter((f) => f.cobrada), T.invoiceTotal);
  return {
    top: top({ title: 'Facturas', sub: `${list.length} ${list.length === 1 ? 'factura' : 'facturas'} en ${y}`, right: yearSwitch() + gearBtn() }),
    body: `
      <div class="stats3 card">
        <div><span>Facturado</span><b>${eur(facturado)}</b></div>
        <div><span>Cobrado</span><b class="ok-t">${eur(cobrado)}</b></div>
        <div><span>Pendiente</span><b class="warn-t">${eur(facturado - cobrado)}</b></div>
      </div>
      <button type="button" class="btn block big" data-act="new-invoice">${I.plus} Nueva factura</button>
      ${list.length ? `<div class="card list">${list.map(invoiceRow).join('')}</div>`
        : `<div class="card empty"><div class="empty-ico">🧾</div><b>No hay facturas en ${y}</b><p>Crea la factura del mes con el botón de arriba. El número se pone solo (${y}-001, ${y}-002…).</p></div>`}
      <p class="note center">Toca una factura para compartir el PDF, marcarla como cobrada o editarla.</p>`,
  };
}

function defaultPeriodo() {
  const st = S();
  const cur = todayISO().slice(0, 7);
  const alta = (st.impuestos.alta || '').slice(0, 7);
  const periods = st.facturas.map((f) => f.periodo).filter(Boolean).sort();
  if (periods.length) return addMonths(periods[periods.length - 1], 1);
  let p = st.facturacion.recordatorio?.modo === 'inicio' ? addMonths(cur, -1) : cur;
  if (alta && p < alta) p = alta;
  return p;
}

function defaultFecha(periodo) {
  const end = lastDayOf(periodo);
  const today = todayISO();
  return today <= end ? end : today;
}

function autoConcept(tipo, periodo) {
  const F = S().facturacion;
  const es = monthName(periodo), en = monthName(periodo, true);
  if (tipo === 'ot') return F.bilingue ? `Horas extra (${es}) / Overtime hours (${en})` : `Horas extra (${es})`;
  return F.bilingue ? `${F.concepto} (${es}) / ${F.conceptoEn} (${en})` : `${F.concepto} (${es})`;
}

function newInvoiceDraft(preset = {}) {
  const st = S();
  const periodo = preset.periodo || defaultPeriodo();
  const fecha = defaultFecha(periodo);
  return {
    id: null,
    numero: T.nextInvoiceNumber(st, fecha.slice(0, 4)),
    fecha,
    periodo,
    lineas: preset.lineas || [{ tipo: 'base', concepto: autoConcept('base', periodo), cantidad: 1, precio: Number(st.facturacion.importeMensual) || 0, auto: true }],
    notas: '',
    cobrada: false,
    fechaCobro: '',
  };
}

function invoiceForm(existing, preset = {}) {
  const st = S();
  const isNew = !existing;
  const inv = existing ? JSON.parse(JSON.stringify(existing)) : newInvoiceDraft(preset);
  const touched = { numero: !isNew, fecha: !isNew };

  const lineHTML = (l, i) => `
    <div class="line-item" data-i="${i}">
      <label class="field"><span>${l.tipo === 'ot' ? 'Horas extra · descripción' : 'Concepto'}</span>
        <textarea data-f="concepto" rows="${Math.min(5, Math.max(2, Math.ceil((l.concepto || '').length / 32)))}" placeholder="Descripción del servicio">${esc(l.concepto)}</textarea></label>
      <div class="grid3">
        <label class="field"><span>${l.tipo === 'ot' ? 'Horas' : 'Cantidad'}</span><input data-f="cantidad" inputmode="decimal" value="${l.cantidad ? numIn(l.cantidad) : ''}" placeholder="0"></label>
        <label class="field"><span>${l.tipo === 'ot' ? '€ / hora' : 'Precio (€)'}</span><input data-f="precio" inputmode="decimal" value="${moneyIn(l.precio)}" placeholder="0,00"></label>
        <div class="line-amt"><span>Importe</span><b data-amt>${eur(T.lineAmount(l))}</b></div>
      </div>
      ${inv.lineas.length > 1 ? `<button type="button" class="link danger-t sm" data-x="rm" data-i="${i}">Quitar este concepto</button>` : ''}
    </div>`;

  const body = `
    <div class="grid2">
      <label class="field"><span>Nº de factura</span><input name="numero" value="${esc(inv.numero)}" autocomplete="off"></label>
      <label class="field"><span>Fecha de factura</span><input type="date" name="fecha" value="${esc(inv.fecha)}"></label>
    </div>
    <label class="field"><span>Mes del servicio</span><input type="month" name="periodo" value="${esc(inv.periodo || '')}"></label>
    <div class="h3">Conceptos</div>
    <div data-lines></div>
    <div class="btn-row">
      <button type="button" class="btn secondary sm" data-x="add-ot">${I.plus} Horas extra</button>
      <button type="button" class="btn secondary sm" data-x="add-line">${I.plus} Otro concepto</button>
    </div>
    <div class="total-box"><div><span>Total factura</span><b data-total></b></div><small>IVA 0 % · inversión del sujeto pasivo (cliente de la UE)</small></div>
    <label class="field"><span>Notas en la factura (opcional)</span><textarea name="notas" rows="2" placeholder="Ej.: nº de pedido, obra…">${esc(inv.notas || '')}</textarea></label>
    <div class="card flat">
      <label class="switch-row"><span>Cobrada</span><span class="switch"><input type="checkbox" name="cobrada" ${inv.cobrada ? 'checked' : ''}></span></label>
      <label class="field" data-cobro ${inv.cobrada ? '' : 'hidden'}><span>Fecha de cobro</span><input type="date" name="fechaCobro" value="${esc(inv.fechaCobro || todayISO())}"></label>
    </div>
    <p class="note">Al guardar se usan tus datos y los del cliente que tengas en Ajustes.</p>
    ${isNew ? '' : '<button type="button" class="btn danger block" data-x="delete">Eliminar factura</button>'}`;

  openSheet({
    title: isNew ? 'Nueva factura' : `Editar ${inv.numero}`,
    body,
    onMount(root) {
      const f = (n) => root.querySelector(`[name="${n}"]`);
      const linesEl = $('[data-lines]', root);
      const totalEl = $('[data-total]', root);
      const updTotal = () => { totalEl.textContent = eur(T.invoiceTotal(inv)); };
      const renderLines = () => { linesEl.innerHTML = inv.lineas.map(lineHTML).join(''); updTotal(); };
      const syncNumero = () => { if (!touched.numero && inv.fecha) f('numero').value = T.nextInvoiceNumber(st, inv.fecha.slice(0, 4), inv.id); };
      renderLines();

      linesEl.addEventListener('input', (e) => {
        const item = e.target.closest('[data-i]');
        if (!item) return;
        const l = inv.lineas[Number(item.dataset.i)];
        const k = e.target.dataset.f;
        if (k === 'concepto') { l.concepto = e.target.value; l.auto = false; return; }
        l[k] = parseNum(e.target.value);
        $('[data-amt]', item).textContent = eur(T.lineAmount(l));
        updTotal();
      });
      root.addEventListener('click', (e) => {
        const b = e.target.closest('[data-x]');
        if (!b) return;
        const x = b.dataset.x;
        if (x === 'add-ot') {
          inv.lineas.push({ tipo: 'ot', concepto: autoConcept('ot', inv.periodo || todayISO().slice(0, 7)), cantidad: 0, precio: Number(S().facturacion.precioHoraExtra) || 0, auto: true });
          renderLines();
          linesEl.lastElementChild.querySelector('[data-f="cantidad"]').focus();
        } else if (x === 'add-line') {
          inv.lineas.push({ tipo: 'otro', concepto: '', cantidad: 1, precio: 0, auto: false });
          renderLines();
          linesEl.lastElementChild.querySelector('textarea').focus();
        } else if (x === 'rm') {
          inv.lineas.splice(Number(b.dataset.i), 1);
          renderLines();
        } else if (x === 'delete') {
          deleteInvoice(existing);
        }
      });
      f('periodo').addEventListener('change', () => {
        inv.periodo = f('periodo').value;
        if (!inv.periodo) return;
        for (const l of inv.lineas) if (l.auto) l.concepto = autoConcept(l.tipo, inv.periodo);
        renderLines();
        if (!touched.fecha) {
          inv.fecha = defaultFecha(inv.periodo);
          f('fecha').value = inv.fecha;
          syncNumero();
        }
      });
      f('fecha').addEventListener('change', () => { touched.fecha = true; inv.fecha = f('fecha').value; syncNumero(); });
      f('numero').addEventListener('input', () => { touched.numero = true; });
      f('cobrada').addEventListener('change', () => { $('[data-cobro]', root).hidden = !f('cobrada').checked; });
    },
    onSave(root) {
      const f = (n) => root.querySelector(`[name="${n}"]`);
      const numero = f('numero').value.trim();
      const fecha = f('fecha').value;
      const periodo = f('periodo').value;
      if (!numero) return sheetError(root, 'Pon un número de factura.');
      if (!fecha) return sheetError(root, 'Pon la fecha de la factura.');
      const lineas = inv.lineas
        .filter((l) => (l.concepto || '').trim() || T.lineAmount(l))
        .map((l) => ({ tipo: l.tipo || 'otro', concepto: (l.concepto || '').trim(), cantidad: round2(l.cantidad), precio: round2(l.precio), auto: !!l.auto }));
      if (!lineas.length || T.invoiceTotal({ lineas }) <= 0) return sheetError(root, 'Añade al menos un concepto con importe.');
      if (lineas.some((l) => !l.concepto)) return sheetError(root, 'Escribe la descripción de cada concepto.');
      if (S().facturas.some((x) => x.numero === numero && x.id !== inv.id)) return sheetError(root, `Ya existe una factura con el número ${numero}.`);
      const F = S().facturacion;
      const now = new Date().toISOString();
      const obj = {
        id: inv.id || uid(),
        numero, fecha, periodo, lineas,
        notas: f('notas').value.trim(),
        cobrada: f('cobrada').checked,
        fechaCobro: f('cobrada').checked ? f('fechaCobro').value || todayISO() : '',
        total: T.invoiceTotal({ lineas }),
        vencimiento: addDays(fecha, Number(F.diasVencimiento) || 0),
        emisor: { ...S().me },
        cliente: { ...S().client },
        mencionIVA: F.mencionIVA,
        mencionIVAen: F.mencionIVAen,
        bilingue: !!F.bilingue,
        formaPago: F.formaPago,
        creada: inv.creada || now,
        actualizada: now,
      };
      ui.year = Number(fecha.slice(0, 4));
      store.update((s) => {
        const i = s.facturas.findIndex((x) => x.id === obj.id);
        if (i >= 0) s.facturas[i] = obj;
        else s.facturas.push(obj);
      });
      toast(isNew ? `Factura ${numero} creada ✓` : 'Factura guardada ✓');
      setTimeout(() => invoiceDetail(obj.id), 260);
      return true;
    },
  });
}

function deleteInvoice(inv) {
  if (!inv) return;
  const ok = confirm(`¿Eliminar la factura ${inv.numero}?\n\nOjo: la numeración debe ser correlativa. Si ya la enviaste al cliente, lo correcto es hacer una factura rectificativa en lugar de borrarla.`);
  if (!ok) return;
  store.update((s) => { s.facturas = s.facturas.filter((x) => x.id !== inv.id); });
  closeSheet();
  toast('Factura eliminada');
}

const kv = (k, v) => (v ? `<div class="kv"><span>${k}</span><b>${esc(v)}</b></div>` : '');

function invoiceDetail(id) {
  const f = S().facturas.find((x) => x.id === id);
  if (!f) return;
  const total = T.invoiceTotal(f);
  const pct = Number(S().impuestos.pctApartar) || 0;
  const faltan = [
    !f.emisor?.nombre && 'tu nombre', !f.emisor?.nif && 'tu NIF', !f.emisor?.direccion && 'tu dirección',
    !f.emisor?.iban && 'tu IBAN', !f.cliente?.nifIva && 'el NIF-IVA del cliente',
  ].filter(Boolean);
  const body = `
    <div class="detail-hero">
      <div class="muted">${esc(f.cliente?.nombre || '')}${f.periodo ? ' · ' + capitalize(monthName(f.periodo)) : ''}</div>
      <div class="detail-big">${eur(total)}</div>
      <span class="chip ${f.cobrada ? 'ok' : 'warn'}">${f.cobrada ? `Cobrada el ${fmtDate(f.fechaCobro)}` : 'Pendiente de cobro'}</span>
    </div>
    ${faltan.length ? banner('warn', '✏️', 'Faltan datos en esta factura', `Falta ${faltan.join(', ')}. Complétalo en Ajustes y después pulsa <b>Editar → Guardar</b> para actualizarla.`, '<a class="btn sm" href="#ajustes">Ir a Ajustes</a>') : ''}
    <div class="stack">
      <button type="button" class="btn block" data-x="share">${I.share} Compartir PDF</button>
      <button type="button" class="btn secondary block" data-x="download">${I.download} Descargar PDF</button>
    </div>
    <div class="card">
      ${kv('Número', f.numero)}${kv('Fecha', fmtDate(f.fecha))}${kv('Vencimiento', fmtDate(f.vencimiento))}${kv('Cliente', f.cliente?.nombre)}${kv('NIF-IVA', f.cliente?.nifIva)}
      <div class="lines-ro">${(f.lineas || []).map((l) => `<div class="lr"><span>${esc(l.concepto)}<small>${fmtQty(l.cantidad)} × ${eur(l.precio)}</small></span><b>${eur(T.lineAmount(l))}</b></div>`).join('')}</div>
      <div class="kv total"><span>Total (IVA 0 %)</span><b>${eur(total)}</b></div>
    </div>
    ${banner('info', '🐷', `Aparta ${eur((total * pct) / 100)} para Hacienda`, `Es el ${pct} % de esta factura.`)}
    <div class="stack">
      <button type="button" class="btn secondary block" data-x="paid">${f.cobrada ? 'Marcar como pendiente de cobro' : '✓ Marcar como cobrada'}</button>
      <div class="grid2">
        <button type="button" class="btn ghost" data-x="edit">Editar</button>
        <button type="button" class="btn ghost" data-x="dup">Duplicar al mes siguiente</button>
      </div>
    </div>`;
  openSheet({
    title: `Factura ${f.numero}`,
    body,
    noSave: true,
    cancelLabel: 'Cerrar',
    dismissable: true,
    onMount(root) {
      root.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-x]');
        if (!b) return;
        const x = b.dataset.x;
        const cur = S().facturas.find((z) => z.id === id);
        if (x === 'share' || x === 'download') await exportPdf(cur, x === 'share');
        else if (x === 'paid') {
          store.update((s) => {
            const t = s.facturas.find((z) => z.id === id);
            t.cobrada = !t.cobrada;
            t.fechaCobro = t.cobrada ? todayISO() : '';
          });
          toast(cur.cobrada ? 'Marcada como cobrada ✓' : 'Marcada como pendiente');
          invoiceDetail(id);
        } else if (x === 'edit') invoiceForm(cur);
        else if (x === 'dup') {
          const next = cur.periodo ? addMonths(cur.periodo, 1) : defaultPeriodo();
          invoiceForm(null, {
            periodo: next,
            lineas: cur.lineas.map((l) => ({ ...l, concepto: l.auto ? autoConcept(l.tipo, next) : l.concepto, cantidad: l.tipo === 'ot' ? 0 : l.cantidad })),
          });
        }
      });
    },
  });
}

async function exportPdf(f, share) {
  try {
    const bytes = invoicePdf(f);
    const file = new File([bytes], pdfFileName(f), { type: 'application/pdf' });
    if (share) {
      const r = await shareOrDownload(file);
      if (r === 'downloaded') toast('PDF descargado');
    } else {
      downloadFile(file);
      toast('PDF descargado');
    }
  } catch (e) {
    console.error(e);
    toast('No se pudo crear el PDF');
  }
}

// ---------------------------------------------------------------- GASTOS

function expenseRow(g) {
  const c = T.expenseCalc(g);
  const cat = CATS[g.categoria] || CATS.otros;
  return `<button type="button" class="row" data-act="open-expense" data-id="${g.id}">
    <div class="avatar emoji">${cat.i}</div>
    <div class="row-main"><div class="row-title">${esc(g.concepto || cat.l)}</div><div class="row-sub">${fmtDate(g.fecha)}${g.proveedor ? ' · ' + esc(g.proveedor) : ''}${g.adjunto ? ' · 📎' : ''}</div></div>
    <div class="row-end"><div class="row-amt">${eur(c.total)}</div><div class="row-sub">${c.ivaDed ? 'IVA ded. ' + eur(c.ivaDed) : 'Sin IVA deducible'}</div></div>
  </button>`;
}

function viewGastos() {
  const st = S(), y = ui.year;
  const list = st.gastos.filter((g) => (g.fecha || '').startsWith(String(y))).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const calc = list.map((g) => ({ g, c: T.expenseCalc(g) }));
  const groups = [4, 3, 2, 1].map((q) => ({ q, items: calc.filter(({ g }) => T.quarterOf(g.fecha) === q) })).filter((x) => x.items.length);
  return {
    top: top({ title: 'Gastos', sub: `${list.length} ${list.length === 1 ? 'gasto' : 'gastos'} en ${y}`, right: yearSwitch() + gearBtn() }),
    body: `
      <div class="stats3 card">
        <div><span>Pagado</span><b>${eur(sum(calc, (x) => x.c.total))}</b></div>
        <div><span>Deducible IRPF</span><b>${eur(sum(calc, (x) => x.c.gastoIrpf))}</b></div>
        <div><span>IVA deducible</span><b>${eur(sum(calc, (x) => x.c.ivaDed))}</b></div>
      </div>
      <button type="button" class="btn block big" data-act="new-expense">${I.plus} Nuevo gasto</button>
      ${st.plantillas.length ? `<div class="section-h"><span>Añadir rápido</span></div>
      <div class="tchips">${st.plantillas.map((p) => `<button type="button" class="tchip" data-act="template" data-id="${p.id}">${(CATS[p.categoria] || CATS.otros).i} ${esc(p.concepto)}</button>`).join('')}</div>` : ''}
      ${groups.length ? groups.map(({ q, items }) => `
        <div class="section-h"><span>${q}T ${y}</span><small>Deducible ${eur(sum(items, (x) => x.c.gastoIrpf))} · IVA ${eur(sum(items, (x) => x.c.ivaDed))}</small></div>
        <div class="card list">${items.map(({ g }) => expenseRow(g)).join('')}</div>`).join('')
        : `<div class="card empty"><div class="empty-ico">💳</div><b>No hay gastos en ${y}</b><p>Apunta la cuota de autónomos, la gestoría, el móvil… Guarda una foto del ticket por si Hacienda la pide.</p></div>`}
      <p class="note center">Solo se deduce el IVA de facturas completas a tu nombre y NIF (no de tickets simples).</p>`,
  };
}

const calcCuota = (total, pct) => round2(total - total / (1 + (Number(pct) || 0) / 100));

function expenseForm(existing, tpl) {
  const isNew = !existing;
  const g = existing ? { ...existing } : {
    id: null,
    fecha: todayISO(),
    concepto: tpl?.concepto || '',
    proveedor: tpl?.proveedor || '',
    categoria: tpl?.categoria || 'otros',
    total: tpl?.total || 0,
    ivaPct: tpl?.ivaPct ?? 21,
    cuotaIva: 0,
    deduciblePct: tpl?.deduciblePct ?? 100,
    ivaDeducible: tpl ? tpl.ivaDeducible !== false : true,
    adjunto: null,
    notas: '',
  };
  if (isNew) g.cuotaIva = calcCuota(g.total, g.ivaPct);
  let cuotaTouched = !isNew && Math.abs(calcCuota(g.total, g.ivaPct) - (g.cuotaIva || 0)) > 0.01;
  let pendingFile; // undefined: sin cambios · null: quitar · objeto: nuevo archivo

  const opts = Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${g.categoria === k ? 'selected' : ''}>${v.i} ${v.l}</option>`).join('');
  const ivaOpts = [0, 4, 10, 21].map((p) => `<option value="${p}" ${Number(g.ivaPct) === p ? 'selected' : ''}>${p === 0 ? '0 % (sin IVA)' : p + ' %'}</option>`).join('');
  const body = `
    <div class="grid2">
      <label class="field"><span>Fecha</span><input type="date" name="fecha" value="${esc(g.fecha)}"></label>
      <label class="field"><span>Total pagado (€)</span><input name="total" inputmode="decimal" value="${moneyIn(g.total)}" placeholder="0,00"></label>
    </div>
    <label class="field"><span>Concepto</span><input name="concepto" value="${esc(g.concepto)}" placeholder="Ej.: Cuota de autónomos de enero"></label>
    <label class="field"><span>Categoría</span><select name="categoria">${opts}</select></label>
    <label class="field"><span>Proveedor (opcional)</span><input name="proveedor" value="${esc(g.proveedor || '')}" placeholder="Ej.: Movistar"></label>
    <div class="grid2">
      <label class="field"><span>Tipo de IVA</span><select name="ivaPct">${ivaOpts}</select></label>
      <label class="field"><span>Cuota de IVA (€)</span><input name="cuotaIva" inputmode="decimal" value="${moneyIn(g.cuotaIva)}" placeholder="0,00"></label>
    </div>
    <label class="field"><span>% del gasto que es de tu actividad</span><input name="deduciblePct" inputmode="decimal" value="${numIn(g.deduciblePct ?? 100)}">
      <small class="hint">Ej.: un móvil que usas también para lo personal → 50 %.</small></label>
    <div class="card flat">
      <label class="switch-row"><span>IVA deducible<small>Factura completa con tu nombre y NIF</small></span><span class="switch"><input type="checkbox" name="ivaDeducible" ${g.ivaDeducible !== false ? 'checked' : ''}></span></label>
    </div>
    <div class="calc-box" data-calc></div>
    <div class="h3">Foto del ticket o factura</div>
    <div data-attach></div>
    <input type="file" name="file" accept="image/*,application/pdf" hidden>
    <label class="field"><span>Notas (opcional)</span><textarea name="notas" rows="2">${esc(g.notas || '')}</textarea></label>
    ${isNew
      ? '<div class="card flat"><label class="switch-row"><span>Guardar también como «añadir rápido»<small>Para repetirlo con un toque (p. ej. cada mes)</small></span><span class="switch"><input type="checkbox" name="asTemplate"></span></label></div>'
      : '<button type="button" class="btn danger block" data-x="delete">Eliminar gasto</button>'}`;

  openSheet({
    title: isNew ? 'Nuevo gasto' : 'Editar gasto',
    body,
    onMount(root) {
      const f = (n) => root.querySelector(`[name="${n}"]`);
      const read = () => ({
        total: parseNum(f('total').value),
        ivaPct: Number(f('ivaPct').value),
        cuotaIva: parseNum(f('cuotaIva').value),
        deduciblePct: f('deduciblePct').value.trim() === '' ? 100 : parseNum(f('deduciblePct').value),
        ivaDeducible: f('ivaDeducible').checked,
      });
      const updCalc = () => {
        const c = T.expenseCalc(read());
        $('[data-calc]', root).innerHTML = `
          <div><span>Base imponible</span><b>${eur(c.base)}</b></div>
          <div><span>Gasto deducible (IRPF)</span><b>${eur(c.gastoIrpf)}</b></div>
          <div><span>IVA deducible (303)</span><b>${eur(c.ivaDed)}</b></div>`;
      };
      const autoCuota = () => { if (!cuotaTouched) f('cuotaIva').value = moneyIn(calcCuota(parseNum(f('total').value), f('ivaPct').value)); updCalc(); };
      f('total').addEventListener('input', autoCuota);
      f('ivaPct').addEventListener('change', () => { cuotaTouched = false; autoCuota(); });
      f('cuotaIva').addEventListener('input', () => { cuotaTouched = true; updCalc(); });
      f('deduciblePct').addEventListener('input', updCalc);
      f('ivaDeducible').addEventListener('change', updCalc);
      updCalc();

      const renderAttach = async () => {
        const el = $('[data-attach]', root);
        const fo = pendingFile !== undefined ? pendingFile : g.adjunto ? await store.getFile(g.adjunto) : null;
        if (!fo) {
          el.innerHTML = `<button type="button" class="btn secondary block" data-x="pick">${I.camera} Añadir foto o PDF</button>`;
          return;
        }
        el.innerHTML = `<div class="attach-prev">
          ${fo.type.startsWith('image/') ? `<img src="${fo.data}" alt="Foto del ticket" data-x="view">` : '<button type="button" class="pdf-thumb" data-x="view">📄 Ver PDF</button>'}
          <div class="attach-actions"><button type="button" class="btn ghost sm" data-x="pick">Cambiar</button><button type="button" class="btn ghost sm danger-t" data-x="rmfile">Quitar</button></div>
        </div>`;
      };
      renderAttach();

      f('file').addEventListener('change', async () => {
        const file = f('file').files[0];
        f('file').value = '';
        if (!file) return;
        try {
          let data, type;
          if (file.type === 'application/pdf') {
            if (file.size > 5e6) return toast('El PDF es demasiado grande (máx. 5 MB)');
            data = await readAsDataURL(file);
            type = 'application/pdf';
          } else {
            data = await compressImage(file);
            type = 'image/jpeg';
          }
          pendingFile = { id: uid(), type, name: file.name || 'ticket', data, fecha: new Date().toISOString() };
          renderAttach();
        } catch (e) {
          console.error(e);
          toast('No se pudo leer el archivo');
        }
      });

      root.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-x]');
        if (!b) return;
        const x = b.dataset.x;
        if (x === 'pick') f('file').click();
        else if (x === 'rmfile') { pendingFile = null; renderAttach(); }
        else if (x === 'view') {
          const fo = pendingFile !== undefined ? pendingFile : await store.getFile(g.adjunto);
          if (fo) viewFile(fo);
        } else if (x === 'delete') {
          if (!confirm('¿Eliminar este gasto?')) return;
          if (g.adjunto) await store.deleteFile(g.adjunto);
          store.update((s) => { s.gastos = s.gastos.filter((z) => z.id !== g.id); });
          closeSheet();
          toast('Gasto eliminado');
        }
      });
    },
    async onSave(root) {
      const f = (n) => root.querySelector(`[name="${n}"]`);
      const fecha = f('fecha').value;
      const total = round2(parseNum(f('total').value));
      const cuotaIva = round2(parseNum(f('cuotaIva').value));
      const pctRaw = f('deduciblePct').value.trim();
      if (!fecha) return sheetError(root, 'Pon la fecha del gasto.');
      if (!(total > 0)) return sheetError(root, 'Pon el importe total del gasto.');
      if (cuotaIva < 0 || cuotaIva > total) return sheetError(root, 'La cuota de IVA no puede ser mayor que el total.');
      const obj = {
        id: g.id || uid(),
        fecha,
        concepto: f('concepto').value.trim(),
        proveedor: f('proveedor').value.trim(),
        categoria: f('categoria').value,
        total,
        ivaPct: Number(f('ivaPct').value),
        cuotaIva,
        deduciblePct: pctRaw === '' ? 100 : Math.min(100, Math.max(0, parseNum(pctRaw))),
        ivaDeducible: f('ivaDeducible').checked,
        notas: f('notas').value.trim(),
        adjunto: g.adjunto || null,
      };
      if (!obj.concepto) obj.concepto = CATS[obj.categoria]?.l || 'Gasto';
      try {
        if (pendingFile === null && g.adjunto) {
          await store.deleteFile(g.adjunto);
          obj.adjunto = null;
        } else if (pendingFile) {
          await store.putFile(pendingFile);
          if (g.adjunto) await store.deleteFile(g.adjunto);
          obj.adjunto = pendingFile.id;
        }
      } catch (e) {
        console.error(e);
        return sheetError(root, 'No se pudo guardar la foto. Prueba con otra más pequeña.');
      }
      const asTemplate = isNew && f('asTemplate')?.checked;
      ui.year = Number(fecha.slice(0, 4));
      store.update((s) => {
        const i = s.gastos.findIndex((z) => z.id === obj.id);
        if (i >= 0) s.gastos[i] = obj;
        else s.gastos.push(obj);
        if (asTemplate) {
          s.plantillas.push({ id: uid(), concepto: obj.concepto, proveedor: obj.proveedor, categoria: obj.categoria, total: obj.total, ivaPct: obj.ivaPct, deduciblePct: obj.deduciblePct, ivaDeducible: obj.ivaDeducible });
        }
      });
      toast(isNew ? 'Gasto apuntado ✓' : 'Gasto guardado ✓');
      return true;
    },
  });
}

function viewFile(fo) {
  if (fo.type.startsWith('image/')) {
    const ov = document.createElement('div');
    ov.className = 'viewer';
    ov.innerHTML = `<img src="${fo.data}" alt="Foto del ticket"><button type="button" class="viewer-close" aria-label="Cerrar">✕</button>`;
    ov.addEventListener('click', () => ov.remove());
    document.body.appendChild(ov);
  } else {
    fetch(fo.data).then((r) => r.blob()).then((b) => shareOrDownload(new File([b], fo.name || 'ticket.pdf', { type: 'application/pdf' })));
  }
}

// ---------------------------------------------------------------- IMPUESTOS

const cas = (n, label, v, { strong = false, text = false, hint = '' } = {}) => {
  const shown = text ? esc(v || '—') : eur(v);
  const copyV = text ? String(v || '') : copyFmt(v);
  return `<div class="cas${strong ? ' strong' : ''}">
    <span class="n">${n}</span>
    <span class="l">${label}${hint ? `<small>${hint}</small>` : ''}</span>
    <span class="v">${shown}</span>
    ${copyV ? `<button type="button" class="copy" data-act="copy" data-v="${esc(copyV)}" aria-label="Copiar ${esc(n)}">${I.copy}</button>` : '<span></span>'}
  </div>`;
};

function viewImpuestos() {
  const st = S(), y = ui.year, q = ui.q || 1;
  const dl = T.deadline(y, q);
  const pres = st.presentados[`${y}-${q}`];
  const r130 = T.calc130(st, y, q);
  const r303 = T.calc303(st, y, q);
  const r349 = T.calc349(st, y, q);
  const seg = `<div class="seg" role="tablist">${[1, 2, 3, 4].map((i) => `<button type="button" role="tab" class="${i === q ? 'on' : ''}" data-act="quarter" data-q="${i}">${i}T</button>`).join('')}</div>`;

  let content;
  if (!r130) {
    content = `<div class="card empty"><div class="empty-ico">🗓️</div><b>Nada que presentar en el ${q}T ${y}</b><p>Tu fecha de alta como autónomo es el ${fmtDate(st.impuestos.alta)}. Puedes cambiarla en Ajustes.</p></div>`;
  } else {
    const quedan = daysUntil(dl.end);
    const estado130 = { ingresar: ['A ingresar', 'bad'], deducir: ['Negativo · a deducir', 'info'], negativa: ['Negativa · sin pago', 'ok'] }[r130.estado];
    const estado303 = { ingresar: ['A ingresar', 'bad'], compensar: ['A compensar', 'info'], devolver: ['A devolver', 'ok'], cero: ['Sin actividad · 0', 'ok'] }[r303.estado];
    content = `
      <div class="card status">
        <div class="status-row">
          <div><div class="muted sm">Plazo de presentación</div><b>${fmtDateShort(dl.start)} – ${fmtDateLong(dl.end)}</b>
          <div class="muted sm">Si domicilias el pago: hasta el ${fmtDate(dl.domiciliacion)}</div></div>
          ${pres ? '<span class="chip ok">Presentado</span>' : quedan < 0 ? '<span class="chip bad">Plazo vencido</span>' : today() >= dl.start ? `<span class="chip warn">Abierto · ${quedan} días</span>` : '<span class="chip neutral">Aún no</span>'}
        </div>
        ${pres
          ? `<div class="presented">✓ Marcado como presentado el ${fmtDate(pres.fecha)} · pagado ${eur((pres.importe130 || 0) + (pres.importe303 || 0))}<button type="button" class="link sm" data-act="unmark" data-y="${y}" data-q="${q}">Deshacer</button></div>`
          : `<button type="button" class="btn block" data-act="mark" data-y="${y}" data-q="${q}">✓ Marcar ${q}T como presentado</button>`}
      </div>

      <div class="card model">
        <div class="model-head"><div><div class="model-n">Modelo 130</div><div class="model-d">Pago fraccionado del IRPF</div></div><span class="chip ${estado130[1]}">${estado130[0]}</span></div>
        <div class="result ${estado130[1]}"><span>Resultado (casilla 19)</span><b>${eur(r130.c19)}</b></div>
        ${cas('01', 'Ingresos del año hasta este trimestre', r130.c01)}
        ${cas('02', 'Gastos deducibles del año', r130.c02, { hint: r130.gdj ? `Incluye ${eur(r130.gdj)} de gastos de difícil justificación (5 %)` : '' })}
        ${cas('03', 'Rendimiento neto (01 − 02)', r130.c03)}
        ${cas('04', '20 % del rendimiento neto', r130.c04)}
        ${cas('05', 'Pagos fraccionados de trimestres anteriores', r130.c05)}
        ${cas('06', 'Retenciones e ingresos a cuenta', r130.c06, { hint: 'Tu cliente es extranjero: no te retiene IRPF' })}
        ${cas('07', 'Pago fraccionado previo (04 − 05 − 06)', r130.c07)}
        ${cas('12', 'Suma de pagos fraccionados (07 + 11)', r130.c12)}
        ${cas('13', 'Deducción art. 110.3.c) Reglamento IRPF', r130.c13, { hint: st.impuestos.aplicarDeduccion13 ? 'Según tu rendimiento del año anterior (Ajustes)' : 'Desactivada en Ajustes' })}
        ${cas('14', 'Diferencia (12 − 13)', r130.c14)}
        ${cas('15', 'Resultados negativos de trimestres anteriores', r130.c15)}
        ${cas('17', 'Total (14 − 15 − 16)', r130.c17)}
        ${cas('19', 'Resultado de la autoliquidación', r130.c19, { strong: true })}
        <p class="note">Importes acumulados del 1 de enero al ${fmtDate(r130.end)}. Las casillas 08–11 (actividades agrícolas), 16 (préstamo de vivienda) y 18 (solo complementarias) van a 0.
        ${r130.estado === 'deducir' ? 'Al salir negativo, márcalo como «a deducir»: se descuenta en los siguientes trimestres del año.' : ''}</p>
      </div>

      <div class="card model">
        <div class="model-head"><div><div class="model-n">Modelo 303</div><div class="model-d">IVA trimestral</div></div><span class="chip ${estado303[1]}">${estado303[0]}</span></div>
        <div class="result ${estado303[1]}"><span>Resultado (casilla 71)</span><b>${eur(r303.c71)}</b></div>
        <div class="cas-group">IVA devengado y deducible</div>
        ${cas('27', 'Total cuota devengada (IVA cobrado)', r303.c27, { hint: 'Tus facturas a la UE no llevan IVA español' })}
        ${cas('28', 'Base del IVA soportado (operaciones interiores)', r303.c28)}
        ${cas('29', 'Cuota de IVA soportado deducible', r303.c29)}
        ${cas('45', 'Total a deducir', r303.c45)}
        ${cas('46', 'Resultado régimen general (27 − 45)', r303.c46)}
        <div class="cas-group">Información adicional</div>
        ${cas('59', 'Entregas intracomunitarias de bienes y servicios', r303.c59, { hint: 'Aquí va lo facturado a tu cliente de la UE' })}
        <div class="cas-group">Resultado</div>
        ${cas('64', 'Suma de resultados', r303.c64)}
        ${cas('65', '% atribuible a la Administración del Estado', '100,00', { text: true })}
        ${cas('66', 'Atribuible a la Administración del Estado', r303.c66)}
        ${cas('110', 'Cuotas a compensar pendientes de periodos anteriores', r303.c110)}
        ${cas('78', 'Cuotas a compensar aplicadas en este periodo', r303.c78)}
        ${cas('87', 'Cuotas a compensar pendientes para después', r303.c87)}
        ${cas('69', 'Resultado de la autoliquidación', r303.c69)}
        ${cas('71', 'Resultado de la liquidación', r303.c71, { strong: true })}
        <p class="note">${q === 4
          ? 'En el 4T, si sale negativo, puedes pedir la <b>devolución</b> (te ingresan el importe en tu cuenta) o compensarlo el año siguiente.'
          : 'Si sale negativo, marca «A compensar»: se descontará en los siguientes trimestres (o te lo devuelven en el 4T).'}
        Al no cobrar IVA, normalmente el 303 te saldrá a compensar o a devolver.</p>
      </div>

      <div class="card model">
        <div class="model-head"><div><div class="model-n">Modelo 349</div><div class="model-d">Operaciones intracomunitarias · informativo, no se paga</div></div></div>
        ${r349.operadores.length ? r349.operadores.map((o) => `
          <div class="op-box">
            ${cas('País', 'Código de país', o.pais, { text: true })}
            ${cas('NIF', 'NIF-IVA (sin código de país)', o.nifSinPais, { text: true, hint: o.nifIva ? `Completo: ${o.nifIva}` : 'Falta el NIF-IVA del cliente en Ajustes' })}
            ${cas('Nombre', 'Nombre o razón social', o.nombre, { text: true })}
            ${cas('Clave', 'Clave de operación (servicios)', 'S', { text: true })}
            ${cas('Base', 'Base imponible del trimestre', o.base, { strong: true })}
          </div>`).join('') + (r349.operadores.length > 1 ? cas('Total', 'Importe total de operaciones', r349.total, { strong: true }) : '')
          : '<p class="muted">No hay facturas a clientes de la UE en este trimestre: no hace falta presentar el 349.</p>'}
        <p class="note">El total del 349 debe coincidir con la casilla 59 del 303 (${eur(r303.c59)}).</p>
      </div>
      <p class="note center"><a href="https://sede.agenciatributaria.gob.es" target="_blank" rel="noopener">Ir a la Sede electrónica de la Agencia Tributaria ↗</a></p>`;
  }

  return {
    top: top({ title: 'Impuestos', sub: `Trimestre ${q}T de ${y}`, right: yearSwitch() + gearBtn() }),
    body: `
      ${banner('warn', '⚠️', 'Números orientativos', 'Revísalos antes de presentar. Toca el botón de copiar junto a cada casilla y pégalo en el formulario de Hacienda.')}
      ${seg}
      ${content}
      ${avisoHTML()}`,
  };
}

const today = () => todayISO();

function markPresented(y, q) {
  const r130 = T.calc130(S(), y, q);
  const r303 = T.calc303(S(), y, q);
  const i130 = Math.max(0, r130?.c19 || 0);
  const i303 = Math.max(0, r303?.c71 || 0);
  const ok = confirm(`¿Marcar el ${q}T ${y} como presentado?\n\nSe apuntará como pagado a Hacienda: ${eur(i130 + i303)} (modelo 130: ${eur(i130)}${i303 ? `, modelo 303: ${eur(i303)}` : ''}).`);
  if (!ok) return;
  store.update((s) => { s.presentados[`${y}-${q}`] = { fecha: todayISO(), importe130: i130, importe303: i303 }; });
  toast(`${q}T marcado como presentado ✓`);
}

// ---------------------------------------------------------------- PLAZOS

function viewPlazos() {
  const st = S(), y = ui.year, hoy = todayISO();
  const list = T.deadlinesFor(st, y);
  const r = st.facturacion.recordatorio || { modo: 'fin', dia: 1 };
  const rows = list.map((d) => {
    const quedan = daysUntil(d.end, hoy);
    let chip;
    if (d.presentado) chip = '<span class="chip ok">Presentado</span>';
    else if (quedan < 0) chip = '<span class="chip bad">Sin marcar</span>';
    else if (hoy >= d.start) chip = `<span class="chip warn">Abierto · ${quedan} d</span>`;
    else chip = `<span class="chip neutral">En ${daysUntil(d.start, hoy)} días</span>`;
    return `<button type="button" class="row" data-act="goto-q" data-y="${d.year}" data-q="${d.q}">
      <div class="avatar">${d.q}T</div>
      <div class="row-main"><div class="row-title">${fmtDateShort(d.start)} – ${fmtDateShort(d.end)} ${d.end.slice(0, 4)}</div><div class="row-sub wrap">Modelos ${d.modelos}<br>Domiciliando el pago: hasta el ${fmtDateShort(d.domiciliacion)}</div></div>
      <div class="row-end">${chip}</div>
    </button>`;
  }).join('');

  return {
    top: top({ title: 'Plazos', sub: `Calendario de ${y}`, right: yearSwitch() + gearBtn() }),
    body: `
      <div class="card">
        <div class="card-title">🔔 Avisos en tu iPhone</div>
        <p>Añade los plazos de ${y} y el recordatorio de la factura mensual al <b>Calendario</b> del iPhone. Te avisará el día que empieza cada plazo, 5 días antes del final, el día anterior y el último día.</p>
        <div class="stack">
          <button type="button" class="btn block" data-act="ics">${I.cal} Añadir al Calendario</button>
          <button type="button" class="btn secondary block" data-act="ics-share">${I.share} Compartir archivo .ics</button>
        </div>
        <p class="note">Si al pulsar no aparece «Añadir todo», usa «Compartir archivo .ics» → «Guardar en Archivos», ábrelo desde la app Archivos y pulsa «Añadir todo». Si cambias el día de la factura, vuelve a añadirlo.</p>
      </div>

      <div class="section-h"><span>Plazos de ${y}</span></div>
      ${rows ? `<div class="card list">${rows}</div>` : `<div class="card empty"><p>No hay plazos en ${y} (tu alta es el ${fmtDate(st.impuestos.alta)}).</p></div>`}

      <div class="card">
        <div class="card-title">🧾 Recordatorio de la factura mensual</div>
        <label class="field"><span>¿Cuándo haces la factura?</span>
          <select data-bind="facturacion.recordatorio.modo">
            <option value="fin" ${r.modo !== 'inicio' ? 'selected' : ''}>El último día de cada mes</option>
            <option value="inicio" ${r.modo === 'inicio' ? 'selected' : ''}>A primeros del mes siguiente</option>
          </select></label>
        ${r.modo === 'inicio' ? `<label class="field"><span>Día del mes siguiente</span><input type="number" min="1" max="15" inputmode="numeric" data-bind="facturacion.recordatorio.dia" data-type="num" value="${Number(r.dia) || 1}"></label>` : ''}
        <p class="note">Para clientes de la UE la factura debe emitirse antes del día 16 del mes siguiente al servicio. La app te avisará en Inicio cuando toque.</p>
      </div>

      <div class="card info-card">
        <div class="card-title">💡 ¿Y las notificaciones?</div>
        <p>Las web apps del iPhone no pueden programar avisos por sí solas sin un servidor. Por eso la app usa el <b>Calendario del iPhone</b>, que sí te avisa aunque no abras la app, y además te muestra avisos en la pantalla de Inicio.</p>
      </div>

      <div class="card info-card">
        <div class="card-title">📌 Otras fechas que conviene saber</div>
        <ul class="plain">
          <li><b>Enero:</b> además del 4T, normalmente toca el <b>modelo 390</b> (resumen anual del IVA).</li>
          <li><b>Abril – junio del año siguiente:</b> declaración de la Renta (modelo 100).</li>
          <li><b>Cuota de autónomos:</b> se cobra por domiciliación el último día hábil de cada mes.</li>
          <li>Si el último día de un plazo cae en fin de semana o festivo, pasa al siguiente día hábil (aquí solo se tienen en cuenta los fines de semana).</li>
        </ul>
      </div>
      ${avisoHTML()}`,
  };
}

function exportICS(share) {
  const y = ui.year;
  const file = new File([buildICS(S(), y)], `plazos-autonomo-${y}.ics`, { type: 'text/calendar' });
  if (share) shareOrDownload(file);
  else downloadFile(file);
}

// ---------------------------------------------------------------- AJUSTES

function fld(label, bind, { type = 'text', ph = '', num = false, mode = '', hint = '', auto = 'off', cap = '' } = {}) {
  const v = getPath(S(), bind);
  const val = num ? numIn(v) : v ?? '';
  return `<label class="field"><span>${label}</span><input type="${type}" data-bind="${bind}" ${num ? 'data-type="num" inputmode="decimal"' : ''} ${mode ? `inputmode="${mode}"` : ''} ${cap ? `autocapitalize="${cap}"` : ''} autocomplete="${auto}" value="${esc(val)}" placeholder="${esc(ph)}">${hint || hintHTML(bind, v)}</label>`;
}
function area(label, bind, rows = 3) {
  return `<label class="field"><span>${label}</span><textarea data-bind="${bind}" rows="${rows}">${esc(getPath(S(), bind) ?? '')}</textarea></label>`;
}
function sw(label, bind, sub = '') {
  return `<label class="switch-row"><span>${label}${sub ? `<small>${sub}</small>` : ''}</span><span class="switch"><input type="checkbox" data-bind="${bind}" ${getPath(S(), bind) ? 'checked' : ''}></span></label>`;
}

function hintFor(bind, v) {
  const val = String(v || '').trim();
  if (!val) return null;
  if (bind === 'me.nif') return validNIF(val) ? ['ok', '✓ NIF correcto'] : ['warn', '⚠️ Revisa el NIF (8 números y una letra)'];
  if (bind === 'me.iban') return validIBAN(val) ? ['ok', '✓ IBAN correcto'] : ['warn', '⚠️ Revisa el IBAN'];
  if (bind === 'client.nifIva') return validVAT(val) ? ['ok', '✓ Formato correcto. Compruébalo en VIES (abajo).'] : ['warn', '⚠️ Debe empezar por el código del país, p. ej. EE123456789'];
  return null;
}
function hintHTML(bind, v) {
  if (!['me.nif', 'me.iban', 'client.nifIva'].includes(bind)) return '';
  const h = hintFor(bind, v);
  return `<small class="hint ${h ? h[0] : ''}" data-hint="${bind}">${h ? h[1] : ''}</small>`;
}
function updateHint(el) {
  const h = document.querySelector(`[data-hint="${el.dataset.bind}"]`);
  if (!h) return;
  const r = hintFor(el.dataset.bind, el.value);
  h.className = `hint ${r ? r[0] : ''}`;
  h.textContent = r ? r[1] : '';
}

function viewAjustes() {
  const st = S();
  const ded = T.deduccion13(st.impuestos.rendimientoAnterior);
  const last = st.lastBackup ? fmtDate(st.lastBackup.slice(0, 10)) : 'nunca';
  return {
    top: top({ title: 'Ajustes', sub: 'Se guardan solos en este móvil', back: true }),
    body: `
      <div class="section-h"><span>👤 Tus datos (emisor)</span></div>
      <div class="card form">
        ${fld('Nombre y apellidos', 'me.nombre', { auto: 'name', cap: 'words' })}
        ${fld('NIF', 'me.nif', { ph: '12345678Z', cap: 'characters' })}
        ${fld('Dirección', 'me.direccion', { auto: 'street-address' })}
        <div class="grid2">${fld('Código postal', 'me.cp', { mode: 'numeric', auto: 'postal-code' })}${fld('Ciudad', 'me.ciudad')}</div>
        <div class="grid2">${fld('Provincia', 'me.provincia')}${fld('País', 'me.pais')}</div>
        ${fld('Email', 'me.email', { type: 'email', auto: 'email' })}
        ${fld('Teléfono', 'me.telefono', { type: 'tel', auto: 'tel' })}
        ${fld('IBAN para el cobro', 'me.iban', { ph: 'ES00 0000 0000 0000 0000 0000', cap: 'characters' })}
        <div class="grid2">${fld('BIC / SWIFT', 'me.bic', { cap: 'characters' })}${fld('Banco', 'me.banco')}</div>
        <p class="note">El BIC conviene ponerlo si el cliente paga desde otro país.</p>
      </div>

      <div class="section-h"><span>🏢 Cliente</span></div>
      <div class="card form">
        ${fld('Razón social', 'client.nombre')}
        ${fld('NIF-IVA (VIES)', 'client.nifIva', { ph: 'EE123456789', cap: 'characters' })}
        ${fld('Dirección', 'client.direccion')}
        <div class="grid2">${fld('Código postal', 'client.cp')}${fld('Ciudad', 'client.ciudad')}</div>
        ${fld('País', 'client.pais')}
        ${fld('Email de facturación', 'client.email', { type: 'email' })}
        <a class="btn secondary block" href="https://ec.europa.eu/taxation_customs/vies/#/vat-validation" target="_blank" rel="noopener">Comprobar NIF-IVA en VIES ↗</a>
        <p class="note">Guarda una captura de la comprobación en VIES: demuestra que el cliente es empresa de la UE. Recuerda que tú también debes estar dado de alta en el ROI (Registro de Operadores Intracomunitarios).</p>
      </div>

      <div class="section-h"><span>🧾 Facturación</span></div>
      <div class="card form">
        <div class="grid2">${fld('Importe mensual (€)', 'facturacion.importeMensual', { num: true })}${fld('Precio hora extra (€)', 'facturacion.precioHoraExtra', { num: true })}</div>
        ${fld('Concepto habitual', 'facturacion.concepto')}
        ${st.facturacion.bilingue ? fld('Concepto en inglés', 'facturacion.conceptoEn') : ''}
        <div class="grid2">${fld('Días para pagar', 'facturacion.diasVencimiento', { num: true })}${fld('Forma de pago', 'facturacion.formaPago')}</div>
        ${sw('Factura bilingüe (español / inglés)', 'facturacion.bilingue', 'Recomendado para un cliente extranjero')}
        ${area('Mención legal del IVA', 'facturacion.mencionIVA')}
        ${st.facturacion.bilingue ? area('Mención del IVA en inglés', 'facturacion.mencionIVAen') : ''}
        <p class="note">Los cambios se aplican a las facturas nuevas. Para actualizar una ya hecha: ábrela → Editar → Guardar.</p>
      </div>

      <div class="section-h"><span>🏛️ Impuestos</span></div>
      <div class="card form">
        ${fld('Fecha de alta como autónomo', 'impuestos.alta', { type: 'date' })}
        ${fld('% a apartar de cada factura', 'impuestos.pctApartar', { num: true })}
        ${sw('Aplicar deducción de la casilla 13 (modelo 130)', 'impuestos.aplicarDeduccion13', 'Hasta 100 € por trimestre si el año anterior ganaste poco')}
        ${st.impuestos.aplicarDeduccion13 ? fld('Rendimiento neto de actividades del año anterior (€)', 'impuestos.rendimientoAnterior', { num: true, hint: `<small class="hint">Si el año anterior no eras autónomo, pon 0. Deducción actual: <b>${eur(ded)}</b> por trimestre.</small>` }) : ''}
        ${sw('Gastos de difícil justificación (5 %)', 'impuestos.gdj', 'Solo en estimación directa simplificada (la más habitual). Máx. 2.000 €/año')}
      </div>

      <div class="section-h"><span>⚡ Gastos «añadir rápido»</span></div>
      <div class="card list">
        ${st.plantillas.length ? st.plantillas.map((p) => `<div class="row static"><div class="avatar emoji">${(CATS[p.categoria] || CATS.otros).i}</div><div class="row-main"><div class="row-title">${esc(p.concepto)}</div><div class="row-sub">${p.total ? eur(p.total) : 'Importe variable'} · IVA ${p.ivaPct} % · ${p.deduciblePct} % actividad</div></div><button type="button" class="link danger-t sm" data-act="del-template" data-id="${p.id}">Borrar</button></div>`).join('') : '<p class="muted pad">No hay. Al crear un gasto, activa «Guardar también como añadir rápido».</p>'}
      </div>

      <div class="section-h"><span>💾 Copia de seguridad</span></div>
      <div class="card">
        <p>Tus datos solo están en este móvil. Guarda una copia (por ejemplo en iCloud Drive con «Guardar en Archivos») cada mes y siempre antes de cambiar de móvil.</p>
        <p class="muted sm">Última copia: <b>${last}</b></p>
        <div class="stack">
          <button type="button" class="btn block" data-act="export-json">${I.download} Exportar copia (JSON)</button>
          <button type="button" class="btn secondary block" data-act="import-json">Importar copia (JSON)</button>
          <button type="button" class="btn secondary block" data-act="export-csv">Exportar libro de ingresos y gastos ${ui.year} (CSV)</button>
        </div>
      </div>

      <div class="section-h"><span>ℹ️ Aviso</span></div>
      <div class="card"><p>${AVISO}</p><p class="muted sm">Versión ${APP_VERSION} · Funciona sin conexión · Ningún dato sale de tu móvil.</p></div>

      <button type="button" class="btn danger block" data-act="reset">Borrar todos los datos</button>`,
  };
}

// ---------------------------------------------------------------- copias de seguridad y exportaciones

async function exportBackup() {
  try {
    const data = await store.exportBackup();
    const file = new File([JSON.stringify(data)], `copia-autonomo-${todayISO()}.json`, { type: 'application/json' });
    const r = await shareOrDownload(file);
    if (r === 'aborted') return;
    store.update((s) => { s.lastBackup = new Date().toISOString(); });
    toast('Copia de seguridad creada ✓');
  } catch (e) {
    console.error(e);
    toast('No se pudo crear la copia');
  }
}

async function importBackup(file) {
  try {
    const data = JSON.parse(await file.text());
    if (!data || data.app !== BACKUP_APP_ID || !data.state) throw new Error('formato');
    const n = (data.state.facturas || []).length, m = (data.state.gastos || []).length;
    const ok = confirm(`Copia del ${fmtDate(String(data.exportedAt || '').slice(0, 10))} con ${n} facturas y ${m} gastos.\n\nSe reemplazarán TODOS los datos actuales de la app. ¿Continuar?`);
    if (!ok) return;
    await store.replaceAll(data.state, data.files || []);
    ui.year = defaultYear();
    ui.q = defaultQuarter();
    render();
    toast('Copia restaurada ✓');
  } catch (e) {
    console.error(e);
    alert('Ese archivo no es una copia de seguridad válida de esta app.');
  }
}

function exportCSV() {
  const st = S(), y = ui.year;
  const n = (v) => copyFmt(v);
  const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const rows = [];
  rows.push([`LIBRO REGISTRO DE INGRESOS ${y}`]);
  rows.push(['Fecha expedición', 'Fecha devengo', 'Número', 'Cliente', 'NIF-IVA', 'Concepto', 'Base imponible', 'Tipo IVA', 'Cuota IVA', 'Total', 'Cobrada', 'Fecha cobro']);
  st.facturas.filter((f) => (f.fecha || '').startsWith(String(y))).sort((a, b) => a.numero.localeCompare(b.numero)).forEach((f) => {
    const t = T.invoiceTotal(f);
    rows.push([fmtDate(f.fecha), fmtDate(T.invoiceDevengo(f)), f.numero, f.cliente?.nombre, f.cliente?.nifIva, (f.lineas || []).map((l) => l.concepto).join(' | '), n(t), '0', n(0), n(t), f.cobrada ? 'Sí' : 'No', fmtDate(f.fechaCobro)]);
  });
  rows.push([]);
  rows.push([`LIBRO REGISTRO DE GASTOS ${y}`]);
  rows.push(['Fecha', 'Proveedor', 'Concepto', 'Categoría', 'Base imponible', 'Tipo IVA %', 'Cuota IVA', 'Total', '% actividad', 'Gasto deducible IRPF', 'IVA deducible']);
  st.gastos.filter((g) => (g.fecha || '').startsWith(String(y))).sort((a, b) => a.fecha.localeCompare(b.fecha)).forEach((g) => {
    const c = T.expenseCalc(g);
    rows.push([fmtDate(g.fecha), g.proveedor, g.concepto, CATS[g.categoria]?.l, n(c.base), String(g.ivaPct ?? ''), n(c.cuota), n(c.total), String(g.deduciblePct ?? 100), n(c.gastoIrpf), n(c.ivaDed)]);
  });
  const csv = '﻿' + rows.map((r) => r.map(q).join(';')).join('\r\n');
  shareOrDownload(new File([csv], `libro-registro-${y}.csv`, { type: 'text/csv' }));
}

// ---------------------------------------------------------------- navegación y acciones

const VIEWS = { inicio: viewInicio, facturas: viewFacturas, gastos: viewGastos, impuestos: viewImpuestos, plazos: viewPlazos, ajustes: viewAjustes };

function render() {
  if (!S()) return;
  const v = (VIEWS[ui.tab] || viewInicio)();
  $('#top').innerHTML = v.top;
  $('#view').innerHTML = v.body;
  $$('#tabbar a').forEach((a) => {
    const on = a.getAttribute('href') === '#' + ui.tab;
    a.classList.toggle('on', on);
    if (on) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
}

function rerenderKeepScroll() {
  const y = window.scrollY;
  render();
  window.scrollTo(0, y);
}

function onRoute() {
  const t = location.hash.replace('#', '') || 'inicio';
  const tab = VIEWS[t] ? t : 'inicio';
  if (tab === 'ajustes' && ui.tab !== 'ajustes') ui.from = ui.tab;
  ui.tab = tab;
  closeSheet(true);
  render();
  window.scrollTo(0, 0);
}

function defaultYear() {
  const nd = T.nextDeadline(S(), todayISO());
  return nd ? nd.year : new Date().getFullYear();
}
function defaultQuarter() {
  const nd = T.nextDeadline(S(), todayISO());
  if (nd && nd.year === ui.year) return nd.q;
  return T.quarterOf(todayISO());
}

const ACTIONS = {
  back: () => { location.hash = '#' + (ui.from && ui.from !== 'ajustes' ? ui.from : 'inicio'); },
  year: (el) => { ui.year += Number(el.dataset.d); rerenderKeepScroll(); },
  quarter: (el) => { ui.q = Number(el.dataset.q); rerenderKeepScroll(); },
  'goto-q': (el) => {
    ui.year = Number(el.dataset.y);
    ui.q = Number(el.dataset.q);
    if (location.hash === '#impuestos') { render(); window.scrollTo(0, 0); } else location.hash = '#impuestos';
  },
  copy: (el) => copyText(el.dataset.v),
  'new-invoice': (el) => invoiceForm(null, { periodo: el.dataset.periodo }),
  'open-invoice': (el) => invoiceDetail(el.dataset.id),
  'new-expense': () => expenseForm(null),
  'open-expense': (el) => { const g = S().gastos.find((x) => x.id === el.dataset.id); if (g) expenseForm(g); },
  template: (el) => { const t = S().plantillas.find((p) => p.id === el.dataset.id); if (t) expenseForm(null, t); },
  'del-template': (el) => {
    if (confirm('¿Borrar este gasto de «añadir rápido»? (Los gastos ya apuntados no se borran)')) {
      store.update((s) => { s.plantillas = s.plantillas.filter((p) => p.id !== el.dataset.id); });
    }
  },
  mark: (el) => markPresented(Number(el.dataset.y), Number(el.dataset.q)),
  unmark: (el) => {
    if (confirm('¿Quitar la marca de presentado?')) store.update((s) => { delete s.presentados[`${el.dataset.y}-${el.dataset.q}`]; });
  },
  ics: () => exportICS(false),
  'ics-share': () => exportICS(true),
  'export-json': () => exportBackup(),
  'import-json': () => $('#import-file').click(),
  'export-csv': () => exportCSV(),
  'hide-install': () => store.update((s) => { s.ui.hideInstall = true; }),
  reset: async () => {
    if (!confirm('¿Borrar TODOS los datos de la app (facturas, gastos, fotos y ajustes)?\n\nEsto no se puede deshacer. Haz antes una copia de seguridad.')) return;
    if (!confirm('¿Seguro? Última confirmación.')) return;
    await store.resetAll();
    ui.year = defaultYear();
    ui.q = defaultQuarter();
    location.hash = '#inicio';
    render();
    toast('Datos borrados');
  },
};

function readBound(el) {
  if (el.type === 'checkbox') return el.checked;
  if (el.dataset.type === 'num') return round2(parseNum(el.value));
  return el.value;
}

function bindEvents() {
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el) return;
    const fn = ACTIONS[el.dataset.act];
    if (!fn) return;
    e.preventDefault();
    fn(el, e);
  });
  // Ajustes: se guardan mientras escribes
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (!el.dataset || !el.dataset.bind || el.type === 'checkbox' || el.tagName === 'SELECT') return;
    setPath(S(), el.dataset.bind, readBound(el));
    store.save();
    updateHint(el);
  });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (!el.dataset || !el.dataset.bind) return;
    setPath(S(), el.dataset.bind, readBound(el));
    store.save();
    if (el.type === 'checkbox' || el.tagName === 'SELECT' || el.type === 'date') rerenderKeepScroll();
  });
  $('#import-file').addEventListener('change', (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) importBackup(file);
  });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') store.saveNow(); });
  window.addEventListener('pagehide', () => store.saveNow());
  window.addEventListener('hashchange', onRoute);
}

function renderTabbar() {
  const tabs = [['inicio', 'Inicio', I.home], ['facturas', 'Facturas', I.invoice], ['gastos', 'Gastos', I.expense], ['impuestos', 'Impuestos', I.tax], ['plazos', 'Plazos', I.cal]];
  $('#tabbar').innerHTML = tabs.map(([k, l, ic]) => `<a href="#${k}">${ic}<span>${l}</span></a>`).join('');
}

function registerSW() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
  navigator.serviceWorker.register('./sw.js').then((reg) => {
    const ask = () => toast('Hay una versión nueva de la app', { label: 'Actualizar', fn: () => reg.waiting && reg.waiting.postMessage('SKIP_WAITING') }, 30000);
    if (reg.waiting && navigator.serviceWorker.controller) ask();
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      if (!nw) return;
      nw.addEventListener('statechange', () => { if (nw.state === 'installed' && navigator.serviceWorker.controller) ask(); });
    });
  }).catch((e) => console.warn('Service worker no registrado', e));
  let reloading = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    store.saveNow().finally(() => location.reload());
  });
}

async function init() {
  try {
    await store.init();
  } catch (e) {
    console.error(e);
    $('#view').innerHTML = '<div class="card"><b>No se pudo abrir el almacenamiento del móvil.</b><p>Comprueba que no estás en navegación privada.</p></div>';
    return;
  }
  store.onError = () => toast('⚠️ No se pudieron guardar los cambios');
  store.on(() => render());
  ui.year = defaultYear();
  ui.q = defaultQuarter();
  renderTabbar();
  bindEvents();
  onRoute();
  registerSW();
}

init();
