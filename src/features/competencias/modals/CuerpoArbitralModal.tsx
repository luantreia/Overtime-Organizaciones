import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ModalBase from '../../../shared/components/ModalBase/ModalBase';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import type { Partido } from '../../../types';
import { useStaffAsignable } from '../hooks/useStaffAsignable';
import {
  PUESTOS_CUERPO,
  guardarCuerpoArbitral,
  listAsignacionesPorFase,
  listAsignacionesPorPartido,
  nombreDeRolPartido,
  nombreDeUsuario,
  type BackendAsignacionPartido,
  type RolPlanillero,
} from '../services/asignacionesPartidoService';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  partido: Partido;
  /** Los demás partidos de la fase, para repetir el cuerpo en los de ese día. */
  partidosDeLaFase: Partido[];
  faseId?: string;
  /** Mesa, transmisión y veedor se manejan aparte. */
  onOtrosAccesos: () => void;
};
type Lugar = { clave: string; rol: RolPlanillero; label: string; usuarioId: string };

const idDe = (a: BackendAsignacionPartido) => (typeof a.usuarioId === 'string' ? a.usuarioId : a.usuarioId?._id ?? '');
const nombrePartido = (p: Partido) => `${p.equipoLocal?.nombre ?? 'Por definir'} vs ${p.equipoVisitante?.nombre ?? 'Por definir'}`;

/** Un lugar por puesto; si un puesto ya tiene más gente que lo habitual, se muestran todos. */
const armarLugares = (asignadas: BackendAsignacionPartido[]): Lugar[] =>
  PUESTOS_CUERPO.flatMap(({ rol, lugares }) => {
    const suyas = asignadas.filter((a) => a.rol === rol);
    const cantidad = Math.max(lugares, suyas.length);
    return Array.from({ length: cantidad }, (_, i) => ({
      clave: `${rol}-${i}`,
      rol,
      label: `${nombreDeRolPartido(rol)}${cantidad > 1 ? ` ${i + 1}` : ''}`,
      usuarioId: suyas[i] ? idDe(suyas[i]) : '',
    }));
  });

export default function CuerpoArbitralModal({ isOpen, onClose, partido, partidosDeLaFase, faseId, onOtrosAccesos }: Props) {
  const { organizacionSeleccionada } = useOrganizacion();
  const { addToast } = useToast();
  const { staff, cargando: cargandoStaff } = useStaffAsignable(isOpen ? organizacionSeleccionada?.id : undefined);
  const [asignadas, setAsignadas] = useState<BackendAsignacionPartido[] | null>(null);
  const [deLaFase, setDeLaFase] = useState<BackendAsignacionPartido[]>([]);
  const [lugares, setLugares] = useState<Lugar[]>([]);
  const [tambien, setTambien] = useState<string[]>([]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let vigente = true;
    setAsignadas(null);
    setTambien([]);
    setError('');
    Promise.all([listAsignacionesPorPartido(partido.id), faseId ? listAsignacionesPorFase(faseId) : Promise.resolve([])])
      .then(([propias, fase]) => {
        if (!vigente) return;
        const activas = propias.filter((a) => a.estado === 'activa');
        setAsignadas(activas);
        setLugares(armarLugares(activas));
        setDeLaFase(fase.filter((a) => a.estado === 'activa'));
      })
      .catch(() => vigente && setError('No pudimos cargar quién está asignado. Cerrá y probá de nuevo.'));
    return () => { vigente = false; };
  }, [isOpen, partido.id, faseId]);

  // Quien ya está asignado puede no ser del staff (se sumó por email): tiene que seguir apareciendo.
  const personas = useMemo(() => {
    const mapa = new Map(staff.map((s) => [s.id, s]));
    asignadas?.forEach((a) => {
      const id = idDe(a);
      if (id && !mapa.has(id)) mapa.set(id, { id, nombre: nombreDeUsuario(a), detalle: '', roles: [] });
    });
    return [...mapa.values()];
  }, [staff, asignadas]);

  const mismoDia = useMemo(
    () => partidosDeLaFase.filter((p) => p.id !== partido.id && p.fecha === partido.fecha && p.estado === 'programado'),
    [partidosDeLaFase, partido],
  );
  const todos = mismoDia.length > 0 && tambien.length === mismoDia.length;

  const elegir = (clave: string, usuarioId: string) => {
    setError('');
    setLugares((prev) => prev.map((l) => (l.clave === clave ? { ...l, usuarioId } : l)));
  };

  const guardar = async () => {
    setGuardando(true);
    setError('');
    try {
      const { avisos } = await guardarCuerpoArbitral(
        [partido.id, ...tambien],
        lugares.filter((l) => l.usuarioId).map(({ rol, usuarioId }) => ({ rol, usuarioId })),
      );
      addToast({
        type: 'success',
        title: 'Cuerpo arbitral guardado',
        message: tambien.length ? `En ${tambien.length + 1} partidos.` : 'Ya les avisamos a las personas nuevas.',
      });
      avisos.slice(0, 3).forEach((message) => addToast({ type: 'warning', title: 'Revisá los horarios', message }));
      onClose();
    } catch (e: any) {
      setError(e?.message || 'No pudimos guardar. Probá de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  if (!isOpen) return null;
  const listo = asignadas !== null && !cargandoStaff;

  return (
    <ModalBase
      isOpen={isOpen}
      onClose={onClose}
      title="Árbitros del partido"
      subtitle={nombrePartido(partido)}
      size="md"
      bodyClassName="p-4 sm:p-5"
      footer={
        <div className="flex flex-wrap justify-end gap-2 px-4 pb-1 sm:px-5">
          <button type="button" onClick={onClose} className="min-h-11 rounded-lg bg-slate-100 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-200">
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void guardar()}
            disabled={!listo || guardando}
            className="min-h-11 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {guardando ? 'Guardando…' : tambien.length ? `Guardar en ${tambien.length + 1} partidos` : 'Guardar'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        {!listo ? (
          !error && <p className="text-sm text-slate-600">Cargando…</p>
        ) : (
          <>
            {personas.length === 0 ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Todavía no hay nadie en el staff. <Link to="/organizacion" className="font-semibold underline">Sumá a tus árbitros</Link> y después elegilos acá.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {lugares.map((l) => {
                  const primero = l.rol === 'planillero' ? 'planillero' : 'arbitro';
                  const delRol = personas.filter((p) => p.roles.includes(primero));
                  const resto = personas.filter((p) => !p.roles.includes(primero));
                  const opcion = (p: (typeof personas)[number]) => <option key={p.id} value={p.id}>{p.nombre}</option>;
                  return (
                    <label key={l.clave} className="block text-xs font-semibold text-slate-700">
                      {l.label}
                      <select
                        value={l.usuarioId}
                        onChange={(e) => elegir(l.clave, e.target.value)}
                        className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                      >
                        <option value="">Sin asignar</option>
                        {delRol.length > 0 && <optgroup label={primero === 'arbitro' ? 'Árbitros' : 'Planilleros'}>{delRol.map(opcion)}</optgroup>}
                        {resto.length > 0 && <optgroup label={delRol.length ? 'Resto del staff' : 'Staff'}>{resto.map(opcion)}</optgroup>}
                      </select>
                    </label>
                  );
                })}
              </div>
            )}

            {deLaFase.length > 0 && (
              <p className="text-xs text-slate-600">
                En toda la fase también trabajan: {deLaFase.map((a) => `${nombreDeUsuario(a)} (${nombreDeRolPartido(a.rol)})`).join(', ')}.
              </p>
            )}

            {mismoDia.length > 0 && (
              <fieldset className="rounded-xl border border-slate-200 p-3">
                <legend className="px-1 text-xs font-semibold text-slate-700">Repetir en otros partidos de ese día</legend>
                <label className="flex min-h-11 items-center gap-3 text-sm font-semibold text-slate-900">
                  <input type="checkbox" className="h-5 w-5 rounded border-slate-300" checked={todos} onChange={() => setTambien(todos ? [] : mismoDia.map((p) => p.id))} />
                  Todos ({mismoDia.length})
                </label>
                {mismoDia.map((p) => (
                  <label key={p.id} className="flex min-h-11 items-center gap-3 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      className="h-5 w-5 shrink-0 rounded border-slate-300"
                      checked={tambien.includes(p.id)}
                      onChange={() => setTambien((prev) => (prev.includes(p.id) ? prev.filter((x) => x !== p.id) : [...prev, p.id]))}
                    />
                    <span className="min-w-0 break-words">{p.hora ? `${p.hora} · ` : ''}{nombrePartido(p)}</span>
                  </label>
                ))}
                {tambien.length > 0 && <p className="mt-1 text-xs text-slate-600">Reemplaza a los árbitros que tengan esos partidos.</p>}
              </fieldset>
            )}

            <button type="button" onClick={onOtrosAccesos} className="min-h-11 text-sm font-semibold text-brand-700 hover:underline">
              Mesa, transmisión y otros accesos
            </button>
          </>
        )}
      </div>
    </ModalBase>
  );
}
