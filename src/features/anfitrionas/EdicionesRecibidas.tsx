import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../../shared/components/Toast/ToastProvider';
import { getRecibidas, responderAnfitriona, type EdicionRecibida } from './anfitrionasService';

const BTN = 'min-h-[2.75rem] rounded-lg px-4 text-sm font-semibold disabled:opacity-50';
const categorias = (e: EdicionRecibida) => (e.temporadas.length > 1 ? `, con sus ${e.temporadas.length} categorías` : '');

/** Para Inicio: ediciones de otra organización que proponen recibir, y las que ya se reciben. */
export default function EdicionesRecibidas({ organizacionId }: { organizacionId: string }) {
  const { addToast } = useToast();
  const [datos, setDatos] = useState<{ pedidos: EdicionRecibida[]; ediciones: EdicionRecibida[] }>({ pedidos: [], ediciones: [] });
  const [enviando, setEnviando] = useState(false);
  const cargar = useCallback(() => getRecibidas(organizacionId)
    .then((r) => setDatos({ pedidos: r?.pedidos ?? [], ediciones: (r?.ediciones ?? []).filter((e) => e.abierta) }))
    .catch(() => setDatos({ pedidos: [], ediciones: [] })), [organizacionId]);
  useEffect(() => { setDatos({ pedidos: [], ediciones: [] }); void cargar(); }, [cargar]);

  const responder = async (e: EdicionRecibida, acepta: boolean) => {
    setEnviando(true);
    try {
      await responderAnfitriona(e._id, acepta);
      addToast({ type: 'success', title: acepta ? `Reciben ${e.nombre}` : 'Pedido rechazado' });
    } catch (err) {
      addToast({ type: 'error', title: 'No se pudo', message: (err as Error)?.message || 'Probá de nuevo.' });
    } finally {
      await cargar();
      setEnviando(false);
    }
  };

  const { pedidos, ediciones } = datos;
  if (!pedidos.length && !ediciones.length) return null;
  return (
    <section aria-labelledby="titulo-recibidas" className="rounded-2xl border border-brand-200 bg-white">
      <h2 id="titulo-recibidas" className="rounded-t-2xl bg-brand-50 px-4 py-3 text-base font-semibold text-brand-800">{ediciones.length ? 'Son anfitriones' : 'Les proponen ser anfitriones'}</h2>
      <ul className="divide-y divide-slate-100 px-4">
        {pedidos.map((e) => (
          <li key={e._id} className="space-y-2 py-3 text-sm text-slate-800">
            <p><strong>{e.duenia.nombre}</strong> les propone recibir <strong>{e.nombre}</strong>{categorias(e)}. Van a poner fechas, sedes, árbitros y resultados.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" disabled={enviando} aria-label={`Aceptar ${e.nombre}`} onClick={() => void responder(e, true)} className={`${BTN} bg-brand-600 text-white hover:bg-brand-700`}>Aceptar</button>
              <button type="button" disabled={enviando} aria-label={`Rechazar ${e.nombre}`} onClick={() => void responder(e, false)} className={`${BTN} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>Rechazar</button>
            </div>
          </li>
        ))}
        {ediciones.map((e) => (
          <li key={e._id}>
            <Link to={`/anfitriona/${e._id}`} className="flex min-h-[3.25rem] items-center justify-between gap-3 py-2 text-sm hover:underline">
              <span><strong className="text-slate-900">{e.nombre}</strong><span className="block text-xs text-slate-600">De {e.duenia.nombre}</span></span>
              <span className="shrink-0 font-semibold text-brand-700">Organizar partidos</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
