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
  /**
   * Login Auth0 de Sancor, EN DOS PASOS:
   *   Paso 1 (/u/login/identifier): usuario -> "Continuar"
   *   Paso 2 (/u/login/password):   clave   -> "Continuar"
   * OJO: la pantalla 1 tiene un input password OCULTO (class="hide") y un boton
   * submit OCULTO (aria-hidden). Los selectores apuntan al real, no al señuelo.
   */
  login: {
    // Paso 1
    usuarioInput: ['input#username', 'input[name="username"]'] as Candidatos,
    usuarioSubmit: [
      'button._button-login-id',
      'button[name="action"]:not([aria-hidden="true"])',
    ] as Candidatos,
    // Paso 2 (el :not(.hide) descarta el password señuelo de la pantalla 1)
    passwordInput: ['input#password', 'input[name="password"]:not(.hide)'] as Candidatos,
    passwordSubmit: [
      'button[name="action"]:not([aria-hidden="true"])',
      'button._button-login-id',
      'button[type="submit"]:not([aria-hidden="true"])',
    ] as Candidatos,
    /** Presencia de alguno = credenciales rechazadas. */
    error: [
      '[id^="error-element"]',
      'span.ulp-input-error-message',
      '[role="alert"]',
      'text=/contrase.a (incorrect|inv.lid)/i',
      'text=/no coinciden/i',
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
    /** URL directa del form "Nueva denuncia" (la del "Ingresar siniestros"). */
    urlNuevaDenuncia: '/NewLossSearch',
    /** Link del menu lateral, por si la URL directa falla. */
    menuSiniestros: [
      'a[href="/NewLossSearch"]',
      'a:has-text("Ingresar siniestros")',
    ] as Candidatos,
  },

  /**
   * Form "Nueva denuncia de siniestro" (/NewLossSearch).
   * "Busqueda por" es un widget SELECT2 (jQuery). El campo de patente
   * (#plateInput) solo aparece DESPUES de elegir "Patente".
   */
  busqueda: {
    /** Combo "Busqueda por" (el <select> nativo detras del select2). */
    buscarPorSelect: 'select#searchByAutoComplete',
    /** Contenedor visible del select2 de "Busqueda por" (para abrirlo). */
    buscarPorContainer: '#select2-searchByAutoComplete-container',
    /** Opciones renderizadas del select2 abierto. */
    opcionSelect2: 'li.select2-results__option',
    /** Texto de la opcion "Patente" en el combo "Busqueda por". */
    patenteValor: /^patente$/i,
    /** Input que aparece al elegir "Patente". */
    patente: ['input#plateInput', 'input[name="plateInput"]'] as Candidatos,
  },
} as const;
