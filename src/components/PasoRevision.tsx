'use client';

import type { BusquedaPatente } from '@/lib/portal/types';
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
  busqueda,
  poliza,
  siniestro,
  onVolver,
  onEmpezarDeNuevo,
}: {
  busqueda: BusquedaPatente;
  poliza: number;
  siniestro: DatosSiniestro;
  onVolver: () => void;
  onEmpezarDeNuevo: () => void;
}) {
  // La poliza elegida como "columna del portal -> valor".
  const fila = busqueda.polizas[poliza] ?? [];
  const detallePoliza = busqueda.columnas
    .map((h, i) => ({ h, v: fila[i] }))
    .filter((x) => x.v);

  const fechaHora = [siniestro.fecha, siniestro.hora].filter(Boolean).join(' ');
  const tipoSiniestro = [siniestro.tipo, siniestro.subtipo].filter(Boolean).join(' · ');
  const lugar = [siniestro.calle, siniestro.numero, siniestro.localidad, siniestro.pais]
    .filter(Boolean)
    .join(', ');
  const denunciante = siniestro.denuncianteDifiere
    ? [siniestro.rolDenunciante, siniestro.denunciante, siniestro.telDenunciante, siniestro.emailDenunciante]
        .filter(Boolean)
        .join(' · ')
    : 'El asegurado';

  function descargar() {
    const contenido = JSON.stringify(
      {
        patente: busqueda.patente,
        polizaSeleccionada: detallePoliza,
        siniestro,
      },
      null,
      2,
    );
    const blob = new Blob([contenido], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `denuncia-${busqueda.patente}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <div className="tarjeta">
        <h2>Revisión</h2>
        <p className="sub">Verificá los datos de la denuncia.</p>

        <table className="datos">
          <tbody>
            <Fila etiqueta="Patente" valor={busqueda.patente} />
            {detallePoliza.map(({ h, v }) => (
              <Fila key={h} etiqueta={h} valor={v} />
            ))}
            <Fila etiqueta="Fecha y hora del siniestro" valor={fechaHora} />
            <Fila etiqueta="Tipo de siniestro" valor={tipoSiniestro} />
            <Fila etiqueta="Lugar" valor={lugar} />
            <Fila etiqueta="Denunciante" valor={denunciante} />
            <Fila etiqueta="Descripción" valor={siniestro.descripcion} />
          </tbody>
        </table>
      </div>

      <div className="aviso info">
        Esta pantalla <strong>no carga nada en el portal de Sancor</strong>. Podés descargar la
        denuncia como archivo y cargarla vos a mano cuando quieras.
      </div>

      <div className="acciones">
        <button className="secundario" onClick={onVolver}>
          Volver
        </button>
        <button className="secundario" onClick={onEmpezarDeNuevo}>
          Empezar otra
        </button>
        <button className="primario" onClick={descargar}>
          Descargar denuncia
        </button>
      </div>
    </>
  );
}
