import { Link, useParams } from 'react-router-dom';
import { Tabs, TabPanel } from 'overtime-kit';
import { useFiltrosURL } from '../../../shared/hooks/useFiltrosURL';
import { useCompetenciaDetalle } from '../hooks/useCompetenciaDetalle';
import GeneralTab from '../tabs/GeneralTab';
import EstructuraTab from '../tabs/EstructuraTab';
import PartidosTab from '../tabs/PartidosTab';
import VideosTab from '../tabs/VideosTab';
import CompetenciaRankedSection from '../sections/CompetenciaRankedSection';

type Tab = 'general' | 'estructura' | 'partidos' | 'videos' | 'ranked';

const ETIQUETAS: Record<Tab, string> = {
  general: 'General',
  estructura: 'Fases',
  partidos: 'Partidos',
  videos: 'Videos',
  ranked: 'Ranked',
};

/**
 * Cáscara del detalle de una competencia: carga lo compartido, dibuja el encabezado y elige la
 * pestaña según `?tab=`. Cada pestaña es dueña de su propio estado (ver `../tabs/`); si algo nuevo
 * es de una sola pestaña, va en esa pestaña y no acá.
 */
const CompetenciaDetallePage = () => {
  const { id: competenciaId } = useParams<{ id: string }>();
  const detalle = useCompetenciaDetalle(competenciaId);
  const filtros = useFiltrosURL<'tab'>();

  const esLod = detalle.datos.rankedEnabled;
  // Una LoD no lleva equipos ni fases. Si igual tiene alguna cargada, se sigue viendo.
  const conFases = !esLod || Object.values(detalle.fasesPorTemporada).some((fases) => fases.length > 0);
  const tabs: Tab[] = [
    ...(esLod ? ['ranked' as const] : []),
    ...(conFases ? ['estructura' as const] : []),
    'partidos',
    ...(detalle.puedeVideos ? ['videos' as const] : []),
    ...(detalle.esAdmin ? ['general' as const] : []),
  ];
  const pedida = filtros.get('tab') as Tab;
  // La primera es la pestaña por defecto: no se escribe en la URL.
  const tab: Tab = tabs.includes(pedida) ? pedida : tabs[0];
  const setTab = (t: Tab) => filtros.set({ tab: t === tabs[0] ? null : t });

  if (!competenciaId) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
        <h1 className="text-xl font-semibold text-slate-900">Competencia no encontrada</h1>
      </div>
    );
  }

  // Hasta saber si es una LoD no se sabe con qué pestaña abre.
  if (detalle.loading && !detalle.organizacionId) {
    return <p role="status" className="py-12 text-center text-sm text-slate-600">Cargando competencia…</p>;
  }

  const nombre = detalle.datos.nombre || 'Competencia';

  return (
    <div className="-my-3 flex flex-1 flex-col gap-3 sm:-my-4">
      <header>
        <div className="flex items-center gap-2">
          <Link to="/competencias" aria-label="Volver a Competencias" className="-ml-3 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-xl text-slate-700 hover:bg-slate-100">←</Link>
          <h1 className="line-clamp-2 min-w-0 break-words text-lg font-semibold leading-tight text-slate-900 sm:text-xl">{nombre}</h1>
        </div>
        <Tabs
          aria-label="Secciones de la competencia"
          idBase="competencia"
          size="sm"
          className="mt-1 scrollbar-hide -mx-4 px-4 sm:mx-0 sm:px-0 [&>button]:min-h-11"
          items={tabs.map((t) => ({ id: t, label: ETIQUETAS[t] }))}
          value={tab}
          onChange={setTab}
        />
      </header>

      <TabPanel idBase="competencia" id={tab} className="flex flex-1 flex-col">
        {tab === 'general' ? <GeneralTab competenciaId={competenciaId} detalle={detalle} /> : null}
        {tab === 'estructura' ? <EstructuraTab competenciaId={competenciaId} detalle={detalle} /> : null}
        {tab === 'partidos' ? <PartidosTab competenciaId={competenciaId} detalle={detalle} /> : null}
        {tab === 'videos' ? <VideosTab competenciaId={competenciaId} /> : null}
        {tab === 'ranked' ? (
          <CompetenciaRankedSection
            competenciaId={competenciaId}
            modalidad={detalle.datos.modalidad}
            categoria={detalle.datos.categoria}
            organizacionId={detalle.organizacionId || undefined}
          />
        ) : null}
      </TabPanel>
    </div>
  );
};

export default CompetenciaDetallePage;
