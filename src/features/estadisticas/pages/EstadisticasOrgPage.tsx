import { useEffect, useMemo, useState } from 'react';
import SinOrganizacion from '../../../shared/components/SinOrganizacion/SinOrganizacion';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import { listCompetenciasByOrganizacion, BackendCompetencia } from '../../competencias/services/competenciasService';
import { getPartidosPorCompetencia } from '../../partidos/services/partidoService';
import type { Partido } from '../../../types';
import { ETAPA_LABELS } from '../../competencias/components/derivarRondas';
import { SELECTOR } from '../../jornadas/estilos';
import { TopPartidosDiferencia } from '../components/TopPartidosDiferencia';
import { TablaStandings } from '../components/TablaStandings';

const EstadisticasOrgPage = () => {
  const { organizacionSeleccionada } = useOrganizacion();
  const permisos = organizacionSeleccionada?.permisos;
  const [competencias, setCompetencias] = useState<BackendCompetencia[]>([]);
  const [competenciaId, setCompetenciaId] = useState<string>('');
  const [partidos, setPartidos] = useState<Partido[]>([]);
  const [fase, setFase] = useState<string>('');

  useEffect(() => {
    const orgId = organizacionSeleccionada?.id;
    if (!orgId) {
      setCompetencias([]);
      setCompetenciaId('');
      setPartidos([]);
      return;
    }
    let cancel = false;
    const run = async () => {
      const data = (await listCompetenciasByOrganizacion(orgId)).filter((c) => permisos?.ve(c._id));
      if (cancel) return;
      setCompetencias(data);
      if (data.length && !competenciaId) setCompetenciaId(data[0]._id);
    };
    run();
    return () => { cancel = true; };
  }, [organizacionSeleccionada?.id, permisos, competenciaId]);

  useEffect(() => {
    if (!competenciaId) {
      setPartidos([]);
      setFase('');
      return;
    }
    let cancel = false;
    const run = async () => {
      const data = await getPartidosPorCompetencia(competenciaId);
      if (cancel) return;
      setPartidos(data);
    };
    run();
    return () => { cancel = true; };
  }, [competenciaId]);

  // Fases disponibles derivadas de los partidos cargados
  const fasesDisponibles = useMemo(() => {
    const set = new Set<string>();
    partidos.forEach((p) => {
      if (p.etapa && typeof p.etapa === 'string' && p.etapa.trim()) set.add(p.etapa);
    });
    return Array.from(set);
  }, [partidos]);

  // Partidos filtrados por fase (si se selecciona)
  const partidosFiltrados = useMemo(() => {
    if (!fase) return partidos;
    return partidos.filter((p) => (p.etapa ?? '') === fase);
  }, [partidos, fase]);

  if (!organizacionSeleccionada) {
    return <SinOrganizacion />;
  }

  return (
    <div className="-my-3 space-y-3 sm:-my-4">
      <h1 className="text-xl font-semibold text-slate-900 sm:text-2xl">Estadísticas</h1>
      <div className="flex gap-2">
        <select aria-label="Competencia" className={`${SELECTOR} min-w-0 flex-1`} value={competenciaId} onChange={(e) => { setCompetenciaId(e.target.value); setFase(''); }}>
          {competencias.map((c) => <option key={c._id} value={c._id}>{c.nombre ?? 'Competencia'}</option>)}
        </select>
        {fasesDisponibles.length > 0 && (
          <select aria-label="Etapa" className={`${SELECTOR} min-w-0 flex-1`} value={fase} onChange={(e) => setFase(e.target.value)}>
            <option value="">Todas las etapas</option>
            {fasesDisponibles.map((f) => <option key={f} value={f}>{ETAPA_LABELS[f] ?? f}</option>)}
          </select>
        )}
      </div>

      <section className="grid gap-4 md:grid-cols-2 [&>*]:min-w-0">
        <TablaStandings
          partidos={partidosFiltrados}
          competenciaNombre={competencias.find((c) => c._id === competenciaId)?.nombre}
          organizacionNombre={organizacionSeleccionada?.nombre}
        />
        <TopPartidosDiferencia partidos={partidosFiltrados} top={5} />
      </section>
    </div>
  );
};

export default EstadisticasOrgPage;
