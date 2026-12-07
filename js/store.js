// Almacenamiento local en el propio móvil (IndexedDB). Nada sale del dispositivo.
import { uid } from './util.js';

const DB_NAME = 'autonomo-app';
const DB_VERSION = 1;
const LS_KEY = 'autonomo-state';
export const BACKUP_APP_ID = 'autonomo-facturas';

export function defaultState() {
  return {
    schema: 1,
    me: {
      nombre: '', nif: '', direccion: '', cp: '', ciudad: '', provincia: '', pais: 'España',
      email: '', telefono: '', iban: '', bic: '', banco: '',
    },
    client: {
      nombre: '', nifIva: '', direccion: '', cp: '', ciudad: '', pais: '', email: '',
    },
    facturacion: {
      importeMensual: 2500,
      concepto: 'Servicios de ayudante de electricista',
      conceptoEn: 'Electrician assistant services',
      precioHoraExtra: 0,
      mencionIVA: 'Operación con inversión del sujeto pasivo (art. 84.Uno.2º y 69 Ley 37/1992)',
      mencionIVAen: 'Reverse charge: VAT to be accounted for by the recipient (Art. 196 Council Directive 2006/112/EC)',
      bilingue: true,
      formaPago: 'Transferencia bancaria',
      diasVencimiento: 15,
      recordatorio: { modo: 'fin', dia: 1 },
    },
    impuestos: {
      alta: '2027-01-01',
      pctApartar: 20,
      aplicarDeduccion13: true,
      rendimientoAnterior: 0,
      gdj: false,
    },
    plantillas: [
      { id: uid(), concepto: 'Cuota de autónomos (tarifa plana)', proveedor: 'Seguridad Social', categoria: 'cuota', total: 80, ivaPct: 0, deduciblePct: 100, ivaDeducible: false },
      { id: uid(), concepto: 'Teléfono móvil', proveedor: '', categoria: 'telefono', total: 0, ivaPct: 21, deduciblePct: 50, ivaDeducible: true },
      { id: uid(), concepto: 'Gestoría', proveedor: '', categoria: 'gestoria', total: 0, ivaPct: 21, deduciblePct: 100, ivaDeducible: true },
    ],
    facturas: [],
    gastos: [],
    presentados: {},
    ui: { hideInstall: false },
    lastBackup: null,
    createdAt: new Date().toISOString(),
  };
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
function merge(def, val) {
  if (!isObj(def) || !isObj(val)) return val === undefined ? def : val;
  const out = { ...def };
  for (const k of Object.keys(val)) out[k] = k in def ? merge(def[k], val[k]) : val[k];
  return out;
}

let dbPromise = null;
function openDB() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in self)) return reject(new Error('IndexedDB no disponible'));
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
        if (!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function tx(storeName, mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const t = db.transaction(storeName, mode);
    const req = fn(t.objectStore(storeName));
    let out;
    if (req) req.onsuccess = () => { out = req.result; };
    t.oncomplete = () => resolve(out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export const store = {
  state: null,
  useLocalStorage: false,
  listeners: new Set(),
  onError: null,

  async init() {
    let saved = null;
    try {
      saved = await tx('kv', 'readonly', (s) => s.get('state'));
    } catch (e) {
      console.warn('IndexedDB no disponible, uso localStorage', e);
      this.useLocalStorage = true;
      try { saved = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); } catch { saved = null; }
    }
    this.state = merge(defaultState(), saved || {});
    if (!saved) await this.saveNow();
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch { /* opcional */ }
    return this.state;
  },

  /** Cambia el estado, guarda y vuelve a pintar la pantalla */
  update(fn) {
    fn(this.state);
    this.save();
    this.emit();
  },

  save() {
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.saveNow(), 150);
  },

  async saveNow() {
    clearTimeout(this._timer);
    const snapshot = JSON.parse(JSON.stringify(this.state));
    try {
      if (this.useLocalStorage) localStorage.setItem(LS_KEY, JSON.stringify(snapshot));
      else await tx('kv', 'readwrite', (s) => s.put(snapshot, 'state'));
    } catch (e) {
      console.error(e);
      if (this.onError) this.onError(e);
    }
  },

  on(fn) { this.listeners.add(fn); },
  emit() { for (const fn of this.listeners) fn(this.state); },

  async putFile(file) {
    if (this.useLocalStorage) throw new Error('Este navegador no permite guardar fotos');
    return tx('files', 'readwrite', (s) => s.put(file));
  },
  async getFile(id) {
    if (this.useLocalStorage || !id) return null;
    return tx('files', 'readonly', (s) => s.get(id));
  },
  async deleteFile(id) {
    if (this.useLocalStorage || !id) return;
    return tx('files', 'readwrite', (s) => s.delete(id));
  },
  async allFiles() {
    if (this.useLocalStorage) return [];
    return (await tx('files', 'readonly', (s) => s.getAll())) || [];
  },

  async exportBackup() {
    return {
      app: BACKUP_APP_ID,
      version: 1,
      exportedAt: new Date().toISOString(),
      state: this.state,
      files: await this.allFiles(),
    };
  },

  async replaceAll(state, files = []) {
    this.state = merge(defaultState(), state || {});
    await this.saveNow();
    if (!this.useLocalStorage) {
      await tx('files', 'readwrite', (s) => s.clear());
      for (const f of files) if (f && f.id) await this.putFile(f);
    }
    this.emit();
  },

  async resetAll() {
    await this.replaceAll(defaultState(), []);
  },
};
