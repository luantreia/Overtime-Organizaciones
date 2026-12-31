import { useCallback, useEffect, useRef, useState } from 'react';
import { getPartidosPorCompetencia, getPartidosPorFase, getPartidosPorTemporada } from '../../partidos/services/partidoService';
import type { Partido } from '../../../types';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { useFiltrosURL } from '../../../shared/hooks/useFiltrosURL';
import PartidosSection from '../sections/PartidosSection';
import type { CompetenciaDetalle } from '../hooks/useCompetenciaDetalle';

type Props = {
  competenciaId: string;
  detalle: CompetenciaDetalle;
};

/**
 * Pestaña Partidos. Los filtros viven en la URL (`?tab=partidos&temporada=…&fase=…`), con
 * los mismos nombres que ya usa el deep-link de Estructura, así un link a una temporada sirve en
 * las dos pestañas. Los partidos los pide esta pestaña: antes los cargaba la página aunque
 * estuvieras en otra pestaña, y compartían el mismo `loading` con la estructura.
 */
export default function PartidosTab({ competenciaId, detalle }: Props) {
  const filtros = useFiltrosURL<'temporada' | 'fase'>();
  const temporadaId = filtros.get('temporada');
  const faseId = filtros.get('fase');
  const { addToast } = useToast();
  const [partidos, setPartidos] = useState<Partido[]>([]);
  const [cargando, setCargando] = useState(true);
  const pedido = useRef(0);

  const cargar = useCallback(async () => {
    const este = ++pedido.current;
    setCargando(true);
    try {
      const lista = faseId
        ? await getPartidosPorFase(faseId)
        : temporadaId
          ? await getPartidosPorTemporada(temporadaId)
          : await getPartidosPorCompetencia(competenciaId);
      // Si mientras tanto cambió el filtro, esta respuesta ya no va.
      if (este === pedido.current) setPartidos(lista);
    } catch {
      if (este === pedido.current) addToast({ type: 'error', title: 'No pudimos cargar los partidos', message: 'Actualizá la página.' });
    } finally {
      if (este === pedido.current) setCargando(false);
    }
  }, [competenciaId, temporadaId, faseId, addToast]);

  useEffect(() => {
    setPartidos([]);
    void cargar();
  }, [cargar]);

  return (
    <PartidosSection
      partidos={partidos}
      cargando={cargando}
      temporadas={detalle.temporadas}
      fasesPorTemporada={detalle.fasesPorTemporada}
      selectedTemporadaId={temporadaId}
      selectedFaseId={faseId}
      setSelectedTemporadaId={(v) => filtros.set({ temporada: v, fase: null })}
      setSelectedFaseId={(v) => filtros.set({ fase: v })}
      onLimpiar={() => filtros.set({ temporada: null, fase: null })}
      onRefresh={() => void cargar()}
      puedeGestionar={detalle.esAdmin}
      puedeStats={detalle.puedeStats}
    />
  );
}
