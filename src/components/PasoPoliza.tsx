'use client';

import type { DatosPoliza } from '@/lib/portal/types';

function Fila({ etiqueta, valor }: { etiqueta: string; valor: string | null }) {
  return (
    <tr>
      <th>{etiqueta}</th>
      <td>{valor ?? <span style={{ color: '#98a2b8' }}>—</span>}</td>
    </tr>
  );
}

export default function PasoPoliza({
  datos,
  onVolver,
  onSeguir,
}: {
  datos: DatosPoliza;
  onVolver: () => void;
  onSeguir: () => void;
}) {
  const a = datos.asegurado;
  const sinMapear = Object.keys(datos.crudo).length;
  const vigencia = [datos.vigenciaDesde, datos.vigenciaHasta].filter(Boolean).join(' — ');
  const zona = [a.localidad, a.provincia].filter(Boolean).join(', ');

  return (
    <>
      <div className="tarjeta">
        <h2>Datos de la póliza</h2>
        <p className="sub">Traídos del portal para la referencia {datos.nroReferencia}.</p>
        <table className="datos">
          <tbody>
            <Fila etiqueta="Empresa" valor={datos.empresa ?? 'Sancor Cooperativa de Seguros Ltda.'} />
            <Fila etiqueta="Nro. de póliza" valor={datos.nroPoliza} />
            <Fila etiqueta="Ramo" valor={datos.ramo} />
            <Fila etiqueta="Vigencia" valor={vigencia || null} />
            <Fila etiqueta="Estado" valor={datos.estado} />
          </tbody>
        </table>
      </div>

      <div className="tarjeta">
        <h2>Asegurado</h2>
        <table className="datos">
          <tbody>
            <Fila etiqueta="Nombre" valor={a.nombre} />
            <Fila etiqueta="Documento" valor={a.documento} />
            <Fila etiqueta="CUIT" valor={a.cuit} />
            <Fila etiqueta="Domicilio" valor={a.domicilio} />
            <Fila etiqueta="Localidad" valor={zona || null} />
            <Fila etiqueta="Teléfono" valor={a.telefono} />
            <Fila etiqueta="Email" valor={a.email} />
          </tbody>
        </table>
      </div>

      {datos.items.length > 0 && (
        <div className="tarjeta">
          <h2>Bienes cubiertos</h2>
          <table className="datos">
            <thead>
              <tr>
                <th>Descripción</th>
                <th>Identificación</th>
                <th>Cobertura</th>
              </tr>
            </thead>
            <tbody>
              {datos.items.map((it, i) => (
                <tr key={i}>
                  <td>
                    {[it.marca, it.modelo, it.anio].filter(Boolean).join(' ') || it.descripcion || '—'}
                  </td>
                  <td>{it.patente ?? it.chasis ?? '—'}</td>
                  <td>{it.cobertura ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {sinMapear > 0 && (
        <details className="crudo">
          <summary>Ver los {sinMapear} campos crudos que devolvió el portal</summary>
          <pre>{JSON.stringify(datos.crudo, null, 2)}</pre>
        </details>
      )}

      <div className="acciones">
        <button className="secundario" onClick={onVolver}>
          Volver
        </button>
        <button className="primario" onClick={onSeguir}>
          Continuar
        </button>
      </div>
    </>
  );
}
