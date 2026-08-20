'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Logo from './Logo';

export default function LoginForm() {
  const router = useRouter();
  const [usuario, setUsuario] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setCargando(true);
    try {
      const r = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario, password }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error ?? 'No se pudo iniciar sesion');
      router.push('/denuncia');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error inesperado');
    } finally {
      setCargando(false);
    }
  }

  return (
    <>
      <div className="login-marca">
        <Logo size={46} />
        <div>
          <div className="login-titulo">Denuncia de siniestros</div>
          <div className="login-org">Sancor Seguros · Intermediarios</div>
        </div>
      </div>

      <form className="tarjeta" onSubmit={enviar}>
        <h2>Ingresar</h2>
        <p className="sub">Iniciá sesión para cargar una denuncia.</p>

        {error && <div className="aviso error">{error}</div>}

        <div className="campo">
          <label htmlFor="usuario">Usuario</label>
          <input
            id="usuario"
            value={usuario}
            onChange={(e) => setUsuario(e.target.value)}
            autoComplete="username"
            required
          />
        </div>
        <div className="campo">
          <label htmlFor="password">Contraseña</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </div>

        <button className="primario" style={{ width: '100%' }} disabled={cargando}>
          {cargando ? 'Ingresando…' : 'Ingresar'}
        </button>
      </form>
    </>
  );
}
