import type { Page } from 'playwright';
import { enFila } from './queue';
import { paginaLogueada, TIMEOUT } from './session';
import { posicionarResultadosPatente } from './scrape';
import { PortalError } from './types';
import type { DatosSiniestro } from '../siniestro';

/**
 * FASE 2 — Carga de la denuncia en el portal.
 *
 * ⚠️ SEGURIDAD (tres capas para que NO se registre nada por accidente):
 *
 *  1. MODO SIMULACIÓN (por defecto): `simularDenuncia()` llena todos los campos del
 *     portal pero FRENA antes de cualquier botón de confirmar/enviar, y saca una
 *     captura para verificar. Es lo único que se ejecuta hoy.
 *
 *  2. GUARDA POR CÓDIGO: `clickAvanzar()` SOLO clickea botones "Continuar"/"Siguiente".
 *     `TEXTOS_PROHIBIDOS` lista todo lo que jamás se clickea (confirmar, enviar,
 *     registrar, finalizar, guardar, dar de alta, aceptar…). Además, este flujo se
 *     detiene después de la última pantalla conocida ("Datos generales"): no avanza
 *     a pantallas que todavía no mapeamos.
 *
 *  3. INTERRUPTOR GENERAL: `PERMITIR_ENVIO_REAL` (env). Mientras esté en "false" (lo
 *     está), el envío real está deshabilitado a nivel de todo el sistema.
 *
 * El envío real (apretar "Confirmar") NO está implementado a propósito.
 */

/** Botones que la automatización JAMÁS clickea. */
const TEXTOS_PROHIBIDOS =
  /confirm|enviar|env[ií]o|registr|finaliz|guardar|dar de alta|aceptar|generar\s+denuncia|dar\s+curso/i;

/** Botones de avance permitidos entre pantallas de carga. */
const TEXTOS_AVANCE = /^\s*(continuar|siguiente)\s*$/i;

export type PedidoDenuncia = {
  patente: string;
  /** Nro. de referencia de la póliza elegida (para re-seleccionar la fila correcta). */
  referencia: string;
  siniestro: DatosSiniestro;
};

export type ResultadoSimulacion =
  | {
      ok: true;
      simulado: true;
      etapaFinal: string;
      capturaBase64: string;
      envioRealHabilitado: boolean;
    }
  | { ok: false; motivo: PortalError['motivo']; mensaje: string; capturaBase64?: string };

/** ¿La pantalla actual tiene un botón de confirmar/enviar visible? */
async function hayBotonProhibido(page: Page): Promise<boolean> {
  const botones = page.getByRole('button');
  const n = await botones.count();
  for (let i = 0; i < n; i++) {
    const b = botones.nth(i);
    const txt = (await b.textContent().catch(() => '')) ?? '';
    if (TEXTOS_PROHIBIDOS.test(txt) && (await b.isVisible().catch(() => false))) return true;
  }
  return false;
}

/**
 * Clickea el botón de avance ("Continuar"/"Siguiente") visible y habilitado.
 * NUNCA clickea un botón prohibido. Si en la pantalla hay un botón prohibido,
 * se niega a avanzar (estamos cerca del final: hay que frenar y revisar).
 */
async function clickAvanzar(page: Page, etapa: string): Promise<void> {
  if (await hayBotonProhibido(page)) {
    throw new PortalError(
      'error',
      `FRENO DE SEGURIDAD: la pantalla "${etapa}" tiene un botón de confirmar/enviar. No se avanza.`,
    );
  }
  const botones = page.getByRole('button');
  const n = await botones.count();
  for (let i = 0; i < n; i++) {
    const b = botones.nth(i);
    const txt = ((await b.textContent().catch(() => '')) ?? '').trim();
    if (TEXTOS_PROHIBIDOS.test(txt)) continue; // jamás
    if (
      TEXTOS_AVANCE.test(txt) &&
      (await b.isVisible().catch(() => false)) &&
      (await b.isEnabled().catch(() => false))
    ) {
      await b.click();
      await page.waitForTimeout(1200);
      return;
    }
  }
  throw new PortalError('error', `No se encontró un botón "Continuar" habilitado en: ${etapa}`);
}

/** Rellena un input identificándolo por su etiqueta o placeholder cercano. */
async function llenar(page: Page, etiqueta: RegExp, valor: string): Promise<boolean> {
  if (!valor) return false;
  // 1) <label> vinculado o que envuelve al input.
  const porLabel = page.getByLabel(etiqueta).first();
  if (await porLabel.count().catch(() => 0)) {
    await porLabel.fill(valor).catch(() => {});
    return true;
  }
  // 2) input inmediatamente después de un texto de etiqueta.
  const porTexto = page
    .locator('label, span, div', { hasText: etiqueta })
    .locator('xpath=following::input[1]')
    .first();
  if (await porTexto.count().catch(() => 0)) {
    await porTexto.fill(valor).catch(() => {});
    return true;
  }
  return false;
}

// ----------------------------------------------------------------------------
// PANTALLAS (los selectores son best-effort: se afinan en la primera simulación).
// ----------------------------------------------------------------------------

/** Selecciona la póliza correcta en la tabla de resultados y avanza. */
async function seleccionarPoliza(page: Page, referencia: string): Promise<void> {
  const fila = page.locator('tr', { has: page.locator('td', { hasText: referencia }) }).first();
  if (!(await fila.count())) {
    throw new PortalError('no-encontrado', `No se encontró la póliza ${referencia} en los resultados`);
  }
  const chk = fila.locator('input[type="checkbox"]').first();
  if (await chk.count()) await chk.check({ force: true }).catch(() => chk.click({ force: true }));
  await page.waitForTimeout(400);
  await clickAvanzar(page, 'selección de póliza');
}

/**
 * Tras avanzar puede aparecer una lista de certificados/vehículos: si está,
 * seleccionamos el de la patente y avanzamos de nuevo. Si no, seguimos.
 */
async function saltarCertificadosSiHay(page: Page, patente: string): Promise<void> {
  const esCert = await page
    .waitForFunction(
      () =>
        [...document.querySelectorAll('table')].some((t) => {
          const head = t.querySelector('thead tr') ?? t.querySelector('tr');
          const ths = [...(head?.querySelectorAll('th,td') ?? [])].map((c) => (c.textContent || '').toLowerCase());
          return ths.some((h) => h.includes('certificado')) && ths.some((h) => /chasis|patente/.test(h));
        }),
      { timeout: 6000 },
    )
    .then(() => true)
    .catch(() => false);
  if (!esCert) return;

  const fila = page.locator('tr', { has: page.locator('td', { hasText: patente }) }).first();
  const chk = fila.locator('input[type="checkbox"]').first();
  if (await chk.count()) await chk.check({ force: true }).catch(() => chk.click({ force: true }));
  await page.waitForTimeout(400);
  await clickAvanzar(page, 'selección de certificado');
}

/** Pantalla 1: ¿Cuándo ocurrió? (fecha DD/MM/AAAA + hora). */
async function llenarCuando(page: Page, s: DatosSiniestro): Promise<void> {
  await page.getByText(/cu[aá]ndo ocurri[oó]/i).first().waitFor({ timeout: TIMEOUT }).catch(() => {});
  // La fecha del portal se escribe como DD/MM/AAAA (input con máscara, no type=date).
  const [a, m, d] = s.fecha.split('-'); // viene YYYY-MM-DD del <input type=date>
  const fechaDMY = d && m && a ? `${d}/${m}/${a}` : s.fecha;
  await llenar(page, /fecha/i, fechaDMY);
  await llenar(page, /hora/i, s.hora);
}

/** Pantalla 2: ¿Qué siniestro tuvo? (tipo + subtipo). */
async function llenarTipo(page: Page, s: DatosSiniestro): Promise<void> {
  await page.getByText(/qu[eé] siniestro tuvo/i).first().waitFor({ timeout: TIMEOUT }).catch(() => {});
  if (s.tipo) await page.getByText(s.tipo, { exact: false }).first().click().catch(() => {});
  await page.waitForTimeout(500);
  if (s.subtipo) await page.getByText(s.subtipo, { exact: false }).first().click().catch(() => {});
  await page.waitForTimeout(300);
}

/** Pantalla 3: Datos generales (dónde, denunciante, descripción). */
async function llenarGenerales(page: Page, s: DatosSiniestro): Promise<void> {
  await page.getByText(/d[oó]nde ocurri[oó]/i).first().waitFor({ timeout: TIMEOUT }).catch(() => {});

  // País (select2). Seteo el <select> nativo + disparo el change de select2.
  await page
    .evaluate((valor) => {
      const s2 = [...document.querySelectorAll('select')].find((sel) =>
        [...sel.options].some((o) => /argentina/i.test(o.textContent || '')),
      ) as HTMLSelectElement | undefined;
      if (!s2) return;
      const opt = [...s2.options].find((o) => (o.textContent || '').trim().toUpperCase() === valor.toUpperCase());
      if (!opt) return;
      s2.value = opt.value;
      const jq = (window as unknown as { jQuery?: (el: Element) => { val: (v: string) => { trigger: (e: string) => void } } }).jQuery;
      if (jq) jq(s2).val(opt.value).trigger('change');
      else s2.dispatchEvent(new Event('change', { bubbles: true }));
    }, s.pais)
    .catch(() => {});

  // Localidad: campo autocompletar ("Comenzá a escribir"). Escribimos y elegimos
  // la primera sugerencia. (Selector a verificar en la primera simulación.)
  const loc = page.getByPlaceholder(/comenz[aá] a escribir/i).first();
  if (await loc.count().catch(() => 0)) {
    await loc.click().catch(() => {});
    await loc.pressSequentially(s.localidad, { delay: 40 }).catch(() => {});
    await page.waitForTimeout(1200);
    // Elegir la primera opción del autocompletar (li de la lista desplegable).
    await page.locator('li.select2-results__option, .ui-menu-item, [role="option"]').first().click({ timeout: 4000 }).catch(() => {});
  }

  await llenar(page, /calle|ruta/i, s.calle);
  await llenar(page, /n[uú]mero|kil[oó]metro/i, s.numero);

  // Denunciante difiere del asegurado.
  if (s.denuncianteDifiere) {
    // Activar el toggle si está apagado (buscamos un switch/checkbox cerca del texto).
    const toggle = page
      .locator('label, div', { hasText: /denunciante difiere/i })
      .locator('input[type="checkbox"], [role="switch"]')
      .first();
    await toggle.click().catch(() => {});
    await page.waitForTimeout(400);

    // Rol del denunciante (select2 o select nativo).
    await page
      .evaluate((valor) => {
        const sel = [...document.querySelectorAll('select')].find((s0) =>
          [...s0.options].some((o) => /denunciante|rol/i.test(o.textContent || '') || /seleccion/i.test(o.textContent || '')),
        ) as HTMLSelectElement | undefined;
        if (!sel) return;
        const opt = [...sel.options].find((o) => (o.textContent || '').trim() === valor);
        if (!opt) return;
        sel.value = opt.value;
        const jq = (window as unknown as { jQuery?: (el: Element) => { val: (v: string) => { trigger: (e: string) => void } } }).jQuery;
        if (jq) jq(sel).val(opt.value).trigger('change');
        else sel.dispatchEvent(new Event('change', { bubbles: true }));
      }, s.rolDenunciante)
      .catch(() => {});

    await llenar(page, /denunciante/i, s.denunciante);
    await llenar(page, /tel[eé]fono/i, s.telDenunciante);
    await llenar(page, /correo|email/i, s.emailDenunciante);
  }

  // Descripción del hecho (textarea).
  const desc = page.locator('textarea').first();
  if (await desc.count().catch(() => 0)) await desc.fill(s.descripcion).catch(() => {});
}

/**
 * SIMULACIÓN de la carga: llena todo el flujo conocido en el portal y FRENA
 * después de "Datos generales", sin avanzar a pantallas no mapeadas ni tocar
 * ningún botón de confirmar. Devuelve una captura para verificar.
 *
 * NO registra ninguna denuncia. El envío real no está implementado.
 */
export function simularDenuncia(pedido: PedidoDenuncia): Promise<ResultadoSimulacion> {
  const pat = pedido.patente.trim().toUpperCase();
  return enFila(async () => {
    const page = await paginaLogueada();
    try {
      await posicionarResultadosPatente(page, pat);
      await seleccionarPoliza(page, pedido.referencia);
      await saltarCertificadosSiHay(page, pat);

      await llenarCuando(page, pedido.siniestro);
      await clickAvanzar(page, '¿Cuándo ocurrió?');

      await llenarTipo(page, pedido.siniestro);
      await clickAvanzar(page, '¿Qué siniestro tuvo?');

      await llenarGenerales(page, pedido.siniestro);

      // FRENO: no avanzamos más allá de la última pantalla conocida.
      const captura = await page.screenshot({ fullPage: true });
      return {
        ok: true,
        simulado: true,
        etapaFinal: 'Datos generales (llenado, sin enviar)',
        capturaBase64: `data:image/png;base64,${captura.toString('base64')}`,
        envioRealHabilitado: process.env.PERMITIR_ENVIO_REAL === 'true',
      };
    } catch (e) {
      const captura = await page.screenshot({ fullPage: true }).catch(() => null);
      if (e instanceof PortalError) {
        return {
          ok: false,
          motivo: e.motivo,
          mensaje: e.message,
          capturaBase64: captura ? `data:image/png;base64,${captura.toString('base64')}` : undefined,
        };
      }
      throw e;
    }
  });
}
