import { useEffect, useState } from 'react';
import { cuandoSeJuega, porMomento } from '../../partidos/utils/cuandoSeJuega';
import AvisoNueva from '../../organizacion/components/AvisoNueva';
import SinOrganizacion from '../../../shared/components/SinOrganizacion/SinOrganizacion';
import { Link } from 'react-router-dom';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import { PARTIDO_URL } from '../../../shared/utils/partidoUrl';
import { listCompetenciasByOrganizacion, getCompetenciaDetalle, type BackendCompetencia } from '../../competencias/services/competenciasService';
import { getPartidosPorCompetencia } from '../../partidos/services/partidoService';
import { getSolicitudesEdicion } from '../../../shared/features/solicitudes/services/solicitudesEdicionService';
import type { ISolicitudEdicion } from '../../../shared/features/solicitudes/types/solicitudesEdicion';
import type { Partido } from '../../../types';
import AtencionSection, { type HuecoDato, type PartidoPendiente } from '../sections/AtencionSection';
import PedidosAfiliacion from '../../../shared/features/afiliaciones/PedidosAfiliacion';
import EdicionesRecibidas from '../../anfitrionas/EdicionesRecibidas';
import ReclamosSection from '../sections/ReclamosSection';
import ProximosPartidosSection from '../sections/ProximosPartidosSection';
import ProgresoTemporadasSection, { type ProgresoTemporada } from '../sections/ProgresoTemporadasSection';

const DashboardOrgPage = () => {
  const { organizacionSeleccionada } = useOrganizacion();
  const permisos = organizacionSeleccionada?.permisos;
  const [competencias, setCompetencias] = useState<BackendCompetencia[]>([]);
  const [loadingCompetencias, setLoadingCompetencias] = useState(false);
  const [loadingResumen, setLoadingResumen] = useState(false);

  const [partidosPendientes, setPartidosPendientes] = useState<PartidoPendiente[]>([]);
  const [partidosProximos, setPartidosProximos] = useState<Partido[]>([]);
  const [sinFecha, setSinFecha] = useState(0);
  const [huecos, setHuecos] = useState<HuecoDato[]>([]);
  const [progresoTemporadas, setProgresoTemporadas] = useState<ProgresoTemporada[]>([]);
  const [solicitudesPendientes, setSolicitudesPendientes] = useState<ISolicitudEdicion[]>([]);
  const [solicitudesPendientesCount, setSolicitudesPendientesCount] = useState(0);
  const [loadingSolicitudes, setLoadingSolicitudes] = useState(false);

  // Competencias de la organización
  useEffect(() => {
    const orgId = organizacionSeleccionada?.id;
    if (!orgId || !permisos || permisos.soloPartidos) {
      setCompetencias([]);
      return;
    }
    let cancelado = false;
    const fetchData = async () => {
      try {
        setLoadingCompetencias(true);
        const data = await listCompetenciasByOrganizacion(orgId);
        if (!cancelado) setCompetencias(data.filter((c) => permisos.ve(c._id)));
      } finally {
        if (!cancelado) setLoadingCompetencias(false);
      }
    };
    fetchData();
    return () => {
      cancelado = true;
    };
  }, [organizacionSeleccionada?.id, permisos]);

  // Solicitudes pendientes de aprobar (independiente de las competencias, ver plan: no se filtra por org)
  useEffect(() => {
    if (!organizacionSeleccionada?.id) {
      setSolicitudesPendientes([]);
      setSolicitudesPendientesCount(0);
      return;
    }
    let cancelado = false;
    (async () => {
      try {
        setLoadingSolicitudes(true);
        const resp = await getSolicitudesEdicion({ scope: 'aprobables', estado: 'pendiente' });
        if (!cancelado) {
          setSolicitudesPendientes(resp.solicitudes);
          setSolicitudesPendientesCount(resp.total ?? resp.solicitudes.length);
        }
      } catch {
        if (!cancelado) {
          setSolicitudesPendientes([]);
          setSolicitudesPendientesCount(0);
        }
      } finally {
        if (!cancelado) setLoadingSolicitudes(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [organizacionSeleccionada?.id]);

  // Partidos pendientes/próximos + progreso de temporadas + huecos de datos, por competencia
  useEffect(() => {
    if (competencias.length === 0) {
      setPartidosPendientes([]);
      setPartidosProximos([]);
      setSinFecha(0);
      setHuecos([]);
      setProgresoTemporadas([]);
      return;
    }
    let cancelado = false;
    (async () => {
      try {
        setLoadingResumen(true);
        const ahora = new Date();
        const en7dias = new Date(ahora.getTime() + 7 * 24 * 60 * 60 * 1000);

        const resultados = await Promise.all(
          competencias.map(async (c) => {
            const [detalle, partidos] = await Promise.all([
              getCompetenciaDetalle(c._id),
              getPartidosPorCompetencia(c._id),
            ]);
            return { competencia: c, detalle, partidos };
          })
        );

        if (cancelado) return;

        const pendientes: PartidoPendiente[] = [];
        const proximos: Partido[] = [];
        let porProgramar = 0;
        const huecosAcumulados: HuecoDato[] = [];
        const progresoAcumulado: ProgresoTemporada[] = [];

        for (const { competencia, detalle, partidos } of resultados) {
          for (const p of partidos) {
            if (p.estado !== 'programado' && p.estado !== 'en_juego' && p.estado !== 'suspendido') continue;
            // Su fecha es provisoria: ni está por venir ni está atrasado. Sin rivales definidos (una final), todavía no toca.
            if (p.fechaAConfirmar) {
              if (p.equipoLocal && p.equipoVisitante) porProgramar += 1;
              continue;
            }
            const fechaPartido = cuandoSeJuega(p);
            if (!fechaPartido) continue;
            // Sin hora cargada, recién está pendiente cuando terminó el día.
            const vence = p.hora ? fechaPartido : new Date(fechaPartido.getTime() + 24 * 60 * 60 * 1000);
            if (vence < ahora) pendientes.push({ ...p, competenciaId: competencia._id });
            else if (fechaPartido <= en7dias) proximos.push(p);
          }

          const temporadas = detalle.temporadas ?? [];
          const nombreCompetencia = competencia.nombre ?? 'Competencia';

          if (temporadas.length === 0) {
            huecosAcumulados.push({
              id: `comp-sin-temporada-${competencia._id}`,
              texto: `"${nombreCompetencia}" no tiene ninguna temporada creada`,
              href: `/competencias/${competencia._id}`,
            });
          }

          for (const t of temporadas) {
            // La fecha de fin es optativa: sólo hace falta si ya se juega y nadie salió campeón.
            if (!t.fechaFin && t.estado === 'en_curso' && !t.ganador) {
              huecosAcumulados.push({
                id: `temp-sin-fin-${t._id}`,
                texto: `Temporada "${t.nombre}" (${nombreCompetencia}) no tiene fecha de fin`,
                href: `/competencias/${competencia._id}`,
              });
            }

            const inicio = t.fechaInicio ? new Date(t.fechaInicio) : null;
            const fin = t.fechaFin ? new Date(t.fechaFin) : null;
            const vigentePorFecha = !!(inicio && fin && ahora >= inicio && ahora <= fin);
            const noHaCerrado = !fin || fin >= ahora;

            if (vigentePorFecha && t.estado !== 'en_curso') {
              huecosAcumulados.push({
                id: `temp-desactualizada-${t._id}`,
                texto: `Temporada "${t.nombre}" (${nombreCompetencia}) está dentro de sus fechas pero figura como "${t.estado ?? 'sin estado'}"`,
                href: `/competencias/${competencia._id}`,
              });
            }

            if (noHaCerrado) {
              // Unos playoffs vacíos son lo normal hasta que termine la fase que los llena.
              const seLlenanSolas = new Set((t.fases ?? []).filter((f) => f.estado !== 'finalizada')
                .flatMap((f) => [f.configuracion?.progresion?.destinoGanadores, f.configuracion?.progresion?.destinoPerdedores]).filter(Boolean).map(String));
              for (const f of t.fases ?? []) {
                if ((f.participaciones ?? []).length === 0 && !seLlenanSolas.has(f._id)) {
                  huecosAcumulados.push({
                    id: `fase-sin-equipos-${f._id}`,
                    texto: `Fase "${f.nombre ?? 'sin nombre'}" de "${t.nombre}" (${nombreCompetencia}) no tiene equipos inscriptos`,
                    href: `/competencias/${competencia._id}`,
                  });
                }
              }
            }

            if (vigentePorFecha || t.estado === 'en_curso') {
              const fasesDeTemporada = t.fases ?? [];
              const faseIds = new Set(fasesDeTemporada.map((f) => f._id));
              const partidosDeTemporada = partidos.filter((p) => p.faseId && faseIds.has(p.faseId));
              const jugados = partidosDeTemporada.filter((p) => p.estado === 'finalizado').length;

              const fasesProgreso = fasesDeTemporada
                .slice()
                .sort((a, b) => (a.orden ?? 0) - (b.orden ?? 0))
                .map((f) => {
                  const partidosDeFase = partidos.filter((p) => p.faseId === f._id);
                  return {
                    id: f._id,
                    nombre: f.nombre || 'Fase',
                    estado: f.estado,
                    equipos: (f.participaciones ?? []).length,
                    partidosJugados: partidosDeFase.filter((p) => p.estado === 'finalizado').length,
                    partidosTotal: partidosDeFase.length,
                  };
                });

              progresoAcumulado.push({
                id: t._id,
                competenciaId: competencia._id,
                competenciaNombre: nombreCompetencia,
                temporadaNombre: t.nombre,
                equipos: (t.participaciones ?? []).length,
                partidosJugados: jugados,
                partidosTotal: partidosDeTemporada.length,
                fechaInicio: t.fechaInicio,
                fechaFin: t.fechaFin,
                fases: fasesProgreso,
              });
            }
          }
        }

        // Priorizar las temporadas más atrasadas (tiempo transcurrido vs. partidos jugados)
        const calcularAtraso = (t: ProgresoTemporada) => {
          if (!t.fechaInicio || !t.fechaFin) return 0;
          const inicio = new Date(t.fechaInicio).getTime();
          const fin = new Date(t.fechaFin).getTime();
          if (Number.isNaN(inicio) || Number.isNaN(fin) || fin <= inicio) return 0;
          const elapsedPct = Math.min(100, Math.max(0, ((ahora.getTime() - inicio) / (fin - inicio)) * 100));
          const completionPct = t.partidosTotal > 0 ? (t.partidosJugados / t.partidosTotal) * 100 : 0;
          return elapsedPct - completionPct;
        };
        progresoAcumulado.sort((a, b) => calcularAtraso(b) - calcularAtraso(a));

        pendientes.sort(porMomento);
        proximos.sort(porMomento);

        setPartidosPendientes(pendientes);
        setPartidosProximos(proximos);
        setSinFecha(porProgramar);
        setHuecos(huecosAcumulados);
        setProgresoTemporadas(progresoAcumulado);
      } finally {
        if (!cancelado) setLoadingResumen(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [competencias]);

  if (!organizacionSeleccionada || !permisos) {
    return <SinOrganizacion />;
  }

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

  return (
    <div className="space-y-10">
      <header className="flex items-center gap-4">
        {organizacionSeleccionada.logoUrl && (
          <img
            src={organizacionSeleccionada.logoUrl}
            alt={organizacionSeleccionada.nombre}
            className="h-16 w-16 rounded-xl object-contain bg-white border border-slate-200 p-1 shadow-sm"
          />
        )}
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold text-slate-900">{organizacionSeleccionada.nombre}</h1>
          <p className="text-sm text-slate-500">Resumen y accesos directos</p>
        </div>
      </header>

      {permisos.esAdmin ? <AvisoNueva organizacion={organizacionSeleccionada} enlace /> : null}

      <ReclamosSection organizacionId={organizacionSeleccionada.id} />

      {permisos?.esAdmin ? <PedidosAfiliacion tipo="organizacion" entidadId={organizacionSeleccionada.id} /> : null}

      <EdicionesRecibidas organizacionId={organizacionSeleccionada.id} />

      <AtencionSection
        loading={loadingResumen || loadingSolicitudes}
        partidosPendientes={partidosPendientes}
        solicitudesPendientes={solicitudesPendientes}
        solicitudesPendientesCount={solicitudesPendientesCount}
        huecos={huecos}
        sinFecha={sinFecha}
      />

      <ProximosPartidosSection loading={loadingResumen} partidos={partidosProximos} />

      <ProgresoTemporadasSection loading={loadingResumen} temporadas={progresoTemporadas} />

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-slate-900">Mis competencias</h2>
          <Link to="/competencias" className="text-sm font-semibold text-brand-600 hover:text-brand-700">
            Ver todas →
          </Link>
        </div>
        {loadingCompetencias ? (
          <p className="text-sm text-slate-500">Cargando…</p>
        ) : competencias.length === 0 && !permisos.creaCompetencias ? (
          <p className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-sm text-slate-600">No hay competencias para mostrar.</p>
        ) : competencias.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-sm text-slate-600">
            <p className="font-semibold text-slate-900">Todavía no creaste ninguna competencia</p>
            <p className="mt-1">Es tu liga o torneo. Te guiamos paso a paso: cuándo, cómo se juega y qué equipos.</p>
            <Link to="/competencias/nueva" className="mt-3 inline-flex rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800">Crear mi primera competencia</Link>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {competencias.slice(0, 4).map((c) => (
              <Link
                key={c._id}
                to={`/competencias/${c._id}`}
                className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-card transition hover:border-brand-300 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-slate-900 group-hover:text-brand-600 transition-colors">
                    {c.nombre ?? 'Competencia'}
                  </h3>
                  <span className="text-xl group-hover:translate-x-1 transition-transform">→</span>
                </div>
                <div className="mt-2 text-sm text-slate-600">
                  <p><span className="text-muted">Modalidad:</span> {c.modalidad ?? '—'}</p>
                  <p><span className="text-muted">Categoría:</span> {c.categoria ?? '—'}</p>
                  <p><span className="text-muted">Estado:</span> <span className="capitalize">{c.estado?.replace('_', ' ') ?? '—'}</span></p>
                </div>
              </Link>
            ))}
          </div>
        )}
        {competencias.length > 4 && (
          <p className="text-sm text-slate-500">
            Y {competencias.length - 4} más — <Link to="/competencias" className="font-semibold text-brand-600 hover:text-brand-700">buscalas en Competencias</Link>.
          </p>
        )}
      </section>
    </div>
  );
};

export default DashboardOrgPage;
