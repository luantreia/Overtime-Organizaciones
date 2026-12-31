import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthContext';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import SinOrganizacion from '../../../shared/components/SinOrganizacion/SinOrganizacion';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import PedidosAfiliacion from '../../../shared/features/afiliaciones/PedidosAfiliacion';
import { getSolicitudesEdicion } from '../../../shared/features/solicitudes/services/solicitudesEdicionService';
import { PARTIDO_URL } from '../../../shared/utils/partidoUrl';
import type { Partido } from '../../../types';
import EdicionesRecibidas from '../../anfitrionas/EdicionesRecibidas';
import { getCompetenciaDetalle, listCompetenciasByOrganizacion } from '../../competencias/services/competenciasService';
import { BTN_SEC } from '../../jornadas/estilos';
import { listarJornadas, type ListaJornadas, type ResumenJornada } from '../../jornadas/jornadasService';
import AvisoNueva from '../../organizacion/components/AvisoNueva';
import { ModalPartidoAdmin } from '../../partidos/components';
import ModalCargarResultado from '../../partidos/components/modals/ModalCargarResultado';
import { getPartidosPorCompetencia } from '../../partidos/services/partidoService';
import ProgresoTemporadasSection from '../sections/ProgresoTemporadasSection';
import QueSigueSection from '../sections/QueSigueSection';
import ReclamosSection from '../sections/ReclamosSection';
import SinResultadoModal from '../sections/SinResultadoModal';
import { progresoDe, queSigue, type DatosCompetencia } from '../utils/queSigue';

type Todo = { datos: DatosCompetencia[]; jornadas: ListaJornadas | null; solicitudes: number; ahora: Date };
const partidos = (n: number) => `${n} ${n === 1 ? 'partido' : 'partidos'}`;
const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const hora = (fecha: string) => new Date(fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

const Hoy = ({ titulo, detalle, href, accion }: { titulo: string; detalle: string; href: string; accion: string }) => (
  <section aria-label="Hoy se juega" className="flex flex-wrap items-center gap-3 rounded-xl bg-brand-600 p-4 text-white [@media(max-height:700px)]:flex-nowrap [@media(max-height:700px)]:py-3">
    <div className="min-w-0 flex-1 basis-52 [@media(max-height:700px)]:basis-0">
      <p className="text-sm font-semibold">Hoy se juega</p>
      <h2 className="line-clamp-2 break-words text-xl font-bold leading-tight [@media(max-height:700px)]:text-base">{titulo}</h2>
      <p className="mt-1 text-sm">{detalle}</p>
    </div>
    <Link to={href} className="inline-flex min-h-11 flex-1 items-center justify-center whitespace-nowrap rounded-lg bg-white px-4 text-sm font-semibold text-brand-700 hover:bg-brand-50 sm:flex-none [@media(max-height:700px)]:max-w-28 [@media(max-height:700px)]:whitespace-normal [@media(max-height:700px)]:text-center">{accion}</Link>
  </section>
);

const Proximas = ({ jornadas }: { jornadas: ResumenJornada[] }) => (
  <section aria-labelledby="titulo-proximas" className="hidden lg:block">
    <h2 id="titulo-proximas" className="mb-2 text-base font-semibold text-slate-900">Próximas jornadas</h2>
    {jornadas.length > 0 ? (
      <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {jornadas.slice(0, 5).map((j) => (
          <li key={j._id}>
            <Link to={`/jornadas/${j._id}`} className="flex min-h-[4rem] items-center gap-3 px-3.5 py-2 hover:bg-slate-50">
              <span className="w-20 shrink-0 text-xs font-semibold text-slate-600">{mayuscula(new Date(j.fechaInicio).toLocaleDateString('es-AR', { weekday: 'short', day: 'numeric', month: 'short' }))}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-slate-900">{j.nombre}</span>
                <span className="block truncate text-xs text-slate-600">{[partidos(j.partidos), j.lugar].filter(Boolean).join(' · ')}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    ) : <p className="rounded-xl border border-slate-200 bg-white px-4 py-5 text-sm text-slate-600">No hay ninguna armada.</p>}
    <Link to="/jornadas" className={`${BTN_SEC} mt-3`}>{jornadas.length ? 'Ver jornadas' : 'Armar una jornada'}</Link>
  </section>
);

/** Inicio: si hoy se juega, y qué hay para resolver. */
export default function DashboardOrgPage() {
  const { organizacionSeleccionada } = useOrganizacion();
  const { token } = useAuth();
  const { addToast } = useToast();
  const permisos = organizacionSeleccionada?.permisos;
  const organizacionId = organizacionSeleccionada?.id;
  const [todo, setTodo] = useState<Todo | null>(null);
  const [error, setError] = useState(false);
  const [vuelta, setVuelta] = useState(0);
  const [eligiendo, setEligiendo] = useState(false);
  const [resultado, setResultado] = useState<Partido | null>(null);
  const [estadisticas, setEstadisticas] = useState('');
  const recargar = useCallback(() => setVuelta((n) => n + 1), []);

  useEffect(() => setTodo(null), [organizacionId]);
  useEffect(() => {
    if (!organizacionId || !permisos || permisos.soloPartidos) return undefined;
    let vigente = true;
    (async () => {
      try {
        const [competencias, jornadas, solicitudes] = await Promise.all([
          listCompetenciasByOrganizacion(organizacionId),
          // Quien sólo mira no arma jornadas: sin ellas, el resto de la página sirve igual.
          listarJornadas(organizacionId).catch(() => null),
          getSolicitudesEdicion({ scope: 'aprobables', estado: 'pendiente' }).then((r) => r.total ?? r.solicitudes.length).catch(() => 0),
        ]);
        const datos = await Promise.all(competencias.filter((c) => permisos.ve(c._id)).map(async (competencia) => {
          const [detalle, suyos] = await Promise.all([getCompetenciaDetalle(competencia._id), getPartidosPorCompetencia(competencia._id)]);
          return { competencia, detalle, partidos: suyos, gestiona: permisos.gestiona(competencia._id) };
        }));
        if (!vigente) return;
        setTodo({ datos, jornadas, solicitudes, ahora: new Date() });
        setError(false);
      } catch {
        if (vigente) setError(true);
      }
    })();
    return () => { vigente = false; };
  }, [organizacionId, permisos, vuelta]);

  const sigue = useMemo(() => todo && queSigue(todo), [todo]);
  const progreso = useMemo(() => (todo ? progresoDe(todo.datos, todo.ahora) : []), [todo]);

  if (!organizacionSeleccionada || !permisos) return <SinOrganizacion />;

  if (permisos.soloPartidos) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center shadow-card">
        <h1 className="text-xl font-semibold text-slate-900">Sos parte del staff de {organizacionSeleccionada.nombre}</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
          Los partidos que te asignan los vas a encontrar en Overtime Partido, con este mismo usuario.
        </p>
        <a href={PARTIDO_URL} className="mt-5 inline-flex rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700">
          Ver mis partidos
        </a>
      </div>
    );
  }

  const cargarResultados = () => {
    if (sigue?.sinResultado.length === 1) setResultado(sigue.sinResultado[0]);
    else setEligiendo(true);
  };

  return (
    <div className="-my-3 space-y-3 sm:space-y-4 lg:-my-4 lg:space-y-3">
      <h1 className="text-xl font-semibold text-slate-900 sm:text-2xl">{mayuscula(new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' }))}</h1>

      {permisos.esAdmin ? <AvisoNueva organizacion={organizacionSeleccionada} enlace /> : null}
      <ReclamosSection organizacionId={organizacionSeleccionada.id} />
      {permisos.esAdmin ? <PedidosAfiliacion tipo="organizacion" entidadId={organizacionSeleccionada.id} /> : null}
      <EdicionesRecibidas organizacionId={organizacionSeleccionada.id} />

      {error && (
        <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          No pudimos cargar lo pendiente. <button type="button" onClick={recargar} className="font-semibold underline">Reintentar</button>
        </p>
      )}
      {!sigue && !error && (
        <div role="status" className="space-y-3">
          <span className="sr-only">Cargando lo pendiente…</span>
          <div className="h-32 animate-pulse rounded-xl bg-slate-200" />
          <div className="h-80 animate-pulse rounded-xl bg-slate-200" />
        </div>
      )}
      {sigue && todo && (todo.datos.length === 0 && permisos.creaCompetencias ? (
        <section className="rounded-xl border border-slate-200 bg-white px-4 py-6 text-sm text-slate-600">
          <h2 className="text-base font-semibold text-slate-900">Todavía no creaste ninguna competencia</h2>
          <p className="mt-1">Es tu liga o torneo. Te guiamos paso a paso: cuándo, cómo se juega y qué equipos.</p>
          <Link to="/competencias/nueva" className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700">Crear mi primera competencia</Link>
        </section>
      ) : (
        <>
          {sigue.hoy.map((j) => (
            <Hoy key={j._id} titulo={j.nombre} detalle={`${partidos(j.enPie)} desde las ${hora(j.fechaInicio)}${j.lugar ? `, en ${j.lugar}` : ''}`} href={`/jornadas/${j._id}`} accion="Abrir la jornada" />
          ))}
          {sigue.sueltosHoy > 0 && <Hoy titulo={partidos(sigue.sueltosHoy)} detalle="No son parte de una jornada" href="/partidos" accion="Ver partidos" />}
          <div className={`grid items-start gap-6 ${todo.jornadas ? 'lg:grid-cols-[3fr_2fr]' : ''}`}>
            <QueSigueSection pasos={sigue.pasos} onResultados={cargarResultados} />
            {todo.jornadas && <Proximas jornadas={sigue.proximas} />}
          </div>
          {progreso.length > 0 && (
            <details>
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-slate-700">Cómo van las ligas ({progreso.length})</summary>
              <ProgresoTemporadasSection loading={false} temporadas={progreso} />
            </details>
          )}
        </>
      ))}

      {eligiendo && sigue && <SinResultadoModal partidos={sigue.sinResultado} onCerrar={() => setEligiendo(false)} onElegir={(p) => { setEligiendo(false); setResultado(p); }} />}
      {resultado && (
        <ModalCargarResultado
          partido={resultado}
          onClose={() => setResultado(null)}
          onEstadisticas={() => { setEstadisticas(resultado.id); setResultado(null); }}
          onGuardado={() => { setResultado(null); addToast({ type: 'success', title: 'Resultado guardado' }); recargar(); }}
        />
      )}
      {estadisticas && (
        <ModalPartidoAdmin
          partidoId={estadisticas} token={token ?? ''}
          onClose={() => { setEstadisticas(''); recargar(); }}
          onPartidoEliminado={() => { setEstadisticas(''); recargar(); }}
        />
      )}
    </div>
  );
}
