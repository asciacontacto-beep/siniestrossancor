'use client';

import { useState } from 'react';
import type { BusquedaPatente } from '@/lib/portal/types';

export default function PasoBuscar({
  onEncontrada,
}: {
  onEncontrada: (d: BusquedaPatente) => void;
}) {
  const [patente, setPatente] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const pat = patente.trim().toUpperCase();
  // Patentes AR: ABC123 (6) o AB123CD (7). Aceptamos 6 a 8 alfanuméricos.
  const formatoValido = /^[A-Z0-9]{6,8}$/.test(pat);

  /** Traduce el error del portal a un mensaje claro para el usuario. */
  function mensajeAmable(motivo: string | undefined, textoCrudo: string): string {
    switch (motivo) {
      case 'no-encontrado':
        return `No encontramos la patente ${pat} en el portal. Revisá que esté bien escrita e intentá de nuevo.`;
      case 'sesion':
        return 'Se cortó la conexión con el portal de Sancor. Esperá unos segundos y volvé a buscar.';
      case 'timeout':
        return 'El portal tardó demasiado en responder. Volvé a intentar en un momento.';
      default:
        return textoCrudo || 'Hubo un problema al consultar el portal. Volvé a intentar.';
    }
  }

  async function buscar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!formatoValido) {
      setError('Revisá la patente: debe tener 6 a 8 caracteres (letras y números). Ej: ABC123 o AB123CD.');
      return;
    }
    setCargando(true);
    try {
      const r = await fetch('/api/siniestro/buscar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ patente: pat }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(mensajeAmable(j.motivo, j.error));
      onEncontrada(j.datos as BusquedaPatente);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No pudimos consultar el portal. Volvé a intentar.');
    } finally {
      setCargando(false);
    }
  }

  return (
    <form className="tarjeta" onSubmit={buscar}>
      <h2>Buscá el vehículo para cargar el siniestro</h2>
      <p className="sub">Los datos se traen del portal de intermediarios de Sancor.</p>

      {error && <div className="aviso error">{error}</div>}

      <div className="grilla">
        <div className="campo">
          <label htmlFor="empresa">Empresa</label>
          <input id="empresa" value="Sancor Cooperativa de Seguros Ltda." disabled />
        </div>
        <div className="campo">
          <label htmlFor="tipo">Búsqueda por</label>
          <input id="tipo" value="Patente" disabled />
        </div>
      </div>

      <div className="campo">
        <label htmlFor="patente">Patente</label>
        <input
          id="patente"
          value={patente}
          onChange={(e) => setPatente(e.target.value.toUpperCase())}
          placeholder="Ej: ABC123 o AB123CD"
          autoCapitalize="characters"
          required
        />
      </div>

      <button className="primario" disabled={cargando || !patente.trim()}>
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
