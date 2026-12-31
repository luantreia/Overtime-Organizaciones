import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { alCambiarAvisos, listarAvisos, marcarAvisoLeido, marcarTodosLeidos, type Aviso } from '../services/avisosService';

const cuando = (iso: string) => new Date(iso).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

/** Lo que pasó y conviene saber: un equipo que no participa, una afiliación, una sede anfitriona. */
export default function AvisosSection() {
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [avisos, setAvisos] = useState<Aviso[]>([]);
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'error'>('cargando');

  const cargar = useCallback(
    () => listarAvisos(20).then((r) => { setAvisos(r?.items ?? []); setEstado('listo'); }).catch(() => setEstado('error')),
    [],
  );
  useEffect(() => {
    void cargar();
    return alCambiarAvisos(cargar);
  }, [cargar]);

  const abrir = (a: Aviso) => {
    if (!a.leida) marcarAvisoLeido(a._id).catch(() => {});
    if (a.link.startsWith('/')) navigate(a.link);
  };

  return (
    <section className="mb-8 space-y-3" aria-labelledby="avisos">
      <div className="flex items-center justify-between gap-3">
        <h1 id="avisos" className="text-2xl font-semibold text-slate-900">Avisos</h1>
        {avisos.some((a) => !a.leida) && (
          <button
            type="button"
            onClick={() => marcarTodosLeidos().catch(() => addToast({ type: 'error', title: 'No se pudieron marcar', message: 'Probá de nuevo.' }))}
            className="min-h-11 text-sm font-semibold text-brand-600 hover:text-brand-700"
          >
            Marcar todo como leído
          </button>
        )}
      </div>
      {estado === 'cargando' && <div className="h-16 animate-pulse rounded-xl bg-slate-100" />}
      {estado === 'error' && (
        <p role="alert" className="text-sm text-slate-600">
          No pudimos cargar los avisos.{' '}
          <button type="button" onClick={() => void cargar()} className="min-h-11 font-semibold text-brand-600">Reintentar</button>
        </p>
      )}
      {estado === 'listo' && avisos.length === 0 && <p className="text-sm text-slate-600">No tenés avisos.</p>}
      {avisos.length > 0 && (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {avisos.map((a) => (
            <li key={a._id}>
              <button type="button" onClick={() => abrir(a)} className={`block w-full px-4 py-3 text-left hover:bg-slate-50 ${a.leida ? '' : 'bg-brand-50'}`}>
                <span className="block text-sm font-semibold text-slate-900">{!a.leida && <span className="sr-only">Sin leer. </span>}{a.titulo}</span>
                {a.mensaje && <span className="block break-words text-sm text-slate-600">{a.mensaje}</span>}
                <span className="block text-xs text-muted">{cuando(a.createdAt)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
