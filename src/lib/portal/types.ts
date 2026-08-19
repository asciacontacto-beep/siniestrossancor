/** Datos que el portal devuelve al buscar por Nro. de referencia. */
export type DatosPoliza = {
  nroReferencia: string;
  empresa: string | null;
  nroPoliza: string | null;
  ramo: string | null;
  vigenciaDesde: string | null;
  vigenciaHasta: string | null;
  estado: string | null;
  asegurado: {
    nombre: string | null;
    documento: string | null;
    cuit: string | null;
    domicilio: string | null;
    localidad: string | null;
    provincia: string | null;
    telefono: string | null;
    email: string | null;
  };
  /** Bienes/riesgos cubiertos (autos, inmuebles, etc.) */
  items: ItemPoliza[];
  /** Todo par etiqueta->valor que se pudo leer, sin mapear. Util para depurar. */
  crudo: Record<string, string>;
};

export type ItemPoliza = {
  descripcion: string | null;
  marca: string | null;
  modelo: string | null;
  anio: string | null;
  patente: string | null;
  chasis: string | null;
  motor: string | null;
  cobertura: string | null;
  suma: string | null;
  crudo: Record<string, string>;
};

export type ResultadoBusqueda =
  | { ok: true; datos: DatosPoliza }
  | { ok: false; motivo: 'no-encontrado' | 'sesion' | 'timeout' | 'error'; mensaje: string };

export class PortalError extends Error {
  constructor(
    public motivo: 'no-encontrado' | 'sesion' | 'timeout' | 'error',
    mensaje: string,
  ) {
    super(mensaje);
    this.name = 'PortalError';
  }
}
