import { NextResponse } from 'next/server';
import { requerirSesion } from '@/lib/auth';

export const runtime = 'nodejs';

/**
 * FASE 2 — carga de la denuncia en el portal.
 *
 * Cuando se implemente, esto va a ESCRIBIR en el portal de Sancor en nombre del
 * productor. Requisitos antes de habilitarlo:
 *   1. Confirmacion explicita del usuario en el front antes de enviar (accion irreversible).
 *   2. Idempotencia: guardar un id local por denuncia para no cargar duplicados si
 *      el request se reintenta.
 *   3. Guardar el nro de siniestro devuelto por el portal como comprobante.
 *   4. Reusar `enFila()` de lib/portal/queue para no pisar otros scrapes.
 */
export async function POST() {
  try {
    await requerirSesion();
  } catch (r) {
    return r as Response;
  }
  return NextResponse.json(
    { error: 'La carga de denuncias en el portal todavia no esta implementada (fase 2)' },
    { status: 501 },
  );
}
