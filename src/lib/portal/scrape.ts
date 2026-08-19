import type { Page } from 'playwright';
import { SEL, normLabel } from './selectors';
import { hayAlguno, paginaLogueada, primero, TIMEOUT } from './session';
import { enFila } from './queue';
import { cosechar, type Cosecha } from './extraer';
import { PortalError, type DatosPoliza, type ItemPoliza } from './types';

/** Navega desde donde este hasta el formulario "Nueva denuncia de siniestro". */
async function irABusqueda(page: Page): Promise<void> {
  // Si ya estamos en el formulario, no navegamos de nuevo.
  if (await primero(page, SEL.busqueda.numero, 1500)) return;

  const link = await primero(page, SEL.navegacion.menuSiniestros, 10000);
  if (!link) {
    throw new PortalError('error', 'No se encontro el link "Ingresar siniestros" en el portal');
  }
  await page.locator(link).first().click();
  await page.waitForLoadState('networkidle').catch(() => {});

  if (!(await primero(page, SEL.busqueda.numero, TIMEOUT))) {
    throw new PortalError('error', 'Se navego a Siniestros pero no aparecio el formulario de busqueda');
  }
}

/** Deja el combo "Busqueda por" en "Nro. de referencia". */
async function elegirBusquedaPorReferencia(page: Page): Promise<void> {
  const sel = await primero(page, SEL.busqueda.buscarPor, 5000);
  if (!sel) return; // Si no hay combo, asumimos que ya viene por referencia.

  const loc = page.locator(sel).first();
  const tag = await loc.evaluate((el) => el.tagName.toLowerCase());

  if (tag === 'select') {
    await loc.selectOption({ label: SEL.busqueda.buscarPorValor }).catch(async () => {
      // Algunos portales cambian el texto exacto; probamos match parcial.
      const opciones = await loc.locator('option').allTextContents();
      const match = opciones.find((o) => normLabel(o).includes('referencia'));
      if (!match) {
        throw new PortalError('error', `El combo "Busqueda por" no tiene opcion de referencia. Opciones: ${opciones.join(' | ')}`);
      }
      await loc.selectOption({ label: match });
    });
    return;
  }

  // Combo custom (div con listbox): abrir y clickear la opcion.
  await loc.click();
  const opcion = page.getByText(/nro\.?\s*de\s*referencia/i).first();
  await opcion.click({ timeout: 8000 });
}

/** Convierte la cosecha cruda en nuestro modelo tipado. */
function mapear(nroReferencia: string, c: Cosecha): DatosPoliza {
  const datos: DatosPoliza = {
    nroReferencia,
    empresa: null,
    nroPoliza: null,
    ramo: null,
    vigenciaDesde: null,
    vigenciaHasta: null,
    estado: null,
    asegurado: {
      nombre: null,
      documento: null,
      cuit: null,
      domicilio: null,
      localidad: null,
      provincia: null,
      telefono: null,
      email: null,
    },
    items: [],
    crudo: {},
  };

  const asignar = (ruta: string, valor: string) => {
    const [a, b] = ruta.split('.');
    if (b) {
      const grupo = (datos as unknown as Record<string, Record<string, string | null>>)[a];
      if (grupo && grupo[b] == null) grupo[b] = valor;
    } else {
      const raiz = datos as unknown as Record<string, unknown>;
      if (raiz[a] == null) raiz[a] = valor;
    }
  };

  for (const { etiqueta, valor } of c.pares) {
    const norm = normLabel(etiqueta);
    datos.crudo[etiqueta] = valor;

    // Match exacto primero, despues por inclusion (etiqueta mas larga gana).
    const ruta =
      SEL.mapaCampos[norm] ??
      Object.entries(SEL.mapaCampos)
        .filter(([k]) => norm.includes(k))
        .sort((x, y) => y[0].length - x[0].length)[0]?.[1];

    if (ruta) asignar(ruta, valor);
  }

  // La tabla con mas columnas mapeables es la de bienes/riesgos.
  const puntaje = (t: Cosecha['tablas'][number]) =>
    t.encabezados.filter((h) => {
      const n = normLabel(h);
      return Object.keys(SEL.mapaItems).some((k) => n.includes(k));
    }).length;

  const mejor = [...c.tablas].sort((a, b) => puntaje(b) - puntaje(a))[0];
  if (mejor && puntaje(mejor) > 0) {
    datos.items = mejor.filas.map((fila) => {
      const item: ItemPoliza = {
        descripcion: null, marca: null, modelo: null, anio: null,
        patente: null, chasis: null, motor: null, cobertura: null,
        suma: null, crudo: {},
      };
      mejor.encabezados.forEach((h, i) => {
        const v = fila[i];
        if (!v) return;
        item.crudo[h] = v;
        const n = normLabel(h);
        const campo =
          SEL.mapaItems[n] ??
          Object.entries(SEL.mapaItems)
            .filter(([k]) => n.includes(k))
            .sort((x, y) => y[0].length - x[0].length)[0]?.[1];
        if (campo) (item as unknown as Record<string, string>)[campo] = v;
      });
      return item;
    });
  }

  return datos;
}

/**
 * Busca una poliza por Nro. de referencia en el portal y devuelve los datos.
 * Serializado: solo un scrape a la vez (una sola sesion de portal).
 */
export function buscarPorReferencia(nroReferencia: string): Promise<DatosPoliza> {
  return enFila(async () => {
    const page = await paginaLogueada();
    await irABusqueda(page);
    await elegirBusquedaPorReferencia(page);

    const selNumero = await primero(page, SEL.busqueda.numero, 10000);
    if (!selNumero) throw new PortalError('error', 'No se encontro el campo "Numero"');
    await page.locator(selNumero).first().fill(nroReferencia);

    const selBuscar = await primero(page, SEL.busqueda.submit, 10000);
    if (!selBuscar) throw new PortalError('error', 'No se encontro el boton "Buscar"');
    await page.locator(selBuscar).first().click();

    // Esperamos a que aparezca resultado O el cartel de "sin resultados".
    await Promise.race([
      primero(page, SEL.busqueda.resultado, TIMEOUT),
      primero(page, SEL.busqueda.sinResultados, TIMEOUT),
    ]);
    await page.waitForLoadState('networkidle').catch(() => {});

    if (await hayAlguno(page, SEL.busqueda.sinResultados)) {
      throw new PortalError('no-encontrado', `El portal no encontro la referencia ${nroReferencia}`);
    }
    if (await hayAlguno(page, SEL.sesionExpirada)) {
      throw new PortalError('sesion', 'La sesion del portal expiro durante la busqueda');
    }

    const cosecha = await cosechar(page);
    if (!cosecha.pares.length && !cosecha.tablas.length) {
      throw new PortalError('error', 'La busqueda no devolvio datos legibles (revisar selectores)');
    }
    return mapear(nroReferencia, cosecha);
  });
}
