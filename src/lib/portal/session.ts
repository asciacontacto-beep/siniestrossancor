import path from 'node:path';
import type { Browser, BrowserContext, Page } from 'playwright';
import { SEL, type Candidatos } from './selectors';
import { PortalError } from './types';

const ESTADO_DIR = path.join(process.cwd(), '.portal-state');

type Estado = { browser: Browser | null; ctx: BrowserContext | null };

// Next en dev recarga los modulos: guardamos el browser en globalThis para no
// abrir un Chromium nuevo en cada hot reload.
const g = globalThis as unknown as { __portal?: Estado };
const estado: Estado = (g.__portal ??= { browser: null, ctx: null });

function env(nombre: string, obligatorio = true): string {
  const v = process.env[nombre];
  if (!v && obligatorio) {
    throw new PortalError('error', `Falta la variable de entorno ${nombre} (ver .env.example)`);
  }
  return v ?? '';
}

export const TIMEOUT = Number(process.env.PORTAL_TIMEOUT ?? 45000);

/** Primer selector de la lista que exista en la pagina. null si ninguno. */
export async function primero(page: Page, candidatos: Candidatos, timeout = 5000) {
  const carrera = candidatos.map(async (sel) => {
    await page.locator(sel).first().waitFor({ state: 'attached', timeout });
    return sel;
  });
  try {
    return await Promise.any(carrera);
  } catch {
    return null;
  }
}

/** true si alguno de los candidatos es visible ahora mismo (sin esperar). */
export async function hayAlguno(page: Page, candidatos: Candidatos): Promise<boolean> {
  for (const sel of candidatos) {
    if ((await page.locator(sel).count()) > 0) return true;
  }
  return false;
}

async function abrirContexto(): Promise<BrowserContext> {
  if (estado.ctx) return estado.ctx;

  const { chromium } = await import('playwright');
  const headless = (process.env.PORTAL_HEADLESS ?? 'true') !== 'false';

  // Contexto persistente: las cookies del portal sobreviven entre requests y
  // entre reinicios del server, asi no se re-loguea cada vez.
  const ctx = await chromium.launchPersistentContext(ESTADO_DIR, {
    headless,
    viewport: { width: 1440, height: 900 },
    locale: 'es-AR',
    timezoneId: 'America/Argentina/Buenos_Aires',
  });
  ctx.setDefaultTimeout(TIMEOUT);
  ctx.setDefaultNavigationTimeout(TIMEOUT);

  estado.ctx = ctx;
  estado.browser = ctx.browser();
  ctx.on('close', () => {
    estado.ctx = null;
    estado.browser = null;
  });
  return ctx;
}

async function paginaActiva(ctx: BrowserContext): Promise<Page> {
  const abiertas = ctx.pages().filter((p) => !p.isClosed());
  return abiertas[0] ?? (await ctx.newPage());
}

/**
 * Rellena un campo sin dejar que Playwright filtre el valor en el mensaje de error.
 * (fill() incluye el texto ingresado en su TimeoutError; para la clave eso es un leak.)
 */
async function rellenarSecreto(page: Page, sel: string, valor: string): Promise<void> {
  try {
    const campo = page.locator(sel).first();
    await campo.waitFor({ state: 'visible', timeout: 15000 });
    await campo.fill(valor);
  } catch {
    throw new PortalError('error', 'No se pudo completar el campo de contraseña del portal (no estaba visible/editable)');
  }
}

/** Loguea en el portal (Auth0, dos pasos). */
async function login(page: Page): Promise<void> {
  const url = env('SANCOR_URL');
  const usuario = env('SANCOR_USER');
  const pass = env('SANCOR_PASS');

  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForLoadState('networkidle').catch(() => {});

  // Quiza ya habia sesion (el portal no nos mando a Auth0).
  if (await hayAlguno(page, SEL.sesionOk)) return;

  // --- Paso 1: usuario ---
  const selUser = await primero(page, SEL.login.usuarioInput, 15000);
  if (selUser) {
    await page.locator(selUser).first().fill(usuario);
    const selCont = await primero(page, SEL.login.usuarioSubmit, 8000);
    if (!selCont) throw new PortalError('error', 'No se encontro el boton "Continuar" del usuario');
    await Promise.all([
      page.waitForLoadState('networkidle').catch(() => {}),
      page.locator(selCont).first().click(),
    ]);
  }

  // --- Paso 2: contraseña ---
  const selPass = await primero(page, SEL.login.passwordInput, 15000);
  if (!selPass) {
    // Puede que el paso 1 ya nos haya logueado (sesion recordada / SSO).
    if (await hayAlguno(page, SEL.sesionOk)) return;
    if (await hayAlguno(page, SEL.login.error)) {
      throw new PortalError('sesion', 'El portal rechazo el usuario SANCOR_USER');
    }
    throw new PortalError('error', 'No aparecio la pantalla de contraseña del portal (login de 2 pasos)');
  }
  await rellenarSecreto(page, selPass, pass);

  const selPassSubmit = await primero(page, SEL.login.passwordSubmit, 8000);
  if (!selPassSubmit) throw new PortalError('error', 'No se encontro el boton "Continuar" de la contraseña');
  await Promise.all([
    page.waitForLoadState('networkidle').catch(() => {}),
    page.locator(selPassSubmit).first().click(),
  ]);
  await page.waitForLoadState('networkidle').catch(() => {});

  // --- Verificacion ---
  if (await hayAlguno(page, SEL.login.error)) {
    throw new PortalError('sesion', 'El portal rechazo las credenciales de SANCOR_USER / SANCOR_PASS');
  }
  const ok = await primero(page, SEL.sesionOk, 20000);
  if (ok) return;

  // Fallback: si volvimos al dominio del portal y ya no hay campo de clave, estamos dentro.
  const enPortal = /portalintermediarios/i.test(page.url());
  const sinPassword = !(await hayAlguno(page, SEL.login.passwordInput));
  if (enPortal && sinPassword) return;

  throw new PortalError('sesion', 'Login enviado pero el portal no mostro la pantalla principal');
}

/**
 * Devuelve una pagina lista y logueada. Si la sesion expiro, re-loguea sola.
 * Usar SIEMPRE dentro de `enFila()`.
 */
export async function paginaLogueada(): Promise<Page> {
  const ctx = await abrirContexto();
  const page = await paginaActiva(ctx);

  if (page.url() === 'about:blank') {
    await page.goto(env('SANCOR_URL'), { waitUntil: 'domcontentloaded' });
  }

  const logueado = await hayAlguno(page, SEL.sesionOk);
  const expirado = await hayAlguno(page, SEL.sesionExpirada);
  if (!logueado || expirado) {
    await login(page);
  }
  return page;
}

/** Cierra el browser. Para tests y para el shutdown del server. */
export async function cerrarPortal(): Promise<void> {
  await estado.ctx?.close().catch(() => {});
  estado.ctx = null;
  estado.browser = null;
}
