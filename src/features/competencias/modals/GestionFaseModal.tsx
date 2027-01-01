import { useEffect, useMemo, useState } from 'react';
import { fechaDePartido } from '../../../shared/utils/fechaPartido';
import { Link } from 'react-router-dom';
import ConfirmModal from '../../../shared/components/ConfirmModal/ConfirmModal';
import type { BackendFase, BackendParticipacionFase, BackendParticipacionTemporada } from '../services';
import { recalcularFase } from '../services';
import FaseLigaSection from './sections/FaseLigaSection';
import FaseGruposSection from './sections/FaseGruposSection';
import FasePlayoffSection from './sections/FasePlayoffSection';
import { updateParticipacionFase, deleteParticipacionFase } from '../services/participacionFaseService';
import { getPartidosPorFase, crearPartidoCompetencia, actualizarPartido, eliminarPartido, getPartidoDetallado, type PartidoDetallado } from '../../partidos/services/partidoService';
import type { Partido } from '../../../types';
import ModalInformacionPartido from '../../partidos/components/modals/ModalInformacionPartido';
import ModalAlineacionPartido from '../../partidos/components/modals/ModalAlineacionPartido';
import ModalGestionSets from '../../partidos/components/modals/ModalGestionSets';
import ModalCapturaSetEstadisticas from '../../partidos/components/modals/ModalCapturaSetEstadisticas';
import { getTemporadaById } from '../services/temporadasService';
import { getCompetenciaById } from '../services/competenciasService';
import { VisualBracket } from '../components/VisualBracket';
import { sugerirEtapas, type SugerenciaEtapa } from '../components/sugerirEtapas';
import { ETAPA_LABELS, ORDEN_SECUENCIAL, POR_DEFINIR } from '../components/derivarRondas';
import { extraerYoutubeId } from '../../../shared/utils/youtube';
import {
  InformationCircleIcon,
  ListBulletIcon,
  UserGroupIcon,
  ClipboardDocumentListIcon,
  VideoCameraIcon,
} from '@heroicons/react/20/solid';
import AlertaEquiposNuevos from '../movimientos/AlertaEquiposNuevos';
import { inscribirVarios } from '../movimientos/inscribir';
import ConfigurarReglamentoModal from './ConfigurarReglamentoModal';
import GestionJugadoresFaseModal from './GestionJugadoresFaseModal';
import GestionPlanillerosModal from './GestionPlanillerosModal';
import CuerpoArbitralModal from './CuerpoArbitralModal';
import SorteoEquipos from '../../arbitros/SorteoEquipos';
import { useToken } from '../../../app/providers/AuthContext';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  esAdmin: boolean;
  fase?: BackendFase;
  temporadaId?: string;
  competenciaId?: string;
  competenciaNombre?: string;
  temporadaNombre?: string;
  participantesFase: BackendParticipacionFase[];
  participantesTemporada: BackendParticipacionTemporada[];
  todasLasFases: BackendFase[];
  onAgregar: (faseId: string, ptId: string, opts?: { grupo?: string; division?: string; confirmar?: boolean }) => void | Promise<void>;
  onGenerarLlave?: (faseId: string) => void | Promise<void>;
  onEditarFase: (fase: BackendFase, temporadaId: string, payload?: Partial<BackendFase>) => void | Promise<void>;
  onRefresh?: () => void | Promise<void>;
  initialTab?: 'participantes' | 'partidos' | 'configuracion';
};

export default function GestionParticipantesFaseModal({
  isOpen,
  onClose,
  esAdmin,
  fase,
  temporadaId,
  competenciaId,
  competenciaNombre,
  temporadaNombre,
  participantesFase,
  participantesTemporada,
  todasLasFases,
  onAgregar,
  onGenerarLlave,
  onEditarFase,
  onRefresh,
  initialTab
}: Props) {
  const [reglamentoOpen, setReglamentoOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'participantes' | 'partidos' | 'configuracion'>(initialTab || 'participantes');

  useEffect(() => {
    if (isOpen) setActiveTab(initialTab || 'participantes');
  }, [isOpen, initialTab]);
  const [selectedPTs, setSelectedPTs] = useState<string[]>([]);
  const [grupo, setGrupo] = useState('');
  const [division, setDivision] = useState('');
  const [items, setItems] = useState<BackendParticipacionFase[]>(participantesFase || []);
  const [notice, setNotice] = useState<string>('');
  const [confirmDeleteParticipanteId, setConfirmDeleteParticipanteId] = useState<string | null>(null);
  const [participacionFaseJugadores, setParticipacionFaseJugadores] = useState<BackendParticipacionFase | null>(null);
  const [confirmDeleteAllPartidos, setConfirmDeleteAllPartidos] = useState(false);

  /** Con el torneo empezado, los equipos nuevos que tendrían que esperar al siguiente. */
  const [esperan, setEsperan] = useState<{ ids: string[]; mensaje: string } | null>(null);
  const [inscribiendo, setInscribiendo] = useState(false);
  useEffect(() => { setEsperan(null); }, [isOpen, fase?._id]);

  const inscribir = async (ids: string[], confirmar = false) => {
    if (!fase?._id) return;
    setInscribiendo(true);
    setNotice(`Inscribiendo ${ids.length} equipos...`);
    const r = await inscribirVarios(ids, (id) => onAgregar(fase._id, id, { grupo: grupo || undefined, division: division || undefined, confirmar }));
    setInscribiendo(false);
    const quedan = [...r.esperan, ...r.fallaron];
    setEsperan(r.esperan.length ? { ids: r.esperan, mensaje: r.mensaje } : null);
    setSelectedPTs(quedan);
    if (!quedan.length) { setGrupo(''); setDivision(''); }
    if (r.fallaron.length) setNotice(`No se agregaron ${r.fallaron.length} equipos. ${r.error}`);
    else if (r.esperan.length) setNotice('');
    else { setNotice('Equipos agregados exitosamente'); setTimeout(() => setNotice(''), 1500); }
    if (quedan.length < ids.length) onRefresh?.();
  };

  const handleDeleteParticipante = (id: string) => {
    setConfirmDeleteParticipanteId(id);
  };

  const handleConfirmDeleteParticipante = async () => {
    if (!confirmDeleteParticipanteId) return;
    const id = confirmDeleteParticipanteId;
    setConfirmDeleteParticipanteId(null);
    await deleteParticipacionFase(id);
    setItems((prev) => prev.filter((p) => p._id !== id));
    setNotice('Participante eliminado'); setTimeout(() => setNotice(''), 1200);
    onRefresh?.();
  };

  const handleConfirmDeleteAllPartidos = async () => {
    setConfirmDeleteAllPartidos(false);
    setNotice('Eliminando partidos...');
    try {
      for (const p of partidos) {
        await eliminarPartido(p.id);
      }
      if (fase?._id) await recalcularFase(fase._id);
      await refrescarPartidos();
      setNotice('✨ Calendario limpiado. Ya puedes generar uno nuevo.');
      setTimeout(() => setNotice(''), 3000);
      if (onRefresh) onRefresh();
    } catch (e) {
      setNotice('❌ Error al eliminar algunos partidos');
    }
  };

  useEffect(() => {
    setItems(participantesFase || []);
  }, [participantesFase]);

  const [partidos, setPartidos] = useState<Partido[]>([]);
  const [nuevoLocal, setNuevoLocal] = useState('');
  const [nuevoVisitante, setNuevoVisitante] = useState('');
  const [nuevaFecha, setNuevaFecha] = useState('');
  const [nuevaHora, setNuevaHora] = useState('');
  const [nuevaEtapa, setNuevaEtapa] = useState('');
  const [infoModalAbierto, setInfoModalAbierto] = useState(false);
  const [partidoInfoId, setPartidoInfoId] = useState<string | null>(null);
  const [gestionSetsAbierto, setGestionSetsAbierto] = useState(false);
  const [partidoSetsId, setPartidoSetsId] = useState<string | null>(null);
  const [capturaSetAbierta, setCapturaSetAbierta] = useState(false);
  const [numeroSetEnCaptura, setNumeroSetEnCaptura] = useState<number | null>(null);
  const [partidoDetalladoCaptura, setPartidoDetalladoCaptura] = useState<PartidoDetallado | null>(null);
  const token = useToken();
  const [alineacionModalAbierto, setAlineacionModalAbierto] = useState(false);
  const [partidoAlineacionId, setPartidoAlineacionId] = useState<string | null>(null);
  const [planillerosPartido, setPlanillerosPartido] = useState<{ id: string; fecha?: string; nombre?: string } | null>(null);
  const [arbitrosPartido, setArbitrosPartido] = useState<Partido | null>(null);
  const [planillerosFaseAbierto, setPlanillerosFaseAbierto] = useState(false);
  const [modalidadComp, setModalidadComp] = useState<string | undefined>(undefined);
  const [categoriaComp, setCategoriaComp] = useState<string | undefined>(undefined);

  // Filtros de partidos
  const [searchTerm, setSearchTerm] = useState('');
  const [filterEstado, setFilterEstado] = useState<string | 'all'>('all');

  // Drag and Drop State for Visual Builder
  const [modoVisual, setModoVisual] = useState(false);
  const [dragItem, setDragItem] = useState<{ id: string, nombre: string, escudo?: string } | null>(null);
  const [partidosEnCola, setPartidosEnCola] = useState<any[]>([]);
  const [sugerencias, setSugerencias] = useState<any[]>([]);

  // Quick Edit States — one entry per partido, supports simultaneous edits
  type QuickEntry = { local: number; visitante: number; finalizar: boolean; saving: boolean };
  const [quickEdits, setQuickEdits] = useState<Map<string, QuickEntry>>(new Map());

  const openQuickEdit = (p: Partido) => {
    setQuickEdits(prev => {
      const next = new Map(prev);
      next.set(p.id, {
        local: p.marcadorLocal ?? 0,
        visitante: p.marcadorVisitante ?? 0,
        finalizar: p.estado !== 'en_juego',
        saving: false,
      });
      return next;
    });
  };

  // Edición rápida del link de video — independiente del marcador
  type VideoEntry = { value: string; saving: boolean };
  const [videoEdits, setVideoEdits] = useState<Map<string, VideoEntry>>(new Map());

  const openVideoEdit = (p: Partido) => {
    setVideoEdits(prev => {
      const next = new Map(prev);
      next.set(p.id, { value: p.videoUrl ?? '', saving: false });
      return next;
    });
  };

  const closeVideoEdit = (id: string) => {
    setVideoEdits(prev => { const next = new Map(prev); next.delete(id); return next; });
  };

  const patchVideoEdit = (id: string, value: string) => {
    setVideoEdits(prev => {
      const entry = prev.get(id);
      if (!entry) return prev;
      const next = new Map(prev);
      next.set(id, { ...entry, value });
      return next;
    });
  };

  const handleSaveVideo = async (partidoId: string) => {
    const entry = videoEdits.get(partidoId);
    if (!entry) return;
    if (entry.value && !extraerYoutubeId(entry.value)) {
      setNotice('❌ El link de video no parece ser un link de YouTube válido');
      setTimeout(() => setNotice(''), 3000);
      return;
    }
    setVideoEdits(prev => {
      const next = new Map(prev);
      next.set(partidoId, { ...entry, saving: true });
      return next;
    });
    try {
      await actualizarPartido(partidoId, { videoUrl: entry.value });
      closeVideoEdit(partidoId);
      setNotice('✅ Video guardado');
      setTimeout(() => setNotice(''), 2500);
      await refrescarPartidos();
      onRefresh?.();
    } catch (error) {
      console.error('Error guardando video:', error);
      setVideoEdits(prev => {
        const next = new Map(prev);
        const current = next.get(partidoId);
        if (current) next.set(partidoId, { ...current, saving: false });
        return next;
      });
      setNotice('❌ Error al guardar el video');
      setTimeout(() => setNotice(''), 3000);
    }
  };

  const closeQuickEdit = (id: string) => {
    setQuickEdits(prev => { const next = new Map(prev); next.delete(id); return next; });
  };

  const patchQuickEdit = (id: string, patch: Partial<QuickEntry>) => {
    setQuickEdits(prev => {
      const entry = prev.get(id);
      if (!entry) return prev;
      const next = new Map(prev);
      next.set(id, { ...entry, ...patch });
      return next;
    });
  };

  // Edición rápida de etapa y fecha: la razón de que exista es que "Info → Editar" abre el
  // formulario completo del partido para cambiar un solo campo. Se edita ahí mismo, en el
  // encabezado de la tarjeta, sin abrir nada.
  // Etapa y fecha/hora se editan y guardan por separado — cada una con su propio botón,
  // para que un misclick en una no arrastre un guardado accidental de la otra.
  type EtapaEntry = { etapa: string; saving: boolean };
  const [etapaEdits, setEtapaEdits] = useState<Map<string, EtapaEntry>>(new Map());

  const openEtapaEdit = (p: Partido) => {
    setEtapaEdits((prev) => {
      const next = new Map(prev);
      // Si hay una sugerencia y el organizador todavía no la vio, arranca precargada con esa
      // sugerencia en vez del valor actual — así corregir es aceptar, no volver a tipear.
      const sugerencia = sugerenciasEtapa.get(p.id);
      const etapaInicial = sugerencia?.difiere ? sugerencia.etapaSugerida : (p.etapa || 'otro');
      next.set(p.id, { etapa: etapaInicial, saving: false });
      return next;
    });
  };

  const closeEtapaEdit = (id: string) => {
    setEtapaEdits((prev) => { const next = new Map(prev); next.delete(id); return next; });
  };

  const patchEtapaEdit = (id: string, etapa: string) => {
    setEtapaEdits((prev) => {
      const entry = prev.get(id);
      if (!entry) return prev;
      const next = new Map(prev);
      next.set(id, { ...entry, etapa });
      return next;
    });
  };

  const handleSaveEtapa = async (partidoId: string) => {
    const entry = etapaEdits.get(partidoId);
    if (!entry) return;
    setEtapaEdits((prev) => { const next = new Map(prev); next.set(partidoId, { ...entry, saving: true }); return next; });
    try {
      await actualizarPartido(partidoId, { etapa: entry.etapa });
      closeEtapaEdit(partidoId);
      setNotice('✅ Etapa actualizada');
      setTimeout(() => setNotice(''), 2500);
      await refrescarPartidos();
      onRefresh?.();
    } catch (error) {
      console.error('Error actualizando etapa:', error);
      setEtapaEdits((prev) => {
        const next = new Map(prev);
        const current = next.get(partidoId);
        if (current) next.set(partidoId, { ...current, saving: false });
        return next;
      });
      setNotice('❌ Error al guardar la etapa');
      setTimeout(() => setNotice(''), 3000);
    }
  };

  type FechaEntry = { fecha: string; hora: string; saving: boolean };
  const [fechaEdits, setFechaEdits] = useState<Map<string, FechaEntry>>(new Map());

  const openFechaEdit = (p: Partido) => {
    setFechaEdits((prev) => {
      const next = new Map(prev);
      next.set(p.id, { fecha: p.fecha?.slice(0, 10) || '', hora: p.hora || '', saving: false });
      return next;
    });
  };

  const closeFechaEdit = (id: string) => {
    setFechaEdits((prev) => { const next = new Map(prev); next.delete(id); return next; });
  };

  const patchFechaEdit = (id: string, patch: Partial<Omit<FechaEntry, 'saving'>>) => {
    setFechaEdits((prev) => {
      const entry = prev.get(id);
      if (!entry) return prev;
      const next = new Map(prev);
      next.set(id, { ...entry, ...patch });
      return next;
    });
  };

  const handleSaveFecha = async (partidoId: string) => {
    const entry = fechaEdits.get(partidoId);
    if (!entry) return;
    setFechaEdits((prev) => { const next = new Map(prev); next.set(partidoId, { ...entry, saving: true }); return next; });
    try {
      await actualizarPartido(partidoId, { fecha: entry.fecha, hora: entry.hora || undefined, fechaConfirmada: true });
      closeFechaEdit(partidoId);
      setNotice('✅ Fecha actualizada');
      setTimeout(() => setNotice(''), 2500);
      await refrescarPartidos();
      onRefresh?.();
    } catch (error) {
      console.error('Error actualizando fecha:', error);
      setFechaEdits((prev) => {
        const next = new Map(prev);
        const current = next.get(partidoId);
        if (current) next.set(partidoId, { ...current, saving: false });
        return next;
      });
      setNotice('❌ Error al guardar la fecha');
      setTimeout(() => setNotice(''), 3000);
    }
  };

  // Paginación de partidos
  const [pagePartidos, setPagePartidos] = useState(1);
  const partidosPorPagina = 12;

  useEffect(() => {
    if (activeTab !== 'configuracion') {
      setSugerencias([]);
    }
  }, [activeTab]);

  const refrescarPartidos = async () => {
    if (!fase?._id) return;
    try {
      const lista = await getPartidosPorFase(fase._id);
      setPartidos(lista);
    } catch (e) {
      console.error("Error refrescando partidos:", e);
    }
  };

  /**
   * Cuántos partidos ya existen en una etapa — usado como el próximo `posicionBracket` al crear
   * un cruce a mano (0-indexed: el primero que se crea en esa ronda queda en la posición 0).
   *
   * Por qué así y no "seed real": si el organizador no tiene claro el reglamento de seeding de
   * la liga y arma los cruces a criterio, no hay ranking del que derivar una posición "correcta".
   * Lo único que hace falta es que la ronda quede en el orden en que se fue armando — eso alcanza
   * para que `derivarRondas.ordenarDentroDeRonda` deje de caer al fallback de fecha/hora (que es
   * frágil: dos partidos el mismo día se desempatan por id, no por la rama del cuadro).
   */
  const contarPartidosEnEtapa = (etapa: string) =>
    partidos.filter((p) => (p.etapa || '').toLowerCase() === etapa.toLowerCase()).length;

  const abrirCapturaSet = async (partidoId: string, numeroSet?: number) => {
    setNumeroSetEnCaptura(numeroSet ?? null);
    setGestionSetsAbierto(false);
    setCapturaSetAbierta(true);
    try {
      const detalle = await getPartidoDetallado(partidoId);
      setPartidoDetalladoCaptura(detalle);
    } catch (e) {
      console.error('Error cargando detalle del partido para captura:', e);
      setNotice('❌ No pudimos cargar el detalle del partido');
      setTimeout(() => setNotice(''), 3000);
    }
  };

  const cerrarCapturaSet = async () => {
    setCapturaSetAbierta(false);
    setNumeroSetEnCaptura(null);
    setPartidoDetalladoCaptura(null);
    await refrescarPartidos();
  };

  const handleEliminarPartido = async (partidoId: string) => {
    try {
      setNotice('Eliminando partido...');
      await eliminarPartido(partidoId);
      
      // Recalcular estadísticas después de eliminar
      if (fase?._id) {
        await recalcularFase(fase._id);
      }
      
      await refrescarPartidos();
      setNotice('✅ Partido eliminado exitosamente');
      setTimeout(() => setNotice(''), 2000);
      onRefresh?.();
    } catch (error) {
      console.error('Error eliminando partido:', error);
      setNotice('❌ Error al eliminar el partido');
      setTimeout(() => setNotice(''), 3000);
    }
  };

  const handleSaveQuickScore = async (partidoId: string) => {
    const entry = quickEdits.get(partidoId);
    if (!entry) return;
    patchQuickEdit(partidoId, { saving: true });
    try {
      const { avisoLlave } = await actualizarPartido(partidoId, {
        marcadorLocal: entry.local,
        marcadorVisitante: entry.visitante,
        marcadorModificadoManualmente: true,
        estado: entry.finalizar ? 'finalizado' : 'en_juego',
      });
      closeQuickEdit(partidoId);
      setNotice(avisoLlave ? `⚠️ ${avisoLlave}` : entry.finalizar ? '✅ Resultado guardado' : '✅ Marcador actualizado');
      setTimeout(() => setNotice(''), avisoLlave ? 8000 : 2500);
      await refrescarPartidos();
      onRefresh?.();
    } catch (error) {
      console.error('Error actualizando marcador:', error);
      patchQuickEdit(partidoId, { saving: false });
      setNotice('❌ Error al guardar');
      setTimeout(() => setNotice(''), 3000);
    }
  };

  const handleDragStart = (id: string, nombre: string, escudo?: string, type: 'original' | 'ganador' = 'original') => {
    setDragItem({ id, nombre, escudo, type } as any);
  };

  const handleDrop = (slot: 'local' | 'visitante') => {
    if (!dragItem) return;
    if (slot === 'local') setNuevoLocal((dragItem as any).id);
    else setNuevoVisitante((dragItem as any).id);
    setDragItem(null);
  };

  const ganadoresDisponibles = useMemo(() => {
    return partidos
      .filter(p => p.estado === 'finalizado')
      .map(p => {
        const localGana = (p.marcadorLocal ?? 0) > (p.marcadorVisitante ?? 0);
        return {
          id: localGana ? p.equipoLocal?.id : p.equipoVisitante?.id,
          nombre: localGana ? p.localNombre : p.visitanteNombre,
          escudo: localGana ? p.equipoLocal?.escudo : p.equipoVisitante?.escudo,
          etapa: p.etapa
        };
      })
      .filter(g => g.id);
  }, [partidos]);

  useEffect(() => {
    setItems(participantesFase || []);
  }, [participantesFase, fase?._id, isOpen]);

  useEffect(() => {
    const load = async () => {
      if (!isOpen || !fase?._id) return;
      try {
        const lista = await getPartidosPorFase(fase._id);
        setPartidos(lista);
      } catch {}
    };
    void load();
  }, [isOpen, fase?._id]);

  useEffect(() => {
    const loadCtx = async () => {
      try {
        if (!temporadaId) return;
        const temp = await getTemporadaById(temporadaId);
        if (!temp?.competencia) return;
        const comp = await getCompetenciaById(temp.competencia);
        setModalidadComp(comp?.modalidad);
        setCategoriaComp(comp?.categoria);
      } catch {}
    };
    void loadCtx();
  }, [temporadaId]);

  const existentes = useMemo(() => new Set(
    (items || []).map((pf) =>
      typeof pf.participacionTemporada === 'string' ? pf.participacionTemporada : (pf.participacionTemporada as any)?._id
    )
  ), [items]);

  const opcionesAgregar = useMemo(() => (participantesTemporada || []).filter((pt) => !existentes.has(pt._id)), [participantesTemporada, existentes]);

  const tipo = (fase as any)?.tipo as string | undefined;

  /**
   * Sugerencias de etapa: reconstruye la ronda real de cada partido a partir de quién le ganó a
   * quién y cuándo, y la compara contra lo cargado. Sólo tiene sentido en fases de eliminación
   * (playoff/promoción) — en liga o grupo no hay "rondas" que reconstruir. `ModalCrearPartidoAmistoso`,
   * que es como se cargan estos cruces a mano, no tiene ningún selector de etapa, así que en la
   * práctica casi todo llega como `otro` y esto es lo que ayuda a corregirlo sin adivinar partido
   * por partido.
   */
  const sugerenciasEtapa = useMemo<Map<string, SugerenciaEtapa>>(() => {
    if (tipo !== 'playoff' && tipo !== 'promocion') return new Map();
    const finalizados = partidos.filter(
      (p) => p.estado === 'finalizado' && p.equipoLocal?.id && p.equipoVisitante?.id && p.fecha,
    );
    if (finalizados.length < 2) return new Map();
    const sugerencias = sugerirEtapas(
      finalizados.map((p) => ({
        id: p.id,
        fecha: p.fecha,
        equipoLocalId: p.equipoLocal!.id,
        equipoVisitanteId: p.equipoVisitante!.id,
        marcadorLocal: p.marcadorLocal ?? 0,
        marcadorVisitante: p.marcadorVisitante ?? 0,
        etapaActual: p.etapa ?? null,
      })),
    );
    return new Map(sugerencias.map((s) => [s.partidoId, s]));
  }, [partidos, tipo]);

  const partidosOrdenados = useMemo(() => {
    return [...partidos].sort((a, b) => {
      // Prioridad 1: Posición en el bracket (importante para playoffs)
      if (typeof a.posicionBracket === 'number' && typeof b.posicionBracket === 'number') {
        if (a.posicionBracket !== b.posicionBracket) return a.posicionBracket - b.posicionBracket;
      }
      const ta = a.hora ? `${a.fecha}T${a.hora}` : a.fecha;
      const tb = b.hora ? `${b.fecha}T${b.hora}` : b.fecha;
      if (ta !== tb) return ta.localeCompare(tb);
      // Fallback a ID para mantener el orden de la llave cuando no hay horas definidas
      return (a.id || '').localeCompare(b.id || '');
    });
  }, [partidos]);

  /**
   * Reordena dos partidos de la misma ronda intercambiando su `posicionBracket` — lo que dispara
   * el drag & drop del cuadro visual. Si la ronda todavía no tiene posiciones asignadas (partidos
   * viejos, o creados antes de este cambio, todos con el default 0 del schema), se normaliza toda
   * la ronda primero con el orden que ya se está viendo (por fecha/hora) para no perder ese orden,
   * y recién ahí se aplica el swap de los dos que se arrastraron.
   */
  const handleReordenarBracket = async (idArrastrado: string, idDestino: string) => {
    if (idArrastrado === idDestino) return;
    const a = partidos.find((p) => p.id === idArrastrado);
    const b = partidos.find((p) => p.id === idDestino);
    if (!a || !b) return;
    const etapa = (a.etapa || '').toLowerCase();
    if ((b.etapa || '').toLowerCase() !== etapa) return; // sólo tiene sentido dentro de la misma ronda

    const columna = partidosOrdenados.filter((p) => (p.etapa || '').toLowerCase() === etapa);
    const todasAsignadas = new Set(columna.map((p) => p.posicionBracket)).size === columna.length;

    const actualizaciones = new Map<string, number>();
    if (!todasAsignadas) {
      columna.forEach((p, idx) => actualizaciones.set(p.id, idx));
    }
    const posA = actualizaciones.get(idArrastrado) ?? a.posicionBracket ?? 0;
    const posB = actualizaciones.get(idDestino) ?? b.posicionBracket ?? 0;
    actualizaciones.set(idArrastrado, posB);
    actualizaciones.set(idDestino, posA);

    try {
      await Promise.all(
        [...actualizaciones.entries()].map(([id, posicionBracket]) => actualizarPartido(id, { posicionBracket })),
      );
      await refrescarPartidos();
    } catch (e) {
      console.error('Error reordenando el cuadro:', e);
      setNotice('❌ Error al reordenar el cuadro');
      setTimeout(() => setNotice(''), 3000);
    }
  };

  const statsCompletado = useMemo(() => {
    if (partidos.length === 0) return 0;
    const finalizados = partidos.filter(p => p.estado === 'finalizado').length;
    return Math.round((finalizados / partidos.length) * 100);
  }, [partidos]);

  const partidosFiltrados = useMemo(() => {
    return partidosOrdenados.filter(p => {
      const search = searchTerm.toLowerCase();
      const matchSearch = search === '' || 
        (p.localNombre || '').toLowerCase().includes(search) ||
        (p.visitanteNombre || '').toLowerCase().includes(search);
      const matchEstado =
        filterEstado === 'all' ||
        p.estado === filterEstado ||
        (filterEstado === 'programado' && p.estado === 'suspendido');
      return matchSearch && matchEstado;
    });
  }, [partidosOrdenados, searchTerm, filterEstado]);

  // Resetear página al cambiar filtros o lista de partidos
  useEffect(() => {
    setPagePartidos(1);
  }, [searchTerm, filterEstado, partidos.length]);

  // Paginación de partidos filtrados
  const totalPaginas = Math.ceil(partidosFiltrados.length / partidosPorPagina);
  const paginaActual = Math.min(pagePartidos, totalPaginas || 1);
  
  const partidosPaginados = useMemo(() => {
    const inicio = (paginaActual - 1) * partidosPorPagina;
    const fin = inicio + partidosPorPagina;
    return partidosFiltrados.slice(inicio, fin);
  }, [partidosFiltrados, paginaActual, partidosPorPagina]);

  // Misma secuencia real que usa `derivarRondas` para el cuadro visual — antes esta lista vivía
  // duplicada acá con sólo 4 etapas, y un cuadro de 16+ equipos (treintaidosavos/dieciseisavos)
  // se ordenaba mal en esta vista de lista.
  const ordenEtapas = [...ORDEN_SECUENCIAL, 'tercer_puesto', 'repechaje', 'otro'];
  const porEtapa = useMemo(() => {
    const map: Record<string, Partido[]> = {};
    for (const p of partidosPaginados) {
      const e = (p.etapa || 'otro').toString();
      if (!map[e]) map[e] = [];
      map[e].push(p);
    }
    return map;
  }, [partidosPaginados]);

  const porGrupo = useMemo(() => {
    const map: Record<string, Partido[]> = {};
    for (const p of partidosPaginados) {
      const g = (p.grupo ?? '—').toString();
      if (!map[g]) map[g] = [];
      map[g].push(p);
    }
    return map;
  }, [partidosPaginados]);

  const porDivision = useMemo(() => {
    const map: Record<string, Partido[]> = {};
    for (const p of partidosPaginados) {
      const d = (p.division ?? '—').toString();
      if (!map[d]) map[d] = [];
      map[d].push(p);
    }
    return map;
  }, [partidosPaginados]);

  const seccionAgregarVisible = esAdmin && opcionesAgregar.length > 0 && !!fase?._id;

  const renderStatusBadge = (estado: string) => {
    switch (estado?.toLowerCase()) {
      case 'finalizado': return <span className="rounded-full bg-slate-100 px-2 py-0.5 text-2xs font-bold text-slate-600 uppercase">Finalizado</span>;
      case 'en_curso': return <span className="rounded-full bg-amber-100 px-2 py-0.5 text-2xs font-bold text-amber-700 uppercase animate-pulse">En curso</span>;
      default: return <span className="rounded-full bg-blue-50 px-2 py-0.5 text-2xs font-bold text-blue-600 uppercase">Pendiente</span>;
    }
  };

  const borderByEstado = (estado: string) => {
    if (estado === 'finalizado') return 'border-l-4 border-l-emerald-400';
    if (estado === 'en_juego')   return 'border-l-4 border-l-amber-400';
    if (estado === 'suspendido') return 'border-l-4 border-l-orange-400';
    return 'border-l-4 border-l-slate-200';
  };

  const renderMatchCard = (p: Partido) => {
    const entry = quickEdits.get(p.id);
    const isEditing = !!entry;
    const videoEntry = videoEdits.get(p.id);
    const isEditingVideo = !!videoEntry;
    const esProgramado = p.estado === 'programado';
    const entryEtapa = etapaEdits.get(p.id);
    const isEditingEtapa = !!entryEtapa;
    const entryFecha = fechaEdits.get(p.id);
    const isEditingFecha = !!entryFecha;
    const sugerencia = sugerenciasEtapa.get(p.id);
    const puedeEditarEtapa = esAdmin && (tipo === 'playoff' || tipo === 'promocion' || !!p.etapa);
    const puedeEditarFecha = esAdmin;
    return (
    <li key={p.id} className={`group relative flex flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md ${borderByEstado(p.estado)}`}>
      {/* Header */}
      <div className="mb-3 flex items-center justify-between">
        {isEditingEtapa || isEditingFecha ? (
          <div className="flex flex-wrap items-end gap-2">
            {isEditingEtapa && entryEtapa && (
              <>
                <label className="flex flex-col gap-0.5">
                  <span className="text-2xs font-bold uppercase tracking-wide text-muted">Etapa</span>
                  <select
                    className="rounded-lg border border-brand-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                    value={entryEtapa.etapa}
                    onChange={(e) => patchEtapaEdit(p.id, e.target.value)}
                    autoFocus
                  >
                    {['treintaidosavos', 'dieciseisavos', 'octavos', 'cuartos', 'semifinal', 'final', 'tercer_puesto', 'repechaje', 'otro'].map((op) => (
                      <option key={op} value={op}>{ETAPA_LABELS[op] || op}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 transition shadow-sm disabled:opacity-60"
                  disabled={entryEtapa.saving}
                  onClick={() => void handleSaveEtapa(p.id)}
                >
                  {entryEtapa.saving ? 'Guardando…' : 'Guardar etapa'}
                </button>
                <button
                  type="button"
                  className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-200 transition"
                  disabled={entryEtapa.saving}
                  onClick={() => closeEtapaEdit(p.id)}
                >
                  Cancelar
                </button>
              </>
            )}
            {isEditingFecha && entryFecha && (
              <>
                <label className="flex flex-col gap-0.5">
                  <span className="text-2xs font-bold uppercase tracking-wide text-muted">Fecha</span>
                  <input
                    type="date"
                    className="rounded-lg border border-brand-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                    value={entryFecha.fecha}
                    onChange={(e) => patchFechaEdit(p.id, { fecha: e.target.value })}
                    autoFocus
                  />
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className="text-2xs font-bold uppercase tracking-wide text-muted">Hora</span>
                  <input
                    type="time"
                    className="rounded-lg border border-brand-300 bg-white px-2 py-1 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
                    value={entryFecha.hora}
                    onChange={(e) => patchFechaEdit(p.id, { hora: e.target.value })}
                  />
                </label>
                <button
                  type="button"
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 transition shadow-sm disabled:opacity-60"
                  disabled={entryFecha.saving}
                  onClick={() => void handleSaveFecha(p.id)}
                >
                  {entryFecha.saving ? 'Guardando…' : 'Guardar fecha'}
                </button>
                <button
                  type="button"
                  className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-200 transition"
                  disabled={entryFecha.saving}
                  onClick={() => closeFechaEdit(p.id)}
                >
                  Cancelar
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="flex flex-col items-start gap-0.5">
            <button
              type="button"
              disabled={!puedeEditarEtapa}
              onClick={() => puedeEditarEtapa && openEtapaEdit(p)}
              className={`flex items-center gap-1.5 rounded-lg px-1 -mx-1 text-left transition-colors ${puedeEditarEtapa ? 'hover:bg-slate-50 cursor-pointer' : 'cursor-default'}`}
              title={puedeEditarEtapa ? 'Editar etapa' : undefined}
            >
              <span className="text-2xs font-bold uppercase tracking-wider text-muted">
                {p.etapa ? p.etapa.replace('_', ' ') : (p.grupo ? `Grupo ${p.grupo}` : (p.division ? `División ${p.division}` : 'Partido'))}
              </span>
              {puedeEditarEtapa && (
                <svg viewBox="0 0 16 16" fill="currentColor" className="h-2.5 w-2.5 text-muted [@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                  <path d="M11.013 1.427a1.75 1.75 0 012.474 2.474l-8.5 8.5a1.75 1.75 0 01-.734.44l-3.001.9a.25.25 0 01-.31-.31l.9-3a1.75 1.75 0 01.439-.733l8.5-8.5z" />
                </svg>
              )}
            </button>
            <button
              type="button"
              disabled={!puedeEditarFecha}
              onClick={() => puedeEditarFecha && openFechaEdit(p)}
              className={`flex items-center gap-1.5 rounded-lg px-1 -mx-1 text-left transition-colors ${puedeEditarFecha ? 'hover:bg-slate-50 cursor-pointer' : 'cursor-default'}`}
              title={puedeEditarFecha ? 'Editar fecha y hora' : undefined}
            >
              <span className="text-xs font-medium text-slate-500">
                {p.fechaAConfirmar ? 'Ponerle día' : <>{fechaDePartido(p.fecha)?.toLocaleDateString('es-AR', { day: '2-digit', month: 'short' })} {p.hora ? `· ${p.hora}` : ''}</>}
              </span>
              {puedeEditarFecha && (
                <svg viewBox="0 0 16 16" fill="currentColor" className="h-2.5 w-2.5 text-muted [@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                  <path d="M11.013 1.427a1.75 1.75 0 012.474 2.474l-8.5 8.5a1.75 1.75 0 01-.734.44l-3.001.9a.25.25 0 01-.31-.31l.9-3a1.75 1.75 0 01.439-.733l8.5-8.5z" />
                </svg>
              )}
            </button>
            {sugerencia?.difiere && (
              <span
                className={`mt-0.5 rounded px-1.5 py-0.5 text-2xs font-bold uppercase tracking-wide ${
                  sugerencia.confiable ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'
                }`}
                title={
                  sugerencia.confiable
                    ? 'Reconstruido a partir de quién le ganó a quién en esta fase.'
                    : 'Reconstruido con menos certeza: ningún rival de este partido vuelve a jugar más adelante, así que no hay señal decisiva.'
                }
              >
                Sugerido: {ETAPA_LABELS[sugerencia.etapaSugerida] || sugerencia.etapaSugerida}
                {!sugerencia.confiable && ' ?'}
              </span>
            )}
          </div>
        )}
        <div className="flex items-center gap-2">
          {renderStatusBadge(p.estado)}
        </div>
      </div>

      {/* Score area */}
      <div className="flex items-center justify-between gap-2">
        <span className="flex-1 text-center text-sm font-bold text-slate-900 line-clamp-2 leading-tight">{p.localNombre || POR_DEFINIR}</span>

        <div className="shrink-0 px-2">
          {isEditing && entry ? (
            <div className="flex flex-col items-center gap-2">
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={0}
                  className="w-12 h-10 rounded-lg bg-slate-900 text-white text-center font-black text-lg border border-brand-500 focus:ring-2 focus:ring-brand-500/40 outline-none"
                  value={entry.local}
                  onChange={e => patchQuickEdit(p.id, { local: Math.max(0, parseInt(e.target.value) || 0) })}
                  onKeyDown={e => { if (e.key === 'Enter') void handleSaveQuickScore(p.id); if (e.key === 'Escape') closeQuickEdit(p.id); }}
                  autoFocus
                />
                <span className="text-muted font-bold text-sm">-</span>
                <input
                  type="number"
                  min={0}
                  className="w-12 h-10 rounded-lg bg-slate-900 text-white text-center font-black text-lg border border-brand-500 focus:ring-2 focus:ring-brand-500/40 outline-none"
                  value={entry.visitante}
                  onChange={e => patchQuickEdit(p.id, { visitante: Math.max(0, parseInt(e.target.value) || 0) })}
                  onKeyDown={e => { if (e.key === 'Enter') void handleSaveQuickScore(p.id); if (e.key === 'Escape') closeQuickEdit(p.id); }}
                />
              </div>
              {/* Finalizar toggle */}
              <button
                type="button"
                onClick={() => patchQuickEdit(p.id, { finalizar: !entry.finalizar })}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-2xs font-bold uppercase transition-colors ${
                  entry.finalizar
                    ? 'bg-emerald-100 text-emerald-700 border border-emerald-200'
                    : 'bg-amber-50 text-amber-600 border border-amber-200'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${entry.finalizar ? 'bg-emerald-500' : 'bg-amber-400'}`} />
                {entry.finalizar ? 'Finalizar partido' : 'Solo actualizar'}
              </button>
            </div>
          ) : esProgramado ? (
            esAdmin ? (
              <button
                type="button"
                onClick={() => openQuickEdit(p)}
                className="flex flex-col items-center gap-0.5 group/vs px-2 py-1 rounded-lg hover:bg-brand-50 transition-colors"
              >
                <span className="text-lg font-black text-muted group-hover/vs:text-brand-500 transition-colors">VS</span>
                <span className="text-2xs font-bold text-muted group-hover/vs:text-brand-500 uppercase tracking-wide transition-colors">cargar</span>
              </button>
            ) : (
              <span className="text-xl font-black text-muted px-2">VS</span>
            )
          ) : p.estado === 'finalizado' ? (
            <button
              type="button"
              onClick={() => {
                setNotice('🔒 Partido finalizado: para modificar el resultado abrí "Info" → Editar.');
                setTimeout(() => setNotice(''), 3500);
              }}
              title='Partido finalizado: para modificar el resultado abrí "Info" → Editar'
              className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-700 opacity-80 cursor-not-allowed"
            >
              <span className="text-xl font-black text-white tabular-nums leading-none">{p.marcadorLocal ?? 0}</span>
              <span className="h-3.5 w-px bg-slate-600" />
              <span className="text-xl font-black text-white tabular-nums leading-none">{p.marcadorVisitante ?? 0}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!esAdmin}
              onClick={() => esAdmin && openQuickEdit(p)}
              className="flex items-center gap-2 bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-700 hover:border-brand-500 transition-colors disabled:cursor-default group/score"
            >
              <span className="text-xl font-black text-white tabular-nums leading-none">{p.marcadorLocal ?? 0}</span>
              <span className="h-3.5 w-px bg-slate-600 group-hover/score:bg-brand-500 transition-colors" />
              <span className="text-xl font-black text-white tabular-nums leading-none">{p.marcadorVisitante ?? 0}</span>
            </button>
          )}
        </div>

        <span className="flex-1 text-center text-sm font-bold text-slate-900 line-clamp-2 leading-tight">{p.visitanteNombre || POR_DEFINIR}</span>
      </div>

      {/* Actions */}
      <div className="mt-3 flex items-center justify-center gap-2 pt-3 border-t border-slate-100">
        {isEditing && entry ? (
          <>
            <button
              className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 transition shadow-sm disabled:opacity-60"
              disabled={entry.saving}
              onClick={() => void handleSaveQuickScore(p.id)}
            >
              {entry.saving ? 'Guardando…' : 'Guardar'}
            </button>
            <button
              className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-200 transition"
              disabled={entry.saving}
              onClick={() => closeQuickEdit(p.id)}
            >
              Cancelar
            </button>
          </>
        ) : (
          <>
            {esProgramado && esAdmin && (
              <button
                className="rounded-lg bg-brand-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-brand-700 transition shadow-sm"
                onClick={() => openQuickEdit(p)}
              >
                Cargar resultado
              </button>
            )}
            <button
              className="rounded-lg bg-slate-50 p-2 text-slate-600 hover:bg-slate-100 hover:text-brand-600 transition"
              onClick={() => { setPartidoInfoId(p.id); setInfoModalAbierto(true); }}
              title="Info del partido"
            >
              <InformationCircleIcon className="h-4 w-4" />
            </button>
            {!esProgramado && (
              <button
                className="rounded-lg bg-slate-50 p-2 text-slate-600 hover:bg-slate-100 hover:text-brand-600 transition border border-slate-200"
                onClick={() => { setPartidoSetsId(p.id); setGestionSetsAbierto(true); }}
                title="Sets del partido"
              >
                <ListBulletIcon className="h-4 w-4" />
              </button>
            )}
            <button
              className="rounded-lg bg-slate-50 p-2 text-slate-600 hover:bg-slate-100 hover:text-brand-600 transition"
              onClick={() => { setPartidoAlineacionId(p.id); setAlineacionModalAbierto(true); }}
              title="Jugadores convocados a este partido"
            >
              <UserGroupIcon className="h-4 w-4" />
            </button>
            <button
              className="rounded-lg bg-slate-50 p-2 text-slate-600 hover:bg-slate-100 hover:text-brand-600 transition"
              onClick={() => setArbitrosPartido(p)}
              title="Árbitros y planillero de este partido"
              aria-label="Árbitros y planillero de este partido"
            >
              <ClipboardDocumentListIcon className="h-4 w-4" />
            </button>
            {esAdmin && (
              <button
                className={`rounded-lg p-2 transition ${
                  p.videoUrl ? 'bg-red-50 text-red-600 hover:bg-red-100' : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-brand-600'
                }`}
                onClick={() => openVideoEdit(p)}
                title={p.videoUrl ? 'Editar link de video' : 'Cargar link de video'}
              >
                <VideoCameraIcon className="h-4 w-4" />
              </button>
            )}
          </>
        )}
      </div>

      {/* Edición rápida de video (independiente del resultado) */}
      {isEditingVideo && videoEntry && (
        <div className="mt-2 flex items-center gap-2 pt-2 border-t border-slate-100">
          <VideoCameraIcon className="h-4 w-4 shrink-0 text-muted" />
          <input
            type="text"
            autoFocus
            placeholder="https://youtube.com/watch?v=..."
            className="flex-1 min-w-0 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700 focus:ring-2 focus:ring-brand-500/40 outline-none"
            value={videoEntry.value}
            onChange={e => patchVideoEdit(p.id, e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') void handleSaveVideo(p.id); if (e.key === 'Escape') closeVideoEdit(p.id); }}
          />
          <button
            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 transition shadow-sm disabled:opacity-60 shrink-0"
            disabled={videoEntry.saving}
            onClick={() => void handleSaveVideo(p.id)}
          >
            {videoEntry.saving ? '…' : 'Guardar'}
          </button>
          <button
            className="rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-200 transition shrink-0"
            disabled={videoEntry.saving}
            onClick={() => closeVideoEdit(p.id)}
          >
            Cancelar
          </button>
        </div>
      )}
    </li>
  );
  };

  const contenido = (
    <div>
      {notice ? (
        <div className="sticky top-0 z-20 mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 font-medium shadow-sm animate-in fade-in slide-in-from-top-2">
          {notice}
        </div>
      ) : null}

      {/* HEADER DE FASE */}
      <div className="mb-6 rounded-2xl bg-slate-50 p-4 border border-slate-100">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
          <div className="flex flex-col lg:items-center">
            <span className="text-2xs font-bold text-muted uppercase tracking-widest">Equipos</span>
            <span className="text-xl font-black text-brand-600">{items.length}</span>
          </div>
          <div className="flex flex-col lg:items-center border-l border-slate-200 pl-4 sm:pl-0 sm:border-l-0 sm:border-x">
            <span className="text-2xs font-bold text-muted uppercase tracking-widest">Partidos</span>
            <span className="text-xl font-black text-slate-700">{partidos.length}</span>
          </div>
          <div className="flex flex-col lg:items-center border-t sm:border-t-0 pt-4 sm:pt-0 sm:border-r border-slate-200">
            <span className="text-2xs font-bold text-muted uppercase tracking-widest">Finalizados</span>
            <span className="text-xl font-black text-green-600">{partidos.filter(p => p.estado === 'finalizado').length}</span>
          </div>
          <div className="flex flex-col lg:items-center border-l sm:border-l-0 border-t sm:border-t-0 pt-4 sm:pt-0 pl-4 sm:pl-0 border-slate-200">
            <span className="text-2xs font-bold text-muted uppercase tracking-widest">Progreso</span>
            <span className="text-xl font-black text-slate-900">{statsCompletado}%</span>
          </div>
        </div>
        
        <div className="h-1.5 w-full bg-slate-200 rounded-full overflow-hidden">
          <div 
            className="h-full bg-brand-500 transition-all duration-1000 ease-out" 
            style={{ width: `${statsCompletado}%` }}
          />
        </div>
      </div>

      {/* TABS SELECTOR */}
      <div className="mb-6 flex gap-1 rounded-xl bg-slate-100 p-1">
        <button
          onClick={() => setActiveTab('participantes')}
          className={`min-w-0 flex-1 rounded-lg px-1 py-2.5 text-xs font-bold sm:px-4 sm:text-sm transition-all ${activeTab === 'participantes' ? 'bg-white text-brand-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          Participantes
        </button>
        <button
          onClick={() => setActiveTab('partidos')}
          className={`min-w-0 flex-1 rounded-lg px-1 py-2.5 text-xs font-bold sm:px-4 sm:text-sm transition-all ${activeTab === 'partidos' ? 'bg-white text-brand-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          Calendario
        </button>
        <button
          onClick={() => setActiveTab('configuracion')}
          className={`min-w-0 flex-1 rounded-lg px-1 py-2.5 text-xs font-bold sm:px-4 sm:text-sm transition-all ${activeTab === 'configuracion' ? 'bg-white text-brand-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
        >
          Configuración
        </button>
      </div>

      {/* CONTENIDO DE PESTAÑAS */}
      <div className="px-1">
        {activeTab === 'participantes' && (
          <section className="space-y-4 animate-in fade-in duration-300">
            {esAdmin && (
              <div className="flex justify-end">
                <button
                  onClick={async () => {
                    if (fase?._id) {
                      setNotice('Recalculando estadísticas...');
                      try {
                        await recalcularFase(fase._id);
                        onRefresh?.();
                        setNotice('✨ Estadísticas recalculadas');
                        setTimeout(() => setNotice(''), 3000);
                      } catch (err) {
                        setNotice('❌ Error al recalcular');
                      }
                    }
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-sm transition-all"
                >
                  🔄 Recalcular Tabla
                </button>
                <button
                  type="button"
                  onClick={() => setPlanillerosFaseAbierto(true)}
                  title="Cuerpo estable de planilleros: habilitados en todos los partidos de esta fase"
                  className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-sm transition-all"
                >
                  🧾 Árbitros y planilleros de la fase
                </button>
              </div>
            )}
            {tipo === 'liga' ? (
              <FaseLigaSection
                participantes={items}
                esAdmin={esAdmin}
                onUpdate={async (id: string, body: Partial<{ division: string }>) => {
                  await updateParticipacionFase(id, body);
                  setItems((prev)=> prev.map(p=> p._id===id ? ({...p, ...body} as any) : p));
                  setNotice('Cambios guardados'); setTimeout(()=> setNotice(''), 1200);
                  onRefresh?.();
                }}
                onDelete={handleDeleteParticipante}
                onGestionarJugadores={setParticipacionFaseJugadores}
              />
            ) : tipo === 'grupo' ? (
              <FaseGruposSection
                participantes={items}
                esAdmin={esAdmin}
                onUpdate={async (id: string, body: Partial<{ grupo: string }>) => {
                  await updateParticipacionFase(id, body);
                  setItems((prev)=> prev.map(p=> p._id===id ? ({...p, ...body} as any) : p));
                  setNotice('Cambios guardados'); setTimeout(()=> setNotice(''), 1200);
                  onRefresh?.();
                }}
                onDelete={handleDeleteParticipante}
                onGestionarJugadores={setParticipacionFaseJugadores}
              />
            ) : (tipo === 'playoff' || tipo === 'promocion') ? (
              <FasePlayoffSection
                participantes={items}
                esAdmin={esAdmin}
                onUpdate={async (id: string, body: Partial<{ seed: number; posicion: number }>) => {
                  await updateParticipacionFase(id, body);
                  setItems((prev)=> prev.map(p=> p._id===id ? ({...p, ...body} as any) : p));
                  setNotice('Cambios guardados'); setTimeout(()=> setNotice(''), 1200);
                  onRefresh?.();
                }}
                onDelete={handleDeleteParticipante}
                onGestionarJugadores={setParticipacionFaseJugadores}
              />
            ) : (
              <FaseGruposSection participantes={items} esAdmin={esAdmin} onUpdate={async (id: string, body: Partial<{ grupo: string }>) => { await updateParticipacionFase(id, body); setItems((prev)=> prev.map(p=> p._id===id ? ({...p, ...body} as any) : p)); setNotice('Cambios guardados'); setTimeout(()=> setNotice(''), 1200); onRefresh?.(); }} onDelete={handleDeleteParticipante}
                onGestionarJugadores={setParticipacionFaseJugadores} />
            )}
          </section>
        )}

        {activeTab === 'partidos' && (
          <section className="space-y-6 animate-in fade-in duration-300">
            {/* BUSCADOR Y FILTROS */}
            <div className="flex flex-col sm:flex-row gap-4">
              <div className="relative flex-1">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted">🔍</span>
                <input
                  type="text"
                  placeholder="Buscar equipo..."
                  className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-4 text-sm focus:border-brand-500 focus:ring-1 focus:ring-brand-500"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <div className="flex gap-2">
                {[
                  { value: 'all', label: 'Todos' },
                  { value: 'programado', label: 'Pendientes' },
                  { value: 'en_juego', label: 'En vivo' },
                  { value: 'finalizado', label: 'Terminados' },
                ].map((f) => (
                  <button
                    key={f.value}
                    onClick={() => setFilterEstado(f.value)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                      filterEstado === f.value 
                        ? 'bg-brand-600 text-white shadow-md' 
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {partidosFiltrados.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                <span className="text-4xl mb-3">{searchTerm || filterEstado !== 'all' ? '🔍' : '📅'}</span>
                <p className="text-sm font-bold text-slate-500 uppercase tracking-widest">
                  {searchTerm || filterEstado !== 'all' ? 'No se encontraron partidos' : 'No hay partidos programados'}
                </p>
                <p className="text-xs text-muted mt-1">
                  {searchTerm || filterEstado !== 'all' 
                    ? 'Intenta ajustando los filtros o el buscador.' 
                    : 'Crea partidos manualmente o genera la llave en la pestaña Configuración.'}
                </p>
              </div>
            ) : (
              <>
                {(tipo === 'playoff' || tipo === 'promocion') && (
                  <div className="mb-10 animate-in fade-in duration-700">
                    <h5 className="text-[11px] font-black uppercase tracking-widest text-muted mb-6 flex items-center gap-3">
                      <span className="p-1 px-2 bg-slate-900 text-white rounded text-2xs">DIAGRAMA</span>
                      Cuadro de Competencia
                    </h5>
                    <VisualBracket
                      matches={partidos}
                      onMatchClick={(id) => { setPartidoInfoId(id); setInfoModalAbierto(true); }}
                      onReorder={esAdmin ? handleReordenarBracket : undefined}
                      onAutoCreate={esAdmin ? (stage) => {
                        setModoVisual(true);
                        setNuevaEtapa(stage);
                        setActiveTab('configuracion');
                        
                        // Generar sugerencias basadas en la rama de la llave. Reusa la misma
                        // secuencia real que `derivarRondas` (antes era una lista propia de sólo
                        // 4 etapas que no reconocía treintaidosavos/dieciseisavos).
                        const idx = (ORDEN_SECUENCIAL as readonly string[]).indexOf(stage);
                        if (idx > 0) {
                          const prevStage = ORDEN_SECUENCIAL[idx - 1];
                          const prevMatches = [...partidos]
                            .filter(p => p.etapa?.toLowerCase() === prevStage)
                            // Ordenamos por posición en el bracket para mantener la coherencia de las ramas
                            .sort((a,b) => {
                              if (typeof a.posicionBracket === 'number' && typeof b.posicionBracket === 'number') {
                                return a.posicionBracket - b.posicionBracket;
                              }
                              const ta = a.hora ? `${a.fecha}T${a.hora}` : a.fecha;
                              const tb = b.hora ? `${b.fecha}T${b.hora}` : b.fecha;
                              if (ta !== tb) return ta.localeCompare(tb);
                              return (a.id || '').localeCompare(b.id || '');
                            });
                          
                          const sugs = [];
                          for (let i = 0; i < prevMatches.length; i += 2) {
                            const m1 = prevMatches[i];
                            const m2 = prevMatches[i+1];
                            if (m1 && m2) {
                              const getW = (m: Partido) => {
                                if (m.estado !== 'finalizado') return null;
                                const ml = m.marcadorLocal ?? 0;
                                const mv = m.marcadorVisitante ?? 0;
                                if (ml === mv) return null;
                                return ml > mv ? m.equipoLocal : m.equipoVisitante;
                              };
                              sugs.push({
                                local: getW(m1),
                                visitante: getW(m2),
                                stage: stage,
                                labelMatch1: `${m1.localNombre || 'TBD'} vs ${m1.visitanteNombre || 'TBD'}`,
                                labelMatch2: `${m2.localNombre || 'TBD'} vs ${m2.visitanteNombre || 'TBD'}`
                              });
                            }
                          }
                          setSugerencias(sugs);
                        } else {
                          setSugerencias([]);
                        }

                        setTimeout(() => {
                           document.getElementById('gestion-partidos-header')?.scrollIntoView({ behavior: 'smooth' });
                        }, 100);
                      } : undefined}
                    />
                  </div>
                )}

                {(tipo === 'playoff' || tipo === 'promocion') && Object.keys(porEtapa).length > 0 ? (
                  <div className="space-y-8">
                    {ordenEtapas.filter(e => porEtapa[e]?.length).map((e) => (
                      <div key={e}>
                        <h5 className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-brand-600 mb-4">
                          <span className="block h-px flex-1 bg-brand-100"></span>
                          {e.replace('_', ' ')}
                          <span className="block h-px flex-1 bg-brand-100"></span>
                        </h5>
                        <ul className="grid gap-4 sm:grid-cols-2">
                          {porEtapa[e].map((p) => renderMatchCard(p))}
                        </ul>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-8">
                    {(tipo === 'grupo' ? Object.entries(porGrupo) : tipo === 'liga' ? Object.entries(porDivision) : (Object.keys(porGrupo).some(k => k !== '—') ? Object.entries(porGrupo) : Object.entries(porDivision)))
                      .map(([key, arr]) => (
                        <div key={key}>
                          <h5 className="flex items-center gap-2 text-xs font-black uppercase tracking-widest text-muted mb-4">
                            <span className="block h-px flex-1 bg-slate-100"></span>
                            {tipo === 'grupo' ? `Grupo ${key}` : tipo === 'liga' ? `División ${key}` : (key !== '—' ? `Grupo ${key}` : 'Fase Regular')}
                            <span className="block h-px flex-1 bg-slate-100"></span>
                          </h5>
                          <ul className="grid gap-4 sm:grid-cols-2">
                            {arr.map((p) => renderMatchCard(p))}
                          </ul>
                        </div>
                    ))}
                  </div>
                )}
                {/* Paginación */}
                {partidosFiltrados.length > partidosPorPagina && (
                  <div className="mt-6 flex items-center justify-center gap-3">
                    <button
                      type="button"
                      disabled={paginaActual <= 1}
                      onClick={() => setPagePartidos((p) => Math.max(1, p - 1))}
                      className="rounded-lg px-3 py-1.5 text-xs font-bold bg-slate-100 hover:bg-slate-200 disabled:opacity-50"
                    >
                      ← Anterior
                    </button>
                    <div className="text-sm font-bold text-slate-600">Página {paginaActual} / {totalPaginas || 1}</div>
                    <button
                      type="button"
                      disabled={paginaActual >= totalPaginas}
                      onClick={() => setPagePartidos((p) => Math.min(totalPaginas, p + 1))}
                      className="rounded-lg px-3 py-1.5 text-xs font-bold bg-slate-100 hover:bg-slate-200 disabled:opacity-50"
                    >
                      Siguiente →
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {activeTab === 'configuracion' && (
          <section className="space-y-8 animate-in fade-in duration-300">
            {/* Reglamento de la fase */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-tight flex items-center gap-2">
                    <span className="text-lg">⚙️</span>
                    Reglamento
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    Puntuación, criterios de desempate, clasificados, equipos que arbitran y destino de ganadores/perdedores.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={!esAdmin}
                  onClick={() => setReglamentoOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                >
                  Configurar reglamento
                </button>
              </div>
            </div>

            {/* Acciones de Fase */}
            {esAdmin && (
              <div className="rounded-2xl border border-brand-100 bg-brand-50/20 p-5 shadow-sm">
                <h3 className="text-sm font-extrabold text-brand-900 uppercase tracking-tight mb-4 flex items-center gap-2">
                  <span className="text-lg">⚙️</span>
                  Configuración de Encuentros
                </h3>
                <div className="flex flex-col gap-4">
                  {partidos.length > 0 ? (
                    <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl animate-in fade-in zoom-in-95 duration-300">
                      <div className="flex items-center gap-3 mb-4">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-amber-100 text-lg">⚠️</div>
                        <div className="flex flex-col">
                          <span className="text-[11px] font-black text-amber-900 uppercase tracking-tight">Partidos Detectados</span>
                          <span className="text-2xs font-bold text-amber-700 leading-tight">Ya se han generado {partidos.length} partidos. No puedes generar nuevos mientras existan encuentros.</span>
                        </div>
                      </div>
                      
                      <div className="flex flex-col sm:flex-row gap-2">
                        <button 
                          type="button"
                          className="flex-1 rounded-xl bg-amber-600 px-4 py-3 text-2xs font-black uppercase tracking-widest text-white hover:bg-amber-700 transition shadow-lg shadow-amber-200 flex items-center justify-center gap-2"
                          onClick={() => setConfirmDeleteAllPartidos(true)}
                        >
                          🗑️ Limpiar y Reiniciar Fase
                        </button>
                        <button 
                          onClick={() => setActiveTab('partidos')}
                          className="flex-1 rounded-xl bg-white border border-amber-200 px-4 py-3 text-2xs font-black uppercase tracking-widest text-amber-700 hover:bg-amber-100 transition flex items-center justify-center gap-2"
                        >
                          📅 Ver Calendario
                        </button>
                      </div>
                    </div>
                  ) : tipo === 'promocion' ? (
                    // El generador de fixtures del backend (`generarFixturePorTipo`) no tiene un
                    // caso para 'promocion' — sólo grupo/liga/playoff — y tira
                    // "Tipo de fase no soportado: promocion". El botón de acá abajo lo mostraba
                    // igual (reutilizando el texto y el flujo de playoff) y el organizador se
                    // llevaba ese error sin entender por qué: no hay una manera automática de
                    // armar el cruce todavía, hay que cargarlo a mano.
                    <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 p-4 text-center">
                      <p className="text-xs font-semibold text-slate-600">
                        Las fases de promoción no tienen generación automática de encuentros.
                      </p>
                      <p className="mt-1 text-[11px] text-slate-500">
                        Cargá el cruce a mano desde <span className="font-medium">Gestión de partidos → Crear partido amistoso</span>.
                      </p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="w-full rounded-xl bg-brand-600 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-brand-200 hover:bg-brand-700 transition flex items-center justify-center gap-2"
                      onClick={async () => {
                        if (fase?._id) {
                          try {
                            setNotice('Generando encuentros...');
                            await onGenerarLlave?.(fase._id);
                            await refrescarPartidos();
                            if (onRefresh) onRefresh();
                            setNotice('✨ Fixture generado con éxito');
                            setTimeout(() => setNotice(''), 3000);
                          } catch (err: any) {
                            setNotice(`❌ ${err.message || 'Error al generar'}`);
                          }
                        }
                      }}
                    >
                      ⚡ {tipo === 'playoff' ? 'Generar Llave de Playoffs' : 'Generar Fixture Automático'}
                    </button>
                  )}
                </div>
                {partidos.length > 0 && fase?._id && <SorteoEquipos faseId={fase._id} conRegla={!!fase.configuracion?.arbitraje?.equipos.length} />}
                <p className="mt-3 text-2xs text-brand-600/70 font-medium italic">
                  {partidos.length > 0
                    ? '* El calendario ya está configurado. Debes reiniciarlo si deseas cambiar el formato o los participantes.'
                    : tipo === 'promocion'
                    ? '* El cruce de promoción se carga como partido amistoso, no se genera solo.'
                    : '* Esta acción creará los partidos base según los participantes actuales de la fase.'
                  }
                </p>
              </div>
            )}

            {/* Partidos Adicionales: Disponible para todas las fases */}
            {esAdmin && (
              <div id="gestion-partidos-header" className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <h6 className="text-sm font-extrabold text-slate-900 uppercase tracking-tight flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded bg-brand-100 text-2xs text-brand-600">+</span>
                    {modoVisual ? 'Crear Partidos (Visual)' : 'Crear Partidos (Manual)'}
                  </h6>
                  <button 
                    type="button"
                    onClick={() => setModoVisual(!modoVisual)}
                    className="text-2xs font-black uppercase text-brand-600 bg-brand-50 px-3 py-1.5 rounded-lg border border-brand-100 hover:bg-brand-100 transition shadow-sm"
                  >
                    {modoVisual ? '⌨️ Modo Formulario' : '🖱️ Modo Visual'}
                  </button>
                </div>

                {modoVisual ? (
                  <div className="space-y-6 animate-in zoom-in-95 duration-200">
                    <div className="flex flex-col lg:flex-row gap-6">
                      {/* Sidebar de Equipos */}
                      <div className="lg:w-72 flex flex-col gap-6 shrink-0 border-r border-slate-100 pr-4">
                        
                        {/* Cruces Sugeridos (Automáticos por Rama) */}
                        {sugerencias.length > 0 && (
                          <div className="animate-in slide-in-from-top-2 duration-400">
                             <h6 className="text-2xs font-black text-brand-600 uppercase tracking-widest mb-3 px-1 flex items-center gap-2">
                               <span className="flex h-4 w-4 items-center justify-center rounded bg-brand-100 text-2xs">✨</span>
                               Cruces Sugeridos
                             </h6>
                             <div className="flex flex-col gap-2">
                               {sugerencias.map((s, idx) => (
                                 <button
                                   key={idx}
                                   onClick={() => {
                                      if (s.local) {
                                        const id = typeof s.local === 'string' ? s.local : (s.local.id || s.local._id);
                                        if (id) setNuevoLocal(id);
                                      } else {
                                        setNuevoLocal('');
                                      }
                                      
                                      if (s.visitante) {
                                        const id = typeof s.visitante === 'string' ? s.visitante : (s.visitante.id || s.visitante._id);
                                        if (id) setNuevoVisitante(id);
                                      } else {
                                        setNuevoVisitante('');
                                      }

                                      if (s.stage) setNuevaEtapa(s.stage);
                                   }}
                                   className="group flex flex-col gap-1 p-2.5 bg-brand-50 border border-brand-100 rounded-xl hover:border-brand-400 hover:bg-white transition-all text-left"
                                 >
                                    <div className="flex items-center justify-between text-2xs font-black text-brand-400 uppercase mb-1">
                                       <span>{idx % 2 === 0 ? 'Rama Superior' : 'Rama Inferior'}</span>
                                       <span className="[@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">Auto-completar ⚡</span>
                                    </div>
                                    <div className="text-2xs font-bold text-slate-700 leading-tight">
                                       Ganador {s.labelMatch1} <br/> <span className="text-muted font-bold px-0.5 whitespace-nowrap">vs</span> <br/> Ganador {s.labelMatch2}
                                    </div>
                                    {(!s.local || !s.visitante) && (
                                       <span className="text-2xs font-bold text-amber-600 uppercase mt-1 italic">* Esperando resultados</span>
                                    )}
                                 </button>
                               ))}
                             </div>
                             <div className="h-px bg-slate-100 my-4" />
                          </div>
                        )}

                        {/* Inscritos Originales */}
                        <div>
                          <h6 className="text-2xs font-black text-muted uppercase tracking-widest mb-3 px-1 flex items-center gap-2">
                             <div className="w-1.5 h-1.5 rounded-full bg-brand-500"></div>
                             Inscritos en Fase
                          </h6>
                          <div className="flex flex-col gap-2 max-h-[250px] overflow-y-auto pr-2 custom-scrollbar">
                            {items.map((pf: any) => {
                              const eq = (pf?.participacionTemporada?.equipo as any);
                              const id = typeof eq === 'string' ? eq : eq?._id;
                              const nombre = typeof eq === 'string' ? eq : (eq?.nombre || id);
                              const escudo = eq?.escudo;
                              const isSelected = nuevoLocal === id || nuevoVisitante === id;

                              return (
                                <div
                                  key={pf._id}
                                  draggable={!isSelected}
                                  onDragStart={() => handleDragStart(id, nombre, escudo, 'original')}
                                  className={`group flex items-center gap-3 p-2.5 rounded-xl border text-[11px] font-black uppercase transition-all ${
                                    isSelected 
                                      ? 'opacity-40 cursor-not-allowed bg-slate-100 border-slate-200 text-slate-400' 
                                      : 'bg-white border-slate-100 cursor-grab hover:border-brand-400 hover:shadow-md active:scale-95 active:cursor-grabbing text-slate-700'
                                  }`}
                                >
                                  <div className="h-6 w-6 shrink-0 overflow-hidden rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center shadow-sm">
                                    {escudo ? <img src={escudo} alt={nombre} className="h-full w-full object-contain" /> : '🛡️'}
                                  </div>
                                  <span className="truncate flex-1">{nombre}</span>
                                  {!isSelected && <span className="text-muted [@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">⠿</span>}
                                </div>
                              );
                           })}
                        </div>
                      </div>

                      {/* Ganadores de Rondas Previas */}
                      {ganadoresDisponibles.length > 0 && (
                          <div className="animate-in slide-in-from-left-4 duration-500">
                            <h6 className="text-2xs font-black text-green-600 uppercase tracking-widest mb-3 px-1 flex items-center gap-2">
                               <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse"></div>
                               Ganadores Avanzando
                            </h6>
                            <div className="flex flex-col gap-2 max-h-[200px] overflow-y-auto pr-2 custom-scrollbar">
                              {ganadoresDisponibles.map((g, idx) => (
                                <div 
                                  key={`win-${idx}-${g.id}`}
                                  draggable
                                  onDragStart={() => handleDragStart(g.id || '', g.nombre || '', g.escudo, 'ganador')}
                                  className="group flex items-center gap-3 p-2.5 bg-green-50 border border-green-100 rounded-xl hover:border-green-400 hover:bg-green-50 hover:shadow-md transition-all cursor-grab active:cursor-grabbing"
                                >
                                  <div className="h-7 w-7 rounded-full bg-white flex items-center justify-center p-1 border border-green-200 shadow-sm group-hover:scale-110 transition-transform">
                                    {g.escudo ? <img src={g.escudo} alt={g.nombre || ''} className="h-full w-full object-contain" /> : '🏆'}
                                  </div>
                                  <div className="flex flex-col min-w-0 flex-1">
                                    <span className="text-2xs font-black text-green-900 truncate leading-none uppercase">{g.nombre}</span>
                                    <span className="text-2xs font-bold text-green-600 uppercase mt-1 tracking-tight">Viene de {g.etapa}</span>
                                  </div>
                                  <span className="text-green-200 group-hover:text-green-400">⠿</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Canvas de Construcción */}
                      <div className="flex-1 space-y-6">
                        <div className="flex items-center justify-center gap-6 bg-slate-900 p-10 rounded-[2.5rem] shadow-2xl relative overflow-hidden border border-slate-800">
                           {/* BG Decoration */}
                           <div className="absolute inset-0 opacity-5 pointer-events-none">
                              <div className="absolute top-0 left-0 w-full h-full" style={{ backgroundImage: 'radial-gradient(circle at 2px 2px, white 1px, transparent 0)', backgroundSize: '24px 24px' }}></div>
                           </div>

                           {/* Slot Local */}
                           <div 
                             onDragOver={(e) => e.preventDefault()}
                             onDrop={() => handleDrop('local')}
                             className={`w-40 h-40 flex flex-col items-center justify-center border-2 border-dashed rounded-[2rem] transition-all relative z-10 p-3 ${
                               nuevoLocal 
                                 ? 'bg-white border-brand-500 shadow-[0_0_50px_-12px_rgba(59,130,246,0.5)] scale-105' 
                                 : 'bg-slate-800/50 border-slate-700 hover:border-brand-500 hover:bg-slate-800'
                             }`}
                           >
                             {nuevoLocal ? (
                               <>
                                 <button onClick={() => setNuevoLocal('')} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-7 h-7 text-xs flex items-center justify-center shadow-lg border-2 border-white hover:bg-red-600 transition-colors z-20">✕</button>
                                 <div className="flex flex-col items-center gap-3">
                                    <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center p-2 shadow-sm border border-slate-100">
                                      {(() => {
                                        const pFound = items.find(i => {
                                          const eq = (i.participacionTemporada as any)?.equipo;
                                          const id = typeof eq === 'string' ? eq : (eq?.id || eq?._id);
                                          return id === nuevoLocal;
                                        });
                                        const escudo = (pFound?.participacionTemporada as any)?.equipo?.escudo;
                                        return escudo ? <img src={escudo} alt="Local" className="w-full h-full object-contain" /> : '🏆';
                                      })()}
                                    </div>
                                    <span className="text-2xs font-black text-slate-900 text-center uppercase tracking-tight line-clamp-2 px-1">
                                      {(() => {
                                        const pFound = items.find(i => {
                                          const eq = (i.participacionTemporada as any)?.equipo;
                                          const id = typeof eq === 'string' ? eq : (eq?.id || eq?._id);
                                          return id === nuevoLocal;
                                        });
                                        const eqObj = (pFound?.participacionTemporada as any)?.equipo;
                                        return (typeof eqObj === 'string' ? eqObj : eqObj?.nombre) || 'Equipo';
                                      })()}
                                    </span>
                                 </div>
                               </>
                             ) : (
                               <div className="flex flex-col items-center gap-2">
                                  <div className="w-12 h-12 rounded-full border-2 border-slate-700 flex items-center justify-center text-slate-600 group-hover:border-brand-500 group-hover:text-brand-500 transition-colors">
                                     <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" /></svg>
                                  </div>
                                  <span className="text-2xs text-slate-500 font-black uppercase text-center tracking-[0.2em]">Local</span>
                               </div>
                             )}
                           </div>

                           <div className="flex flex-col items-center gap-1 z-10">
                              <div className="text-4xl font-black text-white/10 italic">VS</div>
                           </div>

                           {/* Slot Visitante */}
                           <div 
                             onDragOver={(e) => e.preventDefault()}
                             onDrop={() => handleDrop('visitante')}
                             className={`w-40 h-40 flex flex-col items-center justify-center border-2 border-dashed rounded-[2rem] transition-all relative z-10 p-3 ${
                               nuevoVisitante 
                                 ? 'bg-white border-brand-500 shadow-[0_0_50px_-12px_rgba(59,130,246,0.5)] scale-105' 
                                 : 'bg-slate-800/50 border-slate-700 hover:border-brand-500 hover:bg-slate-800'
                             }`}
                           >
                             {nuevoVisitante ? (
                               <>
                                 <button onClick={() => setNuevoVisitante('')} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full w-7 h-7 text-xs flex items-center justify-center shadow-lg border-2 border-white hover:bg-red-600 transition-colors z-20">✕</button>
                                 <div className="flex flex-col items-center gap-3">
                                    <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center p-2 shadow-sm border border-slate-100">
                                      {(() => {
                                        const pFound = items.find(i => {
                                          const eq = (i.participacionTemporada as any)?.equipo;
                                          const id = typeof eq === 'string' ? eq : (eq?.id || eq?._id);
                                          return id === nuevoVisitante;
                                        });
                                        const escudo = (pFound?.participacionTemporada as any)?.equipo?.escudo;
                                        return escudo ? <img src={escudo} alt="Visita" className="w-full h-full object-contain" /> : '🛡️';
                                      })()}
                                    </div>
                                    <span className="text-2xs font-black text-slate-900 text-center uppercase tracking-tight line-clamp-2 px-1">
                                      {(() => {
                                        const pFound = items.find(i => {
                                          const eq = (i.participacionTemporada as any)?.equipo;
                                          const id = typeof eq === 'string' ? eq : (eq?.id || eq?._id);
                                          return id === nuevoVisitante;
                                        });
                                        const eqObj = (pFound?.participacionTemporada as any)?.equipo;
                                        return (typeof eqObj === 'string' ? eqObj : eqObj?.nombre) || 'Equipo';
                                      })()}
                                    </span>
                                 </div>
                               </>
                             ) : (
                               <div className="flex flex-col items-center gap-2">
                                  <div className="w-12 h-12 rounded-full border-2 border-slate-700 flex items-center justify-center text-slate-600 group-hover:border-brand-500 group-hover:text-brand-500 transition-colors">
                                     <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" /></svg>
                                  </div>
                                  <span className="text-2xs text-slate-500 font-black uppercase text-center tracking-[0.2em]">Visita</span>
                               </div>
                             )}
                           </div>
                        </div>

                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                            <div className="lg:col-span-1">
                              <label htmlFor="gestionfasemodal-etapa-de-la-llave" className="text-2xs font-black text-muted uppercase mb-2 block ml-1">Etapa de la Llave</label>
                              <select id="gestionfasemodal-etapa-de-la-llave" className="w-full rounded-2xl border-2 border-slate-100 bg-white px-4 py-3 text-xs font-black uppercase tracking-wider focus:ring-4 focus:ring-brand-500/10 focus:border-brand-500 transition-all outline-none" value={nuevaEtapa} onChange={(e)=> setNuevaEtapa(e.target.value)}>
                                <option value="octavos">Octavos</option>
                                <option value="cuartos">Cuartos</option>
                                <option value="semifinal">Semifinal</option>
                                <option value="final">Final</option>
                              </select>
                            </div>
                            <div className="lg:col-span-2">
                               <label htmlFor="gestionfasemodal-programacion" className="text-2xs font-black text-muted uppercase mb-2 block ml-1">Programación</label>
                               <div className="flex gap-2">
                                  <input id="gestionfasemodal-programacion" 
                                    type="date" 
                                    className="flex-1 rounded-2xl border-2 border-slate-100 bg-white px-4 py-3 text-xs font-bold focus:border-brand-500 outline-none transition-all" 
                                    value={nuevaFecha} 
                                    min={fase?.fechaInicio?.split('T')[0]}
                                    max={fase?.fechaFin?.split('T')[0]}
                                    onChange={(e)=> setNuevaFecha(e.target.value)} 
                                  />
                                  <input type="time" className="w-28 rounded-2xl border-2 border-slate-100 bg-white px-4 py-3 text-xs font-bold focus:border-brand-500 outline-none transition-all" value={nuevaHora} onChange={(e)=> setNuevaHora(e.target.value)} />
                               </div>
                            </div>
                            <div className="lg:col-span-1 flex flex-col justify-end">
                               <button
                                 type="button"
                                 className="w-full rounded-2xl bg-slate-900 px-4 py-4 text-2xs font-black uppercase tracking-widest text-white hover:bg-slate-800 transition shadow-lg active:scale-95"
                                 disabled={!nuevoLocal || !nuevoVisitante || !nuevaFecha}
                                 onClick={() => {
                                   const localFound = items.find(i => (typeof (i.participacionTemporada as any)?.equipo === 'string' ? (i.participacionTemporada as any).equipo : (i.participacionTemporada as any).equipo?._id) === nuevoLocal);
                                   const visitorFound = items.find(i => (typeof (i.participacionTemporada as any)?.equipo === 'string' ? (i.participacionTemporada as any).equipo : (i.participacionTemporada as any).equipo?._id) === nuevoVisitante);
                                   
                                   const item = {
                                     localId: nuevoLocal,
                                     localNombre: (localFound?.participacionTemporada as any)?.equipo?.nombre || 'Local',
                                     visitanteId: nuevoVisitante,
                                     visitanteNombre: (visitorFound?.participacionTemporada as any)?.equipo?.nombre || 'Visitante',
                                     fecha: nuevaFecha,
                                     hora: nuevaHora,
                                     etapa: nuevaEtapa || 'Cuartos'
                                   };
                                   setPartidosEnCola([...partidosEnCola, item]);
                                   setNuevoLocal(''); setNuevoVisitante('');
                                 }}
                               >
                                 + Encolar Cruce
                               </button>
                            </div>
                        </div>

                        <button
                          type="button"
                          id="gestion-partidos-header"
                          className="w-full rounded-2xl bg-brand-600 px-6 py-5 text-xs font-black uppercase tracking-[0.2em] text-white hover:bg-brand-700 shadow-[0_20px_40px_-15px_rgba(59,130,246,0.5)] transition-all flex items-center justify-center gap-3 active:scale-[0.98]"
                          disabled={!nuevoLocal || !nuevoVisitante || !nuevaFecha}
                          onClick={async () => {
                            if (!fase?._id) return;
                            setNotice('Creando partido...');
                            await crearPartidoCompetencia({ equipoLocalId: nuevoLocal, equipoVisitanteId: nuevoVisitante, fecha: nuevaFecha, hora: nuevaHora || undefined, faseId: fase._id, etapa: nuevaEtapa || undefined, modalidad: modalidadComp, categoria: categoriaComp, posicionBracket: nuevaEtapa ? contarPartidosEnEtapa(nuevaEtapa) : undefined });
                            setNuevoLocal(''); setNuevoVisitante('');
                            const lista = await getPartidosPorFase(fase._id);
                            setPartidos(lista);
                            setNotice('✨ Cruce creado con éxito'); setTimeout(()=> setNotice(''), 2000);
                            onRefresh?.();
                          }}
                        >
                          ⚡ Generar Cruce Ahora
                        </button>
                      </div>
                    </div>

                    {/* Lista en Cola */}
                    {partidosEnCola.length > 0 && (
                      <div className="mt-6 border-t border-slate-100 pt-6 animate-in slide-in-from-bottom-2 duration-300">
                        <div className="flex items-center justify-between mb-4">
                          <h6 className="text-[11px] font-black text-brand-600 uppercase tracking-widest flex items-center gap-2">
                             <span className="flex h-5 w-5 items-center justify-center rounded bg-brand-100 text-2xs">📋</span>
                             Partidos Listos para Generar ({partidosEnCola.length})
                          </h6>
                          <button onClick={() => setPartidosEnCola([])} className="text-2xs text-red-500 font-bold hover:underline">Limpiar lista</button>
                        </div>
                        
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                          {partidosEnCola.map((q, idx) => (
                            <div key={idx} className="flex items-center justify-between p-3 bg-brand-50/50 border border-brand-100 rounded-xl relative group">
                               <button 
                                 onClick={() => setPartidosEnCola(prev => prev.filter((_, i) => i !== idx))}
                                 className="absolute -top-2 -right-2 bg-white text-red-500 rounded-full w-5 h-5 flex items-center justify-center text-2xs shadow-sm border border-red-100 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity"
                               >✕</button>
                               <div className="flex flex-col">
                                 <span className="text-2xs font-black text-brand-400 uppercase leading-none mb-1">{q.etapa}</span>
                                 <span className="text-xs font-bold text-slate-800">{q.localNombre} vs {q.visitanteNombre}</span>
                               </div>
                               <div className="text-right">
                                 <span className="text-2xs font-bold text-muted">{q.fecha}</span>
                               </div>
                            </div>
                          ))}
                        </div>

                        <button
                          type="button"
                          className="w-full rounded-xl bg-brand-600 px-4 py-4 text-xs font-black uppercase tracking-[0.2em] text-white hover:bg-brand-700 shadow-xl shadow-brand-100 transition flex items-center justify-center gap-3"
                          onClick={async () => {
                            if (!fase?._id) return;
                            setNotice(`Creando ${partidosEnCola.length} partidos en simultáneo...`);
                            try {
                              // Contador propio del lote: si dos cruces encolados son de la misma
                              // etapa, `contarPartidosEnEtapa` (basado en `partidos`) les daría a
                              // los dos la misma posición porque el estado no se actualiza hasta
                              // que termina el loop entero.
                              const conteoPorEtapa = new Map<string, number>();
                              for (const p of partidos) {
                                const key = (p.etapa || '').toLowerCase();
                                conteoPorEtapa.set(key, (conteoPorEtapa.get(key) || 0) + 1);
                              }
                              for (const p of partidosEnCola) {
                                const key = (p.etapa || '').toLowerCase();
                                const posicionBracket = p.etapa ? (conteoPorEtapa.get(key) || 0) : undefined;
                                if (p.etapa) conteoPorEtapa.set(key, (conteoPorEtapa.get(key) || 0) + 1);
                                await crearPartidoCompetencia({
                                  equipoLocalId: p.localId,
                                  equipoVisitanteId: p.visitanteId,
                                  fecha: p.fecha,
                                  hora: p.hora || undefined,
                                  faseId: fase._id,
                                  etapa: p.etapa || undefined,
                                  modalidad: modalidadComp,
                                  categoria: categoriaComp,
                                  posicionBracket,
                                });
                              }
                              setPartidosEnCola([]);
                              const lista = await getPartidosPorFase(fase._id);
                              setPartidos(lista);
                              setNotice('✅ Todos los partidos han sido creados');
                              setTimeout(() => setNotice(''), 3000);
                              onRefresh?.();
                            } catch (e) {
                              setNotice('❌ Error al crear algunos partidos');
                            }
                          }}
                        >
                          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" /></svg>
                          Confirmar y Generar Todo el Bloque
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-3">
                      <label htmlFor="gestionfasemodal-equipos" className="text-2xs font-bold text-muted uppercase">Equipos</label>
                      <select id="gestionfasemodal-equipos" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500/20" value={nuevoLocal} onChange={(e)=> setNuevoLocal(e.target.value)}>
                        <option value="">Local…</option>
                        {items.map((pf: any) => {
                          const eq = (pf?.participacionTemporada?.equipo as any);
                          const id = typeof eq === 'string' ? eq : eq?._id;
                          const nombre = typeof eq === 'string' ? eq : (eq?.nombre || id);
                          return <option key={pf._id} value={id}>{nombre}</option>;
                        })}
                      </select>
                      <select className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500/20" value={nuevoVisitante} onChange={(e)=> setNuevoVisitante(e.target.value)}>
                        <option value="">Visitante…</option>
                        {items.map((pf: any) => {
                          const eq = (pf?.participacionTemporada?.equipo as any);
                          const id = typeof eq === 'string' ? eq : eq?._id;
                          const nombre = typeof eq === 'string' ? eq : (eq?.nombre || id);
                          return <option key={pf._id} value={id}>{nombre}</option>;
                        })}
                      </select>
                    </div>
                    <div className="space-y-3">
                      <label htmlFor="gestionfasemodal-detalles" className="text-2xs font-bold text-muted uppercase">Detalles</label>
                      <select id="gestionfasemodal-detalles" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm focus:ring-2 focus:ring-brand-500/20" value={nuevaEtapa} onChange={(e)=> setNuevaEtapa(e.target.value)}>
                        <option value="">Etapa…</option>
                        <option value="octavos">Octavos</option>
                        <option value="cuartos">Cuartos</option>
                        <option value="semifinal">Semifinal</option>
                        <option value="final">Final</option>
                        <option value="tercer_puesto">Tercer puesto</option>
                        <option value="repechaje">Repechaje</option>
                        <option value="otro">Otro</option>
                      </select>
                      <div className="flex gap-2">
                        <input type="date" className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" value={nuevaFecha} onChange={(e)=> setNuevaFecha(e.target.value)} />
                        <input type="time" className="w-32 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" value={nuevaHora} onChange={(e)=> setNuevaHora(e.target.value)} />
                      </div>
                    </div>
                  </div>
                )}
                
                <button
                  type="button"
                  className="mt-5 w-full rounded-xl bg-slate-900 px-4 py-4 text-sm font-black uppercase tracking-widest text-white hover:bg-slate-800 disabled:opacity-30 transition shadow-lg shadow-slate-300 flex items-center justify-center gap-2"
                  disabled={!nuevoLocal || !nuevoVisitante || !nuevaFecha}
                  onClick={async ()=>{
                    if (!fase?._id) return;
                    await crearPartidoCompetencia({ equipoLocalId: nuevoLocal, equipoVisitanteId: nuevoVisitante, fecha: nuevaFecha, hora: nuevaHora || undefined, faseId: fase._id, etapa: nuevaEtapa || undefined, modalidad: modalidadComp, categoria: categoriaComp, posicionBracket: nuevaEtapa ? contarPartidosEnEtapa(nuevaEtapa) : undefined });
                    setNuevoLocal(''); setNuevoVisitante(''); setNuevaFecha(''); setNuevaHora(''); setNuevaEtapa('');
                    const lista = await getPartidosPorFase(fase._id);
                    setPartidos(lista);
                    setNotice('✨ Partido creado exitosamente'); setTimeout(()=> setNotice(''), 2000);
                    onRefresh?.();
                  }}
                >
                  Confirmar y Añadir a Llave {nuevoLocal && nuevoVisitante ? '🚀' : ''}
                </button>
              </div>
            )}

            {/* Inscribir Nuevo Participante */}
            {seccionAgregarVisible && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-tight mb-4">Inscribir Participantes en Fase</h3>
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <p className="text-2xs font-bold text-muted uppercase tracking-widest">Equipos disponibles en la Temporada</p>
                      <button 
                        type="button"
                        onClick={() => {
                          if (selectedPTs.length === opcionesAgregar.length) {
                            setSelectedPTs([]);
                          } else {
                            setSelectedPTs(opcionesAgregar.map(o => o._id));
                          }
                        }}
                        className="text-2xs font-extrabold text-brand-600 uppercase hover:underline"
                      >
                        {selectedPTs.length === opcionesAgregar.length ? 'Deseleccionar todos' : 'Seleccionar todos'}
                      </button>
                    </div>
                    <div className="max-h-48 overflow-y-auto rounded-xl border border-slate-200 bg-slate-50 p-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {opcionesAgregar.map(pt => {
                        const eq = (pt?.equipo as any);
                        const id = pt._id;
                        const nombre = eq?.nombre || (typeof eq === 'string' ? eq : id);
                        const escudo = eq?.escudo;
                        const isSelected = selectedPTs.includes(pt._id);

                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => {
                              setSelectedPTs(prev => 
                                isSelected ? prev.filter(sid => sid !== pt._id) : [...prev, pt._id]
                              );
                            }}
                            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all border ${
                              isSelected 
                                ? 'bg-brand-600 border-brand-600 text-white shadow-lg scale-[1.02]' 
                                : 'bg-white border-slate-200 text-slate-700 hover:border-brand-300 hover:shadow-sm'
                            }`}
                          >
                            <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full bg-slate-100 border border-slate-200">
                              {escudo ? (
                                <img src={escudo} alt={nombre} className="h-full w-full object-cover" />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-2xs text-muted">🛡️</div>
                              )}
                              {isSelected && (
                                <div className="absolute inset-0 flex items-center justify-center bg-brand-600/40 text-white">
                                  ✓
                                </div>
                              )}
                            </div>
                            <div className="flex flex-col items-start min-w-0">
                                <span className="truncate w-full leading-tight">{nombre}</span>
                                <span className={`text-2xs font-medium ${isSelected ? 'text-brand-100' : 'text-muted'}`}>Disponible</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    {tipo === 'grupo' && (
                      <div>
                        <label htmlFor="gestionfasemodal-asignar-grupo" className="text-2xs font-bold text-muted uppercase block mb-1">Asignar Grupo</label>
                        <input id="gestionfasemodal-asignar-grupo" placeholder="Ej: A, B..." className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" value={grupo} onChange={(e)=>setGrupo(e.target.value)} />
                      </div>
                    )}
                    {tipo === 'liga' && (
                      <div>
                        <label htmlFor="gestionfasemodal-asignar-division" className="text-2xs font-bold text-muted uppercase block mb-1">Asignar División</label>
                        <input id="gestionfasemodal-asignar-division" placeholder="Ej: Oro, Plata..." className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm" value={division} onChange={(e)=>setDivision(e.target.value)} />
                      </div>
                    )}

                    <div className={`flex items-end ${tipo === 'grupo' || tipo === 'liga' ? 'sm:col-span-1' : 'sm:col-span-3'}`}>
                      <button
                        type="button"
                        className="w-full rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-brand-100 hover:bg-brand-700 disabled:opacity-50 transition"
                        disabled={selectedPTs.length === 0 || inscribiendo || !!esperan}
                        onClick={() => {
                          if (!fase?._id || selectedPTs.length === 0) return;
                          if (tipo === 'liga' && !division.trim()) { setNotice('Debe especificar una división'); setTimeout(() => setNotice(''), 3000); return; }
                          if (tipo === 'grupo' && !grupo.trim()) { setNotice('Debe especificar un grupo'); setTimeout(() => setNotice(''), 3000); return; }
                          void inscribir(selectedPTs);
                        }}
                      >
                        Inscribir {selectedPTs.length > 0 ? `(${selectedPTs.length})` : ''} Selección
                      </button>
                    </div>
                  </div>
                  {esperan ? (
                    <AlertaEquiposNuevos
                      mensaje={esperan.mensaje}
                      cantidad={esperan.ids.length}
                      ocupado={inscribiendo}
                      onSumar={() => void inscribir(esperan.ids, true)}
                      onEsperar={() => { setEsperan(null); setSelectedPTs([]); }}
                    />
                  ) : null}
                </div>
              </div>
            )}

            {!seccionAgregarVisible && !esAdmin && (
              <div className="text-center py-10">
                <p className="text-sm text-slate-500 font-medium italic">No hay opciones de configuración adicionales para esta fase.</p>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );

  return (
    <>
      <ConfirmModal
        isOpen={isOpen}
        title={
          <div className="flex flex-wrap items-center gap-1 text-sm font-semibold">
            {competenciaId ? (
              <Link to={`/competencias/${competenciaId}`} onClick={onClose} className="text-slate-500 hover:text-brand-600 hover:underline">
                {competenciaNombre || 'Competencia'}
              </Link>
            ) : (
              <span className="text-slate-500">{competenciaNombre || 'Competencia'}</span>
            )}
            <span className="text-muted">/</span>
            {competenciaId && temporadaId ? (
              <Link to={`/competencias/${competenciaId}?tab=estructura&temporada=${temporadaId}`} onClick={onClose} className="text-slate-500 hover:text-brand-600 hover:underline">
                {temporadaNombre || 'Temporada'}
              </Link>
            ) : (
              <span className="text-slate-500">{temporadaNombre || 'Temporada'}</span>
            )}
            <span className="text-muted">/</span>
            <span className="text-slate-900">{fase?.nombre || 'Fase'}</span>
          </div>
        }
        message={contenido as any}
        confirmLabel="Cerrar"
        showCancel={false}
        variant="primary"
        onConfirm={onClose}
        onCancel={onClose}
        size="2xl"
      />

      <ModalInformacionPartido
        partidoId={partidoInfoId}
        isOpen={infoModalAbierto}
        puedeEditar={!!esAdmin}
        onClose={async () => {
          setInfoModalAbierto(false);
          setPartidoInfoId(null);
          if (fase?._id) {
            const lista = await getPartidosPorFase(fase._id);
            setPartidos(lista);
          }
        }}
        onEliminar={esAdmin ? async (id) => {
          await handleEliminarPartido(id);
          setInfoModalAbierto(false);
          setPartidoInfoId(null);
        } : undefined}
      />

      <ModalGestionSets
        partidoId={partidoSetsId || ''}
        modalidad={modalidadComp}
        isOpen={gestionSetsAbierto}
        onClose={async () => {
          setGestionSetsAbierto(false);
          setPartidoSetsId(null);
          if (fase?._id) {
            const lista = await getPartidosPorFase(fase._id);
            setPartidos(lista);
          }
        }}
        onAbrirCaptura={(numero) => {
          if (partidoSetsId) void abrirCapturaSet(partidoSetsId, numero);
        }}
      />

      <ModalCapturaSetEstadisticas
        partido={partidoDetalladoCaptura}
        partidoId={partidoSetsId || ''}
        token={token ?? ''}
        isOpen={capturaSetAbierta}
        onClose={cerrarCapturaSet}
        numeroSetInicial={numeroSetEnCaptura}
        onRefresh={refrescarPartidos}
      />

      <ModalAlineacionPartido
        partidoId={partidoAlineacionId || ''}
        isOpen={alineacionModalAbierto}
        onClose={async () => {
          setAlineacionModalAbierto(false);
          setPartidoAlineacionId(null);
          if (fase?._id) {
            const lista = await getPartidosPorFase(fase._id);
            setPartidos(lista);
          }
        }}
      />

      <GestionJugadoresFaseModal
        isOpen={!!participacionFaseJugadores}
        participacionFase={participacionFaseJugadores}
        onClose={() => setParticipacionFaseJugadores(null)}
        onSaved={onRefresh}
      />

      {arbitrosPartido && (
        <CuerpoArbitralModal
          isOpen
          partido={arbitrosPartido}
          partidosDeLaFase={partidos}
          faseId={fase?._id}
          onClose={() => setArbitrosPartido(null)}
          onOtrosAccesos={() => {
            setPlanillerosPartido({ id: arbitrosPartido.id, fecha: arbitrosPartido.fecha });
            setArbitrosPartido(null);
          }}
        />
      )}

      <GestionPlanillerosModal
        isOpen={!!planillerosPartido && !!fase?._id}
        partidoId={planillerosPartido?.id}
        faseId={fase?._id}
        fechaPartido={planillerosPartido?.fecha}
        subtitulo={fase?.nombre}
        onClose={() => setPlanillerosPartido(null)}
      />

      <GestionPlanillerosModal
        isOpen={planillerosFaseAbierto && !!fase?._id}
        faseId={fase?._id}
        subtitulo={fase?.nombre ? `${fase.nombre} · habilitados en todos los partidos de la fase` : undefined}
        onClose={() => setPlanillerosFaseAbierto(false)}
      />

      <ConfirmModal
        isOpen={!!confirmDeleteParticipanteId}
        title="Eliminar participante"
        message="¿Eliminar este participante de la fase?"
        confirmLabel="Eliminar"
        variant="danger"
        onConfirm={handleConfirmDeleteParticipante}
        onCancel={() => setConfirmDeleteParticipanteId(null)}
      />

      <ConfirmModal
        isOpen={confirmDeleteAllPartidos}
        title="Eliminar todos los partidos"
        message="¿Estás SEGURO de eliminar TODOS los partidos de esta fase? Esta acción no se puede deshacer y perderás todos los resultados registrados."
        confirmLabel="Eliminar todo"
        variant="danger"
        onConfirm={handleConfirmDeleteAllPartidos}
        onCancel={() => setConfirmDeleteAllPartidos(false)}
      />

      <ConfigurarReglamentoModal
        isOpen={reglamentoOpen}
        fase={fase || null}
        todasLasFases={todasLasFases}
        onClose={() => setReglamentoOpen(false)}
        onSave={async (_, config) => {
          if (temporadaId && fase) {
            await onEditarFase(fase, temporadaId, { configuracion: config });
          }
        }}
      />
    </>
  );
}
