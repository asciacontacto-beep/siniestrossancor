import { NextResponse } from 'next/server';
import { z } from 'zod';
import { requerirSesion } from '@/lib/auth';
import { buscarPorPatente } from '@/lib/portal/scrape';
import { PortalError } from '@/lib/portal/types';
import { guardarCachePatente, leerCachePatente, registrarActividad } from '@/lib/repos';

export const runtime = 'nodejs';
// El scrape puede tardar: sin cache y sin limite corto de ejecucion.
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const Body = z.object({
  // Patente: letras y numeros (formatos ABC123 y AB123CD). Sin espacios.
  patente: z.string().trim().min(5).max(10).regex(/^[A-Za-z0-9]+$/, 'Patente invalida'),
});

export async function POST(req: Request) {
  let sesion;
  try {
    sesion = await requerirSesion();
  } catch (r) {
    return r as Response;
  }

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Patente invalida' }, { status: 400 });
  }
  const patente = parsed.data.patente.trim().toUpperCase();

  try {
    // Caché: si buscamos la misma patente hace poco, no re-consultamos el portal.
    const cacheada = leerCachePatente(patente);
    if (cacheada) {
      registrarActividad({ usuarioId: sesion.uid, usuario: sesion.usuario, accion: 'buscar_patente', detalle: { patente, cache: true } });
      return NextResponse.json({ ok: true, datos: cacheada, cache: true });
    }

    const datos = await buscarPorPatente(patente);
    guardarCachePatente(patente, datos);
    registrarActividad({ usuarioId: sesion.uid, usuario: sesion.usuario, accion: 'buscar_patente', detalle: { patente, polizas: datos.polizas.length } });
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
