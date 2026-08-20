'use client';

import { useState } from 'react';
import type { TablaSimple } from '@/lib/portal/types';

/** Badge para la columna Estado. */
function Estado({ valor }: { valor: string }) {
  const vigente = /vigente/i.test(valor);
  return <span className={`chip ${vigente ? 'ok' : 'neutro'}`}>{valor}</span>;
}

const OPCIONES_VER = [5, 10, 25, 50, 100];

export default function TablaCertificados({
  tabla,
  titulo,
  subtitulo,
  seleccion,
  onSeleccion,
}: {
  tabla: TablaSimple;
  titulo?: string;
  subtitulo?: string;
  /** Indice global de la fila seleccionada, o null. */
  seleccion?: number | null;
  onSeleccion?: (indiceGlobal: number) => void;
}) {
  const [porPagina, setPorPagina] = useState(10);
  const [pagina, setPagina] = useState(0); // 0-based
  const seleccionable = typeof onSeleccion === 'function';

  const total = tabla.filas.length;
  const totalPaginas = Math.max(1, Math.ceil(total / porPagina));
  const paginaValida = Math.min(pagina, totalPaginas - 1);
  const desde = paginaValida * porPagina;
  const hasta = Math.min(desde + porPagina, total);
  const filasVisibles = tabla.filas.slice(desde, hasta);

  const idxEstado = tabla.headers.findIndex((h) => /estado/i.test(h));

  return (
    <div className="tarjeta">
      <h2>
        {titulo ?? 'Certificados / vehículos'} ({total})
      </h2>
      <p className="sub">{subtitulo ?? 'Traído del portal.'}</p>

      {/* Control "Ver: N" */}
      <div className="ver-control">
        <label htmlFor="verN" style={{ margin: 0 }}>
          Ver:
        </label>
        <select
          id="verN"
          value={porPagina}
          onChange={(e) => {
            setPorPagina(Number(e.target.value));
            setPagina(0);
          }}
        >
          {OPCIONES_VER.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </div>

      <div className="scroll-x">
        <table className="datos">
          <thead>
            <tr>
              {seleccionable && <th style={{ width: 40 }} aria-label="Seleccionar" />}
              {tabla.headers.map((h, i) => (
                <th key={i} style={{ whiteSpace: 'nowrap' }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filasVisibles.map((fila, i) => {
              const indiceGlobal = desde + i;
              const elegido = seleccion === indiceGlobal;
              return (
                <tr
                  key={indiceGlobal}
                  className={`${seleccionable ? 'clickable' : ''} ${elegido ? 'elegida' : ''}`}
                  onClick={seleccionable ? () => onSeleccion(indiceGlobal) : undefined}
                >
                  {seleccionable && (
                    <td>
                      <input
                        type="radio"
                        name="fila-seleccionada"
                        style={{ width: 'auto', accentColor: 'var(--azul-600)' }}
                        checked={elegido}
                        onChange={() => onSeleccion(indiceGlobal)}
                      />
                    </td>
                  )}
                  {fila.map((celda, j) => (
                    <td key={j}>
                      {j === idxEstado && celda ? <Estado valor={celda} /> : celda}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Paginación */}
      <div className="paginacion">
        <span>
          Registros del {total === 0 ? 0 : desde + 1} al {hasta} ({total} en total)
        </span>
        <span className="naveg">
          <button
            aria-label="Página anterior"
            disabled={paginaValida === 0}
            onClick={() => setPagina((p) => Math.max(0, p - 1))}
          >
            ‹
          </button>
          <span>
            {paginaValida + 1} de {totalPaginas}
          </span>
          <button
            aria-label="Página siguiente"
            disabled={paginaValida >= totalPaginas - 1}
            onClick={() => setPagina((p) => Math.min(totalPaginas - 1, p + 1))}
          >
            ›
          </button>
        </span>
      </div>
    </div>
  );
}
