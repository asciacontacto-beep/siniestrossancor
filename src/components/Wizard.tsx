'use client';

import { useEffect, useState } from 'react';
import type { BusquedaPatente } from '@/lib/portal/types';
import { cargarBorrador, guardarBorrador, limpiarBorrador } from '@/lib/borrador';
import PasoBuscar from './PasoBuscar';
import PasoPoliza from './PasoPoliza';
import PasoSiniestro, { type DatosSiniestro } from './PasoSiniestro';
import PasoRevision from './PasoRevision';

const PASOS = ['Buscar vehículo', 'Elegir póliza', 'Datos del siniestro', 'Revisión'];

type Borrador = {
  paso: number;
  busqueda: BusquedaPatente | null;
  polizaSel: number | null;
  siniestro: DatosSiniestro | null;
};

export default function Wizard() {
  const [paso, setPaso] = useState(0);
  const [busqueda, setBusqueda] = useState<BusquedaPatente | null>(null);
  const [polizaSel, setPolizaSel] = useState<number | null>(null);
  const [siniestro, setSiniestro] = useState<DatosSiniestro | null>(null);
  const [hidratado, setHidratado] = useState(false);

  // Al montar: restaurar el borrador guardado (si hay). Se hace en efecto para no
  // romper la hidratación de React (el server no ve sessionStorage).
  useEffect(() => {
    const b = cargarBorrador<Borrador>();
    if (b) {
      setPaso(b.paso ?? 0);
      setBusqueda(b.busqueda ?? null);
      setPolizaSel(b.polizaSel ?? null);
      setSiniestro(b.siniestro ?? null);
    }
    setHidratado(true);
  }, []);

  // Guardar en cada cambio (una vez hidratado, para no pisar con los valores iniciales).
  useEffect(() => {
    if (!hidratado) return;
    guardarBorrador({ paso, busqueda, polizaSel, siniestro });
  }, [hidratado, paso, busqueda, polizaSel, siniestro]);

  function empezarDeNuevo() {
    limpiarBorrador();
    setBusqueda(null);
    setPolizaSel(null);
    setSiniestro(null);
    setPaso(0);
  }

  // Evita el "flash" del paso 1 antes de restaurar: no pintamos hasta hidratar.
  if (!hidratado) return null;

  return (
    <>
      <div className="pasos">
        {PASOS.map((p, i) => (
          <span key={p} className={`paso ${i === paso ? 'activo' : i < paso ? 'hecho' : ''}`}>
            {i + 1}. {p}
          </span>
        ))}
      </div>
      <div className="paso-actual-mobile">
        Paso {paso + 1} de {PASOS.length}: {PASOS[paso]}
      </div>

      {paso === 0 && (
        <PasoBuscar
          onEncontrada={(d) => {
            setBusqueda(d);
            setPolizaSel(d.polizas.length === 1 ? 0 : null);
            setPaso(1);
          }}
        />
      )}

      {paso === 1 && busqueda && (
        <PasoPoliza
          busqueda={busqueda}
          seleccion={polizaSel}
          onSeleccionar={setPolizaSel}
          onVolver={() => setPaso(0)}
          onSeguir={() => setPaso(2)}
        />
      )}

      {paso === 2 && busqueda && polizaSel != null && (
        <PasoSiniestro
          busqueda={busqueda}
          poliza={polizaSel}
          inicial={siniestro}
          onVolver={() => setPaso(1)}
          onSeguir={(d) => {
            setSiniestro(d);
            setPaso(3);
          }}
        />
      )}

      {paso === 3 && busqueda && siniestro && polizaSel != null && (
        <PasoRevision
          busqueda={busqueda}
          poliza={polizaSel}
          siniestro={siniestro}
          onVolver={() => setPaso(2)}
          onEmpezarDeNuevo={empezarDeNuevo}
        />
      )}
    </>
  );
}
