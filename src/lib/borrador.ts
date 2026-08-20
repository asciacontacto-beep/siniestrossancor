/**
 * Persistencia del borrador de denuncia en sessionStorage: sobrevive a un F5 /
 * recarga, pero se limpia al cerrar la pestaña o al salir. Así no se pierde lo
 * cargado si el usuario recarga en medio del wizard.
 */
export const CLAVE_BORRADOR = 'siniestros:borrador';

export function guardarBorrador(data: unknown): void {
  try {
    sessionStorage.setItem(CLAVE_BORRADOR, JSON.stringify(data));
  } catch {
    /* storage lleno o no disponible: ignorar */
  }
}

export function cargarBorrador<T>(): T | null {
  try {
    const raw = sessionStorage.getItem(CLAVE_BORRADOR);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

export function limpiarBorrador(): void {
  try {
    sessionStorage.removeItem(CLAVE_BORRADOR);
  } catch {
    /* ignorar */
  }
}
