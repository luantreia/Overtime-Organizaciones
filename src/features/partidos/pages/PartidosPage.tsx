import { useCallback, useEffect, useRef, useState } from 'react';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import SinOrganizacion from '../../../shared/components/SinOrganizacion/SinOrganizacion';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { useFiltrosURL } from '../../../shared/hooks/useFiltrosURL';
import type { Partido } from '../../../types';
import { listCompetenciasByOrganizacion } from '../../competencias/services/competenciasService';
import { listFasesByTemporada } from '../../competencias/services/fasesService';
import { listTemporadasByCompetencia } from '../../competencias/services/temporadasService';
import ListaPartidos from '../components/ListaPartidos';
import { getPartidosPorCompetencia, getPartidosPorFase, getPartidosPorTemporada } from '../services/partidoService';

type Opcion = { id: string; nombre: string };
const opciones = (lista: Array<{ _id: string; nombre?: string }>): Opcion[] => lista.map((x) => ({ id: x._id, nombre: x.nombre || 'Sin nombre' }));

/** Los partidos de todas las competencias de la organización. */
const PartidosPage = () => {
  const { organizacionSeleccionada } = useOrganizacion();
  const organizacionId = organizacionSeleccionada?.id;
  const permisos = organizacionSeleccionada?.permisos;
  const { addToast } = useToast();
  const [partidos, setPartidos] = useState<Partido[]>([]);
  const [cargando, setCargando] = useState(true);
  const [competencias, setCompetencias] = useState<Opcion[]>([]);
  const [temporadas, setTemporadas] = useState<Opcion[]>([]);
  const [fases, setFases] = useState<Opcion[]>([]);
  // En la URL: sobreviven a recargar, a «atrás» y se pueden compartir por link.
  const { get, set } = useFiltrosURL<'competencia' | 'temporada' | 'fase'>();
  const competenciaId = get('competencia');
  const temporadaId = get('temporada');
  const faseId = get('fase');

  const pedido = useRef(0);
  const traer = useCallback(async () => {
    if (!organizacionId) return;
    const este = ++pedido.current;
    setCargando(true);
    try {
      const lista = faseId ? await getPartidosPorFase(faseId)
        : temporadaId ? await getPartidosPorTemporada(temporadaId)
          : competenciaId ? await getPartidosPorCompetencia(competenciaId)
            : (await Promise.all((await listCompetenciasByOrganizacion(organizacionId)).filter((c) => permisos?.ve(c._id)).map((c) => getPartidosPorCompetencia(c._id)))).flat();
      // Si mientras tanto cambió el filtro, esta respuesta ya no va.
      if (este === pedido.current) setPartidos(lista);
    } catch {
      if (este === pedido.current) addToast({ type: 'error', title: 'No pudimos cargar los partidos', message: 'Actualizá la página.' });
    } finally {
      if (este === pedido.current) setCargando(false);
    }
  }, [organizacionId, permisos, competenciaId, temporadaId, faseId, addToast]);
  useEffect(() => { setPartidos([]); void traer(); }, [traer]);

  // Cambiar de organización invalida los filtros. Se compara contra la anterior (y no en cada
  // montaje) para no borrar los que vienen en el link cuando el contexto termina de cargar.
  const anterior = useRef(organizacionId);
  useEffect(() => {
    if (anterior.current && organizacionId && anterior.current !== organizacionId) set({ competencia: null, temporada: null, fase: null });
    anterior.current = organizacionId;
  }, [organizacionId, set]);

  useEffect(() => {
    setCompetencias([]);
    if (!organizacionId) return undefined;
    let vigente = true;
    listCompetenciasByOrganizacion(organizacionId).then((l) => { if (vigente) setCompetencias(opciones(l.filter((c) => permisos?.ve(c._id)))); }).catch(() => {});
    return () => { vigente = false; };
  }, [organizacionId, permisos]);
  useEffect(() => {
    setTemporadas([]);
    if (!competenciaId) return undefined;
    let vigente = true;
    listTemporadasByCompetencia(competenciaId).then((l) => { if (vigente) setTemporadas(opciones(l)); }).catch(() => {});
    return () => { vigente = false; };
  }, [competenciaId]);
  useEffect(() => {
    setFases([]);
    if (!temporadaId) return undefined;
    let vigente = true;
    listFasesByTemporada(temporadaId).then((l) => { if (vigente) setFases(opciones(l)); }).catch(() => {});
    return () => { vigente = false; };
  }, [temporadaId]);

  if (!organizacionSeleccionada) return <SinOrganizacion />;
  const gestiona = (p: Partido) => !!permisos?.gestiona(p.competencia?.id ?? competenciaId);
  return (
    <div className="-my-3 flex flex-1 flex-col sm:-my-4">
      <ListaPartidos
        titulo={<h1 className="text-xl font-semibold text-slate-900 sm:text-2xl">Partidos</h1>}
        partidos={partidos} cargando={cargando} conLiga={!competenciaId} onRefresh={() => void traer()}
        gestiona={gestiona} stats={() => true}
        onLimpiar={() => set({ competencia: null, temporada: null, fase: null })}
        filtros={[
          { nombre: 'Competencia', todos: 'Todas', valor: competenciaId, opciones: competencias, onElegir: (v) => set({ competencia: v, temporada: null, fase: null }) },
          { nombre: 'Temporada', todos: 'Todas', valor: temporadaId, opciones: temporadas, falta: competenciaId ? undefined : 'Primero elegí la competencia', onElegir: (v) => set({ temporada: v, fase: null }) },
          { nombre: 'Fase', todos: 'Todas', valor: faseId, opciones: fases, falta: temporadaId ? undefined : 'Primero elegí la temporada', onElegir: (v) => set({ fase: v }) },
        ]}
      />
    </div>
  );
};

export default PartidosPage;
