import type { Page } from 'playwright';

export type ParEtiquetaValor = { etiqueta: string; valor: string };
export type TablaCruda = { encabezados: string[]; filas: string[][] };
export type Cosecha = { pares: ParEtiquetaValor[]; tablas: TablaCruda[] };

/**
 * Cosecha generica de la pagina de resultados: todo par etiqueta->valor y toda
 * tabla con encabezados. No depende de ids ni clases del portal, asi que
 * sobrevive a rediseños. El mapeo a nuestro modelo se hace despues, en scrape.ts.
 */
export async function cosechar(page: Page): Promise<Cosecha> {
  return page.evaluate(() => {
    const limpiar = (s: string | null | undefined) =>
      (s ?? '').replace(/\s+/g, ' ').trim();

    const visible = (el: Element) => {
      const r = (el as HTMLElement).getBoundingClientRect?.();
      return !!r && (r.width > 0 || r.height > 0);
    };

    const pares: { etiqueta: string; valor: string }[] = [];
    const agregar = (etiqueta: string, valor: string) => {
      const e = limpiar(etiqueta).replace(/[:*]\s*$/, '');
      const v = limpiar(valor);
      if (!e || !v || e === v) return;
      if (e.length > 60 || v.length > 400) return;
      pares.push({ etiqueta: e, valor: v });
    };

    const valorDeCampo = (el: Element): string => {
      if (el instanceof HTMLInputElement) {
        if (el.type === 'checkbox' || el.type === 'radio') return el.checked ? 'Si' : 'No';
        return el.value;
      }
      if (el instanceof HTMLTextAreaElement) return el.value;
      if (el instanceof HTMLSelectElement) {
        return el.selectedOptions[0]?.textContent ?? el.value;
      }
      return limpiar(el.textContent);
    };

    // 1) <label for="x"> + control #x  (y label envolviendo al control)
    document.querySelectorAll('label').forEach((lab) => {
      if (!visible(lab)) return;
      const forId = lab.getAttribute('for');
      const ctrl = forId
        ? document.getElementById(forId)
        : lab.querySelector('input, select, textarea');
      if (ctrl) {
        agregar(lab.textContent ?? '', valorDeCampo(ctrl));
        return;
      }
      // label suelto: el valor suele ser el hermano siguiente
      const sig = lab.nextElementSibling;
      if (sig) agregar(lab.textContent ?? '', valorDeCampo(sig));
    });

    // 2) Campos con aria-label / placeholder y sin <label>
    document.querySelectorAll('input, select, textarea').forEach((ctrl) => {
      if (!visible(ctrl)) return;
      const el = ctrl as HTMLInputElement;
      if (el.type === 'hidden' || el.type === 'password') return;
      const etiqueta =
        el.getAttribute('aria-label') ||
        el.getAttribute('placeholder') ||
        el.getAttribute('name') ||
        '';
      if (etiqueta) agregar(etiqueta, valorDeCampo(el));
    });

    // 3) <dt>/<dd>
    document.querySelectorAll('dt').forEach((dt) => {
      const dd = dt.nextElementSibling;
      if (dd?.tagName === 'DD') agregar(dt.textContent ?? '', dd.textContent ?? '');
    });

    // 4) Tablas de 2 columnas tipo "ficha" (th | td)
    document.querySelectorAll('tr').forEach((tr) => {
      const celdas = Array.from(tr.children);
      if (celdas.length !== 2) return;
      const [a, b] = celdas;
      if (a.tagName === 'TH' || /label|etiqueta/i.test(a.className)) {
        agregar(a.textContent ?? '', b.textContent ?? '');
      }
    });

    // 5) Patron generico "texto corto terminado en :" seguido de hermano con valor
    document.querySelectorAll('span, div, p, strong, b').forEach((el) => {
      if (!visible(el) || el.children.length > 0) return;
      const txt = limpiar(el.textContent);
      if (!txt.endsWith(':') || txt.length > 45) return;
      const sig = el.nextElementSibling;
      if (sig && limpiar(sig.textContent)) agregar(txt, limpiar(sig.textContent));
    });

    // 6) Tablas de datos (>=2 columnas) -> items/riesgos
    const tablas: { encabezados: string[]; filas: string[][] }[] = [];
    document.querySelectorAll('table').forEach((tabla) => {
      if (!visible(tabla)) return;
      const filasEl = Array.from(tabla.querySelectorAll('tr'));
      if (filasEl.length < 2) return;

      const thead = tabla.querySelector('thead tr') ?? filasEl[0];
      const encabezados = Array.from(thead.querySelectorAll('th, td')).map((c) =>
        limpiar(c.textContent),
      );
      if (encabezados.length < 2) return;

      const cuerpo = tabla.querySelector('tbody')
        ? Array.from(tabla.querySelectorAll('tbody tr'))
        : filasEl.slice(1);

      const filas = cuerpo
        .map((tr) => Array.from(tr.querySelectorAll('td, th')).map((c) => limpiar(c.textContent)))
        .filter((f) => f.some((c) => c.length > 0));

      if (filas.length) tablas.push({ encabezados, filas });
    });

    // Dedup de pares por etiqueta (gana el primero, suele ser el mas cercano al titulo)
    const vistas = new Set<string>();
    const unicos = pares.filter((p) => {
      const k = p.etiqueta.toLowerCase();
      if (vistas.has(k)) return false;
      vistas.add(k);
      return true;
    });

    return { pares: unicos, tablas };
  });
}
