'use client';

import { useState } from 'react';

export type DatosSiniestro = {
  tipo: string;
  fecha: string;
  hora: string;
  lugar: string;
  localidad: string;
  provincia: string;
  descripcion: string;
  hayTerceros: boolean;
  hayLesionados: boolean;
  intervinoPolicia: boolean;
  denunciante: string;
  telefonoContacto: string;
};

const VACIO: DatosSiniestro = {
  tipo: '',
  fecha: '',
  hora: '',
  lugar: '',
  localidad: '',
  provincia: '',
  descripcion: '',
  hayTerceros: false,
  hayLesionados: false,
  intervinoPolicia: false,
  denunciante: '',
  telefonoContacto: '',
};

const TIPOS = [
  'Choque',
  'Robo total',
  'Robo parcial',
  'Incendio',
  'Granizo',
  'Daño por tercero',
  'Cristales',
  'Responsabilidad civil',
  'Otro',
];

const CHECKS = [
  ['hayTerceros', 'Hubo terceros involucrados'],
  ['hayLesionados', 'Hubo lesionados'],
  ['intervinoPolicia', 'Intervino la policía'],
] as const;

export default function PasoSiniestro({
  inicial,
  onVolver,
  onSeguir,
}: {
  inicial: DatosSiniestro | null;
  onVolver: () => void;
  onSeguir: (d: DatosSiniestro) => void;
}) {
  const [d, setD] = useState<DatosSiniestro>(inicial ?? VACIO);

  function set<K extends keyof DatosSiniestro>(k: K, v: DatosSiniestro[K]) {
    setD((prev) => ({ ...prev, [k]: v }));
  }

  return (
    <form
      className="tarjeta"
      onSubmit={(e) => {
        e.preventDefault();
        onSeguir(d);
      }}
    >
      <h2>Datos del siniestro</h2>
      <p className="sub">Completá lo ocurrido. Los campos con * son obligatorios.</p>

      <div className="grilla">
        <div className="campo">
          <label htmlFor="tipo">Tipo de siniestro *</label>
          <select id="tipo" value={d.tipo} onChange={(e) => set('tipo', e.target.value)} required>
            <option value="">Seleccioná…</option>
            {TIPOS.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="fecha">Fecha *</label>
          <input
            id="fecha"
            type="date"
            value={d.fecha}
            onChange={(e) => set('fecha', e.target.value)}
            required
          />
        </div>
        <div className="campo">
          <label htmlFor="hora">Hora</label>
          <input id="hora" type="time" value={d.hora} onChange={(e) => set('hora', e.target.value)} />
        </div>
      </div>

      <div className="campo">
        <label htmlFor="lugar">Lugar del hecho *</label>
        <input
          id="lugar"
          value={d.lugar}
          onChange={(e) => set('lugar', e.target.value)}
          placeholder="Calle y altura, ruta y km…"
          required
        />
      </div>

      <div className="grilla">
        <div className="campo">
          <label htmlFor="localidad">Localidad</label>
          <input
            id="localidad"
            value={d.localidad}
            onChange={(e) => set('localidad', e.target.value)}
          />
        </div>
        <div className="campo">
          <label htmlFor="provincia">Provincia</label>
          <input
            id="provincia"
            value={d.provincia}
            onChange={(e) => set('provincia', e.target.value)}
          />
        </div>
      </div>

      <div className="campo">
        <label htmlFor="descripcion">Cómo ocurrió *</label>
        <textarea
          id="descripcion"
          value={d.descripcion}
          onChange={(e) => set('descripcion', e.target.value)}
          required
        />
      </div>

      <div className="grilla">
        <div className="campo">
          <label htmlFor="denunciante">Denunciante</label>
          <input
            id="denunciante"
            value={d.denunciante}
            onChange={(e) => set('denunciante', e.target.value)}
          />
        </div>
        <div className="campo">
          <label htmlFor="tel">Teléfono de contacto</label>
          <input
            id="tel"
            value={d.telefonoContacto}
            onChange={(e) => set('telefonoContacto', e.target.value)}
          />
        </div>
      </div>

      <div className="campo">
        <label>Otros datos</label>
        {CHECKS.map(([k, texto]) => (
          <div key={k} style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 6 }}>
            <input
              id={k}
              type="checkbox"
              style={{ width: 'auto' }}
              checked={d[k]}
              onChange={(e) => set(k, e.target.checked)}
            />
            <label htmlFor={k} style={{ margin: 0, color: 'var(--texto)' }}>
              {texto}
            </label>
          </div>
        ))}
      </div>

      <div className="acciones">
        <button type="button" className="secundario" onClick={onVolver}>
          Volver
        </button>
        <button className="primario">Continuar</button>
      </div>
    </form>
  );
}
