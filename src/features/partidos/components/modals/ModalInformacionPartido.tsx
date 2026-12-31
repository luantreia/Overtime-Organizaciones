import type { PartidoEstado } from '../../../../shared/types/modelos.generado';
import { esSoloDia, fechaDesdeInput, valorInputPartido } from '../../../../shared/utils/fechaPartido';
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
import SelectorSede, { lugarDe, lugarParaGuardar, type Lugar } from '../../../../shared/features/sedes/SelectorSede';
import { extraerYoutubeId } from '../../../../shared/utils/youtube';
import { BTN_PRI, BTN_SEC, CAMPO, ETIQUETA, SELECTOR } from '../../../jornadas/estilos';
import ConfirmModal from '../../../../shared/components/ConfirmModal/ConfirmModal';

interface ModalInformacionPartidoProps {
  partidoId: string | null;
  isOpen: boolean;
  onClose: () => void;
  /** Si se pasa, habilita "Eliminar partido" en el modal. Ausente = sin permiso para eliminar. */
  onEliminar?: (partidoId: string) => Promise<void> | void;
  /** La organización que recibe la edición: no cambia el nombre ni el lugar del partido en el torneo. */
  anfitriona?: boolean;
  /** Sin permiso, sólo se miran los datos. */
  puedeEditar?: boolean;
}

const ModalInformacionPartido = ({ partidoId, isOpen, onClose, onEliminar, anfitriona = false, puedeEditar = true }: ModalInformacionPartidoProps) => {
  const { addToast } = useToast();
  const { organizacionSeleccionada } = useOrganizacion();
  const [partido, setPartido] = useState<PartidoDetallado | null>(null);
  const [loading, setLoading] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [confirmarEdicionFinalizado, setConfirmarEdicionFinalizado] = useState(false);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  const [eliminando, setEliminando] = useState(false);
  const [datosEdicion, setDatosEdicion] = useState<{
    fecha: string;
    fechaConfirmada: boolean;
    numeroFecha: string;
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
        // Sin confirmar, la guardada es de relleno: no se muestra.
        fecha: (detalle as any).fechaConfirmada === false ? '' : valorInputPartido(detalle.fecha),
        fechaConfirmada: (detalle as any).fechaConfirmada !== false,
        numeroFecha: /fecha/i.test((detalle as any).jornada ?? '') ? (detalle as any).jornada.match(/\d+/)?.[0] ?? '' : '',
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
    setGuardando(true);
    try {
      const { fecha, lugar, numeroFecha, ...rest } = datosEdicion;
      const cambio = (k: keyof typeof datosEdicion) => JSON.stringify(datosEdicion[k]) !== JSON.stringify(original?.[k]);
      const payload = {
        ...Object.fromEntries(Object.entries(rest).filter(([k]) => cambio(k as keyof typeof rest))),
        ...(cambio('lugar') ? lugarParaGuardar(lugar) : {}),
        ...(cambio('numeroFecha') ? { jornada: Number(numeroFecha) > 0 ? `Fecha ${Number(numeroFecha)}` : null } : {}),
        ...(cambio('fecha') ? { fecha: fechaDesdeInput(fecha, partido?.fecha) } : {}),
      };
      if (Object.keys(payload).length) await editarPartido(partidoId, payload);
      addToast({ type: 'success', title: 'Partido guardado' });
      onClose();
    } catch (err) {
      console.error('Error al guardar partido:', err);
      addToast({ type: 'error', title: 'Error', message: (err as Error)?.message || 'No pudimos guardar los cambios' });
    } finally {
      setGuardando(false);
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

  const poner = (c: Partial<NonNullable<typeof datosEdicion>>) => setDatosEdicion((prev) => (prev ? { ...prev, ...c } : prev));
  const hayCambios = JSON.stringify(datosEdicion) !== JSON.stringify(original);
  const nombreDe = (e: unknown, si: string) => (e as { nombre?: string } | null)?.nombre || si;
  const [local, visitante] = [nombreDe(partido?.equipoLocal, 'Por definir'), nombreDe(partido?.equipoVisitante, 'Por definir')];
  const guardarODudar = () => (partido?.estado === 'finalizado' ? setConfirmarEdicionFinalizado(true) : void handleGuardar());

  return (
    <ModalBase
      isOpen={isOpen}
      onClose={onClose}
      title={partido ? `${local} vs ${visitante}` : 'Partido'}
      subtitle={typeof partido?.competencia === 'object' ? partido?.competencia?.nombre : undefined}
      size="md"
      bodyClassName="p-4 sm:p-5"
      footer={puedeEditar && datosEdicion ? (
        <div className="flex gap-2">
          <button type="button" className={`${BTN_SEC} flex-1`} onClick={onClose}>{hayCambios ? 'Descartar' : 'Cerrar'}</button>
          <button type="button" className={`${BTN_PRI} flex-1`} disabled={!hayCambios || guardando} onClick={guardarODudar}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </div>
      ) : undefined}
    >
      {!partido || !datosEdicion ? (
        loading ? <div role="status" className="h-64 animate-pulse rounded-xl bg-slate-100"><span className="sr-only">Cargando el partido…</span></div>
          : <p className="text-sm text-slate-600">No pudimos traer los datos del partido.</p>
      ) : (
        <fieldset disabled={!puedeEditar} className="space-y-4">
          <legend className="sr-only">Datos del partido</legend>
          <div>
            <label className={ETIQUETA}>
              Día y hora
              <input
                type="datetime-local" className={`${CAMPO} mt-1 w-full`} value={datosEdicion.fecha}
                onChange={(e) => poner({ fecha: e.target.value, fechaConfirmada: !!e.target.value })}
              />
            </label>
            {!datosEdicion.fechaConfirmada ? <p className="mt-1 text-xs text-slate-600">Sin fecha: se publica como «a confirmar».</p> : (
              <>
                {esSoloDia(partido.fecha) && <p className="mt-1 text-xs text-slate-600">Todavía no tiene hora. Si dejás 00:00, se guarda sólo el día.</p>}
                {puedeEditar && partido.estado !== 'finalizado' && <button type="button" onClick={() => poner({ fecha: '', fechaConfirmada: false })} className="min-h-11 text-sm font-semibold text-brand-700 hover:underline">Dejarlo sin fecha</button>}
              </>
            )}
            {rangoSugerido && <p className="text-xs text-slate-600">{rangoSugerido}</p>}
          </div>
          <SelectorSede value={datosEdicion.lugar} onChange={(lugar) => poner({ lugar })} organizacionId={organizacionSeleccionada?.id} />
          <div className="grid grid-cols-2 gap-3">
            <label className={ETIQUETA}>
              Estado
              <select className={`${SELECTOR} mt-1 w-full`} value={datosEdicion.estado} onChange={(e) => poner({ estado: e.target.value as PartidoEstado })}>
                <option value="programado">Programado</option>
                <option value="en_juego">En juego</option>
                <option value="finalizado">Finalizado</option>
                <option value="suspendido">Suspendido</option>
                <option value="cancelado">Cancelado</option>
              </select>
            </label>
            {!anfitriona && (
              <label className={ETIQUETA}>
                Número de fecha
                <input type="number" min="1" className={`${CAMPO} mt-1 w-full`} value={datosEdicion.numeroFecha} onChange={(e) => poner({ numeroFecha: e.target.value })} />
              </label>
            )}
          </div>
          {datosEdicion.estado !== 'programado' && datosEdicion.estado !== 'cancelado' && (
            <div>
              <div className="grid grid-cols-2 gap-3">
                {([['marcadorLocal', local], ['marcadorVisitante', visitante]] as const).map(([k, nombre]) => (
                  <label key={k} className={`${ETIQUETA} min-w-0`}>
                    <span className="block truncate">{nombre}</span>
                    <input type="number" min="0" className={`${CAMPO} mt-1 w-full text-center text-lg font-bold`} value={datosEdicion[k]} onChange={(e) => poner({ [k]: Number(e.target.value), marcadorModificadoManualmente: true })} />
                  </label>
                ))}
              </div>
              {puedeEditar && <button type="button" onClick={() => void handleRecalcular()} className="min-h-11 text-sm font-semibold text-brand-700 hover:underline">Volver a contarlo desde los sets</button>}
            </div>
          )}
          <label className={ETIQUETA}>
            Video de YouTube
            <input type="url" placeholder="En vivo o ya subido" className={`${CAMPO} mt-1 w-full`} value={datosEdicion.videoUrl || ''} onChange={(e) => poner({ videoUrl: e.target.value })} />
          </label>
          {!anfitriona && (
            <details>
              <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-slate-700">Más datos</summary>
              <div className="grid grid-cols-2 gap-3 pb-1">
                <label className={`${ETIQUETA} col-span-2`}>
                  Nombre del partido
                  <input type="text" placeholder="Gran final" className={`${CAMPO} mt-1 w-full`} value={datosEdicion.nombrePartido} onChange={(e) => poner({ nombrePartido: e.target.value })} />
                </label>
                <label className={`${ETIQUETA} col-span-2`}>
                  Etapa
                  <select className={`${SELECTOR} mt-1 w-full`} value={datosEdicion.etapa || ''} onChange={(e) => poner({ etapa: e.target.value })}>
                    <option value="">Ninguna</option>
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
                </label>
                <label className={ETIQUETA}>Grupo<input type="text" className={`${CAMPO} mt-1 w-full`} value={datosEdicion.grupo || ''} onChange={(e) => poner({ grupo: e.target.value })} /></label>
                <label className={ETIQUETA}>División<input type="text" className={`${CAMPO} mt-1 w-full`} value={datosEdicion.division || ''} onChange={(e) => poner({ division: e.target.value })} /></label>
                {/* Los de una competencia los toman de ella. */}
                {!partido.competencia && (
                  <>
                    <label className={ETIQUETA}>
                      Modalidad
                      <select className={`${SELECTOR} mt-1 w-full`} value={datosEdicion.modalidad} onChange={(e) => poner({ modalidad: e.target.value })}>
                        <option value="">Elegir…</option><option value="Foam">Foam</option><option value="Cloth">Cloth</option>
                      </select>
                    </label>
                    <label className={ETIQUETA}>
                      Categoría
                      <select className={`${SELECTOR} mt-1 w-full`} value={datosEdicion.categoria} onChange={(e) => poner({ categoria: e.target.value })}>
                        <option value="">Elegir…</option><option value="Masculino">Masculino</option><option value="Femenino">Femenino</option><option value="Mixto">Mixto</option><option value="Libre">Libre</option>
                      </select>
                    </label>
                    <label className={`${ETIQUETA} col-span-2`}>
                      Competencia
                      <select className={`${SELECTOR} mt-1 w-full`} value={datosEdicion.competencia} onChange={(e) => poner({ competencia: e.target.value })}>
                        <option value="">Ninguna: es amistoso</option>
                        {competencias.map((comp) => <option key={comp.id} value={comp.id}>{comp.nombre}</option>)}
                      </select>
                    </label>
                  </>
                )}
              </div>
            </details>
          )}
          {onEliminar && <button type="button" onClick={() => setConfirmarEliminar(true)} className="min-h-11 text-sm font-semibold text-rose-700 hover:underline">Eliminar partido</button>}
        </fieldset>
      )}
    <ConfirmModal
      isOpen={confirmarEdicionFinalizado}
      title="Partido finalizado"
      message="Este partido ya está finalizado y tiene resultado cargado. Guardar puede cambiar la tabla de posiciones y las estadísticas."
      confirmLabel="Guardar igual"
      cancelLabel="Cancelar"
      variant="danger"
      onConfirm={() => {
        setConfirmarEdicionFinalizado(false);
        void handleGuardar();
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
