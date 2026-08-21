import type { Page } from 'playwright';
import { SEL } from './selectors';
import { hayAlguno, paginaLogueada, primero, TIMEOUT } from './session';
import { enFila } from './queue';
import { PortalError, type BusquedaPatente } from './types';

/** Navega directo al form "Nueva denuncia de siniestro" (/NewLossSearch). */
async function irABusqueda(page: Page): Promise<void> {
  const base = process.env.SANCOR_URL ?? page.url();
  const destino = new URL(SEL.navegacion.urlNuevaDenuncia, base).href;

  // Siempre navegamos fresco: asi el form arranca limpio en cada busqueda y no
  // arrastramos estado de una consulta anterior (importante con sesion persistente).
  // "load" (no "networkidle"): esperamos a que carguen los scripts (asi select2 se
  // inicializa antes de que intentemos usarlo); networkidle se cuelga porque la SPA
  // sondea seguido.
  await page.goto(destino, { waitUntil: 'load' }).catch(() => {});

  if (!(await primero(page, [SEL.busqueda.buscarPorSelect], TIMEOUT))) {
    // Fallback: clickear el link del menu.
    const link = await primero(page, SEL.navegacion.menuSiniestros, 8000);
    if (link) {
      await page.locator(link).first().click();
      await page.waitForLoadState('networkidle').catch(() => {});
    }
  }
  if (!(await primero(page, [SEL.busqueda.buscarPorSelect], TIMEOUT))) {
    throw new PortalError('error', 'No se pudo abrir el formulario "Nueva denuncia de siniestro"');
  }
}

/**
 * Deja "Busqueda por" en la opcion pedida abriendo el select2 y clickeando la
 * opcion (setear el value no dispara los handlers de select2). Espera y devuelve
 * el selector del campo que quedo visible.
 */
async function elegirBusquedaPor(
  page: Page,
  etiqueta: RegExp,
  campos: readonly string[],
): Promise<string> {
  // Esperar a que select2 termine de inicializar el combo (le agrega la clase
  // "select2-hidden-accessible" al <select> nativo). Sin esto, el primer click al
  // dropdown no dispara nada y se pierden ~5s reintentando.
  await page
    .locator(`${SEL.busqueda.buscarPorSelect}.select2-hidden-accessible`)
    .waitFor({ state: 'attached', timeout: 15000 })
    .catch(() => {});

  const contenedor = page.locator(SEL.busqueda.buscarPorContainer).first();
  await contenedor.waitFor({ state: 'visible', timeout: TIMEOUT }).catch(() => {});
  const opcion = page.locator(SEL.busqueda.opcionSelect2, { hasText: etiqueta }).first();

  let ultimasOpciones = '';
  for (let intento = 0; intento < 5; intento++) {
    await contenedor.click().catch(() => {});
    await opcion.waitFor({ state: 'visible', timeout: 1500 }).catch(() => {});
    if (await opcion.count()) break;
    ultimasOpciones = (await page.locator(SEL.busqueda.opcionSelect2).allTextContents()).join(' | ');
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(300);
  }

  if (!(await opcion.count())) {
    throw new PortalError(
      'error',
      `El combo "Busqueda por" no cargo la opcion buscada. Opciones vistas: ${ultimasOpciones || '(ninguna)'}`,
    );
  }
  await opcion.click();

  const selCampo = await primero(page, campos as string[], 10000);
  if (!selCampo) {
    throw new PortalError('error', 'Se eligio el tipo de busqueda pero no aparecio el campo para escribir');
  }
  return selCampo;
}

type TablaLeida = { headers: string[]; filas: string[][] } | null;

/**
 * Lee la tabla de resultados (encabezado con "referencia" y "estado"), recorriendo
 * TODAS las paginas. Descarta la columna del checkbox. Dedup por contenido de fila.
 */
async function leerResultados(page: Page): Promise<TablaLeida> {
  let headers: string[] | null = null;
  const filas: string[][] = [];
  const vistas = new Set<string>();

  for (let pagina = 0; pagina < 25; pagina++) {
    const data = await page.evaluate(() => {
      const limpiar = (s: string | null) => (s ?? '').replace(/\s+/g, ' ').trim();
      for (const t of Array.from(document.querySelectorAll('table'))) {
        const headRow = t.querySelector('thead tr') ?? t.querySelector('tr');
        const hs = Array.from(headRow?.querySelectorAll('th, td') ?? []).map((c) =>
          limpiar(c.textContent),
        );
        const n = hs.map((h) => h.toLowerCase());
        if (n.some((h) => h.includes('referencia')) && n.some((h) => h.includes('estado'))) {
          const cuerpo = t.querySelector('tbody')
            ? Array.from(t.querySelectorAll('tbody tr'))
            : Array.from(t.querySelectorAll('tr')).slice(1);
          const rows = cuerpo
            .map((tr) => Array.from(tr.querySelectorAll('td, th')).map((c) => limpiar(c.textContent)))
            .filter((r) => r.some((x) => x) && !/ning.n dato/i.test(r.join(' ')));
          const sinCheck = hs[0] === '' ? 1 : 0;
          return { headers: hs.slice(sinCheck), rows: rows.map((f) => f.slice(sinCheck)) };
        }
      }
      return null;
    });

    if (!data) break;
    headers ??= data.headers;
    let nuevas = 0;
    for (const f of data.rows) {
      const k = f.join('');
      if (!vistas.has(k)) {
        vistas.add(k);
        filas.push(f);
        nuevas++;
      }
    }
    if (pagina > 0 && nuevas === 0) break;

    // Avanzar de pagina (generico: cualquier control de "siguiente" habilitado).
    const avanzo = await page.evaluate(() => {
      const visible = (el: Element) => (el as HTMLElement).offsetParent !== null;
      const cand = [...document.querySelectorAll('a, button, li')].find((e) => {
        const t = (e.textContent || '').trim();
        const meta = (e.className || '') + ' ' + (e.getAttribute('aria-label') || '');
        const esNext = t === '›' || t === '>' || /siguiente|next|\bpage-next\b/i.test(meta);
        const deshab =
          e.classList.contains('disabled') ||
          e.getAttribute('aria-disabled') === 'true' ||
          (e as HTMLButtonElement).disabled;
        return esNext && visible(e) && !deshab;
      });
      if (!cand) return false;
      (cand as HTMLElement).click();
      return true;
    });
    if (!avanzo) break;
    await page.waitForTimeout(700);
  }

  if (!headers || !filas.length) return null;
  return { headers, filas };
}

/**
 * Navega al form, elige "Patente", escribe la patente y busca. Deja la pagina en
 * la TABLA DE RESULTADOS (con la celda de la patente visible). SOLO LECTURA.
 * Reutilizado por la busqueda y por la carga (fase 2).
 */
export async function posicionarResultadosPatente(page: Page, pat: string): Promise<void> {
  await irABusqueda(page);

  const selCampo = await elegirBusquedaPor(page, SEL.busqueda.patenteValor, SEL.busqueda.patente);
  const campo = page.locator(selCampo).first();
  await campo.click();
  await campo.fill('');
  // Tecleo caracter por caracter: la app habilita "Buscar" al escuchar el teclado.
  await campo.pressSequentially(pat, { delay: 40 });

  const buscar = page.getByRole('button', { name: /^buscar$/i }).last();
  await buscar.waitFor({ state: 'visible', timeout: 10000 }).catch(() => {});
  await page
    .waitForFunction(
      () =>
        [...document.querySelectorAll('button')].some(
          (b) => /^buscar$/i.test((b.textContent || '').trim()) && !(b as HTMLButtonElement).disabled && b.offsetParent !== null,
        ),
      { timeout: 10000 },
    )
    .catch(() => {});
  await buscar.click();

  const celda = page.locator('table td', { hasText: pat });
  await celda.first().waitFor({ state: 'visible', timeout: 25000 }).catch(() => {});

  if (await hayAlguno(page, SEL.sesionExpirada)) {
    throw new PortalError('sesion', 'La sesion del portal expiro durante la busqueda');
  }
  if ((await celda.count()) === 0) {
    throw new PortalError('no-encontrado', `El portal no encontro la patente ${pat}`);
  }
}

/**
 * Busca por PATENTE. Devuelve todas las polizas donde aparece ese vehiculo
 * (columnas exactas del portal). SOLO LECTURA: no selecciona ni confirma nada.
 * Serializado: solo un scrape a la vez (una sola sesion de portal).
 */
export function buscarPorPatente(patente: string): Promise<BusquedaPatente> {
  const pat = patente.trim().toUpperCase();
  return enFila(async () => {
    const page = await paginaLogueada();
    await posicionarResultadosPatente(page, pat);

    const tabla = await leerResultados(page);
    if (!tabla) {
      throw new PortalError('error', 'Se encontro la patente pero no se pudo leer la tabla de resultados');
    }
    return { patente: pat, columnas: tabla.headers, polizas: tabla.filas };
  });
}
