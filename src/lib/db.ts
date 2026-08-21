import path from 'node:path';
import fs from 'node:fs';
import Database from 'better-sqlite3';

/**
 * Base de datos SQLite (better-sqlite3). Una sola conexión, guardada en globalThis
 * para que el hot-reload de Next en dev no abra muchas.
 *
 * Archivo: data/siniestros.db (ignorado por git).
 */
const RUTA_DB = process.env.SQLITE_PATH ?? path.join(process.cwd(), 'data', 'siniestros.db');

type G = { __db?: Database.Database };
const g = globalThis as unknown as G;

export function db(): Database.Database {
  if (g.__db) return g.__db;

  fs.mkdirSync(path.dirname(RUTA_DB), { recursive: true });
  const base = new Database(RUTA_DB);
  base.pragma('journal_mode = WAL'); // mejor concurrencia lectura/escritura
  base.pragma('foreign_keys = ON');
  migrar(base);

  g.__db = base;
  return base;
}

/** Crea las tablas si no existen. Idempotente. */
function migrar(base: Database.Database): void {
  base.exec(`
    -- Usuarios del sistema (reemplaza el login hardcodeado APP_USERS).
    CREATE TABLE IF NOT EXISTS usuarios (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario       TEXT    NOT NULL UNIQUE,
      password_hash TEXT    NOT NULL,          -- scrypt: salt:hash (hex)
      nombre        TEXT,
      rol           TEXT    NOT NULL DEFAULT 'productor',  -- 'admin' | 'productor'
      activo        INTEGER NOT NULL DEFAULT 1,
      creado_en     TEXT    NOT NULL
    );

    -- Denuncias armadas en el formulario.
    CREATE TABLE IF NOT EXISTS denuncias (
      id             INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id     INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
      patente        TEXT    NOT NULL,
      referencia     TEXT,                     -- Nro. de referencia de la póliza elegida
      certificado    TEXT,
      poliza_json    TEXT    NOT NULL,         -- fila + columnas de la póliza (JSON)
      siniestro_json TEXT    NOT NULL,         -- DatosSiniestro (JSON)
      estado         TEXT    NOT NULL DEFAULT 'borrador', -- 'borrador' | 'simulada' | 'enviada' | 'error'
      nro_siniestro  TEXT,                     -- lo devuelve el portal en fase 2
      creado_en      TEXT    NOT NULL,
      actualizado_en TEXT    NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_denuncias_patente ON denuncias(patente);
    CREATE INDEX IF NOT EXISTS idx_denuncias_usuario ON denuncias(usuario_id);
    CREATE INDEX IF NOT EXISTS idx_denuncias_estado  ON denuncias(estado);

    -- Registro de actividad (auditoría).
    CREATE TABLE IF NOT EXISTS actividad (
      id         INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id INTEGER REFERENCES usuarios(id) ON DELETE SET NULL,
      usuario    TEXT,                         -- copia del nombre de usuario (por si se borra)
      accion     TEXT    NOT NULL,             -- 'login' | 'buscar_patente' | 'crear_denuncia' | 'simular' | ...
      detalle    TEXT,                         -- contexto (JSON)
      creado_en  TEXT    NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_actividad_creado ON actividad(creado_en);

    -- Caché de búsquedas por patente (para no re-consultar el portal).
    CREATE TABLE IF NOT EXISTS cache_busquedas (
      patente        TEXT PRIMARY KEY,
      resultado_json TEXT NOT NULL,            -- BusquedaPatente (JSON)
      creado_en      TEXT NOT NULL,
      expira_en      TEXT NOT NULL
    );
  `);
}

export function ahoraISO(): string {
  return new Date().toISOString();
}
