/**
 * Herramienta de calibracion de selectores del portal Sancor.
 *
 *   npm run inspect:portal              -> login + form de nueva denuncia
 *   npm run inspect:portal -- AA469ST   -> ademas busca esa patente y vuelca la tabla
 *
 * Abre Chromium (headless), hace el recorrido real y escribe en scripts/out/:
 *   - N-*.html / N-*.png   HTML + screenshot de cada pantalla
 *   - *-campos.json        inputs/botones visibles (para escribir selectores)
 *
 * Es autocontenido: NO importa modulos de src, asi sobrevive a refactors.
 * Cuando Sancor cambie su HTML, corre esto y ajusta src/lib/portal/selectors.ts.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium, type Page } from 'playwright';

const OUT = path.join(process.cwd(), 'scripts', 'out');

async function cargarEnv() {
  for (const archivo of ['.env.local', '.env']) {
    const texto = await fs.readFile(path.join(process.cwd(), archivo), 'utf8').catch(() => null);
    if (!texto) continue;
    for (const linea of texto.split(/\r?\n/)) {
      const m = /^\s*([A-Z0-9_]+)\s*=\s*(.*)$/.exec(linea);
      if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
    }
  }
}

async function volcar(page: Page, nombre: string) {
  await fs.writeFile(path.join(OUT, `${nombre}.html`), await page.content(), 'utf8');
  await page.screenshot({ path: path.join(OUT, `${nombre}.png`), fullPage: true });
  console.log(`  -> scripts/out/${nombre}.html + .png`);
}

/** Lista campos interactivos visibles: lo que hace falta para escribir selectores. */
async function mapaDeCampos(page: Page) {
  return page.evaluate(() => {
    const limpiar = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
    const visible = (el: Element) => {
      const r = (el as HTMLElement).getBoundingClientRect();
      return r.width > 0 || r.height > 0;
    };
    const out: Record<string, unknown>[] = [];
    document.querySelectorAll('input, select, textarea, button, a').forEach((el) => {
      if (!visible(el)) return;
      const e = el as HTMLInputElement;
      out.push({
        tag: el.tagName.toLowerCase(),
        type: e.type ?? null,
        id: el.id || null,
        name: e.name || null,
        aria: el.getAttribute('aria-label'),
        placeholder: el.getAttribute('placeholder'),
        href: el.getAttribute('href'),
        texto: limpiar(el.textContent).slice(0, 60) || null,
        opciones:
          el.tagName === 'SELECT'
            ? Array.from((el as HTMLSelectElement).options).map((o) => limpiar(o.textContent))
            : undefined,
      });
    });
    return out;
  });
}

async function main() {
  await cargarEnv();
  await fs.mkdir(OUT, { recursive: true });

  const url = process.env.SANCOR_URL ?? 'https://portalintermediarios.gruposancorseguros.com/';
  const usuario = process.env.SANCOR_USER;
  const pass = process.env.SANCOR_PASS;
  if (!usuario || !pass) {
    console.error('Falta SANCOR_USER / SANCOR_PASS. Copiá .env.example a .env.local y completalo.');
    process.exit(1);
  }
  const patente = process.argv[2];

  const ctx = await chromium.launchPersistentContext(path.join(process.cwd(), '.portal-state'), {
    headless: (process.env.PORTAL_HEADLESS ?? 'true') !== 'false',
    viewport: { width: 1440, height: 900 },
    locale: 'es-AR',
  });
  ctx.setDefaultTimeout(45000);
  const page = ctx.pages()[0] ?? (await ctx.newPage());

  console.log('1) Abriendo el portal…');
  await page.goto(url, { waitUntil: 'load' }).catch(() => {});
  await volcar(page, '1-login');

  // Login Auth0 en dos pasos (usuario -> Continuar -> clave -> Continuar).
  const inputUser = page.locator('input#username, input[name="username"]').first();
  if (await inputUser.count()) {
    console.log('2) Logueando (Auth0, 2 pasos)…');
    await inputUser.fill(usuario);
    await page.locator('button._button-login-id, button[name="action"]:not([aria-hidden="true"])').first().click();
    await page.waitForLoadState('load').catch(() => {});
    await page.locator('input#password').first().fill(pass);
    await page.locator('button[name="action"]:not([aria-hidden="true"]), button._button-login-id').first().click();
    await page.waitForLoadState('load').catch(() => {});
    await page.waitForTimeout(2500);
  } else {
    console.log('2) Ya habia sesion abierta.');
  }
  await volcar(page, '2-home');

  console.log('3) Abriendo "Nueva denuncia de siniestro" (/NewLossSearch)…');
  await page.goto(new URL('/NewLossSearch', url).href, { waitUntil: 'load' }).catch(() => {});
  await page.waitForTimeout(2000);
  await volcar(page, '3-busqueda');
  await fs.writeFile(
    path.join(OUT, '3-busqueda-campos.json'),
    JSON.stringify(await mapaDeCampos(page), null, 2),
    'utf8',
  );

  if (patente) {
    console.log(`4) Buscando por patente ${patente}…`);
    await page.locator('#select2-searchByAutoComplete-container').click().catch(() => {});
    await page.waitForTimeout(500);
    await page.locator('li.select2-results__option', { hasText: /^patente$/i }).first().click().catch(() => {});
    await page.waitForTimeout(1000);
    const campo = page.locator('#plateInput').first();
    if (await campo.count()) {
      await campo.click();
      await campo.pressSequentially(patente.toUpperCase(), { delay: 40 });
      await page.getByRole('button', { name: /^buscar$/i }).last().click().catch(() => {});
      await page.waitForTimeout(3500);
    }
    await volcar(page, '4-resultado');
    await fs.writeFile(
      path.join(OUT, '4-resultado-campos.json'),
      JSON.stringify(await mapaDeCampos(page), null, 2),
      'utf8',
    );
  }

  console.log('\nListo. Revisá scripts/out/ y ajustá src/lib/portal/selectors.ts.');
  await ctx.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
