/**
 * Cola serial. El portal usa una sola sesion para el usuario de servicio,
 * asi que dos scrapes en paralelo se pisan (uno navega mientras el otro lee).
 * Todo pasa por aca de a uno.
 */
let cadena: Promise<unknown> = Promise.resolve();

export function enFila<T>(tarea: () => Promise<T>): Promise<T> {
  const resultado = cadena.then(tarea, tarea);
  // La cadena nunca se rompe aunque una tarea falle.
  cadena = resultado.then(
    () => undefined,
    () => undefined,
  );
  return resultado;
}
