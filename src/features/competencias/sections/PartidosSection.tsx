import ListaPartidos from '../../partidos/components/ListaPartidos';
import type { Partido } from '../../../types';
import type { BackendFase, BackendTemporada } from '../services';

type Props = {
  partidos: Partido[];
  cargando?: boolean;
  temporadas: BackendTemporada[];
  fasesPorTemporada: Record<string, BackendFase[]>;
  selectedTemporadaId: string;
  selectedFaseId: string;
  /** Tiene que limpiar la fase en la misma escritura: dos seguidas a la URL se pisan. */
  setSelectedTemporadaId: (v: string) => void;
  setSelectedFaseId: (v: string) => void;
  onLimpiar: () => void;
  onRefresh: () => void;
  puedeGestionar: boolean;
  puedeStats: boolean;
  /** Los ve la organización que recibe la edición: la categoría se elige afuera. */
  anfitriona?: boolean;
};

const opciones = (lista: Array<{ _id: string; nombre?: string }>) => lista.map((x) => ({ id: x._id, nombre: x.nombre || 'Sin nombre' }));

/** Los partidos de una competencia. */
export default function PartidosSection({ partidos, cargando, temporadas, fasesPorTemporada, selectedTemporadaId, selectedFaseId, setSelectedTemporadaId, setSelectedFaseId, onLimpiar, onRefresh, puedeGestionar, puedeStats, anfitriona = false }: Props) {
  const fases = fasesPorTemporada[selectedTemporadaId] ?? [];
  const deFase = { nombre: 'Fase', todos: 'Todas', valor: selectedFaseId, opciones: opciones(fases), falta: selectedTemporadaId ? undefined : 'Primero elegí la temporada', onElegir: setSelectedFaseId };
  const deTemporada = { nombre: 'Temporada', todos: 'Todas', valor: selectedTemporadaId, opciones: opciones(temporadas), onElegir: setSelectedTemporadaId };
  return (
    <ListaPartidos
      partidos={partidos} cargando={cargando} anfitriona={anfitriona}
      gestiona={() => puedeGestionar} stats={() => puedeStats}
      filtros={!anfitriona ? [deTemporada, deFase] : fases.length > 1 ? [deFase] : []}
      onLimpiar={onLimpiar} onRefresh={onRefresh}
    />
  );
}
