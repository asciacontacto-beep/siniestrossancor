import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requerirSesion } from '@/lib/auth';
import { simularDenuncia } from '@/lib/portal/denunciar';
import { PortalError } from '@/lib/portal/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 180;

/**
 * FASE 2 — carga de la denuncia en el portal, en MODO SIMULACIÓN.
 *
 * Hoy este endpoint SOLO simula: llena los campos del portal y frena antes de
 * cualquier botón de confirmar/enviar, devolviendo una captura para verificar.
 * NO registra ninguna denuncia. Ver `src/lib/portal/denunciar.ts` (3 capas de
 * seguridad + interruptor PERMITIR_ENVIO_REAL).
 */

const Body = z.object({
  patente: z.string().trim().min(5).max(10).regex(/^[A-Za-z0-9]+$/),
  referencia: z.string().trim().min(1).max(40),
  siniestro: z.object({
    fecha: z.string(),
    hora: z.string(),
    tipo: z.string(),
    subtipo: z.string(),
    pais: z.string(),
    localidad: z.string(),
    calle: z.string(),
    numero: z.string(),
    denuncianteDifiere: z.boolean(),
    rolDenunciante: z.string(),
    denunciante: z.string(),
    telDenunciante: z.string(),
    emailDenunciante: z.string(),
    descripcion: z.string(),
  }),
});

export async function POST(req: Request) {
  try {
    await requerirSesion();
  } catch (r) {
    return r as Response;
  }

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos de la denuncia inválidos' }, { status: 400 });
  }

  try {
    const r = await simularDenuncia(parsed.data);
    return NextResponse.json(r, { status: r.ok ? 200 : 502 });
  } catch (e) {
    if (e instanceof PortalError) {
      return NextResponse.json({ ok: false, motivo: e.motivo, mensaje: e.message }, { status: 500 });
    }
    console.error('[denunciar/simular]', e);
    const msg = e instanceof Error ? e.message : 'Error desconocido';
    return NextResponse.json({ ok: false, mensaje: `Fallo la simulación: ${msg}` }, { status: 500 });
  }
}
