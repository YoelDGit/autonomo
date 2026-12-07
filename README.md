# Autónomo · Facturas e impuestos (app para iPhone)

Web app instalable (PWA) para llevar tus facturas, gastos e impuestos trimestrales como autónomo en España, pensada para facturar sin IVA a un cliente de la UE (inversión del sujeto pasivo).

- Funciona **sin conexión** una vez instalada.
- Tus datos se guardan **solo en tu iPhone** (no hay servidor ni cuentas).
- Hace copia de seguridad en un archivo JSON que puedes guardar en iCloud Drive.

> ⚠️ **Aviso:** los cálculos son orientativos y pueden contener errores o no reflejar cambios en la normativa. Revísalos antes de presentar nada o consúltalos con una gestoría. La app no presenta nada en Hacienda: solo te prepara los números.

---

## Qué hace

| Pantalla | Para qué sirve |
|---|---|
| **Inicio** | Cobrado y facturado del año, cuánto apartar para Hacienda (20 % por defecto), próximo plazo con lo que toca pagar y avisos (factura del mes, plazo abierto, copia de seguridad). |
| **Facturas** | Factura mensual con número automático (2027-001, 2027-002…), horas extra, PDF bilingüe (español/inglés) para compartir por WhatsApp o email, y marcar como cobrada. |
| **Gastos** | Fecha, importe, IVA, % de uso para la actividad y foto del ticket. Botones de «añadir rápido» (cuota de autónomos, móvil, gestoría). |
| **Impuestos** | Modelos **130**, **303** y **349** de cada trimestre, casilla por casilla, con botón de copiar para pegar en la web de Hacienda. |
| **Plazos** | Calendario de presentación y botón para añadir los avisos al Calendario del iPhone (.ics). |
| **Ajustes** (icono arriba a la derecha) | Tus datos, los del cliente, textos de la factura, ajustes fiscales y copia de seguridad. |

---

## Paso 1 · Publicarla gratis en GitHub Pages

Solo se hace una vez. No hace falta instalar nada en el ordenador.

1. **Crea una cuenta gratis** en <https://github.com> (botón *Sign up*). Apunta tu nombre de usuario: lo necesitarás para la dirección de la app.
2. **Crea un repositorio** (una «carpeta» en GitHub):
   - Arriba a la derecha pulsa **+** → **New repository**.
   - En *Repository name* escribe, por ejemplo, `autonomo`.
   - Marca **Public** (GitHub Pages es gratis con repositorios públicos).
   - Pulsa **Create repository**.
3. **Sube los archivos de la app**:
   - En la página del repositorio vacío, pulsa el enlace **uploading an existing file**.
   - Abre en el ordenador la carpeta `autonomo-app` y **selecciona todo lo que hay dentro** (`index.html`, `manifest.webmanifest`, `sw.js`, `README.md`, `.nojekyll` y las carpetas `css`, `js` e `icons`). Arrástralo a la página de GitHub (con Chrome o Edge se pueden arrastrar carpetas).
   - Importante: `index.html` tiene que quedar **directamente** en el repositorio, no dentro de otra carpeta.
   - Si no ves el archivo `.nojekyll` (en Windows a veces está oculto), no pasa nada: la app funciona igual.
   - Abajo, pulsa **Commit changes**.
4. **Activa GitHub Pages**:
   - En el repositorio, pulsa **Settings** (arriba) → **Pages** (menú de la izquierda).
   - En *Source* elige **Deploy from a branch**.
   - En *Branch* elige **main** y la carpeta **/ (root)**. Pulsa **Save**.
5. **Espera 1 o 2 minutos** y recarga esa página. Arriba aparecerá: *Your site is live at* `https://TU-USUARIO.github.io/autonomo/`. Esa es la dirección de tu app.

> 🔒 El código de la app será público, pero **tus datos no**: se guardan solo en el iPhone y nunca se suben a GitHub. **No subas nunca al repositorio tus copias de seguridad (.json) ni tus facturas.**

---

## Paso 2 · Instalarla en el iPhone

1. Abre **Safari** en el iPhone y entra en `https://TU-USUARIO.github.io/autonomo/`.
2. Pulsa el botón **Compartir** (el cuadrado con una flecha hacia arriba). En iOS 26 está dentro del botón **«⋯»**, junto a la barra de direcciones.
3. Baja y pulsa **«Añadir a pantalla de inicio»**. Si aparece la opción **«Abrir como app web»**, déjala activada.
4. Pulsa **Añadir**. Aparecerá el icono **Autónomo** en tu pantalla de inicio.
5. **Abre la app siempre desde ese icono.** La app instalada guarda sus datos aparte de Safari: lo que metas en Safari no aparece en la app instalada (y al revés).

---

## Paso 3 · Primeros pasos dentro de la app

1. Pulsa el icono de **Ajustes** (arriba a la derecha) y rellena:
   - Tus datos: nombre, NIF, dirección, email, **IBAN** y **BIC** (necesario si el cliente paga desde otro país).
   - El cliente: razón social, **NIF-IVA** (por ejemplo `EE123456789`) y dirección. Pulsa «Comprobar NIF-IVA en VIES» y guarda una captura de la comprobación.
   - El precio de la hora extra.
   - En *Impuestos*: fecha de alta (1 de enero de 2027) y, si el año anterior no eras autónomo, deja el rendimiento del año anterior en 0 (así se aplica la deducción de 100 € por trimestre del modelo 130).
2. Ve a **Plazos** → **Añadir al Calendario** → **Añadir todo**. El Calendario del iPhone te avisará de cada plazo y del día de hacer la factura (aunque no abras la app).
3. A fin de mes: **Facturas → Nueva factura**. Revisa, añade horas extra si las hay y pulsa **Guardar**. Después pulsa **Compartir PDF** y elige WhatsApp, Mail o «Guardar en Archivos».
4. Cuando te paguen, abre la factura y pulsa **Marcar como cobrada**.
5. Apunta los gastos en **Gastos** (la cuota de autónomos con el botón rápido cada mes).
6. En cada plazo (abril, julio, octubre y enero): **Impuestos → trimestre**. Copia cada casilla con su botón y pégala en el formulario de la Sede electrónica de la Agencia Tributaria. Al terminar, pulsa **Marcar como presentado**.

---

## Copias de seguridad (muy importante)

Los datos solo están en tu iPhone. Si borras la app o cambias de móvil, se pierden si no tienes copia.

- **Ajustes → Exportar copia (JSON) → Guardar en Archivos → iCloud Drive.** Hazlo al menos una vez al mes (la app te lo recuerda).
- Para recuperar los datos en otro iPhone: instala la app, ve a **Ajustes → Importar copia** y elige el archivo.
- **Exportar libro de ingresos y gastos (CSV)** crea un archivo que se abre con Excel o Numbers, útil para la gestoría.

---

## Si algún día cambias algo de la app

1. Sube el archivo modificado al repositorio (*Add file → Upload files*).
2. Abre `sw.js` en GitHub (icono del lápiz), sube el número de `const VERSION = '…';` (por ejemplo de `'v1.0.1'` a `'v1.0.2'`) y guarda con **Commit changes**.
3. En el iPhone, abre la app: verás «Hay una versión nueva de la app → Actualizar». Tus datos no se borran.

---

## Limitaciones que conviene conocer

- **Notificaciones:** una web app del iPhone no puede programar avisos por sí sola sin un servidor. Por eso la app usa el Calendario del iPhone (archivo .ics) y muestra los avisos en la pantalla de Inicio.
- **Festivos:** si el último día de un plazo cae en fin de semana, la app lo pasa al lunes; los festivos no los tiene en cuenta.
- **Facturas:** la app está pensada para facturas intracomunitarias sin IVA (cliente de la UE). No sirve para facturar con IVA a clientes de España.
- **VeriFactu:** el sistema obligatorio de facturación de Hacienda no se exige todavía a los autónomos (según lo publicado en noviembre de 2026 se retrasa a octubre de 2028). Cuando sea obligatorio, las facturas tendrán que hacerse con un programa adaptado (por ejemplo, la aplicación gratuita de la Agencia Tributaria) y esta app seguirá sirviendo para llevar las cuentas y los impuestos.
- **Gastos de difícil justificación (5 %)**: están desactivados por defecto. Actívalos en Ajustes solo si estás en estimación directa simplificada.

## Temas para revisar con una gestoría

- Si trabajas físicamente en otro país durante meses: pregunta por la **residencia fiscal** (regla de los 183 días y convenio para evitar la doble imposición) y si se puede considerar que tienes un establecimiento permanente allí.
- **Seguridad Social:** para seguir cotizando en España mientras trabajas en otro país de la UE se suele pedir el certificado **A1** (desplazamiento) a la Seguridad Social.
- **ROI:** para facturar sin IVA a empresas de la UE tienes que estar dado de alta en el Registro de Operadores Intracomunitarios (modelo 036).
- **Modelo 390** (resumen anual de IVA) en enero, junto con el 4T.

---

## Archivos

```
index.html            Página principal
manifest.webmanifest  Datos para instalarla (nombre, icono, colores)
sw.js                 Hace que funcione sin conexión
css/app.css           Diseño
js/app.js             Pantallas y botones
js/tax.js             Cálculos de los modelos 130, 303 y 349 y plazos
js/pdf.js             Genera el PDF de la factura (sin librerías externas)
js/ics.js             Genera el archivo de calendario
js/store.js           Guarda los datos en el móvil
js/util.js            Formatos de números y fechas
icons/                Iconos de la app
```
