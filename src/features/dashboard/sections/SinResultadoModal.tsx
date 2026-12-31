import ModalBase from '../../../shared/components/ModalBase/ModalBase';
import { formatFechaPartido } from '../../../shared/utils/fechaPartido';
import type { Partido } from '../../../types';
import { rivales } from '../../partidos/utils/faltaResultado';

/** Varios partidos sin resultado: se elige cuál cargar. */
export default function SinResultadoModal({ partidos, onElegir, onCerrar }: { partidos: Partido[]; onElegir: (p: Partido) => void; onCerrar: () => void }) {
  return (
    <ModalBase isOpen onClose={onCerrar} title="Partidos sin resultado" size="sm" bodyClassName="p-4 sm:p-5">
      <ul className="divide-y divide-slate-100">
        {partidos.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => onElegir(p)} className="flex min-h-14 w-full items-center gap-3 py-2 text-left hover:bg-slate-50">
              <span className="min-w-0 flex-1">
                <span className="block break-words text-sm font-semibold text-slate-900">{rivales(p)}</span>
                <span className="block break-words text-xs text-slate-600">{[p.competencia?.nombre, formatFechaPartido(p.hora ? `${p.fecha}T${p.hora}` : p.fecha)].filter(Boolean).join(' · ')}</span>
              </span>
              <span className="shrink-0 text-sm font-semibold text-brand-700">Cargar</span>
            </button>
          </li>
        ))}
      </ul>
    </ModalBase>
  );
}
