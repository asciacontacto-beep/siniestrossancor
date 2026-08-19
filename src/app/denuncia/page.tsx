import { redirect } from 'next/navigation';
import { sesionActual } from '@/lib/auth';
import Barra from '@/components/Barra';
import Wizard from '@/components/Wizard';

export default async function DenunciaPage() {
  const usuario = await sesionActual();
  if (!usuario) redirect('/');

  return (
    <>
      <Barra usuario={usuario} />
      <div className="contenedor">
        <Wizard />
      </div>
    </>
  );
}
