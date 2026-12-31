import type { PartidoEstado } from '../../../../shared/types/modelos.generado';
import { esSoloDia, fechaDesdeInput, formatFechaPartido, valorInputPartido } from '../../../../shared/utils/fechaPartido';
import { useCallback, useEffect, useMemo, useState } from 'react';
import ModalBase from '../../../../shared/components/ModalBase/ModalBase';
import {
  getPartidoDetallado,
  recalcularMarcadorPartido,
  editarPartido,
  extractEquipoId,
  type PartidoDetallado,
} from '../../services/partidoService';
import type { Competencia } from '../../../../types';
import { getParticipaciones as getCompetencias } from '../../../competencias/services/equipoCompetenciaService';
import { useOrganizacion } from '../../../../app/providers/OrganizacionContext';
import { useToast } from '../../../../shared/components/Toast/ToastProvider';
import SelectorSede, { lugarDe, lugarParaGuardar, textoLugar, type Lugar } from '../../../../shared/features/sedes/SelectorSede';
import { extraerYoutubeId } from '../../../../shared/utils/youtube';
import ConfirmModal from '../../../../shared/components/ConfirmModal/ConfirmModal';

interface ModalInformacionPartidoProps {
  partidoId: string | null;
  isOpen: boolean;
  onClose: () => void;
  /** Si se pasa, habilita "Eliminar partido" en el modal. Ausente = sin permiso para eliminar. */
  onEliminar?: (partidoId: string) => Promise<void> | void;
  /** La organización que recibe la edición: no cambia el nombre ni el lugar del partido en el torneo. */
  anfitriona?: boolean;
}

const ModalInformacionPartido = ({ partidoId, isOpen, onClose, onEliminar, anfitriona = false }: ModalInformacionPartidoProps) => {
  const { addToast } = useToast();
  const { organizacionSeleccionada } = useOrganizacion();
  const [partido, setPartido] = useState<PartidoDetallado | null>(null);
  const [loading, setLoading] = useState(false);
  const [modoEdicion, setModoEdicion] = useState(false);
  const [confirmarEdicionFinalizado, setConfirmarEdicionFinalizado] = useState(false);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [datosEdicion, setDatosEdicion] = useState<{
    fecha: string;
    fechaConfirmada: boolean;
    lugar: Lugar;
    estado: PartidoEstado;
    nombrePartido: string;
    marcadorLocal: number;
    marcadorVisitante: number;
    marcadorModificadoManualmente: boolean;
    modalidad: string;
    categoria: string;
    competencia: string;
    etapa?: string;
    grupo?: string;
    division?: string;
    videoUrl?: string;
  } | null>(null);
  // Como vino: al guardar sólo se manda lo que cambió.
  const [original, setOriginal] = useState<typeof datosEdicion>(null);
  const [competencias, setCompetencias] = useState<Competencia[]>([]);

  const equipoContextoId = useMemo(() => {
    if (!partido) return undefined;
    return extractEquipoId(partido.equipoLocal) ?? extractEquipoId(partido.equipoVisitante);
  }, [partido]);

  const cargar = useCallback(async () => {
    if (!isOpen || !partidoId) {
      setPartido(null);
      setDatosEdicion(null);
      return;
    }
    try {
      setLoading(true);
      const detalle = await getPartidoDetallado(partidoId);
      setPartido(detalle);
      const comoVino = {
        fecha: valorInputPartido(detalle.fecha),
        fechaConfirmada: (detalle as any).fechaConfirmada !== false,
        lugar: lugarDe(detalle),
        estado: detalle.estado || 'programado',
        nombrePartido: detalle.nombrePartido || '',
        marcadorLocal: detalle.marcadorLocal || 0,
        marcadorVisitante: detalle.marcadorVisitante || 0,
        marcadorModificadoManualmente: detalle.marcadorModificadoManualmente || false,
        modalidad: detalle.modalidad || '',
        categoria: detalle.categoria || '',
        competencia:
          typeof detalle.competencia === 'string'
            ? detalle.competencia
            : (detalle.competencia as { _id?: string } | undefined)?._id || '',
        etapa: (detalle as any).etapa || '',
        grupo: (detalle as any).grupo || '',
        division: (detalle as any).division || '',
        videoUrl: (detalle as any).videoUrl || '',
      };
      setOriginal(comoVino);
      setDatosEdicion(comoVino);
    } catch (err) {
      console.error('Error al cargar información del partido:', err);
      addToast({ type: 'error', title: 'Error', message: 'No pudimos obtener los datos del partido.' });
    } finally {
      setLoading(false);
    }
  }, [addToast, isOpen, partidoId]);

  const cargarCompetencias = useCallback(async () => {
    try {
      if (!equipoContextoId) {
        setCompetencias([]);
        return;
      }
      const participaciones = await getCompetencias({ equipoId: equipoContextoId });
      const comps = Array.isArray(participaciones)
        ? participaciones.map((p) => p.competencia).filter((c): c is Competencia => Boolean(c?.id))
        : [];
      setCompetencias(comps);
    } catch (err) {
      console.error('Error al cargar competencias:', err);
    }
  }, [equipoContextoId]);

  useEffect(() => {
    void cargar();
  }, [cargar]);

  useEffect(() => {
    void cargarCompetencias();
  }, [cargarCompetencias]);

  const handleGuardar = async () => {
    if (!partidoId || !datosEdicion) return;
    if (datosEdicion.videoUrl && !extraerYoutubeId(datosEdicion.videoUrl)) {
      addToast({ type: 'error', title: 'Link inválido', message: 'El link de video no parece ser un link de YouTube válido.' });
      return;
    }
    try {
      const { fecha, lugar, ...rest } = datosEdicion;
      const cambio = (k: keyof typeof datosEdicion) => JSON.stringify(datosEdicion[k]) !== JSON.stringify(original?.[k]);
      const payload = {
        ...Object.fromEntries(Object.entries(rest).filter(([k]) => cambio(k as keyof typeof rest))),
        ...(cambio('lugar') ? lugarParaGuardar(lugar) : {}),
        ...(cambio('fecha') ? { fecha: fechaDesdeInput(fecha, partido?.fecha) } : {}),
      };
      if (Object.keys(payload).length) await editarPartido(partidoId, payload);
      await cargar();
      setModoEdicion(false);
      addToast({ type: 'success', title: 'Guardado', message: 'Se actualizaron los datos del partido' });
    } catch (err) {
      console.error('Error al guardar partido:', err);
      addToast({ type: 'error', title: 'Error', message: 'No pudimos guardar los cambios' });
    }
  };

  const handleRecalcular = async () => {
    if (!partidoId) return;
    try {
      const actualizado = await recalcularMarcadorPartido(partidoId);
      setPartido((prev) => (prev ? { ...prev, ...actualizado } : prev));
      setDatosEdicion((prev) =>
        prev
          ? {
              ...prev,
              marcadorLocal: actualizado.marcadorLocal || 0,
              marcadorVisitante: actualizado.marcadorVisitante || 0,
              marcadorModificadoManualmente: false,
            }
          : prev,
      );
      addToast({ type: 'success', title: 'Marcador actualizado', message: 'Marcador recalculado desde sets' });
    } catch (err) {
      console.error('Error al recalcular marcador:', err);
      addToast({ type: 'error', title: 'Error', message: 'No pudimos recalcular el marcador' });
    }
  };

  const handleEliminar = async () => {
    if (!partidoId || !onEliminar || eliminando) return;
    setEliminando(true);
    try {
      await onEliminar(partidoId);
      setConfirmarEliminar(false);
    } catch (err) {
      console.error('Error al eliminar partido:', err);
      addToast({ type: 'error', title: 'Error', message: 'No pudimos eliminar el partido' });
      setEliminando(false);
    }
  };

  // Las fechas de fase y competencia se guardan a medianoche UTC: en hora local se correrían un día.
  const { fase, competencia } = (partido ?? {}) as any;
  const origenRango = fase?.fechaInicio ? fase : competencia;
  const dia = (valor: string) => new Date(valor).toLocaleDateString('es-AR', { timeZone: 'UTC' });
  const rangoSugerido = origenRango?.fechaInicio
    ? `${fase?.nombre || 'Competencia'} ${origenRango.fechaFin
      ? `entre ${dia(origenRango.fechaInicio)} y ${dia(origenRango.fechaFin)}`
      : `desde ${dia(origenRango.fechaInicio)}`}`
    : null;

  return (
    <ModalBase
      isOpen={isOpen}
      onClose={onClose}
      title="Detalles del partido"
      subtitle="Información básica y edición rápida"
      size="lg"
      bodyClassName="p-0"
      headerClassName="pl-6 pt-4"
    >
      <div className="space-y-4 pb-6 sm:px-6">
        {loading ? (
          <div className="p-8 space-y-6">
            <div className="h-32 w-full animate-pulse rounded-2xl bg-slate-100" />
            <div className="grid grid-cols-2 gap-4">
              <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
              <div className="h-24 animate-pulse rounded-xl bg-slate-100" />
            </div>
          </div>
        ) : partido && datosEdicion ? (
          <div className="relative">
            {/* Header de Acciones de Modal */}
            <div className="flex items-center justify-between p-4 bg-slate-50/50 border-b border-slate-100 sticky top-0 z-10 backdrop-blur-md">
              <div className="flex items-center gap-2">
                <div className={`p-2 rounded-lg ${modoEdicion ? 'bg-amber-100 text-amber-600' : 'bg-brand-100 text-brand-600'}`}>
                   {modoEdicion ? (
                     <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                   ) : (
                     <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                   )}
                </div>
                <div>
                  <h2 className="text-sm font-bold text-slate-800 leading-tight">
                    {modoEdicion ? 'Editando Encuentro' : 'Detalles del Encuentro'}
                  </h2>
                  <p className="text-2xs text-slate-500 font-medium">{partido.nombrePartido || 'ID: ' + partido._id?.substring(0,8)}</p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {!modoEdicion ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        partido.estado === 'finalizado' ? setConfirmarEdicionFinalizado(true) : setModoEdicion(true)
                      }
                      className="inline-flex items-center px-3 py-1.5 bg-white border border-slate-200 text-slate-700 text-xs font-bold rounded-lg hover:bg-slate-50 transition-colors shadow-sm"
                    >
                      <svg className="w-3.5 h-3.5 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                      Editar
                    </button>
                    {onEliminar && (
                      <button
                        type="button"
                        onClick={() => setConfirmarEliminar(true)}
                        title="Eliminar partido"
                        className="inline-flex items-center p-1.5 text-muted hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                      >
                        <svg viewBox="0 0 16 16" fill="currentColor" className="h-4 w-4"><path d="M6 2a1 1 0 00-1 1H3.5a.5.5 0 000 1h9a.5.5 0 000-1H11a1 1 0 00-1-1H6zM3 5.5a.5.5 0 01.5-.5h9a.5.5 0 01.5.5v7A1.5 1.5 0 0111.5 14h-7A1.5 1.5 0 013 12.5v-7z"/></svg>
                      </button>
                    )}
                  </>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setModoEdicion(false)}
                      className="px-3 py-1.5 text-slate-500 text-xs font-bold hover:text-slate-700"
                    >
                      Cancelar
                    </button>
                    <button
                      onClick={handleGuardar}
                      className="inline-flex items-center px-4 py-1.5 bg-emerald-600 text-white text-xs font-black rounded-lg hover:bg-emerald-700 transition-all shadow-md shadow-emerald-100 uppercase tracking-wide"
                    >
                      Guardar Cambios
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 sm:p-6">
            {modoEdicion ? (
              <div className="space-y-6">
                {/* Sección Básica */}
                <div className="space-y-4">
                   <div className="flex items-center gap-2 text-brand-600 mt-2">
                      <div className="p-1 bg-brand-50 rounded">
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16m-7 6h7" /></svg>
                      </div>
                      <span className="text-[11px] font-black uppercase tracking-widest">Información General</span>
                   </div>
                   
                   <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {anfitriona ? null : <div className="col-span-full">
                      <label htmlFor="modalinformacionpartido-nombre-del-partido" className="block text-[11px] font-bold text-slate-500 uppercase mb-1 ml-1">Nombre del Partido</label>
                      <input id="modalinformacionpartido-nombre-del-partido"
                        type="text"
                        placeholder="Ej: Gran Final de Verano"
                        value={datosEdicion.nombrePartido}
                        onChange={(e) =>
                          setDatosEdicion((prev) => (prev ? { ...prev, nombrePartido: e.target.value } : prev))
                        }
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all"
                      />
                    </div>}
                    <div>
                      <label htmlFor="modalinformacionpartido-fecha-y-hora" className="block text-[11px] font-bold text-slate-500 uppercase mb-1 ml-1">Fecha y Hora</label>
                      <input id="modalinformacionpartido-fecha-y-hora"
                        type="datetime-local"
                        value={datosEdicion.fecha}
                        min={
                          (partido as any)?.fase?.fechaInicio 
                            ? new Date((partido as any).fase.fechaInicio).toISOString().slice(0, 16)
                            : (partido as any)?.competencia?.fechaInicio
                              ? new Date((partido as any).competencia.fechaInicio).toISOString().slice(0, 16)
                              : undefined
                        }
                        max={
                          (partido as any)?.fase?.fechaFin 
                            ? new Date((partido as any).fase.fechaFin).toISOString().slice(0, 16)
                            : (partido as any)?.competencia?.fechaFin
                              ? new Date((partido as any).competencia.fechaFin).toISOString().slice(0, 16)
                              : undefined
                        }
                        onChange={(e) =>
                          // Elegir una fecha a mano la confirma.
                          setDatosEdicion((prev) => (prev ? { ...prev, fecha: e.target.value, fechaConfirmada: true } : prev))
                        }
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all"
                      />
                      {esSoloDia(partido?.fecha) && (
                      <p className="mt-1 px-1 text-xs text-slate-600">Todavía no tiene hora. Si dejás 00:00, se guarda sólo el día.</p>
                    )}
                      <label className="mt-1.5 flex items-center gap-2 px-1 text-xs text-slate-600">
                        <input
                          type="checkbox"
                          checked={!datosEdicion.fechaConfirmada}
                          onChange={(e) =>
                            setDatosEdicion((prev) => (prev ? { ...prev, fechaConfirmada: !e.target.checked } : prev))
                          }
                          className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                        />
                        Fecha a confirmar (en Public se muestra así, no como próximo)
                      </label>
                      {rangoSugerido && (
                        <p className="mt-1 text-2xs text-brand-500 font-medium px-1 italic">
                          💡 Sugerencia: {rangoSugerido}
                        </p>
                      )}
                    </div>
                    <SelectorSede
                      value={datosEdicion.lugar}
                      onChange={(lugar) => setDatosEdicion((prev) => (prev ? { ...prev, lugar } : prev))}
                      organizacionId={organizacionSeleccionada?.id}
                    />
                    <div className="col-span-full">
                      <label htmlFor="modalinformacionpartido-video-de-youtube-en-vivo-o-fin" className="block text-[11px] font-bold text-slate-500 uppercase mb-1 ml-1">Video de YouTube (en vivo o final)</label>
                      <input id="modalinformacionpartido-video-de-youtube-en-vivo-o-fin"
                        type="text"
                        placeholder="https://youtube.com/watch?v=..."
                        value={datosEdicion.videoUrl || ''}
                        onChange={(e) =>
                          setDatosEdicion((prev) => (prev ? { ...prev, videoUrl: e.target.value } : prev))
                        }
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all"
                      />
                    </div>
                  </div>
                </div>

                {/* Sección Clasificación */}
                <div className="pt-4 border-t border-slate-100 space-y-4">
                  <div className="flex items-center gap-2 text-brand-600">
                      <div className="p-1 bg-brand-50 rounded">
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7h.01M7 11h.01M7 15h.01M11 7h.01M11 11h.01M11 15h.01M15 7h.01M15 11h.01M15 15h.01" /></svg>
                      </div>
                      <span className="text-[11px] font-black uppercase tracking-widest">Estado y Categoría</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="modalinformacionpartido-estado" className="block text-[11px] font-bold text-slate-500 uppercase mb-1 ml-1">Estado</label>
                    <select id="modalinformacionpartido-estado"
                      value={datosEdicion.estado}
                      onChange={(e) =>
                        setDatosEdicion((prev) => (prev ? { ...prev, estado: e.target.value as PartidoEstado } : prev))
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all"
                    >
                      <option value="programado">Programado</option>
                      <option value="en_juego">En Juego</option>
                      <option value="finalizado">Finalizado</option>
                      <option value="suspendido">Suspendido</option>
                      <option value="cancelado">Cancelado</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="modalinformacionpartido-modalidad" className="block text-[11px] font-bold text-slate-500 uppercase mb-1 ml-1">Modalidad</label>
                    <select id="modalinformacionpartido-modalidad"
                      value={datosEdicion.modalidad}
                      onChange={(e) =>
                        setDatosEdicion((prev) => (prev ? { ...prev, modalidad: e.target.value } : prev))
                      }
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm disabled:opacity-60 cursor-not-allowed"
                      disabled={Boolean(partido?.competencia)}
                    >
                      <option value="">Seleccionar...</option>
                      <option value="Foam">Foam</option>
                      <option value="Cloth">Cloth</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="modalinformacionpartido-categoria" className="block text-[11px] font-bold text-slate-500 uppercase mb-1 ml-1">Categoría</label>
                    <select id="modalinformacionpartido-categoria"
                      value={datosEdicion.categoria}
                      onChange={(e) =>
                        setDatosEdicion((prev) => (prev ? { ...prev, categoria: e.target.value } : prev))
                      }
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm disabled:opacity-60 cursor-not-allowed"
                      disabled={Boolean(partido?.competencia)}
                    >
                      <option value="">Seleccionar...</option>
                      <option value="Masculino">Masculino</option>
                      <option value="Femenino">Femenino</option>
                      <option value="Mixto">Mixto</option>
                    </select>
                  </div>
                </div>
                </div>

                {/* Sección Torneo Avanzada */}
                {anfitriona ? null : <div className="pt-4 border-t border-slate-100 space-y-4">
                  <div className="flex items-center gap-2 text-brand-600">
                      <div className="p-1 bg-brand-50 rounded">
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>
                      </div>
                      <span className="text-[11px] font-black uppercase tracking-widest">Ubicación en Torneo</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="md:col-span-2">
                        <label htmlFor="modalinformacionpartido-competencia" className="block text-[11px] font-bold text-slate-500 uppercase mb-1 ml-1">Competencia</label>
                        <select id="modalinformacionpartido-competencia"
                          value={datosEdicion.competencia}
                          onChange={(e) =>
                            setDatosEdicion((prev) => (prev ? { ...prev, competencia: e.target.value } : prev))
                          }
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-sm disabled:opacity-60 cursor-not-allowed"
                          disabled={Boolean(partido?.competencia)}
                        >
                          <option value="">Sin competencia (Amistoso)</option>
                          {competencias.map((comp) => (
                            <option key={comp.id} value={comp.id}>{comp.nombre}</option>
                          ))}
                        </select>
                    </div>
                    <div>
                      <label htmlFor="modalinformacionpartido-etapa" className="block text-[11px] font-bold text-slate-500 uppercase mb-1 ml-1">Etapa</label>
                      <select id="modalinformacionpartido-etapa"
                        value={datosEdicion.etapa || ''}
                        onChange={(e) => setDatosEdicion((prev) => (prev ? { ...prev, etapa: e.target.value } : prev))}
                        className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all"
                      >
                        <option value="">—</option>
                        <option value="treintaidosavos">Treintaidosavos</option>
                        <option value="dieciseisavos">Dieciseisavos</option>
                        <option value="octavos">Octavos</option>
                        <option value="cuartos">Cuartos</option>
                        <option value="semifinal">Semifinal</option>
                        <option value="final">Final</option>
                        <option value="tercer_puesto">Tercer puesto</option>
                        <option value="repechaje">Repechaje</option>
                        <option value="otro">Otro</option>
                      </select>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="modalinformacionpartido-grupo" className="block text-[11px] font-bold text-slate-500 uppercase mb-1 ml-1">Grupo</label>
                        <input id="modalinformacionpartido-grupo"
                          type="text"
                          placeholder="Ej: A"
                          value={datosEdicion.grupo || ''}
                          onChange={(e) => setDatosEdicion((prev) => (prev ? { ...prev, grupo: e.target.value } : prev))}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all"
                        />
                      </div>
                      <div>
                        <label htmlFor="modalinformacionpartido-division" className="block text-[11px] font-bold text-slate-500 uppercase mb-1 ml-1">División</label>
                        <input id="modalinformacionpartido-division"
                          type="text"
                          placeholder="Ej: 1"
                          value={datosEdicion.division || ''}
                          onChange={(e) => setDatosEdicion((prev) => (prev ? { ...prev, division: e.target.value } : prev))}
                          className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-sm focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all"
                        />
                      </div>
                    </div>
                  </div>
                </div>}

                {/* Sección Marcador Manual */}
                <div className="pt-4 border-t border-slate-100 bg-slate-50 -mx-4 px-4 py-5 sm:-mx-6 sm:px-6 rounded-b-2xl">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-emerald-600">
                        <div className="p-1 bg-emerald-50 rounded">
                          <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>
                        </div>
                        <span className="text-[11px] font-black uppercase tracking-widest">Ajuste de Marcador</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleRecalcular}
                      className="text-2xs font-bold text-brand-600 hover:text-brand-800 flex items-center gap-1 bg-white px-2 py-1 rounded border border-brand-100 shadow-sm"
                    >
                      <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" /></svg>
                      RECALCULAR DESDE SETS
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-6 max-w-sm mx-auto">
                    <div className="space-y-2">
                       <label className="block text-[11px] font-black text-slate-500 uppercase text-center truncate">
                          { (partido.equipoLocal as any)?.nombre || 'Local' }
                       </label>
                       <input
                        type="number"
                        value={datosEdicion.marcadorLocal}
                        onChange={(e) =>
                          setDatosEdicion((prev) =>
                            prev ? { ...prev, marcadorLocal: Number(e.target.value), marcadorModificadoManualmente: true } : prev
                          )
                        }
                        className="w-full text-center text-3xl font-black py-4 bg-white border-2 border-slate-200 rounded-2xl focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all"
                        min="0"
                      />
                    </div>
                    <div className="space-y-2">
                       <label className="block text-[11px] font-black text-slate-500 uppercase text-center truncate">
                          { (partido.equipoVisitante as any)?.nombre || 'Visitante' }
                       </label>
                       <input
                        type="number"
                        value={datosEdicion.marcadorVisitante}
                        onChange={(e) =>
                          setDatosEdicion((prev) =>
                            prev ? { ...prev, marcadorVisitante: Number(e.target.value), marcadorModificadoManualmente: true } : prev
                          )
                        }
                        className="w-full text-center text-3xl font-black py-4 bg-white border-2 border-slate-200 rounded-2xl focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all"
                        min="0"
                      />
                    </div>
                  </div>
                  <p className="text-center text-2xs text-muted mt-4 italic font-medium">
                    * Modificar manualmente el marcador anulará el cálculo automático por sets.
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Scoreboard Estilizado */}
                <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 p-4 sm:p-6 shadow-xl">
                  <div className="absolute top-0 right-0 p-4 opacity-10">
                    <svg className="w-24 h-24 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </div>

                  <div className="relative flex items-center justify-between gap-2 sm:gap-4">
                    {/* Equipo Local */}
                    <div className="flex min-w-0 flex-1 flex-col items-center gap-3 group">
                      <div className="relative">
                        {(partido.equipoLocal as any)?.escudo ? (
                          <img src={(partido.equipoLocal as any).escudo} alt="Local" className="h-14 w-14 sm:h-20 sm:w-20 object-contain drop-shadow-md transition-transform group-hover:scale-110" />
                        ) : (
                          <div className="h-14 w-14 sm:h-20 sm:w-20 flex items-center justify-center rounded-2xl bg-white/10 backdrop-blur-sm text-white font-bold text-3xl border border-white/20">
                            {(partido.equipoLocal as any)?.nombre?.charAt(0) || 'L'}
                          </div>
                        )}
                      </div>
                      <span className="font-bold max-w-full break-words text-white text-center text-sm lg:text-base leading-tight">
                        {(partido.equipoLocal as any)?.nombre || 'Local'}
                      </span>
                    </div>

                    {/* Centro del Marcador */}
                    <div className="flex flex-col items-center gap-2">
                       {/* Badge de Estado Dinámico */}
                       {partido.estado === 'en_juego' ? (
                        <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-500 text-white text-2xs font-black uppercase tracking-widest animate-pulse">
                          <span className="w-1.5 h-1.5 rounded-full bg-white"></span>
                          En Vivo
                        </span>
                      ) : (
                        <span className={`px-3 py-1 rounded-full text-2xs font-black uppercase tracking-widest ${
                          partido.estado === 'finalizado' ? 'bg-blue-500 text-white' : 'bg-slate-700 text-slate-300'
                        }`}>
                          {partido.estado || 'Programado'}
                        </span>
                      )}

                      {partido.estado === 'programado' ? <span className="mt-1 text-2xl font-black text-slate-300">vs</span> : <>
                      <div className="flex items-baseline gap-2 mt-1 sm:gap-4">
                        <span className="text-4xl font-black sm:text-5xl text-white tabular-nums drop-shadow-sm">{partido.marcadorLocal ?? 0}</span>
                        <span className="text-2xl font-bold text-slate-500">:</span>
                        <span className="text-4xl font-black sm:text-5xl text-white tabular-nums drop-shadow-sm">{partido.marcadorVisitante ?? 0}</span>
                      </div>
                      
                      {partido.estado === 'finalizado' && <div className="px-3 py-0.5 rounded bg-white/5 border border-white/10 text-2xs text-slate-400 font-medium tracking-tight">
                        Puntuación Final
                      </div>}
                      </>}
                    </div>

                    {/* Equipo Visitante */}
                    <div className="flex min-w-0 flex-1 flex-col items-center gap-3 group">
                      <div className="relative">
                        {(partido.equipoVisitante as any)?.escudo ? (
                          <img src={(partido.equipoVisitante as any).escudo} alt="Visitante" className="h-14 w-14 sm:h-20 sm:w-20 object-contain drop-shadow-md transition-transform group-hover:scale-110" />
                        ) : (
                          <div className="h-14 w-14 sm:h-20 sm:w-20 flex items-center justify-center rounded-2xl bg-white/10 backdrop-blur-sm text-white font-bold text-3xl border border-white/20">
                            {(partido.equipoVisitante as any)?.nombre?.charAt(0) || 'V'}
                          </div>
                        )}
                      </div>
                      <span className="font-bold max-w-full break-words text-white text-center text-sm lg:text-base leading-tight">
                        {(partido.equipoVisitante as any)?.nombre || 'Visitante'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Grid de Información Detallada */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Bloque Logística */}
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                    <h4 className="text-[11px] font-bold text-muted uppercase tracking-wider mb-3 flex items-center gap-2">
                       <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
                       Logística del Encuentro
                    </h4>
                    <div className="space-y-3">
                      <div className="flex gap-3">
                        <div className="w-1 h-8 rounded-full bg-brand-500 opacity-20" />
                        <div>
                          <p className="text-2xs text-slate-500 leading-none">Fecha y Hora</p>
                          <p className="text-sm font-semibold text-slate-800">
                            {partido.fechaConfirmada === false ? 'A confirmar' : partido.fecha ? formatFechaPartido(partido.fecha, { weekday: 'long', day: 'numeric', month: 'long' }) : 'No establecida'}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-3">
                        <div className="w-1 h-8 rounded-full bg-emerald-500 opacity-20" />
                        <div>
                          <p className="text-2xs text-slate-500 leading-none">Ubicación / Cancha</p>
                          <p className="text-sm font-semibold text-slate-800">{textoLugar(partido) || 'Sin asignar'}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Bloque Competencia */}
                  <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
                    <h4 className="text-[11px] font-bold text-muted uppercase tracking-wider mb-3 flex items-center gap-2">
                       <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>
                       Contexto del Torneo
                    </h4>
                    <div className="space-y-3">
                      <div>
                        <p className="text-2xs text-slate-500 leading-none">Competición</p>
                        <p className="text-sm font-bold text-brand-600">
                          {typeof partido.competencia === 'string'
                            ? partido.competencia
                            : partido.competencia?.nombre || 'Amistoso / Libre'}
                        </p>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div>
                          <p className="text-2xs text-slate-500 leading-none">Categoría</p>
                          <p className="text-xs font-semibold text-slate-800">{partido.categoria || 'N/A'}</p>
                        </div>
                        <div>
                          <p className="text-2xs text-slate-500 leading-none">Etapa/Grupo</p>
                          <p className="text-xs font-semibold text-slate-800">
                            {(partido as any).etapa || '—'} { (partido as any).grupo ? `(Grup. ${(partido as any).grupo})` : ''}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Otros Datos Técnicos */}
                <div className="flex flex-wrap items-center gap-4 px-2">
                  <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-600">
                    <span className="w-2 h-2 rounded-full bg-slate-400" />
                    ID: {partido._id?.substring(0,8)}
                  </span>
                  <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-50 border border-orange-100 text-[11px] font-bold text-orange-700">
                    Modalidad: {partido.modalidad || 'No def.'}
                  </span>
                  {(partido as any).division && (
                    <span className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-50 border border-purple-100 text-[11px] font-bold text-purple-700">
                      División: {(partido as any).division}
                    </span>
                  )}
                  {(partido as any).videoUrl && extraerYoutubeId((partido as any).videoUrl) && (
                    <a
                      href={(partido as any).videoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 border border-red-100 text-[11px] font-bold text-red-700 hover:bg-red-100"
                    >
                      Ver video
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        <p className="text-sm text-slate-500">Seleccioná un partido para ver su información.</p>
      )}
    </div>
    <ConfirmModal
      isOpen={confirmarEdicionFinalizado}
      title="Partido finalizado"
      message="Este partido ya está finalizado y tiene resultado cargado. Editarlo puede afectar tablas de posiciones, estadísticas y ratings ya calculados. ¿Seguro que querés modificarlo?"
      confirmLabel="Sí, editar de todos modos"
      cancelLabel="Cancelar"
      variant="danger"
      onConfirm={() => {
        setConfirmarEdicionFinalizado(false);
        setModoEdicion(true);
      }}
      onCancel={() => setConfirmarEdicionFinalizado(false)}
    />
    <ConfirmModal
      isOpen={confirmarEliminar}
      title="Eliminar partido"
      message="Esta acción no se puede deshacer. Se eliminará el partido y su información de sets, convocados y estadísticas asociadas."
      confirmLabel={eliminando ? 'Eliminando…' : 'Sí, eliminar'}
      cancelLabel="Cancelar"
      variant="danger"
      onConfirm={handleEliminar}
      onCancel={() => setConfirmarEliminar(false)}
    />
  </ModalBase>
  );
};

export default ModalInformacionPartido;
