import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import ModalBase from '../../shared/components/ModalBase/ModalBase';
import { PUESTOS_CUERPO, nombreDeRolPartido, type RolPlanillero } from '../competencias/services/asignacionesPartidoService';
import { useStaffAsignable } from '../competencias/hooks/useStaffAsignable';
import { BTN_PRI, BTN_SEC, SELECTOR, ETIQUETA } from './estilos';
import { asignarPersona, type DetalleJornada, type Jornada } from './jornadasService';
import { categoria, horaDe, impedimento, nombreLugar, titulo, viaje, type Fila } from './programa';

const esArbitro = (rol: RolPlanillero) => rol.startsWith('arbitro');

type Props = { organizacionId: string; jornada: Jornada; filas: Fila[]; onCerrar: () => void; onGuardado: (d: DetalleJornada, nombre: string, cantidad: number) => void };

/** Una persona, un puesto y todos los partidos que quiera de la jornada, mientras no se pisen. */
export default function AsignarArbitro({ organizacionId, jornada, filas, onCerrar, onGuardado }: Props) {
  const { staff, cargando } = useStaffAsignable(organizacionId);
  const [usuarioId, setUsuarioId] = useState('');
  const [rol, setRol] = useState<RolPlanillero>('arbitro');
  const [cambiados, setCambiados] = useState<Map<string, boolean>>(new Map());
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  const personas = useMemo(() => {
    const mapa = new Map(staff.map((s) => [s.id, s.nombre]));
    filas.forEach((f) => f.partido.personas.forEach((p) => { if (!mapa.has(p.usuarioId)) mapa.set(p.usuarioId, p.nombre); }));
    return [...mapa].map(([id, nombre]) => ({ id, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [staff, filas]);

  const tiene = (f: Fila) => f.partido.personas.some((p) => p.usuarioId === usuarioId && p.rol === rol && !p.equipo);
  const marcado = (f: Fila) => cambiados.get(f.partido._id) ?? tiene(f);
  const conOtroPuesto = (f: Fila) => f.partido.personas.some((p) => p.usuarioId === usuarioId && (p.rol !== rol || p.equipo));
  const posibles = filas.filter((f) => f.partido.propio && f.partido.estado === 'programado');
  const comprometidas = filas.filter((f) => marcado(f) || conOtroPuesto(f));
  const maximo = PUESTOS_CUERPO.find((p) => p.rol === rol)?.maximo ?? 1;

  const motivo = (f: Fila): string | null => {
    const otroPuesto = f.partido.personas.find((p) => p.usuarioId === usuarioId && (p.rol !== rol || p.equipo) && (p.rol === rol || (esArbitro(p.rol) && esArbitro(rol))));
    if (otroPuesto) return `Ya va de ${otroPuesto.puesto}`;
    const enElPuesto = f.partido.personas.filter((p) => p.rol === rol && p.usuarioId !== usuarioId);
    if (enElPuesto.length >= maximo) return `Ya va ${enElPuesto.map((p) => p.nombre).join(', ')}`;
    return impedimento(f, comprometidas, jornada.minutosPorPartido);
  };
  const elegidos = posibles.filter(marcado);

  const guardar = async () => {
    setGuardando(true);
    setError('');
    try {
      const d = await asignarPersona(jornada._id, { usuarioId, rol, partidos: elegidos.map((f) => f.partido._id) });
      onGuardado(d, personas.find((p) => p.id === usuarioId)?.nombre ?? 'Listo', elegidos.length);
    } catch (e) {
      setError((e as Error)?.message || 'No se pudo guardar. Probá de nuevo.');
      setGuardando(false);
    }
  };

  return (
    <ModalBase
      isOpen
      onClose={onCerrar}
      title="Asignar en varios partidos"
      size="md"
      bodyClassName="p-4 sm:p-5"
      footer={
        <div className="flex justify-end gap-2 px-4 pb-1 sm:px-5">
          <button type="button" className={BTN_SEC} onClick={onCerrar}>Cancelar</button>
          <button type="button" className={BTN_PRI} disabled={!usuarioId || guardando || !cambiados.size} onClick={() => void guardar()}>
            {guardando ? 'Guardando…' : elegidos.length && usuarioId ? `Guardar en ${elegidos.length}` : 'Guardar'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        {!cargando && personas.length === 0 && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Todavía no hay nadie en el staff. <Link to="/arbitros" className="font-semibold underline">Sumá a tus árbitros</Link> y después elegilos acá.
          </p>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className={ETIQUETA}>
            Quién
            <select value={usuarioId} onChange={(e) => { setUsuarioId(e.target.value); setCambiados(new Map()); }} className={`${SELECTOR} mt-1 w-full`}>
              <option value="">Elegí a la persona</option>
              {personas.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </label>
          <label className={ETIQUETA}>
            De qué
            <select value={rol} onChange={(e) => { setRol(e.target.value as RolPlanillero); setCambiados(new Map()); }} className={`${SELECTOR} mt-1 w-full`}>
              {PUESTOS_CUERPO.map((p) => <option key={p.rol} value={p.rol}>{nombreDeRolPartido(p.rol)}</option>)}
            </select>
          </label>
        </div>
        {usuarioId && (
          <ul className="divide-y divide-slate-100">
            {posibles.map((f) => {
              const no = marcado(f) ? null : motivo(f);
              const choca = marcado(f) ? impedimento(f, comprometidas, jornada.minutosPorPartido) : null;
              const viaja = no || choca ? null : viaje(f, comprometidas, jornada.lugares, jornada.minutosPorPartido);
              return (
                <li key={f.partido._id}>
                  <label className={`flex min-h-11 items-center gap-3 py-2 text-sm ${no ? 'text-slate-500' : 'text-slate-900'}`}>
                    <input
                      type="checkbox"
                      className="h-5 w-5 shrink-0 rounded border-slate-300"
                      checked={marcado(f)}
                      disabled={!!no}
                      onChange={(e) => { setError(''); setCambiados((m) => new Map(m).set(f.partido._id, e.target.checked)); }}
                    />
                    <span className="min-w-0 break-words">
                      <span className="font-semibold">{horaDe(f.minuto)} · {titulo(f.partido)}</span>
                      <span className="block text-xs text-slate-600">
                        {[jornada.lugares.length > 1 ? nombreLugar(jornada.lugares[f.lugar], f.lugar) : '', f.cancha, categoria(f.partido)].filter(Boolean).join(' · ')}
                      </span>
                      {(no || choca) && <span className={`block text-xs font-medium ${choca ? 'text-rose-700' : 'text-slate-600'}`}>{no ?? choca}</span>}
                      {viaja && <span className="block text-xs font-medium text-amber-800">{viaja}</span>}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </ModalBase>
  );
}
