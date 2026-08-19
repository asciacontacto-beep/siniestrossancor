'use client';

import { useState } from 'react';
import type { DatosPoliza } from '@/lib/portal/types';

export default function PasoBuscar({ onEncontrada }: { onEncontrada: (d: DatosPoliza) => void }) {
  const [ref, setRef] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function buscar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      const r = await fetch('/api/siniestro/buscar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nroReferencia: ref.trim() }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? 'No se pudo consultar el portal');
      onEncontrada(j.datos as DatosPoliza);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado');
    } finally {
      setCargando(false);
    }
  }

  return (
    <form className="tarjeta" onSubmit={buscar}>
      <h2>Buscá la póliza para cargar el siniestro</h2>
      <p className="sub">Los datos se traen del portal de intermediarios de Sancor.</p>

      {error && <div className="aviso error">{error}</div>}

      <div className="grilla">
        <div className="campo">
          <label htmlFor="empresa">Empresa</label>
          <input id="empresa" value="Sancor Cooperativa de Seguros Ltda." disabled />
        </div>
        <div className="campo">
          <label htmlFor="tipo">Búsqueda por</label>
          <input id="tipo" value="Nro. de referencia" disabled />
        </div>
      </div>

      <div className="campo">
        <label htmlFor="ref">Número</label>
        <input
          id="ref"
          value={ref}
          onChange={(e) => setRef(e.target.value)}
          placeholder="Nro. de referencia"
          required
        />
      </div>

      <button className="primario" disabled={cargando || !ref.trim()}>
        {cargando ? 'Consultando el portal…' : 'Buscar'}
      </button>
      {cargando && (
        <div className="aviso info" style={{ marginTop: 16 }}>
          Consultando el portal de Sancor. Puede tardar unos segundos.
        </div>
      )}
    </form>
  );
}
