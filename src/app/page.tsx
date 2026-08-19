import { redirect } from 'next/navigation';
import { sesionActual } from '@/lib/auth';
import LoginForm from '@/components/LoginForm';

export default async function Home() {
  if (await sesionActual()) redirect('/denuncia');
  return (
    <div className="contenedor centrado">
      <LoginForm />
    </div>
  );
}
