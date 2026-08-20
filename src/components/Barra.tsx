'use client';

import { useRouter } from 'next/navigation';
import { limpiarBorrador } from '@/lib/borrador';
import Logo from './Logo';

export default function Barra({ usuario }: { usuario: string }) {
  const router = useRouter();

  async function salir() {
    limpiarBorrador();
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/');
    router.refresh();
  }

  return (
    <div className="barra">
      <span className="marca">
        <Logo size={28} />
        Denuncia de siniestros
      </span>
      <span className="usuario">
        <span>{usuario}</span>
        <button onClick={salir}>Salir</button>
      </span>
    </div>
  );
}
