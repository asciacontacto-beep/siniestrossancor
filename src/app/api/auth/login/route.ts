import { NextResponse } from 'next/server';
import { z } from 'zod';
import { crearSesion } from '@/lib/auth';
import { autenticar, registrarActividad } from '@/lib/repos';

export const runtime = 'nodejs';

const Body = z.object({ usuario: z.string().min(1), password: z.string().min(1) });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'Datos invalidos' }, { status: 400 });
  }
  const { usuario, password } = parsed.data;

  const u = autenticar(usuario, password);
  if (!u) {
    registrarActividad({ usuario, accion: 'login_fallido' });
    return NextResponse.json({ error: 'Usuario o contraseña incorrectos' }, { status: 401 });
  }

  await crearSesion(u.usuario, u.id);
  registrarActividad({ usuarioId: u.id, usuario: u.usuario, accion: 'login' });
  return NextResponse.json({ ok: true, usuario: u.usuario });
}
