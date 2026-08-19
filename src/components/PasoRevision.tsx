'use client';

import { useState } from 'react';
import type { DatosPoliza } from '@/lib/portal/types';
import type { DatosSiniestro } from './PasoSiniestro';

function Fila({ etiqueta, valor }: { etiqueta: string; valor: string | null }) {
  return (
    <tr>
      <th>{etiqueta}</th>
      <td>{valor || '—'}</td>
    </tr>
  );
}

export default function PasoRevision({
  poliza,
  siniestro,
  onVolver,
}: {
  poliza: DatosPoliza;
  siniestro: DatosSiniestro;
  onVolver: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const marcas = [
    siniestro.hayTerceros ? 'terceros' : null,
    siniestro.hayLesionados ? 'lesionados' : null,
    siniestro.intervinoPolicia ? 'intervino policía' : null,
  ].filter(Boolean) as string[];

  async function enviar() {
    // Confirmación explícita: esto carga la denuncia en el portal de Sancor y no
    // se puede deshacer desde acá.
    const seguro = window.confirm(
      'Se va a cargar la denuncia en el portal de Sancor. Esta acción no se puede deshacer. ¿Confirmás?',
    );
    if (!seguro) return;

    setError(null);
    setEnviando(true);
    try {
      const r = await fetch('/api/siniestro/denunciar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nroReferencia: poliza.nroReferencia, siniestro }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? 'No se pudo enviar la denuncia');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado');
    } finally {
      setEnviando(false);
    }
  }

  function descargar() {
    const contenido = JSON.stringify({ poliza, siniestro }, null, 2);
    const blob = new Blob([contenido], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `denuncia-${poliza.nroReferencia}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <div className="tarjeta">
        <h2>Revisión</h2>
        <p className="sub">Verificá los datos antes de cerrar la denuncia.</p>

        {error && <div className="aviso error">{error}</div>}

        <table className="datos">
          <tbody>
            <Fila etiqueta="Referencia" valor={poliza.nroReferencia} />
            <Fila etiqueta="Póliza" valor={poliza.nroPoliza} />
            <Fila etiqueta="Asegurado" valor={poliza.asegurado.nombre} />
            <Fila etiqueta="Tipo de siniestro" valor={siniestro.tipo} />
            <Fila
              etiqueta="Fecha y hora"
              valor={[siniestro.fecha, siniestro.hora].filter(Boolean).join(' ')}
            />
            <Fila
              etiqueta="Lugar"
              valor={[siniestro.lugar, siniestro.localidad, siniestro.provincia]
                .filter(Boolean)
                .join(', ')}
            />
            <Fila etiqueta="Descripción" valor={siniestro.descripcion} />
            <Fila etiqueta="Denunciante" valor={siniestro.denunciante} />
            <Fila etiqueta="Contacto" valor={siniestro.telefonoContacto} />
            <Fila etiqueta="Observaciones" valor={marcas.join(', ')} />
          </tbody>
        </table>
      </div>

      <div className="aviso info">
        La carga automática en el portal está en desarrollo (fase 2). Por ahora podés descargar la
        denuncia y cargarla a mano en el portal.
      </div>

      <div className="acciones">
        <button className="secundario" onClick={onVolver}>
          Volver
        </button>
        <button className="secundario" onClick={descargar}>
          Descargar denuncia
        </button>
        <button className="primario" onClick={enviar} disabled={enviando}>
          {enviando ? 'Enviando al portal…' : 'Enviar al portal'}
        </button>
      </div>
    </>
  );
}
