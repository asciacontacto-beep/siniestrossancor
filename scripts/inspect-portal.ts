/**
 * Herramienta de calibracion de selectores.
 *
 *   npm run inspect:portal              -> login + navega a "Ingresar siniestros"
 *   npm run inspect:portal -- 12345     -> ademas busca esa referencia y vuelca el resultado
 *
 * Abre el browser VISIBLE, hace el recorrido real y escribe en scripts/out/:
 *   - paso-N.html      HTML completo de cada pantalla
 *   - paso-N.png       screenshot
 *   - cosecha.json     los pares etiqueta->valor y tablas que ve el extractor
 *
 * Con eso ajustas src/lib/portal/selectors.ts sin adivinar.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium, type Page } from 'playwright';

const OUT = path.join(process.cwd(), 'scripts', 'out');
const URL_PORTAL = process.env.SANCOR_URL ?? 'https://portalintermediarios.gruposancorseguros.com/';

async function cargarEnv() {
  for (const archivo of ['.env.local', '.env']) {
    const p = path.join(process.cwd(), archivo);
    const texto = await fs.readFile(p, 'utf8').catch(() => null);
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

/** Lista los campos interactivos visibles: lo que hace falta para escribir selectores. */
async function mapaDeCampos(page: Page) {
  return page.evaluate(() => {
    const limpiar = (s: string | null | undefined) => (s ?? '').replace(/\s+/g, ' ').trim();
    const out: Record<string, unknown>[] = [];
    document.querySelectorAll('input, select, textarea, button, a').forEach((el) => {
      const r = (el as HTMLElement).getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return;
      const e = el as HTMLInputElement;
      out.push({
        tag: el.tagName.toLowerCase(),
        type: e.type ?? null,
        id: el.id || null,
        name: e.name || null,
        clase: (el.className || '').toString().slice(0, 80) || null,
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

  const usuario = process.env.SANCOR_USER;
  const pass = process.env.SANCOR_PASS;
  if (!usuario || !pass) {
    console.error('Falta SANCOR_USER / SANCOR_PASS. Copiá .env.example a .env.local y completalo.');
    process.exit(1);
  }

  const referencia = process.argv[2];
  const ctx = await chromium.launchPersistentContext(path.join(process.cwd(), '.portal-state'), {
    headless: false,
    viewport: { width: 1440, height: 900 },
    locale: 'es-AR',
  });
  ctx.setDefaultTimeout(60000);
  const page = ctx.pages()[0] ?? (await ctx.newPage());

  console.log('1) Abriendo el portal…');
  await page.goto(URL_PORTAL, { waitUntil: 'domcontentloaded' });
  await volcar(page, '1-login');
  await fs.writeFile(
    path.join(OUT, '1-login-campos.json'),
    JSON.stringify(await mapaDeCampos(page), null, 2),
    'utf8',
  );

  const inputUser = page.locator('input[type="text"], input[name*="user" i]').first();
  if (await inputUser.count()) {
    console.log('2) Logueando…');
    await inputUser.fill(usuario);
    await page.locator('input[type="password"]').first().fill(pass);
    await page.locator('button[type="submit"], input[type="submit"]').first().click();
    await page.waitForLoadState('networkidle').catch(() => {});
  } else {
    console.log('2) Ya habia sesion abierta.');
  }
  await volcar(page, '2-home');

  console.log('3) Buscando el link "Ingresar siniestros"…');
  const link = page
    .locator('a:has-text("Ingresar siniestros"), a[href*="siniestro" i]')
    .first();
  if (await link.count()) {
    await link.click();
    await page.waitForLoadState('networkidle').catch(() => {});
  } else {
    console.log('   No lo encontre automaticamente. Navegá vos a mano en la ventana abierta.');
    console.log('   Tenés 60 segundos; despues sigo con lo que haya en pantalla.');
    await page.waitForTimeout(60000);
  }
  await volcar(page, '3-busqueda');
  await fs.writeFile(
    path.join(OUT, '3-busqueda-campos.json'),
    JSON.stringify(await mapaDeCampos(page), null, 2),
    'utf8',
  );

  if (referencia) {
    console.log(`4) Buscando la referencia ${referencia}…`);
    const numero = page.locator('input[name*="numero" i], input[id*="numero" i]').first();
    if (await numero.count()) {
      await numero.fill(referencia);
      await page.locator('button:has-text("Buscar")').first().click();
      await page.waitForLoadState('networkidle').catch(() => {});
      await page.waitForTimeout(2000);
    } else {
      console.log('   No encontre el campo Numero. Completalo vos; espero 45 segundos.');
      await page.waitForTimeout(45000);
    }
    await volcar(page, '4-resultado');

    const { cosechar } = await import('../src/lib/portal/extraer');
    const cosecha = await cosechar(page);
    await fs.writeFile(path.join(OUT, 'cosecha.json'), JSON.stringify(cosecha, null, 2), 'utf8');
    console.log(`   ${cosecha.pares.length} pares etiqueta->valor, ${cosecha.tablas.length} tablas.`);
    console.log('   -> scripts/out/cosecha.json');
  }

  console.log('\nListo. Revisá scripts/out/ y ajustá src/lib/portal/selectors.ts.');
  console.log('La ventana queda abierta 30 segundos por si querés mirar.');
  await page.waitForTimeout(30000);
  await ctx.close();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
