import { toDatetimeLocalValue } from '../../../../utils/formatDate';
import { useEffect, useState, useCallback, useMemo } from 'react';
import ModalBase from '../../../../shared/components/ModalBase/ModalBase';
import { authFetch } from '../../../../shared/utils/authFetch';
import { ConfiguracionAvanzadaSection } from '../sections/SectionConfiguracionAvanzada';
import { SeccionEstadisticasGenerales } from '../sections/SeccionEstadisticasGenerales';
import { SeccionEstadisticasSetASet } from '../sections/SeccionEstadisticasSetASet';
import { SeccionEstadisticasDirectas } from '../sections/SeccionEstadisticasDirectas';
import ModalCapturaSetEstadisticas from './ModalCapturaSetEstadisticas';
import ModalEstadisticasGeneralesCaptura from './ModalEstadisticasDirectasCaptura';
import ModalAlineacionPartido from './ModalAlineacionPartido';
import ModalGestionSets from './ModalGestionSets';
import {
  getPartidoDetallado,
  obtenerSetsDePartido,
  eliminarPartido,
  actualizarModoVisualizacionPartido,
  actualizarModoEstadisticasPartido,
  extractEquipoId,
  type PartidoDetallado,
} from '../../services/partidoService';
import type { EstadisticaManualBackend } from '../../hooks/useEstadisticasModal';

import type { JugadorPartido } from '../../../../types';
import ConfirmModal from '../../../../shared/components/ConfirmModal/ConfirmModal';
import { useToast } from '../../../../shared/components/Toast/ToastProvider';

type ModalPartidoAdminProps = {
  partidoId: string;
  token: string;
  onClose: () => void;
  onPartidoEliminado: (partidoId: string) => void;
  equipoId?: string;
  onAlineacionActualizada?: (alineacion: JugadorPartido[]) => void;
};

type DatosEdicionState = {
  fecha: string;
  ubicacion: string;
  estado: string;
  nombrePartido: string;
  marcadorLocal: number;
  marcadorVisitante: number;
  marcadorModificadoManualmente: boolean;
  modalidad: string;
  categoria: string;
  competencia: string;
};

type VistaEstadisticas = 'generales' | 'setASet' | 'directas';

export const ModalPartidoAdmin = ({ partidoId, token, onClose, onPartidoEliminado, equipoId, onAlineacionActualizada }: ModalPartidoAdminProps) => {
  const [partido, setPartido] = useState<PartidoDetallado | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [datosEdicion, setDatosEdicion] = useState<DatosEdicionState | null>(null);
  const [vistaEstadisticas, setVistaEstadisticas] = useState<VistaEstadisticas>('generales');
  const [capturaSetAbierta, setCapturaSetAbierta] = useState<boolean>(false);
  const [numeroSetEnCaptura, setNumeroSetEnCaptura] = useState<number | null>(null);
  const [gestionSetsAbierta, setGestionSetsAbierta] = useState<boolean>(false);
  const [capturaGeneralesAbierta, setCapturaGeneralesAbierta] = useState<boolean>(false);
  const [datosInicialesGenerales, setDatosInicialesGenerales] = useState<EstadisticaManualBackend[]>([]);
  const [hayDatosAutomaticosGenerales, setHayDatosAutomaticosGenerales] = useState<boolean>(false);
  const [alineacionModalAbierta, setAlineacionModalAbierta] = useState<boolean>(false);
  // Borrar el partido o cambiar qué se ve en público: sólo quien lo gestiona.
  const [puedeGestionar, setPuedeGestionar] = useState(false);
  useEffect(() => {
    let vigente = true;
    authFetch<{ canManage?: boolean }>(`/partidos/${partidoId}/mis-permisos`)
      .then((p) => vigente && setPuedeGestionar(!!p.canManage))
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, [partidoId]);
  const [confirmEliminarAbierto, setConfirmEliminarAbierto] = useState<boolean>(false);
  const { addToast } = useToast();

  // Cargar partido
  const cargarPartido = useCallback(async () => {
    if (!partidoId) return;
    
    setLoading(true);
    setError(null);
    
    try {
      const partidoDetalle = await getPartidoDetallado(partidoId);
      const sets = await obtenerSetsDePartido(partidoId);
      
      const partidoConSets: PartidoDetallado = {
        ...partidoDetalle,
        sets: sets.map(s => ({
          ...s,
          // Asegurar que los sets tengan los campos necesarios
          numeroSet: s.numeroSet || 0,
          marcadorLocal: s.marcadorLocal || 0,
          marcadorVisitante: s.marcadorVisitante || 0,
        })),
      };
      
      setPartido(partidoConSets);
      setDatosEdicion({
        fecha: partidoDetalle.fecha ? toDatetimeLocalValue(partidoDetalle.fecha) : '',
        ubicacion: partidoDetalle.ubicacion || '',
        estado: partidoDetalle.estado || 'programado',
        nombrePartido: partidoDetalle.nombrePartido || '',
        marcadorLocal: partidoDetalle.marcadorLocal || 0,
        marcadorVisitante: partidoDetalle.marcadorVisitante || 0,
        marcadorModificadoManualmente: partidoDetalle.marcadorModificadoManualmente || false,
        modalidad: partidoDetalle.modalidad || '',
        categoria: partidoDetalle.categoria || '',
        competencia: typeof partidoDetalle.competencia === 'string'
          ? partidoDetalle.competencia
          : (partidoDetalle.competencia as { _id?: string } | undefined)?._id || '',
      });
    } catch (err) {
      setError('Error al cargar el partido. Por favor, intente nuevamente.');
      console.error('Error al cargar partido:', err);
      addToast({ type: 'error', title: 'Error', message: 'No pudimos cargar el partido' });
    } finally {
      setLoading(false);
    }
  }, [partidoId, addToast]);

  const abrirCapturaSet = useCallback((numeroSet?: number) => {
    setNumeroSetEnCaptura(numeroSet ?? null);
    setCapturaSetAbierta(true);
  }, []);

  const cerrarCapturaSet = useCallback(async () => {
    setCapturaSetAbierta(false);
    setNumeroSetEnCaptura(null);
    await cargarPartido();
  }, [cargarPartido]);

  const abrirCapturaGenerales = useCallback((config?: {
    datosIniciales?: EstadisticaManualBackend[];
    hayDatosAutomaticos?: boolean;
  }) => {
    setDatosInicialesGenerales(config?.datosIniciales ?? []);
    setHayDatosAutomaticosGenerales(config?.hayDatosAutomaticos ?? false);
    setCapturaGeneralesAbierta(true);
  }, []);

  const cerrarCapturaGenerales = useCallback(async () => {
    setCapturaGeneralesAbierta(false);
    setDatosInicialesGenerales([]);
    setHayDatosAutomaticosGenerales(false);
    await cargarPartido();
  }, [cargarPartido]);

  const equipoContextoId = useMemo(() => {
    if (equipoId) return equipoId;
    if (!partido) return undefined;
    return extractEquipoId(partido.equipoLocal) ?? extractEquipoId(partido.equipoVisitante);
  }, [equipoId, partido]);

  const handleCerrarAlineacion = useCallback(() => {
    setAlineacionModalAbierta(false);
  }, []);

  const handleAlineacionGuardada = useCallback(async (alineacion: JugadorPartido[]) => {
    onAlineacionActualizada?.(alineacion);
    await cargarPartido();
  }, [cargarPartido, onAlineacionActualizada]);

  // Efectos
  useEffect(() => {
    cargarPartido();
  }, [cargarPartido]);

  // Handlers
  const handleEliminarPartido = async () => {
    setConfirmEliminarAbierto(true);
  };

  const confirmarEliminarPartido = async () => {
    try {
      await eliminarPartido(partidoId);
      onPartidoEliminado(partidoId);
      setConfirmEliminarAbierto(false);
      onClose();
      addToast({ type: 'success', title: 'Partido eliminado', message: 'El partido fue eliminado' });
    } catch (err) {
      setError('Error al eliminar el partido. Por favor, intente nuevamente.');
      console.error('Error al eliminar partido:', err);
      addToast({ type: 'error', title: 'Error', message: 'No pudimos eliminar el partido' });
    }
  };

  const handleCambiarModoVisualizacion = async (modo: 'automatico' | 'manual') => {
    if (!partido) return;

    try {
      await actualizarModoVisualizacionPartido(partidoId, modo);
      setPartido(prev => prev ? { ...prev, modoVisualizacion: modo } : null);
      addToast({ type: 'success', title: 'Modo actualizado', message: 'Se cambió el modo de visualización' });
    } catch (err) {
      setError('Error al actualizar el modo de visualización.');
      console.error('Error al cambiar modo de visualización:', err);
      addToast({ type: 'error', title: 'Error', message: 'No pudimos cambiar el modo de visualización' });
    }
  };

  if (loading) {
    return (
      <ModalBase title="Cargando partido..." onClose={onClose} isOpen>
        <div className="p-4 text-center">
          <p>Cargando información del partido...</p>
        </div>
      </ModalBase>
    );
  }

  if (error || !partido || !datosEdicion) {
    return (
      <ModalBase title="Error" onClose={onClose} isOpen>
        <div className="p-4 text-red-600">
          <p>{error || 'No se pudo cargar la información del partido.'}</p>
          <button
            onClick={cargarPartido}
            className="mt-4 px-4 py-2 bg-brand-600 text-white rounded hover:bg-brand-700"
          >
            Reintentar
          </button>
        </div>
      </ModalBase>
    );
  }

  return (
    <ModalBase title={`Estadísticas: ${partido.nombrePartido || 'Partido'}`} onClose={onClose} size="xl" isOpen>
      <div className="space-y-6">
        {/* Scoreboard Header */}
        <div className="flex items-center justify-center gap-6 py-4 rounded-xl bg-slate-50 border border-slate-100">
          <div className="flex flex-col items-center gap-1 w-1/3 text-center">
            {(partido.equipoLocal as any)?.escudo ? (
                <img src={(partido.equipoLocal as any).escudo} alt="Local" className="h-10 w-10 object-contain" />
            ) : (
                <div className="h-10 w-10 flex items-center justify-center rounded-full bg-brand-100 text-brand-600 font-bold text-sm">
                    {(partido.equipoLocal as any)?.nombre?.charAt(0) || 'L'}
                </div>
            )}
            <span className="text-sm font-bold text-slate-900 truncate max-w-full">
                {(partido.equipoLocal as any)?.nombre || 'Local'}
            </span>
          </div>

          <div className="flex flex-col items-center">
            <div className="text-2xl font-black text-slate-900 flex items-center gap-3">
                <span>{partido.marcadorLocal ?? 0}</span>
                <span className="text-muted">-</span>
                <span>{partido.marcadorVisitante ?? 0}</span>
            </div>
          </div>

          <div className="flex flex-col items-center gap-1 w-1/3 text-center">
            {(partido.equipoVisitante as any)?.escudo ? (
                <img src={(partido.equipoVisitante as any).escudo} alt="Visitante" className="h-10 w-10 object-contain" />
            ) : (
                <div className="h-10 w-10 flex items-center justify-center rounded-full bg-red-100 text-red-600 font-bold text-sm">
                    {(partido.equipoVisitante as any)?.nombre?.charAt(0) || 'V'}
                </div>
            )}
            <span className="text-sm font-bold text-slate-900 truncate max-w-full">
                {(partido.equipoVisitante as any)?.nombre || 'Visitante'}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-lg p-2 sm:p-1">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-base font-semibold">Vistas</h3>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setVistaEstadisticas('generales')}
                className={`px-3 py-1 rounded text-xs sm:text-sm ${
                  vistaEstadisticas === 'generales'
                    ? 'bg-brand-600 text-white'
                    : 'bg-slate-200 hover:bg-slate-300'
                }`}
              >
                Generales
              </button>
              <button
                onClick={() => setVistaEstadisticas('setASet')}
                className={`px-3 py-1 rounded text-xs sm:text-sm ${
                  vistaEstadisticas === 'setASet'
                    ? 'bg-brand-600 text-white'
                    : 'bg-slate-200 hover:bg-slate-300'
                }`}
              >
                Set a Set
              </button>
              <button
                onClick={() => setVistaEstadisticas('directas')}
                className={`px-3 py-1 rounded text-xs sm:text-sm ${
                  vistaEstadisticas === 'directas'
                    ? 'bg-brand-600 text-white'
                    : 'bg-slate-200 hover:bg-slate-300'
                }`}
              >
                Estadísticas Directas
              </button>
            </div>
          </div>

          {vistaEstadisticas === 'generales' && (
            <SeccionEstadisticasGenerales
              partido={{ ...partido, _id: partido._id ?? partidoId } as any}
              partidoId={partidoId}
              onCambiarModoEstadisticas={async (_id, modo) => {
                try {
                  await actualizarModoEstadisticasPartido(partidoId, modo);
                  setPartido(prev => (prev ? { ...prev, modoEstadisticas: modo } : prev));
                } catch (err) {
                  setError('Error al actualizar el modo de estadísticas.');
                  console.error('Error al cambiar modo de estadísticas:', err);
                  addToast({ type: 'error', title: 'Error', message: 'No pudimos cambiar el modo de estadísticas' });
                }
              }}
              onAbrirCaptura={() => abrirCapturaGenerales()}
            />
          )}

          {vistaEstadisticas === 'setASet' && (
            <SeccionEstadisticasSetASet
              partido={partido}
              onAbrirCaptura={abrirCapturaSet}
              onAbrirGestionSets={() => setGestionSetsAbierta(true)}
            />
          )}

          {vistaEstadisticas === 'directas' && (
            <SeccionEstadisticasDirectas
              partido={partido}
              partidoId={partidoId}
              token={token}
              onRefresh={cargarPartido}
              setModalEstadisticasGeneralesAbierto={({ datosIniciales, hayDatosAutomaticos }) =>
                abrirCapturaGenerales({ datosIniciales, hayDatosAutomaticos })
              }
            />
          )}
        </div>

        {puedeGestionar ? (
        <ConfiguracionAvanzadaSection
          partido={partido}
          onCambiarModoVisualizacion={handleCambiarModoVisualizacion}
          onEliminarPartido={handleEliminarPartido}
        />
        ) : null}
      </div>

      {capturaSetAbierta && (
        <ModalCapturaSetEstadisticas
          partido={partido}
          partidoId={partidoId}
          token={token}
          isOpen={capturaSetAbierta}
          onClose={cerrarCapturaSet}
          numeroSetInicial={numeroSetEnCaptura}
          onRefresh={cargarPartido}
        />
      )}

      {gestionSetsAbierta && (
        <ModalGestionSets
          partidoId={partidoId}
          modalidad={partido?.modalidad}
          isOpen={gestionSetsAbierta}
          onClose={() => setGestionSetsAbierta(false)}
          onAbrirCaptura={(numero) => {
            setNumeroSetEnCaptura(numero);
            setGestionSetsAbierta(false);
            setCapturaSetAbierta(true);
          }}
        />
      )}

      {capturaGeneralesAbierta && (
        <ModalEstadisticasGeneralesCaptura
          partido={partido}
          partidoId={partidoId}
          token={token}
          onClose={cerrarCapturaGenerales}
          onRefresh={cargarPartido}
          datosIniciales={datosInicialesGenerales}
          hayDatosAutomaticos={hayDatosAutomaticosGenerales}
          onAbrirAlineacion={() => setAlineacionModalAbierta(true)}
        />
      )}

      {partido ? (
        <ModalAlineacionPartido
          partidoId={partidoId}
          equipoId={equipoContextoId}
          isOpen={alineacionModalAbierta}
          onClose={handleCerrarAlineacion}
          onSaved={handleAlineacionGuardada}
        />
      ) : null}

      <ConfirmModal
        isOpen={confirmEliminarAbierto}
        onCancel={() => setConfirmEliminarAbierto(false)}
        onConfirm={confirmarEliminarPartido}
        title="Eliminar partido"
        message="¿Está seguro de que desea eliminar este partido? Esta acción no se puede deshacer."
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        variant="danger"
      />
    </ModalBase>
  );
};