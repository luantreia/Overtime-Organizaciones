import { useMemo, useState, useEffect } from 'react';
import ModalBase from '../../../../shared/components/ModalBase/ModalBase';
import type { Partido } from '../../../../types';
import { useOrganizacion } from '../../../../app/providers/OrganizacionContext';
import SelectorSede, { LUGAR_VACIO, lugarParaGuardar, type Lugar } from '../../../../shared/features/sedes/SelectorSede';
import { actualizarPartido } from '../../services/partidoService';

interface ModalBulkEditFechasPartidosProps {
  isOpen: boolean;
  partidos: Partido[];
  onClose: () => void;
  onUpdated: () => void;
  /** La que recibe la edición no cambia la etapa. */
  anfitriona?: boolean;
}

const ESTADOS: Array<{ value: Partido['estado']; label: string }> = [
  { value: 'programado', label: 'Programado' },
  { value: 'en_juego', label: 'En juego' },
  { value: 'finalizado', label: 'Finalizado' },
  { value: 'suspendido', label: 'Suspendido' },
  { value: 'cancelado', label: 'Cancelado' },
];

const ModalBulkEditFechasPartidos = ({ isOpen, partidos, onClose, onUpdated, anfitriona = false }: ModalBulkEditFechasPartidosProps) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [numeroFecha, setNumeroFecha] = useState('');
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const { organizacionSeleccionada } = useOrganizacion();
  const [lugar, setLugar] = useState<Lugar>(LUGAR_VACIO);
  const [estado, setEstado] = useState<string>('');
  const [marcadorLocal, setMarcadorLocal] = useState<string>('');
  const [marcadorVisitante, setMarcadorVisitante] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const availablePartidos = useMemo(() => partidos, [partidos]);

  // Reset modal state cada vez que se abre para evitar estados persistentes
  useEffect(() => {
    if (isOpen) {
      setSelectedIds([]);
      setNumeroFecha('');
      setFecha('');
      setHora('');
      setLugar(LUGAR_VACIO);
      setEstado('');
      setMarcadorLocal('');
      setMarcadorVisitante('');
      setError('');
    }
  }, [isOpen]);

  const togglePartido = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAll = () => setSelectedIds(availablePartidos.map((p) => p.id));
  const clearSelection = () => setSelectedIds([]);

  const handleSubmit = async () => {
    if (!selectedIds.length) {
      setError('Seleccioná al menos un partido.');
      return;
    }
    setError('');
    setSaving(true);

    const payload: Record<string, unknown> = {};
    if (Number(numeroFecha) > 0) payload.jornada = `Fecha ${Number(numeroFecha)}`;
    // Cargar la fecha desde la edición rápida la confirma.
    if (fecha) payload.fechaConfirmada = true;
    if (lugar.sede || lugar.ubicacion.trim()) Object.assign(payload, lugarParaGuardar(lugar));
    if (estado) payload.estado = estado;
    if (marcadorLocal !== '') payload.marcadorLocal = Number(marcadorLocal);
    if (marcadorVisitante !== '') payload.marcadorVisitante = Number(marcadorVisitante);
    if (marcadorLocal !== '' || marcadorVisitante !== '') payload.marcadorModificadoManualmente = true;

    try {
      await Promise.all(
        selectedIds.map((id) => {
          if (!fecha && !hora) return actualizarPartido(id, payload);
          // Lo que no se cambia (el día o la hora) queda como estaba en cada partido.
          const actual = partidos.find((p) => p.id === id);
          return actualizarPartido(id, { ...payload, fecha: fecha || actual?.fecha, hora: hora || actual?.hora });
        })
      );
      onUpdated();
      onClose();
    } catch (err) {
      console.error(err);
      setError('No se pudo guardar. Revisá los datos e intentá de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalBase
      isOpen={isOpen}
      onClose={onClose}
      title="Edición rápida de fecha"
      subtitle="Seleccioná partidos y aplica cambios comunes de fecha, hora, ubicación y resultado"
      size="xl"
      bodyClassName="p-4 sm:p-6"
      footer={
        <div className="space-y-2 pb-1">
          {error ? <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm text-slate-600">{selectedIds.length === 1 ? '1 partido elegido' : `${selectedIds.length} partidos elegidos`}</p>
            <button
              type="button"
              onClick={handleSubmit}
              disabled={saving}
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:opacity-50"
            >
              {saving ? 'Guardando...' : 'Aplicar cambios'}
            </button>
          </div>
        </div>
      }
    >
      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Partidos disponibles</h3>
              <p className="text-xs text-slate-500">Seleccioná los partidos que quieras actualizar juntos.</p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={selectAll}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Seleccionar todos
              </button>
              <button
                type="button"
                onClick={clearSelection}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                Limpiar
              </button>
            </div>
          </div>
          <div className="max-h-64 overflow-y-auto rounded-xl xl:max-h-96 border border-slate-200 bg-white p-3">
            {availablePartidos.length === 0 ? (
              <p className="text-sm text-slate-500">No hay partidos para esta selección.</p>
            ) : (
              <div className="space-y-2">
                {availablePartidos.map((partido) => (
                  <label
                    key={partido.id}
                    className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 hover:border-brand-300"
                  >
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(partido.id)}
                      onChange={() => togglePartido(partido.id)}
                      className="mt-1 h-4 w-4 rounded border-slate-300 text-brand-600"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center justify-between gap-2 text-sm font-semibold text-slate-900">
                        <span>
                          {(partido.equipoLocal?.nombre || partido.localNombre || 'Local')} vs {(partido.equipoVisitante?.nombre || partido.visitanteNombre || partido.rival || 'Visitante')}
                        </span>
                        <span className="text-xs uppercase tracking-wide text-muted">{partido.estado}</span>
                      </div>
                      <p className="text-xs text-slate-500">
                        {partido.fechaAConfirmar ? 'Fecha a confirmar' : <>{partido.fecha} {partido.hora ? `· ${partido.hora}` : ''}</>} {partido.escenario ? `· ${partido.escenario}` : ''}
                      </p>
                      {partido.fechaLiga || partido.etapa ? <p className="text-xs text-muted">{partido.fechaLiga ?? partido.etapa}</p> : null}
                    </div>
                  </label>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
          <div className="grid gap-3 sm:grid-cols-2">
            {anfitriona ? null : <label className="block text-sm font-medium text-slate-700">
              Número de fecha
              <input
                type="number"
                min="1"
                step="1"
                value={numeroFecha}
                onChange={(e) => setNumeroFecha(e.target.value)}
                placeholder="No cambiar"
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </label>}
            <SelectorSede value={lugar} onChange={setLugar} organizacionId={organizacionSeleccionada?.id} textoVacio="No cambiar" />
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-sm font-medium text-slate-700">
              Día
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Hora
              <input
                type="time"
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Estado
              <select
                value={estado}
                onChange={(e) => setEstado(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="">No cambiar</option>
                {ESTADOS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium text-slate-700">
              Marcador local
              <input
                type="number"
                min="0"
                value={marcadorLocal}
                onChange={(e) => setMarcadorLocal(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Marcador visitante
              <input
                type="number"
                min="0"
                value={marcadorVisitante}
                onChange={(e) => setMarcadorVisitante(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </label>
          </div>
        </div>
      </div>
    </ModalBase>
  );
};

export default ModalBulkEditFechasPartidos;
