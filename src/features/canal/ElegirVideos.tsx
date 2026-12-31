import { useCallback, useEffect, useState } from 'react';
import ModalBase from '../../shared/components/ModalBase/ModalBase';
import { useToast } from '../../shared/components/Toast/ToastProvider';
import { BTN_PRI, BTN_SEC, CAMPO } from '../jornadas/estilos';
import { getVideosDeFuente, sumarDeFuente, type FuenteYoutube, type VideoDeYoutube } from './canalService';

const MAXIMO = 200;
type Props = { organizacionId: string; fuente: FuenteYoutube; onCerrar: () => void; onSumados: () => void };

/** Los videos de una cuenta de YouTube, para elegir cuáles entran al canal. */
export default function ElegirVideos({ organizacionId, fuente, onCerrar, onSumados }: Props) {
  const { addToast } = useToast();
  const [videos, setVideos] = useState<VideoDeYoutube[]>([]);
  const [siguiente, setSiguiente] = useState<string | null>(null);
  const [completo, setCompleto] = useState(true);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [elegidos, setElegidos] = useState<Set<string>>(new Set());
  const [filtro, setFiltro] = useState('');
  const [guardando, setGuardando] = useState(false);

  const traer = useCallback(async (pagina: string | null) => {
    setCargando(true);
    setError('');
    try {
      const r = await getVideosDeFuente(organizacionId, fuente.channelId, pagina);
      setVideos((vs) => (pagina ? [...vs, ...r.items] : r.items));
      setSiguiente(r.siguiente);
      setCompleto(r.completo);
    } catch (e) {
      setError((e as Error)?.message || 'YouTube no respondió.');
    } finally {
      setCargando(false);
    }
  }, [organizacionId, fuente.channelId]);
  useEffect(() => { void traer(null); }, [traer]);

  const q = filtro.trim().toLowerCase();
  const visibles = videos.filter((v) => v.titulo.toLowerCase().includes(q));
  const nuevos = visibles.filter((v) => !v.enCanal);
  const todos = nuevos.length > 0 && nuevos.every((v) => elegidos.has(v.youtubeId));
  const marcar = (ids: string[], si: boolean) => setElegidos((antes) => {
    const s = new Set(antes);
    ids.forEach((id) => (si ? s.add(id) : s.delete(id)));
    return s;
  });

  const sumar = async () => {
    setGuardando(true);
    try {
      const r = await sumarDeFuente(organizacionId, fuente.channelId, videos.filter((v) => elegidos.has(v.youtubeId)).map(({ youtubeId, titulo }) => ({ youtubeId, titulo })));
      addToast({ type: 'success', title: r.sumados === 1 ? 'Se sumó 1 video' : `Se sumaron ${r.sumados} videos` });
      onSumados();
      onCerrar();
    } catch (e) {
      addToast({ type: 'error', title: 'No se sumaron', message: (e as Error)?.message });
      setGuardando(false);
    }
  };

  return (
    <ModalBase isOpen onClose={onCerrar} title={`Videos de ${fuente.nombre || 'YouTube'}`}>
      <div className="space-y-3">
        {!completo && <p className="text-sm text-slate-600">Por ahora sólo se ven los últimos 15 videos de la cuenta. Los anteriores se suman por link.</p>}
        <input aria-label="Buscar por título" className={`${CAMPO} w-full`} placeholder="Buscar por título" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
        {nuevos.length > 0 && (
          <label className="flex min-h-11 items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={todos} onChange={(e) => marcar(nuevos.map((v) => v.youtubeId), e.target.checked)} />
            Elegir los {nuevos.length} que no están en el canal
          </label>
        )}
        <ul className="max-h-[45dvh] divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
          {visibles.map((v) => (
            <li key={v.youtubeId}>
              <label className="flex min-h-11 items-center gap-3 px-3 py-2">
                <input type="checkbox" disabled={v.enCanal} checked={v.enCanal || elegidos.has(v.youtubeId)} onChange={(e) => marcar([v.youtubeId], e.target.checked)} />
                <img src={`https://i.ytimg.com/vi/${v.youtubeId}/mqdefault.jpg`} alt="" className="h-10 w-16 shrink-0 rounded object-cover" loading="lazy" />
                <span className="min-w-0 flex-1 text-sm">
                  <span className="line-clamp-2 font-medium text-slate-900">{v.titulo}</span>
                  <span className="text-xs text-slate-600">
                    {v.publicado ? new Date(v.publicado).toLocaleDateString('es-AR') : ''}{v.enCanal ? ' · ya está en el canal' : ''}
                  </span>
                </span>
              </label>
            </li>
          ))}
          {!cargando && !error && visibles.length === 0 && <li className="p-4 text-sm text-slate-600">No hay videos.</li>}
        </ul>
        {cargando && <p role="status" className="text-sm text-slate-600">Trayendo videos…</p>}
        {error && (
          <p role="alert" className="text-sm text-rose-700">
            {error} <button type="button" className="font-semibold underline" onClick={() => void traer(videos.length ? siguiente : null)}>Reintentar</button>
          </p>
        )}
        {elegidos.size > MAXIMO && <p role="alert" className="text-sm text-rose-700">Podés sumar hasta {MAXIMO} por vez.</p>}
        <div className="flex flex-wrap justify-end gap-2">
          {siguiente && !cargando && !error && <button type="button" className={`${BTN_SEC} mr-auto`} onClick={() => void traer(siguiente)}>Ver más</button>}
          <button type="button" className={BTN_PRI} disabled={guardando || elegidos.size === 0 || elegidos.size > MAXIMO} onClick={() => void sumar()}>
            {elegidos.size ? `Sumar ${elegidos.size}` : 'Sumar'}
          </button>
        </div>
      </div>
    </ModalBase>
  );
}
