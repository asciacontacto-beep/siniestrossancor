'use client';

import { useState } from 'react';
import type { DatosPoliza } from '@/lib/portal/types';
import PasoBuscar from './PasoBuscar';
import PasoPoliza from './PasoPoliza';
import PasoSiniestro, { type DatosSiniestro } from './PasoSiniestro';
import PasoRevision from './PasoRevision';

const PASOS = ['Buscar póliza', 'Datos de la póliza', 'Datos del siniestro', 'Revisión'];

export default function Wizard() {
  const [paso, setPaso] = useState(0);
  const [poliza, setPoliza] = useState<DatosPoliza | null>(null);
  const [siniestro, setSiniestro] = useState<DatosSiniestro | null>(null);

  return (
    <>
      <div className="pasos">
        {PASOS.map((p, i) => (
          <span key={p} className={`paso ${i === paso ? 'activo' : i < paso ? 'hecho' : ''}`}>
            {i + 1}. {p}
          </span>
        ))}
      </div>

      {paso === 0 && (
        <PasoBuscar
          onEncontrada={(d) => {
            setPoliza(d);
            setPaso(1);
          }}
        />
      )}

      {paso === 1 && poliza && (
        <PasoPoliza
          datos={poliza}
          onVolver={() => setPaso(0)}
          onSeguir={() => setPaso(2)}
        />
      )}

      {paso === 2 && (
        <PasoSiniestro
          inicial={siniestro}
          onVolver={() => setPaso(1)}
          onSeguir={(d) => {
            setSiniestro(d);
            setPaso(3);
          }}
        />
      )}

      {paso === 3 && poliza && siniestro && (
        <PasoRevision
          poliza={poliza}
          siniestro={siniestro}
          onVolver={() => setPaso(2)}
        />
      )}
    </>
  );
}
