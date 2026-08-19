'use client';

import { useRouter } from 'next/navigation';

export default function Barra({ usuario }: { usuario: string }) {
  const router = useRouter();

  async function salir() {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/');
    router.refresh();
  }

  return (
    <div className="barra">
      <strong>Denuncia de siniestros</strong>
      <span>
        {usuario} <button onClick={salir}>Salir</button>
      </span>
    </div>
  );
}
