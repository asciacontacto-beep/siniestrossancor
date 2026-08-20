import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requerirSesion } from '@/lib/auth';
import { buscarPorPatente } from '@/lib/portal/scrape';
import { PortalError } from '@/lib/portal/types';

export const runtime = 'nodejs';
// El scrape puede tardar: sin cache y sin limite corto de ejecucion.
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const Body = z.object({
  // Patente: letras y numeros (formatos ABC123 y AB123CD). Sin espacios.
  patente: z.string().trim().min(5).max(10).regex(/^[A-Za-z0-9]+$/, 'Patente invalida'),
});

export async function POST(req: Request) {
  try {
    await requerirSesion();
  } catch (r) {
    return r as Response;
  }

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Patente invalida' }, { status: 400 });
  }

  try {
    const datos = await buscarPorPatente(parsed.data.patente);
    return NextResponse.json({ ok: true, datos });
  } catch (e) {
    if (e instanceof PortalError) {
      const status = { 'no-encontrado': 404, sesion: 502, timeout: 504, error: 500 }[e.motivo];
      return NextResponse.json({ error: e.message, motivo: e.motivo }, { status });
    }
    const msg = e instanceof Error ? e.message : 'Error desconocido';
    console.error('[buscar]', e);
    return NextResponse.json({ error: `Fallo la consulta al portal: ${msg}` }, { status: 500 });
  }
}
