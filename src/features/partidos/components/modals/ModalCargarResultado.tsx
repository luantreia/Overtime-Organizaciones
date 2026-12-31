import { useState } from 'react';
import ModalBase from '../../../../shared/components/ModalBase/ModalBase';
import type { Partido } from '../../../../types';
import { formatFechaPartido } from '../../../../shared/utils/fechaPartido';
import { actualizarPartido } from '../../services/partidoService';

type Props = {
  partido: Partido;
  onClose: () => void;
  onGuardado: () => void;
  /** Para cargar set por set o jugador por jugador. */
  onEstadisticas: () => void;
};

const hoy = () => new Date().toLocaleDateString('en-CA');

/** Lo que hace falta casi siempre: cuánto salió. Lo deja terminado. */
export default function ModalCargarResultado({ partido, onClose, onGuardado, onEstadisticas }: Props) {
  const inicial = (n?: number) => (n || partido.resultado ? String(n ?? 0) : '');
  const [local, setLocal] = useState(inicial(partido.marcadorLocal));
  const [visitante, setVisitante] = useState(inicial(partido.marcadorVisitante));
  const [dia, setDia] = useState(hoy());
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const nombreLocal = partido.equipoLocal?.nombre ?? partido.localNombre ?? 'Local';
  const nombreVisitante = partido.equipoVisitante?.nombre ?? partido.visitanteNombre ?? 'Visitante';
  const valido = [local, visitante].every((n) => /^\d{1,3}$/.test(n)) && (!partido.fechaAConfirmar || !!dia);

  const guardar = async () => {
    setGuardando(true);
    setError('');
    try {
      const cambio = Number(local) !== (partido.marcadorLocal ?? 0) || Number(visitante) !== (partido.marcadorVisitante ?? 0);
      await actualizarPartido(partido.id, {
        estado: 'finalizado',
        ...(cambio ? { marcadorLocal: Number(local), marcadorVisitante: Number(visitante), marcadorModificadoManualmente: true } : {}),
        ...(partido.fechaAConfirmar ? { fecha: dia, fechaConfirmada: true } : {}),
      });
      onGuardado();
    } catch (e) {
      setError((e as Error)?.message || 'No se pudo guardar. Probá de nuevo.');
      setGuardando(false);
    }
  };

  const campo = (nombre: string, valor: string, cambiar: (v: string) => void) => (
    <label className="block min-w-0 text-center text-sm font-semibold text-slate-900">
      <span className="line-clamp-2 break-words">{nombre}</span>
      <input
        type="number" inputMode="numeric" min="0" max="999" placeholder="0" value={valor}
        onChange={(e) => cambiar(e.target.value)}
        className="mt-1 h-20 w-full rounded-xl border-2 border-slate-300 bg-white text-center text-4xl font-bold tabular-nums text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
      />
    </label>
  );

  return (
    <ModalBase
      isOpen
      onClose={onClose}
      title="Cargar resultado"
      size="sm"
      bodyClassName="p-4 sm:p-5"
      contentClassName="pt-2"
      footer={
        <div className="flex justify-end gap-2 pb-1">
          <button type="button" onClick={onClose} className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancelar</button>
          <button type="submit" form="cargar-resultado" disabled={!valido || guardando} className="inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">{guardando ? 'Guardando…' : 'Guardar resultado'}</button>
        </div>
      }
    >
      <form id="cargar-resultado" className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (valido && !guardando) void guardar(); }}>
        <p className="text-sm text-slate-600">
          {[partido.competencia?.nombre, partido.fechaAConfirmar ? '' : formatFechaPartido(partido.hora ? `${partido.fecha}T${partido.hora}` : partido.fecha)].filter(Boolean).join(' · ')}
        </p>
        {error ? <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p> : null}
        <div className="grid grid-cols-2 items-end gap-4">
          {campo(nombreLocal, local, setLocal)}
          {campo(nombreVisitante, visitante, setVisitante)}
        </div>
        {partido.fechaAConfirmar ? (
          <label className="block text-sm font-medium text-slate-700">
            Qué día se jugó
            <input type="date" required value={dia} onChange={(e) => setDia(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900" />
          </label>
        ) : null}
        <p className="text-sm text-slate-600">El partido queda terminado y no se puede reabrir. Revisá los números antes de guardar.</p>
        <button type="button" onClick={onEstadisticas} className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 underline">Cargar por sets o por jugador</button>
      </form>
    </ModalBase>
  );
}
