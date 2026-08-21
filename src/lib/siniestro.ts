/**
 * Datos del siniestro que carga el usuario en el Paso 3. Replica el flujo de
 * denuncia del portal (¿Cuándo? · ¿Qué siniestro? · Datos generales).
 * Vive en lib para que lo usen tanto el front (Paso 3) como el backend (fase 2).
 */
export type DatosSiniestro = {
  fecha: string;
  hora: string;
  tipo: string;
  subtipo: string;
  pais: string;
  localidad: string;
  calle: string;
  numero: string;
  denuncianteDifiere: boolean;
  rolDenunciante: string;
  denunciante: string;
  telDenunciante: string;
  emailDenunciante: string;
  descripcion: string;
};
