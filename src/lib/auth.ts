import { cookies } from 'next/headers';
import { SignJWT, jwtVerify } from 'jose';

const COOKIE = 'siniestros_session';
const DURACION = 60 * 60 * 8; // 8 horas

function secreto(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) {
    throw new Error('SESSION_SECRET falta o tiene menos de 32 caracteres (ver .env.example)');
  }
  return new TextEncoder().encode(s);
}

/** Crea la cookie de sesion firmada. Guarda el nombre de usuario y su id. */
export async function crearSesion(usuario: string, uid: number): Promise<void> {
  const token = await new SignJWT({ sub: usuario, uid })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${DURACION}s`)
    .sign(secreto());

  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: DURACION,
  });
}

export async function cerrarSesion(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

export type Sesion = { usuario: string; uid: number | null };

/** Devuelve {usuario, uid} de la sesion, o null. */
export async function sesionDetalle(): Promise<Sesion | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secreto());
    if (typeof payload.sub !== 'string') return null;
    return { usuario: payload.sub, uid: typeof payload.uid === 'number' ? payload.uid : null };
  } catch {
    return null;
  }
}

/** Devuelve el nombre de usuario logueado o null. */
export async function sesionActual(): Promise<string | null> {
  return (await sesionDetalle())?.usuario ?? null;
}

/** Guard para API routes. Lanza si no hay sesion. Devuelve {usuario, uid}. */
export async function requerirSesion(): Promise<Sesion> {
  const s = await sesionDetalle();
  if (!s) throw new Response('No autenticado', { status: 401 });
  return s;
}
