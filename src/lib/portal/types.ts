/** Tabla generica: encabezados del portal + filas, tal cual vienen. */
export type TablaSimple = {
  headers: string[];
  filas: string[][];
};

/**
 * Resultado de buscar por Patente: el portal devuelve todas las polizas donde
 * aparece ese vehiculo (columnas exactas del portal). El usuario elige cual.
 */
export type BusquedaPatente = {
  patente: string;
  columnas: string[];
  polizas: string[][];
};

export class PortalError extends Error {
  constructor(
    public motivo: 'no-encontrado' | 'sesion' | 'timeout' | 'error',
    mensaje: string,
  ) {
    super(mensaje);
    this.name = 'PortalError';
  }
}
