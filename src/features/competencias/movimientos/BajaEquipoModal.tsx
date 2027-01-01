import { useEffect, useState } from 'react';
import { Overlay } from 'overtime-kit';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { BTN_SEC } from '../../jornadas/estilos';
import { Opcion, campo } from '../altaGuiada/piezas';
import { bajarEquipo, deshacerBaja, verBaja, type ResumenBaja } from '../services/movimientosService';
import type { Reglas } from './reglas';

export type EquipoDelTorneo = { id: string; nombre: string; seBajo: boolean };
type Props = { fase: { _id: string; nombre?: string }; equipos: EquipoDelTorneo[]; onClose: () => void; onCambio?: () => void | Promise<void> };
type Efecto = 'perdido' | 'anulado';

const partidos = (n: number) => (n === 1 ? '1 partido' : `${n} partidos`);
const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : 'Probá de nuevo.');

const efectoDeLaRegla = (r: ResumenBaja): Efecto =>
  (r.regla === 'pierde_lo_que_falta' || (r.regla === 'segun_lo_jugado' && r.jugoLaMitad) ? 'perdido' : 'anulado');
const REGLA_DE: Record<Efecto, Reglas['bajaEnCurso']> = { perdido: 'pierde_lo_que_falta', anulado: 'anula_sus_partidos' };

const quePasa = (efecto: Efecto, { jugados, faltan }: ResumenBaja) => {
  if (efecto === 'perdido') return faltan ? `El rival gana ${partidos(faltan)} sin jugar. Lo ya jugado queda igual.` : 'No le falta ninguno. Lo ya jugado queda igual.';
  return jugados ? `No ${jugados === 1 ? 'cuenta el partido que jugó' : `cuentan los ${jugados} partidos que jugó`} ni los que le faltan. Los rivales pierden esos puntos.` : 'No jugó ninguno, así que nadie pierde puntos.';
};

/** Bajar a un equipo con el torneo empezado: se ve qué pasa con sus partidos antes de confirmar, y se puede deshacer. */
export default function BajaEquipoModal({ fase, equipos, onClose, onCambio }: Props) {
  const { addToast } = useToast();
  const [equipoId, setEquipoId] = useState('');
  const [resumen, setResumen] = useState<ResumenBaja | null>(null);
  const [efecto, setEfecto] = useState<Efecto | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const equipo = equipos.find((e) => e.id === equipoId);
  const bajados = equipos.filter((e) => e.seBajo);

  useEffect(() => {
    setResumen(null);
    setEfecto(null);
    setError(null);
    if (!equipoId) return undefined;
    let vigente = true;
    verBaja(fase._id, equipoId)
      .then((r) => { if (vigente) { setResumen(r); setEfecto(efectoDeLaRegla(r)); } })
      .catch((e) => { if (vigente) setError(mensajeDe(e)); });
    return () => { vigente = false; };
  }, [fase._id, equipoId]);

  const hacer = async (tarea: () => Promise<unknown>, title: string) => {
    setOcupado(true);
    setError(null);
    try {
      await tarea();
      addToast({ type: 'success', title, message: 'Ya les avisamos a los rivales.' });
      void onCambio?.();
      onClose();
    } catch (e) {
      setError(mensajeDe(e));
      setOcupado(false);
    }
  };

  return (
    <Overlay isOpen onClose={onClose} size="lg" title="Bajar un equipo" subtitle={fase.nombre} footer={
      <div className="space-y-2">
        {error ? <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
        <div className="flex justify-end gap-2">
          <button type="button" disabled={ocupado} onClick={onClose} className={BTN_SEC}>Cancelar</button>
          <button
            type="button" disabled={ocupado || !resumen || !efecto || !equipo}
            onClick={() => void hacer(() => bajarEquipo(fase._id, equipoId, REGLA_DE[efecto!]), `${equipo!.nombre} se bajó del torneo`)}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-rose-700 px-4 text-sm font-semibold text-white hover:bg-rose-800 disabled:opacity-50"
          >
            {ocupado ? 'Guardando…' : equipo ? `Bajar a ${equipo.nombre}` : 'Bajar equipo'}
          </button>
        </div>
      </div>
    }>
      <div className="space-y-4">
        <div>
          <label htmlFor="baja-equipo" className="text-sm font-semibold text-slate-900">¿Qué equipo se baja?</label>
          <select id="baja-equipo" className={`${campo} mt-1.5 pr-9`} disabled={ocupado} value={equipoId} onChange={(e) => setEquipoId(e.target.value)}>
            <option value="">Elegí un equipo</option>
            {equipos.filter((e) => !e.seBajo).map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
          </select>
        </div>

        {equipoId && !resumen && !error ? <p role="status" className="text-sm text-slate-600">Viendo sus partidos…</p> : null}
        {resumen ? (
          <>
            <p className="text-sm text-slate-700">Jugó {partidos(resumen.jugados)} y le {resumen.faltan === 1 ? 'falta 1' : `faltan ${resumen.faltan}`}.</p>
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold text-slate-900">¿Qué pasa con sus partidos?</legend>
              <div className="space-y-2">
                {([['perdido', 'Pierde los que le faltan'], ['anulado', 'No cuenta ninguno']] as const).map(([valor, titulo]) => (
                  <Opcion key={valor} elegida={efecto === valor} disabled={ocupado} onClick={() => setEfecto(valor)}
                    titulo={<>{titulo}{efectoDeLaRegla(resumen) === valor ? <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">La regla del torneo</span> : null}</>}>
                    {quePasa(valor, resumen)}
                  </Opcion>
                ))}
              </div>
            </fieldset>
            <p className="text-xs text-slate-600">Queda último en la tabla. Los resultados y las estadísticas de los jugadores no se borran. Se puede deshacer hasta que cierres la tabla.</p>
          </>
        ) : null}

        {bajados.length ? (
          <section aria-labelledby="baja-ya">
            <h3 id="baja-ya" className="text-sm font-semibold text-slate-900">Ya se bajaron</h3>
            <ul className="mt-1 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {bajados.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-2 pl-3">
                  <span className="min-w-0 truncate text-sm font-semibold text-slate-900">{e.nombre}</span>
                  <button type="button" disabled={ocupado} aria-label={`Deshacer la baja de ${e.nombre}`} onClick={() => void hacer(() => deshacerBaja(fase._id, e.id), `${e.nombre} vuelve al torneo`)}
                    className="min-h-11 shrink-0 px-3 text-sm font-semibold text-brand-700 hover:underline disabled:opacity-50">Deshacer</button>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </div>
    </Overlay>
  );
}
