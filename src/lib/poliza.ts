import type { BusquedaPatente } from './portal/types';

/** Valor de la columna cuyo header matchea `re`, para la póliza (fila) elegida. */
export function columna(busqueda: BusquedaPatente, poliza: number, re: RegExp): string {
  const fila = busqueda.polizas[poliza] ?? [];
  const i = busqueda.columnas.findIndex((h) => re.test(h));
  return i >= 0 ? (fila[i] ?? '') : '';
}

/** Datos para el recuadro "Estás denunciando" (igual al portal). */
export function resumenDenuncia(busqueda: BusquedaPatente, poliza: number) {
  const unidad = columna(busqueda, poliza, /unidad/i);
  // "MODELO - PATENTE" -> nos quedamos con el modelo (sin la patente del final).
  const modelo = unidad.replace(/\s*-\s*[A-Z0-9]+\s*$/i, '').trim() || unidad;
  return {
    ramo: columna(busqueda, poliza, /ramo/i),
    referencia: columna(busqueda, poliza, /referencia/i),
    certificado: columna(busqueda, poliza, /certificado/i),
    patente: busqueda.patente,
    modelo,
  };
}
