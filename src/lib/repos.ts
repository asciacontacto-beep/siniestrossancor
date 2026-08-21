import { db, ahoraISO } from './db';
import { hashPassword, verifyPassword } from './hash';
import type { BusquedaPatente } from './portal/types';
import type { DatosSiniestro } from './siniestro';

// ---------------------------------------------------------------------------
// USUARIOS
// ---------------------------------------------------------------------------

export type Usuario = {
  id: number;
  usuario: string;
  nombre: string | null;
  rol: string;
  activo: number;
};

type FilaUsuario = Usuario & { password_hash: string };

/**
 * Siembra usuarios desde APP_USERS ("user:pass,user2:pass2") si la tabla está
 * vacía. Así el login sigue andando sin cargar usuarios a mano la primera vez.
 */
export function sembrarUsuariosSiVacio(): void {
  const base = db();
  const { n } = base.prepare('SELECT COUNT(*) AS n FROM usuarios').get() as { n: number };
  if (n > 0) return;

  const raw = process.env.APP_USERS ?? '';
  const insert = base.prepare(
    'INSERT INTO usuarios (usuario, password_hash, rol, activo, creado_en) VALUES (?, ?, ?, 1, ?)',
  );
  const ahora = ahoraISO();
  for (const par of raw.split(',')) {
    const i = par.indexOf(':');
    if (i <= 0) continue;
    const usuario = par.slice(0, i).trim();
    const pass = par.slice(i + 1).trim();
    if (!usuario || !pass) continue;
    insert.run(usuario, hashPassword(pass), 'admin', ahora);
  }
}

/** Valida credenciales contra la tabla usuarios. Devuelve el usuario o null. */
export function autenticar(usuario: string, password: string): Usuario | null {
  sembrarUsuariosSiVacio();
  const fila = db()
    .prepare('SELECT * FROM usuarios WHERE usuario = ? AND activo = 1')
    .get(usuario) as FilaUsuario | undefined;
  if (!fila) return null;
  if (!verifyPassword(password, fila.password_hash)) return null;
  return { id: fila.id, usuario: fila.usuario, nombre: fila.nombre, rol: fila.rol, activo: fila.activo };
}

export function buscarUsuario(usuario: string): Usuario | null {
  const fila = db()
    .prepare('SELECT id, usuario, nombre, rol, activo FROM usuarios WHERE usuario = ?')
    .get(usuario) as Usuario | undefined;
  return fila ?? null;
}

export function crearUsuario(usuario: string, password: string, opts?: { nombre?: string; rol?: string }): number {
  const r = db()
    .prepare('INSERT INTO usuarios (usuario, password_hash, nombre, rol, activo, creado_en) VALUES (?, ?, ?, ?, 1, ?)')
    .run(usuario, hashPassword(password), opts?.nombre ?? null, opts?.rol ?? 'productor', ahoraISO());
  return Number(r.lastInsertRowid);
}

// ---------------------------------------------------------------------------
// DENUNCIAS
// ---------------------------------------------------------------------------

export type EstadoDenuncia = 'borrador' | 'simulada' | 'enviada' | 'error';

export type Denuncia = {
  id: number;
  usuario_id: number | null;
  patente: string;
  referencia: string | null;
  certificado: string | null;
  poliza: unknown;
  siniestro: DatosSiniestro;
  estado: EstadoDenuncia;
  nro_siniestro: string | null;
  creado_en: string;
  actualizado_en: string;
};

export type NuevaDenuncia = {
  usuarioId: number | null;
  patente: string;
  referencia?: string | null;
  certificado?: string | null;
  poliza: unknown;
  siniestro: DatosSiniestro;
  estado?: EstadoDenuncia;
};

export function guardarDenuncia(d: NuevaDenuncia): number {
  const ahora = ahoraISO();
  const r = db()
    .prepare(
      `INSERT INTO denuncias
        (usuario_id, patente, referencia, certificado, poliza_json, siniestro_json, estado, creado_en, actualizado_en)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      d.usuarioId,
      d.patente.toUpperCase(),
      d.referencia ?? null,
      d.certificado ?? null,
      JSON.stringify(d.poliza),
      JSON.stringify(d.siniestro),
      d.estado ?? 'borrador',
      ahora,
      ahora,
    );
  return Number(r.lastInsertRowid);
}

export function actualizarEstadoDenuncia(id: number, estado: EstadoDenuncia, nroSiniestro?: string): void {
  db()
    .prepare('UPDATE denuncias SET estado = ?, nro_siniestro = COALESCE(?, nro_siniestro), actualizado_en = ? WHERE id = ?')
    .run(estado, nroSiniestro ?? null, ahoraISO(), id);
}

type FilaDenuncia = Omit<Denuncia, 'poliza' | 'siniestro'> & {
  poliza_json: string;
  siniestro_json: string;
};

function mapDenuncia(f: FilaDenuncia): Denuncia {
  return {
    ...f,
    poliza: JSON.parse(f.poliza_json),
    siniestro: JSON.parse(f.siniestro_json) as DatosSiniestro,
  };
}

export function obtenerDenuncia(id: number): Denuncia | null {
  const f = db().prepare('SELECT * FROM denuncias WHERE id = ?').get(id) as FilaDenuncia | undefined;
  return f ? mapDenuncia(f) : null;
}

export function listarDenuncias(limite = 50): Denuncia[] {
  const filas = db()
    .prepare('SELECT * FROM denuncias ORDER BY creado_en DESC LIMIT ?')
    .all(limite) as FilaDenuncia[];
  return filas.map(mapDenuncia);
}

// ---------------------------------------------------------------------------
// ACTIVIDAD (log)
// ---------------------------------------------------------------------------

export function registrarActividad(params: {
  usuarioId?: number | null;
  usuario?: string | null;
  accion: string;
  detalle?: unknown;
}): void {
  db()
    .prepare('INSERT INTO actividad (usuario_id, usuario, accion, detalle, creado_en) VALUES (?, ?, ?, ?, ?)')
    .run(
      params.usuarioId ?? null,
      params.usuario ?? null,
      params.accion,
      params.detalle != null ? JSON.stringify(params.detalle) : null,
      ahoraISO(),
    );
}

// ---------------------------------------------------------------------------
// CACHÉ DE BÚSQUEDAS POR PATENTE
// ---------------------------------------------------------------------------

const CACHE_TTL_MS = Number(process.env.CACHE_PATENTE_TTL_MS ?? 5 * 60 * 1000); // 5 min

export function leerCachePatente(patente: string): BusquedaPatente | null {
  const f = db()
    .prepare('SELECT resultado_json, expira_en FROM cache_busquedas WHERE patente = ?')
    .get(patente.toUpperCase()) as { resultado_json: string; expira_en: string } | undefined;
  if (!f) return null;
  if (new Date(f.expira_en).getTime() < Date.now()) return null; // vencida
  return JSON.parse(f.resultado_json) as BusquedaPatente;
}

export function guardarCachePatente(patente: string, resultado: BusquedaPatente): void {
  const ahora = Date.now();
  db()
    .prepare(
      `INSERT INTO cache_busquedas (patente, resultado_json, creado_en, expira_en)
       VALUES (?, ?, ?, ?)
       ON CONFLICT(patente) DO UPDATE SET
         resultado_json = excluded.resultado_json,
         creado_en = excluded.creado_en,
         expira_en = excluded.expira_en`,
    )
    .run(
      patente.toUpperCase(),
      JSON.stringify(resultado),
      new Date(ahora).toISOString(),
      new Date(ahora + CACHE_TTL_MS).toISOString(),
    );
}
