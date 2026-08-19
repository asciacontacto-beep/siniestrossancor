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

/**
 * Usuarios hardcodeados de fase 1: se leen de APP_USERS ("user:pass,user2:pass2").
 * Fase 2: reemplazar por tabla de usuarios + hash.
 */
function usuarios(): Map<string, string> {
  const raw = process.env.APP_USERS ?? '';
  const m = new Map<string, string>();
  for (const par of raw.split(',')) {
    const i = par.indexOf(':');
    if (i > 0) m.set(par.slice(0, i).trim(), par.slice(i + 1).trim());
  }
  return m;
}

/** Comparacion en tiempo constante para no filtrar la clave por timing. */
function igual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let dif = 0;
  for (let i = 0; i < a.length; i++) dif |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return dif === 0;
}

export function credencialesValidas(usuario: string, pass: string): boolean {
  const esperado = usuarios().get(usuario);
  // Comparamos igual aunque el usuario no exista, para no revelar cuales existen.
  return igual(esperado ?? '\u0000'.repeat(pass.length || 1), pass) && esperado !== undefined;
}

export async function crearSesion(usuario: string): Promise<void> {
  const token = await new SignJWT({ sub: usuario })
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

/** Devuelve el usuario logueado o null. */
export async function sesionActual(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secreto());
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}

/** Guard para API routes. Lanza si no hay sesion. */
export async function requerirSesion(): Promise<string> {
  const u = await sesionActual();
  if (!u) throw new Response('No autenticado', { status: 401 });
  return u;
}
