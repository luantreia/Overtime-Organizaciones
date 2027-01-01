import { useCallback, useEffect, useState } from 'react';
import ModalBase from '../../shared/components/ModalBase/ModalBase';
import { useConfirm, useToast } from '../../shared/components/Toast/ToastProvider';
import { BTN_PRI, BTN_SEC, CAMPO, ETIQUETA } from '../jornadas/estilos';
import { toLocalDatePart } from './dias';
import {
  buscarJugadores, crearJugador, fichar, listarPlantel, terminarContrato,
  type Contrato, type Genero, type JugadorOpcion,
} from './gestionEquiposService';

const mensajeDe = (e: unknown) => (e as Error)?.message || 'Probá de nuevo.';
/** Las fechas de contrato son días: se leen en UTC para que no se corran uno. */
const dia = (iso: string) => new Date(iso).toLocaleDateString('es-AR', { timeZone: 'UTC' });
const periodo = (c: Contrato) => {
  if (c.vigencia === 'futuro' && c.desde) return `Empieza el ${dia(c.desde)}`;
  return [c.desde ? `Desde el ${dia(c.desde)}` : '', c.hasta ? `hasta el ${dia(c.hasta)}` : ''].filter(Boolean).join(' ') || 'Sin fecha de fin';
};

function SumarJugador({ equipoId, onSumado, onCerrar }: { equipoId: string; onSumado: () => void; onCerrar: () => void }) {
  const { addToast } = useToast();
  const [q, setQ] = useState('');
  const [opciones, setOpciones] = useState<JugadorOpcion[] | null>(null);
  const [fechas, setFechas] = useState({ desde: toLocalDatePart(new Date().toISOString()), hasta: '' });
  const [genero, setGenero] = useState<Genero>('otro');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const termino = q.trim();

  useEffect(() => {
    setOpciones(null);
    if (termino.length < 2) return undefined;
    let vigente = true;
    const t = setTimeout(() => {
      buscarJugadores(equipoId, termino)
        .then((o) => { if (vigente) { setOpciones(o); setError(''); } })
        .catch(() => { if (vigente) setError('No pudimos buscar. Probá de nuevo.'); });
    }, 300);
    return () => { vigente = false; clearTimeout(t); };
  }, [equipoId, termino]);

  const sumar = async (jugador: () => Promise<JugadorOpcion>) => {
    if (!fechas.desde) return setError('Elegí desde cuándo.');
    if (fechas.hasta && fechas.hasta < fechas.desde) return setError('La fecha de fin es anterior a la de inicio.');
    setEnviando(true);
    setError('');
    try {
      const j = await jugador();
      const r = await fichar(equipoId, j._id, fechas);
      addToast(r === 'listo'
        ? { type: 'success', title: `${j.nombre} ya está en el plantel` }
        : { type: 'success', title: `Le pedimos a ${j.nombre} que acepte`, message: 'Su ficha tiene dueño: entra al plantel cuando acepte.' });
      onSumado();
      onCerrar();
    } catch (e) {
      setError(mensajeDe(e));
      setEnviando(false);
    }
    return undefined;
  };

  return (
    <ModalBase isOpen onClose={onCerrar} title="Sumar jugador" size="md" bodyClassName="p-4 sm:p-5">
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <label className={ETIQUETA}>
            Desde
            <input type="date" required value={fechas.desde} onChange={(e) => setFechas({ ...fechas, desde: e.target.value })} className={`${CAMPO} mt-1 w-full`} />
          </label>
          <label className={ETIQUETA}>
            Hasta (opcional)
            <input type="date" value={fechas.hasta} onChange={(e) => setFechas({ ...fechas, hasta: e.target.value })} className={`${CAMPO} mt-1 w-full`} />
          </label>
        </div>
        <label className={ETIQUETA}>
          Jugador
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre o alias" className={`${CAMPO} mt-1 w-full`} />
        </label>
        {error ? <p role="alert" className="text-sm font-medium text-rose-700">{error}</p> : null}
        {termino.length >= 2 && !opciones && !error ? <p role="status" className="text-sm text-slate-600">Buscando…</p> : null}
        {opciones?.length ? (
          <ul aria-label="Resultados" className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200">
            {opciones.map((o) => (
              <li key={o._id}>
                <button type="button" disabled={enviando} onClick={() => void sumar(async () => o)} className="flex min-h-[48px] w-full items-center justify-between gap-3 px-3 text-left hover:bg-slate-50 disabled:opacity-50">
                  <span className="min-w-0 truncate text-sm font-semibold text-slate-900">{o.nombre}</span>
                  {o.alias ? <span className="shrink-0 text-xs text-slate-600">{o.alias}</span> : null}
                </button>
              </li>
            ))}
          </ul>
        ) : null}
        {opciones ? (
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <p className="text-sm text-slate-700">{opciones.length ? '¿No es ninguno de estos?' : 'No encontramos a nadie con ese nombre.'} Creá su ficha y después la reclama con su cuenta.</p>
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <label className={ETIQUETA}>
                Género
                <select value={genero} onChange={(e) => setGenero(e.target.value as Genero)} className={`${CAMPO} mt-1 block pr-9`}>
                  <option value="femenino">Femenino</option>
                  <option value="masculino">Masculino</option>
                  <option value="otro">Otro</option>
                </select>
              </label>
              <button type="button" disabled={enviando} onClick={() => void sumar(() => crearJugador(termino, genero))} className={BTN_SEC}>Crear «{termino}»</button>
            </div>
          </div>
        ) : null}
      </div>
    </ModalBase>
  );
}

export default function PlantelEquipo({ equipoId, onCambio }: { equipoId: string; onCambio: () => void }) {
  const { addToast } = useToast();
  const confirm = useConfirm();
  const [plantel, setPlantel] = useState<Contrato[] | null>(null);
  const [error, setError] = useState(false);
  const [sumando, setSumando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      setPlantel(await listarPlantel(equipoId));
      setError(false);
    } catch {
      setError(true);
    }
  }, [equipoId]);
  useEffect(() => { void cargar(); }, [cargar]);
  const cambio = () => { void cargar(); onCambio(); };

  const terminar = async (c: Contrato) => {
    const nombre = c.jugador?.nombre ?? 'este jugador';
    if (!(await confirm({ title: 'Terminar contrato', message: `${nombre} sale del plantel hoy. Su historial en el equipo queda.`, confirmLabel: 'Terminar', danger: true }))) return;
    try {
      await terminarContrato(c._id);
      addToast({ type: 'success', title: `${nombre} salió del plantel` });
      cambio();
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo', message: mensajeDe(e) });
    }
  };

  return (
    <section aria-label="Plantel">
      <button type="button" className={BTN_PRI} onClick={() => setSumando(true)}>Sumar jugador</button>
      {error ? (
        <p role="alert" className="py-4 text-sm text-slate-700">No pudimos cargar el plantel. <button type="button" onClick={() => void cargar()} className="min-h-11 font-semibold text-brand-700 underline">Reintentar</button></p>
      ) : !plantel ? <p role="status" className="py-4 text-sm text-slate-600">Cargando plantel…</p> : plantel.length === 0 ? (
        <p className="py-4 text-sm text-slate-600">Todavía no hay jugadores.</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100">
          {plantel.map((c) => (
            <li key={c._id} className="flex items-center justify-between gap-3 py-1.5">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-slate-900">{c.jugador?.nombre}</p>
                <p className="text-xs text-slate-600">{c.rol && c.rol !== 'jugador' ? `${c.rol} · ` : ''}{periodo(c)}</p>
              </div>
              <button type="button" onClick={() => void terminar(c)} aria-label={`Terminar contrato de ${c.jugador?.nombre}`} className="min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold text-rose-700 hover:bg-rose-50">Terminar</button>
            </li>
          ))}
        </ul>
      )}
      {sumando ? <SumarJugador equipoId={equipoId} onSumado={cambio} onCerrar={() => setSumando(false)} /> : null}
    </section>
  );
}
