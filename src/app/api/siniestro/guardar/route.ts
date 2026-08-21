import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requerirSesion } from '@/lib/auth';
import { guardarDenuncia, registrarActividad } from '@/lib/repos';

export const runtime = 'nodejs';

const Body = z.object({
  patente: z.string().trim().min(1),
  referencia: z.string().optional(),
  certificado: z.string().optional(),
  poliza: z.unknown(),
  siniestro: z.record(z.string(), z.unknown()),
});

/** Guarda la denuncia armada como borrador en la base. NO la envía al portal. */
export async function POST(req: Request) {
  let sesion;
  try {
    sesion = await requerirSesion();
  } catch (r) {
    return r as Response;
  }

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos de la denuncia inválidos' }, { status: 400 });
  }
  const b = parsed.data;

  const id = guardarDenuncia({
    usuarioId: sesion.uid,
    patente: b.patente,
    referencia: b.referencia ?? null,
    certificado: b.certificado ?? null,
    poliza: b.poliza,
    // El shape de siniestro se valida en el front (Paso 3); acá lo guardamos tal cual.
    siniestro: b.siniestro as never,
    estado: 'borrador',
  });

  registrarActividad({
    usuarioId: sesion.uid,
    usuario: sesion.usuario,
    accion: 'guardar_denuncia',
    detalle: { id, patente: b.patente, referencia: b.referencia },
  });

  return NextResponse.json({ ok: true, id });
}
