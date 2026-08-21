'use client';

import { useRouter } from 'next/navigation';
import { limpiarBorrador } from '@/lib/borrador';

export default function Barra() {
  const router = useRouter();

  async function salir() {
    limpiarBorrador();
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/');
    router.refresh();
  }

  return (
    <div className="barra">
      <span className="marca">Denuncia de siniestros</span>
      <button className="salir" onClick={salir}>
        Cerrar sesión
      </button>
    </div>
  );
}
