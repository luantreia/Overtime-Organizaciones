import { useMemo, useState, useEffect } from 'react';
import { BTN_PRI, BTN_SEC, CAMPO, ETIQUETA, SELECTOR } from '../../../jornadas/estilos';
import { formatFechaPartido } from '../../../../shared/utils/fechaPartido';
import { porMomento } from '../../utils/cuandoSeJuega';
import { rivales } from '../../utils/faltaResultado';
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
  const [cambiando, setCambiando] = useState(false);
  const [numeroFecha, setNumeroFecha] = useState('');
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const { organizacionSeleccionada } = useOrganizacion();
  const [lugar, setLugar] = useState<Lugar>(LUGAR_VACIO);
  const [estado, setEstado] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const availablePartidos = useMemo(() => [...partidos].sort((a, b) => Number(!!b.fechaAConfirmar) - Number(!!a.fechaAConfirmar) || porMomento(a, b)), [partidos]);

  // Reset modal state cada vez que se abre para evitar estados persistentes
  useEffect(() => {
    if (isOpen) {
      setSelectedIds([]);
      setCambiando(false);
      setNumeroFecha('');
      setFecha('');
      setHora('');
      setLugar(LUGAR_VACIO);
      setEstado('');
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
    if (!(fecha || hora || estado || Number(numeroFecha) > 0 || lugar.sede || lugar.ubicacion.trim())) {
      setError('Completá al menos un dato.');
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

  const cuantos = selectedIds.length === 1 ? '1 partido' : `${selectedIds.length} partidos`;
  const todos = availablePartidos.length > 0 && selectedIds.length === availablePartidos.length;
  return (
    <ModalBase
      isOpen={isOpen}
      onClose={onClose}
      title={cambiando ? `Cambiar ${cuantos}` : 'Elegí los partidos'}
      size="md"
      bodyClassName="p-4 sm:p-5"
      footer={
        <div className="space-y-2">
          {error ? <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
          <div className="flex gap-2">
            {cambiando ? (
              <>
                <button type="button" className={`${BTN_SEC} flex-1`} disabled={saving} onClick={() => setCambiando(false)}>Volver</button>
                <button type="button" className={`${BTN_PRI} flex-1`} disabled={saving} onClick={() => void handleSubmit()}>{saving ? 'Guardando…' : 'Guardar'}</button>
              </>
            ) : (
              <>
                <button type="button" className={`${BTN_SEC} flex-1`} onClick={todos ? clearSelection : selectAll}>{todos ? 'Ninguno' : 'Todos'}</button>
                <button type="button" className={`${BTN_PRI} flex-1`} disabled={!selectedIds.length} onClick={() => setCambiando(true)}>Seguir{selectedIds.length ? ` (${selectedIds.length})` : ''}</button>
              </>
            )}
          </div>
        </div>
      }
    >
      {cambiando ? (
        <div className="space-y-4">
          <p className="text-sm text-slate-600">Lo que dejes vacío no cambia.</p>
          <div className="grid grid-cols-2 gap-3">
            <label className={ETIQUETA}>Día<input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className={`${CAMPO} mt-1 w-full`} /></label>
            <label className={ETIQUETA}>Hora<input type="time" value={hora} onChange={(e) => setHora(e.target.value)} className={`${CAMPO} mt-1 w-full`} /></label>
          </div>
          <SelectorSede value={lugar} onChange={setLugar} organizacionId={organizacionSeleccionada?.id} textoVacio="No cambiar" />
          <div className="grid grid-cols-2 gap-3">
            {anfitriona ? null : <label className={ETIQUETA}>Número de fecha<input type="number" min="1" value={numeroFecha} onChange={(e) => setNumeroFecha(e.target.value)} className={`${CAMPO} mt-1 w-full`} /></label>}
            <label className={ETIQUETA}>
              Estado
              <select value={estado} onChange={(e) => setEstado(e.target.value)} className={`${SELECTOR} mt-1 w-full`}>
                <option value="">No cambiar</option>
                {ESTADOS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-slate-200">
          {availablePartidos.map((p) => (
            <li key={p.id}>
              <label className="flex min-h-14 cursor-pointer items-center gap-3 py-2">
                <input type="checkbox" checked={selectedIds.includes(p.id)} onChange={() => togglePartido(p.id)} className="h-5 w-5 shrink-0 rounded border-slate-300 text-brand-600" />
                <span className="min-w-0">
                  <span className="block break-words text-sm font-semibold text-slate-900">{rivales(p)}</span>
                  <span className="block break-words text-xs text-slate-600">{[p.fechaLiga, p.fechaAConfirmar ? 'Sin fecha' : formatFechaPartido(p.hora ? `${p.fecha}T${p.hora}` : p.fecha), p.escenario].filter(Boolean).join(' · ')}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </ModalBase>
  );
};

export default ModalBulkEditFechasPartidos;
