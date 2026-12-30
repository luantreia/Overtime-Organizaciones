import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ORGANIZACION_STORAGE_KEY, useOrganizacion } from '../../../app/providers/OrganizacionContext';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { crearOrganizacion, nombresDeOrganizaciones, reenviarVerificacion } from '../services/organizacionService';

const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const CAMPO = 'mt-1 w-full rounded-lg border border-slate-300 px-3 text-base text-slate-900';

const CrearOrganizacionPage = () => {
  const navigate = useNavigate();
  const { addToast } = useToast();
  const { recargarOrganizaciones } = useOrganizacion();
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [existentes, setExistentes] = useState<{ _id: string; nombre: string }[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<{ mensaje: string; faltaEmail: boolean } | null>(null);

  // Sólo para avisar; si no llega, el servidor igual rechaza un nombre repetido.
  useEffect(() => { nombresDeOrganizaciones().then(setExistentes).catch(() => undefined); }, []);

  const buscado = plano(nombre);
  const parecidas = buscado.length < 3 ? [] : existentes.filter((o) => plano(o.nombre).includes(buscado)).slice(0, 3);

  const crear = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    setError(null);
    try {
      const { _id } = await crearOrganizacion({ nombre, descripcion: descripcion.trim() || undefined });
      localStorage.setItem(ORGANIZACION_STORAGE_KEY, _id);
      await recargarOrganizaciones();
      addToast({ type: 'success', title: 'Organización creada', message: 'Ya podés armar tu primera liga.' });
      navigate('/dashboard', { replace: true });
    } catch (err) {
      const { message, details } = err as Error & { details?: { message?: string; codigo?: string } };
      setError({ mensaje: details?.message || message || 'No pudimos crearla. Probá de nuevo.', faltaEmail: details?.codigo === 'email_sin_verificar' });
      setEnviando(false);
    }
  };

  const reenviar = async () => {
    try {
      addToast({ type: 'info', title: 'Confirmá tu email', message: (await reenviarVerificacion()).message });
    } catch (err) {
      addToast({ type: 'error', title: 'No se pudo', message: (err as Error).message });
    }
  };

  return (
    <form onSubmit={(e) => void crear(e)} className="mx-auto w-full max-w-lg space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:p-6">
      <header>
        <h1 className="text-xl font-semibold text-slate-900">Crear tu organización</h1>
        <p className="mt-1 text-sm text-slate-600">Un club, una liga, una asociación o una federación. Queda lista en el momento.</p>
      </header>
      <div>
        <label htmlFor="nueva-org-nombre" className="text-sm font-medium text-slate-700">Nombre</label>
        <input id="nueva-org-nombre" required minLength={3} maxLength={80} autoComplete="organization" value={nombre} onChange={(e) => setNombre(e.target.value)} className={`${CAMPO} min-h-[44px]`} />
        <div role="status">
          {parecidas.length > 0 ? (
            <p className="mt-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
              Ya existe {parecidas.map((o) => o.nombre).join(', ')}. Si es la tuya, no la crees de nuevo: pedile a quien la administra un link de invitación.
            </p>
          ) : null}
        </div>
      </div>
      <div>
        <label htmlFor="nueva-org-descripcion" className="text-sm font-medium text-slate-700">Descripción (opcional)</label>
        <textarea id="nueva-org-descripcion" rows={3} maxLength={500} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} className={`${CAMPO} py-2`} />
      </div>
      {error ? (
        <div role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-900">
          <p>{error.mensaje}</p>
          {error.faltaEmail ? (
            <button type="button" onClick={() => void reenviar()} className="min-h-[44px] font-semibold underline">Mandarme el email de nuevo</button>
          ) : null}
        </div>
      ) : null}
      <button type="submit" disabled={enviando} className="min-h-[44px] w-full rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
        {enviando ? 'Creando…' : 'Crear organización'}
      </button>
    </form>
  );
};

export default CrearOrganizacionPage;
