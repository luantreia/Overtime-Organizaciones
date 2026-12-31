import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Overlay } from 'overtime-kit';
import { useToast } from '../../shared/components/Toast/ToastProvider';
import { getNombradas, nombrarAnfitriona, terminarAnfitriona, type Nombradas } from './anfitrionasService';

const BTN = 'min-h-[2.75rem] rounded-lg px-4 text-sm font-semibold disabled:opacity-50';

/** En una temporada: quién la recibe. Se nombra una vez y vale para todas las categorías de la edición. */
export default function GestionAnfitriona({ temporadaId }: { temporadaId: string }) {
  const { addToast } = useToast();
  const [datos, setDatos] = useState<Nombradas | null>(null);
  const [abierto, setAbierto] = useState(false);
  const [elegida, setElegida] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const vigente = useRef(temporadaId);
  vigente.current = temporadaId;

  const cargar = useCallback(() => getNombradas(temporadaId)
    .then((d) => { if (vigente.current === temporadaId) setDatos(d); })
    .catch(() => { if (vigente.current === temporadaId) setDatos(null); }), [temporadaId]);
  useEffect(() => { setDatos(null); void cargar(); }, [cargar]);

  if (!datos?.edicion) return null;
  const { edicion, nombradas, opciones } = datos;
  const cantidad = edicion.temporadas.length;

  const hacer = async (accion: () => Promise<unknown>, titulo: string) => {
    setEnviando(true);
    setError(null);
    try {
      await accion();
      addToast({ type: 'success', title: titulo });
      setElegida('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo. Probá de nuevo.');
    } finally {
      await cargar();
      setEnviando(false);
    }
  };
  const cerrar = () => { setAbierto(false); setError(null); boton.current?.focus(); };

  return (
    <div className="flex flex-wrap items-center gap-x-3 border-b border-slate-100 px-4 text-sm text-slate-700">
      <span>
        <strong className="font-semibold text-slate-900">Anfitriona:</strong>{' '}
        {nombradas.length ? nombradas.map((n) => `${n.organizacion.nombre}${n.estado === 'pendiente' ? ' (falta que acepte)' : ''}`).join(', ') : 'ustedes'}
      </span>
      <button ref={boton} type="button" onClick={() => setAbierto(true)} aria-label={nombradas.length ? undefined : 'Nombrar anfitriona'} className="min-h-[2.75rem] font-semibold text-brand-700 hover:underline">
        {nombradas.length ? 'Cambiar' : 'Nombrar'}
      </button>
      {abierto ? (
        <Overlay isOpen onClose={cerrar} title="Organización anfitriona"
          footer={<div className="flex justify-end"><button type="button" onClick={cerrar} className={`${BTN} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}>Listo</button></div>}>
          <div className="space-y-4 text-sm text-slate-700">
            <p>
              Recibe <strong>{edicion.nombre}</strong>{cantidad > 1 ? `, con sus ${cantidad} categorías` : ''}. Pone fechas, sedes, árbitros y resultados. Los equipos y el formato los siguen manejando ustedes.
            </p>
            {!edicion.abierta ? <p className="rounded-lg bg-slate-100 px-3 py-2">Esta edición ya terminó: sólo va a figurar en el historial.</p> : null}
            {error ? <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-rose-800">{error}</p> : null}
            {nombradas.length ? (
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                {nombradas.map((n) => (
                  <li key={n._id} className="flex items-center justify-between gap-3 px-3 py-1.5">
                    <span className="min-w-0 break-words font-semibold text-slate-900">
                      {n.organizacion.nombre}
                      {n.estado === 'pendiente' ? <span className="block text-xs font-normal text-slate-600">Falta que acepte</span> : null}
                    </span>
                    <button type="button" disabled={enviando} aria-label={`${n.estado === 'pendiente' ? 'Retirar pedido a' : 'Quitar a'} ${n.organizacion.nombre}`}
                      onClick={() => void hacer(() => terminarAnfitriona(n._id), n.estado === 'pendiente' ? 'Pedido retirado' : `${n.organizacion.nombre} ya no es anfitriona`)}
                      className={`${BTN} shrink-0 text-rose-700 hover:bg-rose-50`}>
                      {n.estado === 'pendiente' ? 'Retirar pedido' : 'Quitar'}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            {opciones.length ? (
              <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); void hacer(() => nombrarAnfitriona(temporadaId, elegida), 'Listo: le avisamos'); }}>
                <div className="min-w-0 flex-1 basis-48">
                  <label htmlFor="anfitriona" className="mb-1 block text-xs font-semibold text-slate-700">{nombradas.length ? 'Sumar otra' : 'Elegí una organización afiliada'}</label>
                  <select id="anfitriona" value={elegida} onChange={(e) => setElegida(e.target.value)} className="min-h-[2.75rem] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900">
                    <option value="">Elegir…</option>
                    {opciones.map((o) => <option key={o._id} value={o._id}>{o.nombre}</option>)}
                  </select>
                </div>
                <button type="submit" disabled={!elegida || enviando} className={`${BTN} bg-brand-600 text-white hover:bg-brand-700`}>Nombrar</button>
              </form>
            ) : !nombradas.length ? (
              <p>Para nombrar una, primero tiene que estar afiliada a la organización. <Link to="/organizacion?ver=afiliaciones" className="font-semibold text-brand-700 underline">Ver afiliaciones</Link></p>
            ) : null}
          </div>
        </Overlay>
      ) : null}
    </div>
  );
}
