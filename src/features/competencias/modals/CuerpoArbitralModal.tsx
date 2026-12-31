import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ModalBase from '../../../shared/components/ModalBase/ModalBase';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import type { Partido } from '../../../types';
import PuestosQuePone from '../../arbitros/PuestosQuePone';
import { getDesignaciones, type PuestoPedido } from '../../arbitros/arbitrosService';
import { useStaffAsignable } from '../hooks/useStaffAsignable';
import { getFaseById } from '../services/fasesService';
import { listParticipacionesByFase } from '../services/participacionFaseService';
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
  /** Transmisión y veedor se manejan aparte. */
  onOtrosAccesos: () => void;
};
type Designado = { equipo: string; puestos: PuestoPedido[] };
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
  const [designados, setDesignados] = useState<Designado[]>([]);
  const [equiposFase, setEquiposFase] = useState<{ id: string; nombre: string }[]>([]);
  /** Qué pone cada equipo según el reglamento de la fase: con eso arranca uno nuevo. */
  const [regla, setRegla] = useState<{ puestos: PuestoPedido[] }[]>([]);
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
    Promise.all([
      listAsignacionesPorPartido(partido.id),
      faseId ? listAsignacionesPorFase(faseId) : Promise.resolve([]),
      getDesignaciones(partido.id),
      // Sin la lista de equipos igual se pueden elegir personas.
      faseId ? listParticipacionesByFase(faseId).catch(() => []) : Promise.resolve([]),
      faseId ? getFaseById(faseId).catch(() => null) : Promise.resolve(null),
    ])
      .then(([propias, fase, designaciones, participaciones, laFase]) => {
        if (!vigente) return;
        const activas = propias.filter((a) => a.estado === 'activa');
        setAsignadas(activas);
        setLugares(armarLugares(activas.filter((a) => !a.equipo)));
        setDesignados(designaciones.flatMap((d) => (d.equipo ? [{ equipo: d.equipo._id, puestos: d.puestos }] : [])));
        const equipos = new Map<string, string>();
        participaciones.forEach((p) => {
          const equipo = typeof p.participacionTemporada === 'string' ? null : p.participacionTemporada?.equipo;
          if (equipo && typeof equipo !== 'string') equipos.set(equipo._id, equipo.nombre ?? 'Equipo');
        });
        designaciones.forEach((d) => d.equipo && equipos.set(d.equipo._id, d.equipo.nombre));
        setEquiposFase([...equipos].map(([id, nombre]) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre)));
        setRegla(laFase?.configuracion?.arbitraje?.equipos ?? []);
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

  // Los lugares vacíos que ya cubre un equipo no se ofrecen.
  const visibles = useMemo(() => PUESTOS_CUERPO.flatMap(({ rol, maximo }) => {
    const propios = lugares.filter((l) => l.rol === rol);
    const deEquipos = designados.flatMap((d) => d.puestos).filter((p) => p.rol === rol).reduce((n, p) => n + p.cantidad, 0);
    let libres = Math.max(0, Math.min(propios.length, maximo - deEquipos) - propios.filter((l) => l.usuarioId).length);
    return propios.filter((l) => l.usuarioId || libres-- > 0);
  }), [lugares, designados]);
  const nombres = [partido.equipoLocal?.nombre, partido.equipoVisitante?.nombre];
  const juega = (e: { id: string; nombre: string }) => e.id === partido.equipoLocal?.id || e.id === partido.equipoVisitante?.id || nombres.includes(e.nombre);
  const cambiarDesignado = (i: number, cambio: Partial<Designado>) => {
    setError('');
    setDesignados((prev) => prev.map((d, j) => (j === i ? { ...d, ...cambio } : d)));
  };
  const anotados = (equipo: string) => (asignadas ?? []).filter((a) => a.equipo === equipo);

  const elegir = (clave: string, usuarioId: string) => {
    setError('');
    setLugares((prev) => prev.map((l) => (l.clave === clave ? { ...l, usuarioId } : l)));
  };

  const guardar = async () => {
    if (designados.some((d) => !d.equipo || !d.puestos.length)) {
      setError('Elegí el equipo que arbitra y qué puestos pone, o quitalo.');
      return;
    }
    setGuardando(true);
    setError('');
    try {
      const puestos = lugares.filter((l) => l.usuarioId).map(({ rol, usuarioId }) => ({ rol, usuarioId }));
      const { avisos } = await guardarCuerpoArbitral([partido.id], puestos, designados);
      // En los demás se repiten las personas: el equipo que arbitra acá puede estar jugando allá.
      if (tambien.length) {
        try {
          avisos.push(...(await guardarCuerpoArbitral(tambien, puestos)).avisos);
        } catch (e) {
          throw new Error(`Este partido quedó guardado, los otros no: ${(e as Error)?.message || 'probá de nuevo'}`);
        }
      }
      addToast({
        type: 'success',
        title: 'Cuerpo arbitral guardado',
        message: tambien.length ? `En ${tambien.length + 1} partidos.` : 'Ya les avisamos a las personas nuevas.',
      });
      [...new Set(avisos)].slice(0, 3).forEach((message) => addToast({ type: 'warning', title: 'Revisá los horarios', message }));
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
                Todavía no hay nadie en el staff. <Link to="/organizacion?ver=staff" className="font-semibold underline">Sumá a tus árbitros</Link> y después elegilos acá.
              </p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {visibles.map((l) => {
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

            {equiposFase.length > 0 && (
              <fieldset className="space-y-3 rounded-xl border border-slate-200 p-3">
                <legend className="px-1 text-xs font-semibold text-slate-700">Equipos que ponen árbitros</legend>
                {designados.length === 0 && <p className="text-sm text-slate-600">Un equipo que no juega este partido puede poner los jueces de línea, la mesa o lo que haga falta. Quiénes van lo elige el equipo.</p>}
                {designados.map((d, i) => (
                  <div key={i} className="space-y-2 rounded-lg bg-slate-50 p-3">
                    <div className="flex items-center gap-2">
                      <select
                        aria-label={`Equipo ${i + 1} que arbitra`}
                        value={d.equipo}
                        onChange={(e) => cambiarDesignado(i, { equipo: e.target.value })}
                        className="min-h-11 min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
                      >
                        <option value="">Elegí el equipo</option>
                        {equiposFase
                          .filter((e) => e.id === d.equipo || (!juega(e) && !designados.some((x) => x.equipo === e.id)))
                          .map((e) => <option key={e.id} value={e.id}>{e.nombre}</option>)}
                      </select>
                      <button type="button" onClick={() => setDesignados((prev) => prev.filter((_, j) => j !== i))} className="min-h-11 px-2 text-sm font-semibold text-rose-700 hover:underline">
                        Quitar
                      </button>
                    </div>
                    <PuestosQuePone quien={`equipo ${i + 1}`} valor={d.puestos} onChange={(puestos) => cambiarDesignado(i, { puestos })} />
                    {d.equipo && anotados(d.equipo).length > 0 && (
                      <p className="text-xs text-slate-600">Ya van: {anotados(d.equipo).map((a) => `${nombreDeUsuario(a)} (${nombreDeRolPartido(a.rol)})`).join(', ')}.</p>
                    )}
                  </div>
                ))}
                {designados.length < 4 && (
                  <button
                    type="button"
                    onClick={() => setDesignados((prev) => [...prev, { equipo: '', puestos: regla[prev.length]?.puestos.map(({ rol, cantidad }) => ({ rol, cantidad })) ?? [] }])}
                    className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    + Designar un equipo
                  </button>
                )}
              </fieldset>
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
                {tambien.length > 0 && <p className="mt-1 text-xs text-slate-600">Reemplaza a las personas que elegiste en esos partidos. Los equipos designados no se repiten.</p>}
              </fieldset>
            )}

            <button type="button" onClick={onOtrosAccesos} className="min-h-11 text-sm font-semibold text-brand-700 hover:underline">
              Transmisión y otros accesos
            </button>
          </>
        )}
      </div>
    </ModalBase>
  );
}
