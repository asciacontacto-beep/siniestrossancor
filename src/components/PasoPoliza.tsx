'use client';

import type { BusquedaPatente, TablaSimple } from '@/lib/portal/types';
import TablaCertificados from './TablaCertificados';

export default function PasoPoliza({
  busqueda,
  seleccion,
  onSeleccionar,
  onVolver,
  onSeguir,
}: {
  busqueda: BusquedaPatente;
  seleccion: number | null;
  onSeleccionar: (indice: number) => void;
  onVolver: () => void;
  onSeguir: () => void;
}) {
  const tabla: TablaSimple = { headers: busqueda.columnas, filas: busqueda.polizas };

  const filaElegida = seleccion != null ? busqueda.polizas[seleccion] : null;
  const resumenElegido = filaElegida
    ? busqueda.columnas
        .map((h, i) => ({ h, v: filaElegida[i] }))
        .filter((x) => /referencia|estado|producto|cobertura|unidad/i.test(x.h) && x.v)
        .map((x) => x.v)
        .join(' · ')
    : null;

  const subtitulo =
    busqueda.polizas.length === 1
      ? 'El portal encontró una póliza para este vehículo. Marcala para continuar.'
      : `El portal encontró ${busqueda.polizas.length} pólizas para este vehículo. Marcá la que corresponde al siniestro.`;

  return (
    <>
      <TablaCertificados
        tabla={tabla}
        titulo={`Pólizas del vehículo ${busqueda.patente}`}
        subtitulo={subtitulo}
        seleccion={seleccion}
        onSeleccion={onSeleccionar}
      />

      {resumenElegido && (
        <div className="aviso info">
          <strong>Póliza seleccionada:</strong> {resumenElegido}
        </div>
      )}

      <div className="acciones">
        <button className="secundario" onClick={onVolver}>
          Volver
        </button>
        <button
          className="primario"
          onClick={onSeguir}
          disabled={seleccion == null}
          title={seleccion == null ? 'Elegí una póliza' : undefined}
        >
          Continuar
        </button>
      </div>
    </>
  );
}
