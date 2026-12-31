import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AuthLayout, LoginForm } from 'overtime-kit';
import { useAuth } from '../../../app/providers/AuthContext';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { PUBLIC_URL } from '../../../shared/utils/publicUrl';

/** El formulario y el marco vienen de overtime-kit; acá sólo queda qué hace esta app al entrar. */
const LoginPage = () => {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const { addToast } = useToast();
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname ?? '/dashboard';

  const ingresar = (email: string, password: string) => login(email, password);

  // Ya tiene sesión (quizás abierta en otra app de Overtime).
  if (isAuthenticated) return <Navigate to={from} replace />;

  return (
    <AuthLayout marca="OT" titulo="Overtime Organizaciones" subtitulo="Panel para organizadores de torneos"
      pie={
        <p>
          ¿Todavía no tenés cuenta?{' '}
          <a href={`${PUBLIC_URL}/register?app=organizaciones`} className="font-semibold text-brand-300 underline hover:text-brand-200">
            Crear una
          </a>
        </p>
      }>
      <LoginForm
        onSubmit={ingresar}
        onSuccess={() => {
          addToast({ type: 'success', title: 'Sesión iniciada', message: 'Bienvenido/a' });
          navigate(from, { replace: true });
        }}
        onError={(message) => addToast({ type: 'error', title: 'No se pudo iniciar sesión', message })}
        enlaceOlvide={
          <Link to="/olvide-password" className="text-slate-200 underline hover:text-white">
            Olvidé mi contraseña
          </Link>
        }
      />
    </AuthLayout>
  );
};

export default LoginPage;
