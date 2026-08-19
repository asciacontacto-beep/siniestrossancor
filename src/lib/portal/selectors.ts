/**
 * MAPA DEL DOM DEL PORTAL SANCOR.
 *
 * Este es el UNICO archivo que hay que tocar cuando Sancor cambia su HTML.
 * Cada entrada es una lista de candidatos que se prueban en orden; gana el primero
 * que exista en la pagina. Asi un cambio de id no rompe todo.
 *
 * Para ajustarlos: `npm run inspect:portal` abre el portal con browser visible y
 * vuelca el HTML/labels reales a scripts/out/. Compara y edita aca.
 */

export type Candidatos = string[];

export const SEL = {
  login: {
    usuario: [
      'input[name="username"]',
      'input[name="usuario"]',
      'input[id*="user" i]',
      'input[type="text"]',
    ] as Candidatos,
    password: [
      'input[name="password"]',
      'input[name="clave"]',
      'input[type="password"]',
    ] as Candidatos,
    submit: [
      'button[type="submit"]',
      'input[type="submit"]',
      'button:has-text("Ingresar")',
      'button:has-text("Iniciar")',
    ] as Candidatos,
    /** Presencia de alguno = login fallido. */
    error: [
      '.alert-danger',
      '[role="alert"]',
      'text=/usuario o contrase.a (incorrect|invalid)/i',
    ] as Candidatos,
  },

  /** Marcadores de "estoy logueado y en el portal". */
  sesionOk: [
    'text=/Siniestros/i',
    'a:has-text("Ingresar siniestros")',
    '[href*="siniestro" i]',
  ] as Candidatos,

  /** Marcadores de "me expiro la sesion / me pateo al login". */
  sesionExpirada: [
    'input[type="password"]',
    'text=/sesi.n (expirada|finalizada)/i',
  ] as Candidatos,

  navegacion: {
    /** Link del menu lateral: "Siniestros" -> "Ingresar siniestros". */
    menuSiniestros: [
      'a:has-text("Ingresar siniestros")',
      'text="Ingresar siniestros"',
      'a[href*="siniestro" i]',
    ] as Candidatos,
  },

  busqueda: {
    /** Combo "Empresa" (viene preseleccionado con Sancor Cooperativa). */
    empresa: [
      'select[name*="empresa" i]',
      '[aria-label*="Empresa" i]',
      '#empresa',
    ] as Candidatos,
    /** Combo "Busqueda por" -> hay que elegir "Nro. de referencia". */
    buscarPor: [
      'select[name*="busqueda" i]',
      'select[name*="tipoBusqueda" i]',
      '[aria-label*="B.squeda por" i]',
    ] as Candidatos,
    buscarPorValor: 'Nro. de referencia',
    /** Input "Numero". */
    numero: [
      'input[name*="numero" i]',
      'input[id*="numero" i]',
      '[aria-label*="N.mero" i]',
    ] as Candidatos,
    submit: [
      'button:has-text("Buscar")',
      'input[value="Buscar"]',
      'button[type="submit"]',
    ] as Candidatos,
    /** Aparece cuando la referencia no existe. */
    sinResultados: [
      'text=/no se (encontr|hallar)/i',
      'text=/sin resultados/i',
      '.no-results',
    ] as Candidatos,
    /** Aparece cuando la busqueda trajo la poliza. */
    resultado: [
      'table tbody tr',
      '[class*="resultado" i]',
      'text=/Datos de la p.liza/i',
    ] as Candidatos,
  },

  /**
   * Extraccion label -> campo de nuestro modelo.
   * La clave es el texto de la etiqueta en el portal (case/acento-insensible,
   * match parcial). El valor es la ruta en DatosPoliza.
   */
  mapaCampos: {
    'empresa': 'empresa',
    'poliza': 'nroPoliza',
    'nro. de poliza': 'nroPoliza',
    'ramo': 'ramo',
    'vigencia desde': 'vigenciaDesde',
    'vigencia hasta': 'vigenciaHasta',
    'estado': 'estado',
    'asegurado': 'asegurado.nombre',
    'titular': 'asegurado.nombre',
    'documento': 'asegurado.documento',
    'dni': 'asegurado.documento',
    'cuit': 'asegurado.cuit',
    'domicilio': 'asegurado.domicilio',
    'direccion': 'asegurado.domicilio',
    'localidad': 'asegurado.localidad',
    'provincia': 'asegurado.provincia',
    'telefono': 'asegurado.telefono',
    'celular': 'asegurado.telefono',
    'email': 'asegurado.email',
    'correo': 'asegurado.email',
  } as Record<string, string>,

  mapaItems: {
    'descripcion': 'descripcion',
    'detalle': 'descripcion',
    'marca': 'marca',
    'modelo': 'modelo',
    'anio': 'anio',
    'ano': 'anio',
    'patente': 'patente',
    'dominio': 'patente',
    'chasis': 'chasis',
    'motor': 'motor',
    'cobertura': 'cobertura',
    'suma asegurada': 'suma',
  } as Record<string, string>,
} as const;

/** Normaliza texto para comparar labels: minusculas, sin acentos, sin ":" ni espacios extra. */
export function normLabel(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[:*]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
