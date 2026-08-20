'use client';

import { useState } from 'react';
import type { BusquedaPatente } from '@/lib/portal/types';
import { resumenDenuncia } from '@/lib/poliza';
import { PAISES, ROLES_DENUNCIANTE } from '@/lib/listas';
import IconoSiniestro from './IconoSiniestro';

/**
 * Datos del siniestro. Replica el flujo de denuncia del portal en 3 pantallas:
 *   1. ¿Cuándo ocurrió?      -> fecha, hora
 *   2. ¿Qué siniestro tuvo?  -> tipo (+ subtipo según el tipo)
 *   3. Datos generales       -> dónde ocurrió, denunciante, descripción
 */
export type DatosSiniestro = {
  fecha: string;
  hora: string;
  tipo: string;
  subtipo: string;
  pais: string;
  localidad: string;
  calle: string;
  numero: string;
  denuncianteDifiere: boolean;
  rolDenunciante: string;
  denunciante: string;
  telDenunciante: string;
  emailDenunciante: string;
  descripcion: string;
};

const VACIO: DatosSiniestro = {
  fecha: '',
  hora: '',
  tipo: '',
  subtipo: '',
  pais: 'ARGENTINA',
  localidad: '',
  calle: '',
  numero: '',
  denuncianteDifiere: false,
  rolDenunciante: '',
  denunciante: '',
  telDenunciante: '',
  emailDenunciante: '',
  descripcion: '',
};

/** Tipos de siniestro del portal, con su icono, subpregunta y subtipos. */
type SubTipo = { label: string; icon: string };
const SINIESTROS: {
  id: string;
  icon: string;
  desc?: string;
  subPregunta?: string;
  sub: SubTipo[];
}[] = [
  {
    id: 'Choque / Vuelco',
    icon: 'car',
    subPregunta: '¿Qué tipo de choque fue?',
    sub: [
      { label: 'Choque con otro vehículo', icon: 'car' },
      { label: 'Choque con motovehículo', icon: 'moto' },
      { label: 'Choque con objetos', icon: 'cone' },
      { label: 'Choque múltiple', icon: 'cars' },
      { label: 'Choque con animales', icon: 'paw' },
      { label: 'Choque con ciclista', icon: 'bike' },
      { label: 'Choque con peatón', icon: 'person' },
      { label: 'Vuelco', icon: 'flip' },
    ],
  },
  { id: 'Cristales', icon: 'glass', desc: 'Sólo rotura de cristales', sub: [] },
  {
    id: 'Robo',
    icon: 'mask',
    subPregunta: '¿Qué tipo de robo fue?',
    sub: [
      { label: 'Daños a Causa de Robo / Robo Parcial', icon: 'partial' },
      { label: 'Robo Total', icon: 'total' },
    ],
  },
  { id: 'Granizo', icon: 'hail', sub: [] },
  {
    id: 'Otras Causas',
    icon: 'hand',
    subPregunta: '¿Qué tipo de incidente fue?',
    sub: [
      { label: 'Incendio', icon: 'flame' },
      { label: 'Inundación', icon: 'wave' },
      { label: 'Tumulto-Huelga-Lock out', icon: 'fist' },
      { label: 'Huracán, Ciclón, Tornado', icon: 'tornado' },
      { label: 'Terremoto', icon: 'quake' },
      { label: 'Otras causas', icon: 'other' },
    ],
  },
];

const EJEMPLO_DESCRIPCION =
  'El vehículo asegurado circulaba por calle San Martín y al llegar a la intersección con ' +
  'Avenida Belgrano, donde no había señalización que obligara a detenerse, fue impactado en el ' +
  'lateral trasero derecho por un vehículo tercero. En el asegurado sólo viajaba el conductor ' +
  '[indicar si había más ocupantes]. En la otra unidad viajaban [cantidad] personas, que ' +
  'resultaron [ilesas / con lesiones].';

/** Recuadro "Estás denunciando" (crece a medida que se completan pantallas). */
function EstasDenunciando({
  busqueda,
  poliza,
  fechaHora,
  siniestro,
}: {
  busqueda: BusquedaPatente;
  poliza: number;
  fechaHora?: string;
  siniestro?: string;
}) {
  const r = resumenDenuncia(busqueda, poliza);
  const dato = (etiqueta: string, valor: string) =>
    valor ? (
      <div className="denuncia-dato">
        <span className="et">{etiqueta}</span>
        <span className="val">{valor}</span>
      </div>
    ) : null;
  return (
    <div className="denuncia-resumen">
      <div className="denuncia-titulo">Estás denunciando</div>
      <div className="denuncia-grid">
        {dato('Ramo', r.ramo)}
        {dato('Referencia', r.referencia)}
        {dato('Certificado', r.certificado)}
        {fechaHora ? dato('Fecha y hora de ocurrencia', fechaHora) : null}
        {siniestro ? dato('Siniestro', siniestro) : null}
        {dato('Patente', r.patente)}
        {dato('Modelo', r.modelo)}
      </div>
    </div>
  );
}

export default function PasoSiniestro({
  busqueda,
  poliza,
  inicial,
  onVolver,
  onSeguir,
}: {
  busqueda: BusquedaPatente;
  poliza: number;
  inicial: DatosSiniestro | null;
  onVolver: () => void;
  onSeguir: (d: DatosSiniestro) => void;
}) {
  const [d, setD] = useState<DatosSiniestro>(inicial ?? VACIO);
  const [sub, setSub] = useState(0); // 0 cuándo · 1 qué · 2 datos generales
  const [avisoLesionados, setAvisoLesionados] = useState(true);

  // El siniestro no puede ser a futuro: tope = hoy (en hora local).
  const hoy = (() => {
    const ahora = new Date();
    const local = new Date(ahora.getTime() - ahora.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 10);
  })();

  function set<K extends keyof DatosSiniestro>(k: K, v: DatosSiniestro[K]) {
    setD((prev) => ({ ...prev, [k]: v }));
  }

  const fechaHora =
    d.fecha && d.hora ? `${d.fecha.split('-').reverse().join('/')} ${d.hora} hs` : '';
  const siniestroLabel = d.subtipo || d.tipo;
  const tipoSel = SINIESTROS.find((s) => s.id === d.tipo);

  // Validaciones por pantalla.
  const okCuando = d.fecha.trim() !== '' && d.fecha <= hoy && d.hora.trim() !== '';
  const okQue = d.tipo !== '' && (!tipoSel || tipoSel.sub.length === 0 || d.subtipo !== '');
  const okGenerales =
    d.localidad.trim() !== '' &&
    d.calle.trim() !== '' &&
    d.descripcion.trim() !== '' &&
    (!d.denuncianteDifiere || (d.rolDenunciante !== '' && d.denunciante.trim() !== ''));

  function volver() {
    if (sub === 0) onVolver();
    else setSub((s) => s - 1);
  }
  function continuar() {
    if (sub < 2) setSub((s) => s + 1);
    else onSeguir(d);
  }

  const puedeSeguir = sub === 0 ? okCuando : sub === 1 ? okQue : okGenerales;

  return (
    <>
      <EstasDenunciando
        busqueda={busqueda}
        poliza={poliza}
        fechaHora={sub >= 1 ? fechaHora : undefined}
        siniestro={sub >= 2 ? siniestroLabel : undefined}
      />

      {avisoLesionados && sub === 0 && (
        <div className="aviso warn" role="alert">
          <span style={{ flex: 1 }}>
            Si existen personas lesionadas, comunicate al <strong>0800-777-4643</strong> para
            ingresar tu denuncia.
          </span>
          <button
            type="button"
            className="aviso-cerrar"
            aria-label="Cerrar aviso"
            onClick={() => setAvisoLesionados(false)}
          >
            ×
          </button>
        </div>
      )}
      {sub >= 1 && (
        <div className="aviso warn">
          De interrumpirse la carga del siniestro, no se podrá recuperar la información.
        </div>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (puedeSeguir) continuar();
        }}
      >
        {/* ---------- Pantalla 1: ¿Cuándo ocurrió? ---------- */}
        {sub === 0 && (
          <div className="tarjeta">
            <h2>¿Cuándo ocurrió el siniestro?</h2>
            <p className="sub">Los campos con * son obligatorios.</p>
            <div className="grilla">
              <div className="campo">
                <label htmlFor="fecha">Fecha *</label>
                <input
                  id="fecha"
                  type="date"
                  max={hoy}
                  value={d.fecha}
                  onChange={(e) => set('fecha', e.target.value)}
                  required
                />
              </div>
              <div className="campo">
                <label htmlFor="hora">Hora *</label>
                <input
                  id="hora"
                  type="time"
                  value={d.hora}
                  onChange={(e) => set('hora', e.target.value)}
                  required
                />
              </div>
            </div>
          </div>
        )}

        {/* ---------- Pantalla 2: ¿Qué siniestro tuvo? ---------- */}
        {sub === 1 && (
          <div className="tarjeta">
            <h2>¿Qué siniestro tuvo el asegurado?</h2>
            <p className="sub">Elegí el tipo de siniestro.</p>
            <div className="opciones-grid">
              {SINIESTROS.map((s) => {
                const activo = d.tipo === s.id;
                return (
                  <button
                    type="button"
                    key={s.id}
                    className={`opcion-card ${activo ? 'elegida' : ''}`}
                    aria-pressed={activo}
                    onClick={() => {
                      set('tipo', s.id);
                      set('subtipo', '');
                    }}
                  >
                    <span className="opcion-icono">
                      {activo ? <span className="opcion-check">✓</span> : <IconoSiniestro nombre={s.icon} />}
                    </span>
                    <span className="opcion-nombre">{s.id}</span>
                    <span className="opcion-desc">{s.desc ?? ' '}</span>
                  </button>
                );
              })}
            </div>

            {tipoSel && tipoSel.sub.length > 0 && (
              <div className="subseccion">
                <h3 className="subseccion-titulo">{tipoSel.subPregunta}</h3>
                <div className="subopciones">
                  {tipoSel.sub.map((st) => {
                    const activo = d.subtipo === st.label;
                    return (
                      <button
                        type="button"
                        key={st.label}
                        className={`subopcion ${activo ? 'elegida' : ''}`}
                        aria-pressed={activo}
                        onClick={() => set('subtipo', st.label)}
                      >
                        <span className="subopcion-icono">
                          <IconoSiniestro nombre={st.icon} size={20} />
                        </span>
                        <span>{st.label}</span>
                        {activo && <span className="subopcion-check">✓</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ---------- Pantalla 3: Datos generales ---------- */}
        {sub === 2 && (
          <>
            <div className="tarjeta">
              <h2>¿Dónde ocurrió?</h2>
              <div className="grilla">
                <div className="campo">
                  <label htmlFor="pais">País</label>
                  <select id="pais" value={d.pais} onChange={(e) => set('pais', e.target.value)}>
                    {PAISES.map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </div>
                <div className="campo">
                  <label htmlFor="localidad">Código Postal / Localidad *</label>
                  <input
                    id="localidad"
                    value={d.localidad}
                    onChange={(e) => set('localidad', e.target.value)}
                    placeholder="Comenzá a escribir"
                    required
                  />
                </div>
              </div>
              <div className="grilla">
                <div className="campo">
                  <label htmlFor="calle">Calle / Ruta *</label>
                  <input
                    id="calle"
                    value={d.calle}
                    onChange={(e) => set('calle', e.target.value)}
                    placeholder="Ej: San Martín / RN 34"
                    required
                  />
                </div>
                <div className="campo">
                  <label htmlFor="numero">Número / Kilómetro</label>
                  <input
                    id="numero"
                    value={d.numero}
                    onChange={(e) => set('numero', e.target.value)}
                    placeholder="Ej: 1464"
                  />
                </div>
              </div>
            </div>

            <div className="tarjeta">
              <h2>Datos de contacto del asegurado</h2>
              <p className="sub">
                Nombre traído del portal. Los teléfonos y correos los carga Sancor.
              </p>
              <div className="campo">
                <label htmlFor="nombreaseg">Nombre y apellido</label>
                <input id="nombreaseg" value={busquedaCliente(busqueda, poliza)} readOnly disabled />
              </div>

              <div className="campo">
                <label style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  ¿El denunciante difiere del asegurado?
                  <span
                    role="switch"
                    aria-checked={d.denuncianteDifiere}
                    tabIndex={0}
                    className={`switch ${d.denuncianteDifiere ? 'on' : ''}`}
                    onClick={() => set('denuncianteDifiere', !d.denuncianteDifiere)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        set('denuncianteDifiere', !d.denuncianteDifiere);
                      }
                    }}
                  >
                    <span className="switch-bolita" />
                  </span>
                </label>
              </div>

              {d.denuncianteDifiere && (
                <>
                  <div className="grilla">
                    <div className="campo">
                      <label htmlFor="rol">Rol del denunciante *</label>
                      <select
                        id="rol"
                        value={d.rolDenunciante}
                        onChange={(e) => set('rolDenunciante', e.target.value)}
                        required
                      >
                        <option value="">Seleccioná una opción</option>
                        {ROLES_DENUNCIANTE.map((r) => (
                          <option key={r}>{r}</option>
                        ))}
                      </select>
                    </div>
                    <div className="campo">
                      <label htmlFor="denunciante">Denunciante *</label>
                      <input
                        id="denunciante"
                        value={d.denunciante}
                        onChange={(e) => set('denunciante', e.target.value)}
                        placeholder="Ej: Juan Pérez"
                        required
                      />
                    </div>
                  </div>
                  <div className="grilla">
                    <div className="campo">
                      <label htmlFor="telDen">Teléfono</label>
                      <input
                        id="telDen"
                        value={d.telDenunciante}
                        onChange={(e) => set('telDenunciante', e.target.value)}
                      />
                    </div>
                    <div className="campo">
                      <label htmlFor="emailDen">Correo electrónico</label>
                      <input
                        id="emailDen"
                        type="email"
                        value={d.emailDenunciante}
                        onChange={(e) => set('emailDenunciante', e.target.value)}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="tarjeta">
              <h2>Descripción del hecho *</h2>
              <p className="sub">
                Explicá paso a paso. Si no describís bien los detalles importantes, se puede perder
                tiempo en la gestión del caso.
              </p>
              <textarea
                value={d.descripcion}
                onChange={(e) => set('descripcion', e.target.value)}
                placeholder={EJEMPLO_DESCRIPCION}
                rows={6}
                required
              />
            </div>
          </>
        )}

        <div className="acciones">
          <button type="button" className="secundario" onClick={volver}>
            {sub === 0 ? 'Volver' : 'Atrás'}
          </button>
          <button className="primario" disabled={!puedeSeguir}>
            Continuar
          </button>
        </div>
      </form>
    </>
  );
}

/** Nombre del cliente/asegurado desde la fila de la póliza. */
function busquedaCliente(busqueda: BusquedaPatente, poliza: number): string {
  const fila = busqueda.polizas[poliza] ?? [];
  const i = busqueda.columnas.findIndex((h) => /cliente/i.test(h));
  return i >= 0 ? (fila[i] ?? '') : '';
}
