import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requerirSesion } from '@/lib/auth';
import { buscarPorReferencia } from '@/lib/portal/scrape';
import { PortalError } from '@/lib/portal/types';

export const runtime = 'nodejs';
// El scrape puede tardar: sin cache y sin limite corto de ejecucion.
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const Body = z.object({
  nroReferencia: z.string().trim().min(1).max(40).regex(/^[\w.\-\/]+$/, 'Referencia invalida'),
});

export async function POST(req: Request) {
  try {
    await requerirSesion();
  } catch (r) {
    return r as Response;
  }

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Nro. de referencia invalido' }, { status: 400 });
  }

  try {
    const datos = await buscarPorReferencia(parsed.data.nroReferencia);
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
