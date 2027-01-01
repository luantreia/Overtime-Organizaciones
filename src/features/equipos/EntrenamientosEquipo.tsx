import { useCallback, useEffect, useState } from 'react';
import { useConfirm, useToast } from '../../shared/components/Toast/ToastProvider';
import { BTN_PRI } from '../jornadas/estilos';
import ModalEntrenamiento, { type EdicionEntrenamiento } from './ModalEntrenamiento';
import { infoDia, nombreDeTipo } from './dias';
import {
  editarEntrenamiento, listarHorarios, listarProximos, terminarHorario,
  type EntrenamientoResumen, type HorarioFijo,
} from './entrenamientosService';

const ACCION = 'min-h-11 rounded-lg px-3 text-sm font-semibold';
const cuando = (iso: string) => new Date(iso).toLocaleString('es-AR', { weekday: 'long', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false });

function Fila({ titulo, detalle, baja, onCambiar, onBaja }: { titulo: string; detalle: string; baja: string; onCambiar: () => void; onBaja: () => void }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-x-3 py-1.5">
      <div className="min-w-0">
        <p className="text-sm font-medium text-slate-900 first-letter:uppercase">{titulo}</p>
        <p className="text-xs text-slate-600">{detalle}</p>
      </div>
      <div className="flex shrink-0">
        <button type="button" onClick={onCambiar} aria-label={`Cambiar: ${titulo}`} className={`${ACCION} text-brand-700 hover:bg-brand-50`}>Cambiar</button>
        <button type="button" onClick={onBaja} aria-label={`${baja}: ${titulo}`} className={`${ACCION} text-rose-700 hover:bg-rose-50`}>{baja}</button>
      </div>
    </li>
  );
}

export default function EntrenamientosEquipo({ equipoId }: { equipoId: string }) {
  const { addToast } = useToast();
  const confirm = useConfirm();
  const [datos, setDatos] = useState<{ horarios: HorarioFijo[]; proximos: EntrenamientoResumen[] } | null>(null);
  const [error, setError] = useState(false);
  const [edicion, setEdicion] = useState<EdicionEntrenamiento | null>(null);

  const cargar = useCallback(async () => {
    try {
      const [horarios, proximos] = await Promise.all([listarHorarios(equipoId), listarProximos(equipoId)]);
      setDatos({ horarios, proximos });
      setError(false);
    } catch {
      setError(true);
    }
  }, [equipoId]);
  useEffect(() => { void cargar(); }, [cargar]);

  const darDeBaja = async (pregunta: { title: string; message: string; confirmLabel: string }, accion: () => Promise<unknown>) => {
    if (!(await confirm({ ...pregunta, danger: true }))) return;
    try {
      await accion();
      addToast({ type: 'success', title: 'Listo', message: 'Le avisamos al plantel.' });
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo', message: (e as Error)?.message || 'Probá de nuevo.' });
    }
    void cargar();
  };

  const lugares = datos ? [...new Set([...datos.horarios, ...datos.proximos].map((x) => x.lugar).filter(Boolean))] : [];
  return (
    <section aria-label="Entrenamientos">
      <button type="button" className={BTN_PRI} onClick={() => setEdicion({ que: 'nuevo', dia: new Date() })}>Nuevo entrenamiento</button>
      {error ? (
        <p role="alert" className="py-4 text-sm text-slate-700">No pudimos cargar los entrenamientos. <button type="button" onClick={() => void cargar()} className="min-h-11 font-semibold text-brand-700 underline">Reintentar</button></p>
      ) : !datos ? <p role="status" className="py-4 text-sm text-slate-600">Cargando entrenamientos…</p> : (
        <>
          {datos.horarios.length ? (
            <>
              <h2 className="mt-4 text-sm font-semibold text-slate-700">Todas las semanas</h2>
              <ul className="divide-y divide-slate-100">
                {datos.horarios.map((h) => (
                  <Fila
                    key={h._id}
                    titulo={`${infoDia(h.diaSemana).plural}, ${h.horaInicio} a ${h.horaFin}`}
                    detalle={[nombreDeTipo(h.tipo), h.lugar, h.abierto ? 'Abierto a gente nueva' : ''].filter(Boolean).join(' · ')}
                    baja="Terminar"
                    onCambiar={() => setEdicion({ que: 'horario', horario: h })}
                    onBaja={() => void darDeBaja({ title: 'Terminar este horario', message: 'Se cancelan los próximos entrenamientos que salieron de él. Los que ya pasaron quedan.', confirmLabel: 'Terminar' }, () => terminarHorario(h._id))}
                  />
                ))}
              </ul>
            </>
          ) : null}
          <h2 className="mt-4 text-sm font-semibold text-slate-700">Próximos</h2>
          {datos.proximos.length ? (
            <ul className="divide-y divide-slate-100">
              {datos.proximos.map((e) => (
                <Fila
                  key={e._id}
                  titulo={cuando(e.fecha)}
                  detalle={[nombreDeTipo(e.tipo), e.lugar, e.respuestas?.voy ? `Van ${e.respuestas.voy}` : ''].filter(Boolean).join(' · ')}
                  baja="Cancelar"
                  onCambiar={() => setEdicion({ que: 'sesion', sesion: e })}
                  onBaja={() => void darDeBaja({ title: 'Cancelar este entrenamiento', message: 'Se cancela sólo este día.', confirmLabel: 'Cancelar entrenamiento' }, () => editarEntrenamiento(e._id, { estado: 'cancelado' }))}
                />
              ))}
            </ul>
          ) : <p className="py-2 text-sm text-slate-600">No hay entrenamientos programados.</p>}
        </>
      )}
      {edicion ? <ModalEntrenamiento equipoId={equipoId} edicion={edicion} lugares={lugares} onClose={() => setEdicion(null)} onGuardado={cargar} /> : null}
    </section>
  );
}
