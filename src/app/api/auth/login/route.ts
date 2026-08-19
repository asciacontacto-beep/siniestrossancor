import { NextResponse } from 'next/server';
import { z } from 'zod';
import { credencialesValidas, crearSesion } from '@/lib/auth';

export const runtime = 'nodejs';

const Body = z.object({ usuario: z.string().min(1), password: z.string().min(1) });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos invalidos' }, { status: 400 });
  }
  const { usuario, password } = parsed.data;

  if (!credencialesValidas(usuario, password)) {
    return NextResponse.json({ error: 'Usuario o contraseña incorrectos' }, { status: 401 });
  }
  await crearSesion(usuario);
  return NextResponse.json({ ok: true, usuario });
}
