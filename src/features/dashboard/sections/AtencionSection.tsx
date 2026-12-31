import { Link } from 'react-router-dom';
import type { Partido } from '../../../types';
import { formatFechaPartido } from '../../../shared/utils/fechaPartido';
import type { ISolicitudEdicion } from '../../../shared/features/solicitudes/types/solicitudesEdicion';

export type PartidoPendiente = Partido & { competenciaId: string };

export interface HuecoDato {
  id: string;
  texto: string;
  href: string;
}

interface AtencionSectionProps {
  loading: boolean;
  partidosPendientes: PartidoPendiente[];
  solicitudesPendientes: ISolicitudEdicion[];
  solicitudesPendientesCount: number;
  huecos: HuecoDato[];
  /** Partidos con los dos equipos definidos y sin día. */
  sinFecha: number;
}

const partidoTexto = (p: Partido) => {
  const local = p.equipoLocal?.nombre ?? p.localNombre ?? 'Local';
  const visitante = p.equipoVisitante?.nombre ?? p.visitanteNombre ?? 'Visitante';
  return `${local} vs ${visitante} — ${formatFechaPartido(p.hora ? `${p.fecha}T${p.hora}` : p.fecha)}`;
};

// Labels cortas para el feed del dashboard. La lista completa y las acciones
// de aprobar/rechazar (con motivo obligatorio y doble confirmación) viven en
// /notificaciones — acá solo se previsualiza, no se duplica esa lógica.
const SOLICITUD_LABELS: Record<string, string> = {
  'jugador-equipo-crear': 'Nuevo contrato de jugador',
  'jugador-equipo-editar': 'Editar contrato de jugador',
  'jugador-equipo-eliminar': 'Eliminar contrato de jugador',
  'participacion-temporada-crear': 'Inscribir equipo',
  'participacion-temporada-actualizar': 'Actualizar inscripción',
  'participacion-temporada-eliminar': 'Eliminar inscripción',
  'jugador-temporada-crear': 'Agregar a lista de buena fe',
  'jugador-temporada-actualizar': 'Editar en lista de buena fe',
  'jugador-temporada-eliminar': 'Quitar de lista de buena fe',
  resultadoPartido: 'Resultado de partido',
  editarPartidoCompetencia: 'Editar partido',
  editarPartidoVideo: 'Video del partido',
};

const solicitudTexto = (s: ISolicitudEdicion) => SOLICITUD_LABELS[s.tipo] ?? s.tipo;

const Tile = ({
  titulo,
  valor,
  tono,
  href,
}: {
  titulo: string;
  valor: number;
  tono: 'rose' | 'amber' | 'emerald';
  href: string;
}) => {
  const toneClasses = {
    rose: 'border-rose-200 bg-rose-50 text-rose-700',
    amber: 'border-amber-200 bg-amber-50 text-amber-700',
    emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  }[tono];
  return (
    <Link
      to={href}
      className={`flex flex-col gap-1 rounded-2xl border p-3 shadow-card sm:p-5 transition hover:shadow-md ${toneClasses}`}
    >
      <p className="text-3xl font-bold">{valor}</p>
      <p className="text-xs font-medium sm:text-sm">{titulo}</p>
    </Link>
  );
};

const AtencionSection = ({ loading, partidosPendientes, solicitudesPendientes, solicitudesPendientesCount, huecos, sinFecha }: AtencionSectionProps) => {
  const totalPendiente = partidosPendientes.length + solicitudesPendientesCount + huecos.length + sinFecha;

  if (loading) {
    return (
      <section className="grid gap-4 sm:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-200" />
        ))}
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <h2 className="text-lg font-semibold text-slate-900">Necesita tu atención</h2>

      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <Tile
          titulo="Partidos sin resultado"
          valor={partidosPendientes.length}
          tono={partidosPendientes.length > 0 ? 'rose' : 'emerald'}
          href="/partidos"
        />
        <Tile
          titulo="Solicitudes pendientes"
          valor={solicitudesPendientesCount}
          tono={solicitudesPendientesCount > 0 ? 'amber' : 'emerald'}
          href="/notificaciones"
        />
        <Tile
          titulo="Datos incompletos"
          valor={huecos.length}
          tono={huecos.length > 0 ? 'amber' : 'emerald'}
          href="/competencias"
        />
      </div>

      {totalPendiente === 0 ? (
        <p className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-700">
          No hay resultados, fechas ni solicitudes pendientes.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white">
          {sinFecha > 0 ? (
            <li>
              <Link to="/jornadas" className="flex items-center gap-3 px-4 py-3 text-sm transition hover:bg-slate-50">
                <span className="shrink-0 text-base" aria-hidden>📅</span>
                <span className="flex-1 text-slate-700">{sinFecha === 1 ? '1 partido sin fecha' : `${sinFecha} partidos sin fecha`}</span>
                <span className="flex-shrink-0 font-semibold text-brand-700">Armar jornada</span>
              </Link>
            </li>
          ) : null}
          {partidosPendientes.slice(0, 4).map((p) => (
            <li key={`partido-${p.id}`}>
              <Link to={`/competencias/${p.competenciaId}?tab=partidos`} className="flex items-center gap-3 px-4 py-3 text-sm transition hover:bg-slate-50">
                <span className="shrink-0 text-base" aria-hidden>🕐</span>
                <span className="flex-1 text-slate-700">{partidoTexto(p)}</span>
                <span className="flex-shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-2xs font-bold uppercase tracking-wide text-rose-700">
                  Falta resultado
                </span>
              </Link>
            </li>
          ))}
          {solicitudesPendientes.slice(0, 4).map((s) => (
            <li key={`solicitud-${s._id}`}>
              <Link to="/notificaciones" className="flex items-center gap-3 px-4 py-3 text-sm transition hover:bg-slate-50">
                <span className="shrink-0 text-base" aria-hidden>📝</span>
                <span className="flex-1 text-slate-700">
                  {solicitudTexto(s)}
                  {s.requiereDobleConfirmacion && (
                    <span className="ml-1.5 text-2xs font-bold uppercase tracking-wide text-amber-600">· doble confirmación</span>
                  )}
                </span>
                <span className="flex-shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-2xs font-bold uppercase tracking-wide text-amber-700">
                  Revisar
                </span>
              </Link>
            </li>
          ))}
          {huecos.slice(0, 4).map((h) => (
            <li key={`hueco-${h.id}`}>
              <Link to={h.href} className="flex items-center gap-3 px-4 py-3 text-sm transition hover:bg-slate-50">
                <span className="shrink-0 text-base" aria-hidden>🕳️</span>
                <span className="flex-1 text-slate-700">{h.texto}</span>
                <span className="flex-shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-2xs font-bold uppercase tracking-wide text-amber-700">
                  Revisar
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default AtencionSection;
