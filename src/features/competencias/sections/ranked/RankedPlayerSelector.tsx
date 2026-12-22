import React, { useState, Fragment } from 'react';
import { Menu, Transition } from '@headlessui/react';
import { 
  EllipsisVerticalIcon, 
  TrashIcon, 
  UserPlusIcon,
} from '@heroicons/react/20/solid';
import { Button } from '../../../../shared/components/ui';
import { QuickAddPlayerModal } from './QuickAddPlayerModal';

interface Player {
  _id: string;
  nombre: string;
  tag?: string;
}

interface OtraCompetencia {
  _id: string;
  nombre?: string;
  modalidad?: string;
  categoria?: string;
}

interface RankedPlayerSelectorProps {
  players: Player[];
  compPlayers: any[];
  filter: string;
  setFilter: (f: string) => void;
  selected: string[];
  toggleSelect: (id: string) => void;
  presentes: string[];
  lastMatchPlayedIndex?: Record<string, number>;
  matchTimelineLength?: number;
  togglePresente: (id: string, isPresent: boolean) => void;
  playedCounts: Record<string, number>;
  showAll: boolean;
  setShowAll: (val: boolean) => void;
  onAgregarJugador: (id: string) => void;
  onEliminarJugador: (id: string) => void;
  onQuickAddPlayer: (datos: { 
    nombre: string; 
    alias?: string; 
    genero?: string;
  }) => Promise<void>;
  onChooseForNext: () => void;
  onMarkAllPresent: () => void;
  onClearPresentes: () => void;
  otrasCompetencias?: OtraCompetencia[];
  onCopyPresentesDesde?: (competenciaId: string) => void;
  onClearSelected: () => void;
  onResetPJHoy: () => void;
  priorizarNoJugados: boolean;
  setPriorizarNoJugados: (val: boolean) => void;
  busy: boolean;
  onAutoAssign: () => void;
  onAddToRojo: () => void;
  onAddToAzul: () => void;
  matchActive: boolean;
}

export const RankedPlayerSelector: React.FC<RankedPlayerSelectorProps> = ({
  players,
  compPlayers,
  filter,
  setFilter,
  selected,
  toggleSelect,
  presentes,
  togglePresente,
  playedCounts,
  showAll,
  setShowAll,
  onAgregarJugador,
  onEliminarJugador,
  onQuickAddPlayer,
  onChooseForNext,
  onMarkAllPresent,
  onClearPresentes,
  otrasCompetencias = [],
  onCopyPresentesDesde,
  onClearSelected,
  onResetPJHoy,
  priorizarNoJugados,
  setPriorizarNoJugados,
  busy,
  onAutoAssign,
  onAddToRojo,
  onAddToAzul,
  matchActive,
  lastMatchPlayedIndex = {},
  matchTimelineLength = 0
}) => {
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const filtered = players.filter(p => !filter || p.nombre.toLowerCase().includes(filter.toLowerCase()));

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && filter.trim() && filtered.length > 0) {
      const topPlayer = filtered[0];
      if (!presentes.includes(topPlayer._id)) {
        togglePresente(topPlayer._id, true);
        setFilter('');
      }
    }
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-3 sm:p-4">
      <div className="mb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="text-sm font-semibold flex items-center gap-1.5">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-brand-600 text-2xs font-black text-white">1</span>
            Jugadores
          </h2>
          <div className="flex rounded border text-2xs overflow-hidden">
            <button 
              type="button" 
              className={`px-2 py-1 ${!showAll ? 'bg-slate-200 font-bold' : 'bg-white'}`} 
              onClick={() => setShowAll(false)}
            >
              Comp.
            </button>
            <button 
              type="button" 
              className={`px-2 py-1 ${showAll ? 'bg-slate-200 font-bold' : 'bg-white'}`} 
              onClick={() => setShowAll(true)}
            >
              Todos
            </button>
          </div>
          <button 
            type="button" 
            onClick={() => setIsQuickAddOpen(true)}
            disabled={busy}
            className="rounded bg-brand-600 px-1.5 py-1 text-2xs font-bold text-white hover:bg-brand-700 transition-colors disabled:opacity-50"
          >
            + NUEVO
          </button>
        </div>
        <input 
          value={filter} 
          onChange={(e) => setFilter(e.target.value)} 
          onKeyDown={handleKeyDown}
          placeholder="Buscar... (Enter p/ check-in)" 
          className="w-full sm:w-auto rounded-md border px-2 py-1 text-xs focus:ring-1 focus:ring-brand-500 outline-none" 
        />
      </div>

      <div className="h-64 sm:h-[450px] overflow-auto rounded border divide-y bg-slate-50/30">
        {/* Grupos Dinámicos */}
        {[
          { label: 'Presentes y Listos', items: filtered.filter(p => presentes.includes(p._id)), color: 'text-emerald-600' },
          { label: 'Ausentes / Por llegar', items: filtered.filter(p => !presentes.includes(p._id)), color: 'text-muted' }
        ].map((group, gIdx) => (
          group.items.length > 0 && (
            <div key={gIdx} className="bg-white">
              <div className="sticky top-0 bg-slate-50/90 backdrop-blur-sm z-10 px-3 py-1.5 flex items-center justify-between border-b border-slate-200">
                <span className={`text-2xs uppercase font-black tracking-tight ${group.color}`}>
                  {group.label} ({group.items.length})
                </span>
              </div>
              
              <div className="divide-y divide-slate-100">
                {group.items.map((p) => {
                  const isCompPlayer = compPlayers.some(cp => cp._id === p._id);
                  const isPresent = presentes.includes(p._id);
                  const isSelected = selected.includes(p._id);
                  const pjHoy = playedCounts[p._id] || 0;
                  
                  // Calcular descanso (Recency Bias)
                  const lastIdx = lastMatchPlayedIndex[p._id] || 0;
                  const rest = lastIdx > 0 ? (matchTimelineLength - lastIdx) : -1;

                  return (
                    <div key={p._id} className={`flex flex-col gap-1 px-3 py-2 text-sm transition-colors ${isSelected ? 'bg-brand-50/50' : 'hover:bg-slate-50'}`}>
                      <div className="flex items-center justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <label className="flex items-center gap-2 cursor-pointer min-w-0 flex-1">
                            <input 
                              type="checkbox" 
                              checked={isSelected} 
                              onChange={() => toggleSelect(p._id)} 
                              className="rounded text-brand-600 focus:ring-brand-500 h-3.5 w-3.5 border-slate-300"
                            />
                            <span className={`truncate text-[11px] sm:text-xs font-bold ${isPresent ? 'text-slate-800' : 'text-muted font-medium italic'}`}>
                              {p.nombre}
                              {p.tag && <span className="ml-1 text-[10px] font-normal text-slate-500">@{p.tag}</span>}
                            </span>
                          </label>
                        </div>
                        
                        <div className="flex items-center gap-1 shrink-0">
                          {/* Botón de Presencia - Badge Dinámico */}
                          <button
                            type="button"
                            onClick={() => togglePresente(p._id, !isPresent)}
                            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-2xs font-black uppercase transition-all border min-h-[30px] ${
                              isPresent
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 shadow-sm'
                                : 'bg-slate-50 text-muted border-slate-200'
                            }`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${
                              isPresent ? 'bg-emerald-500 animate-pulse' : 'bg-slate-300'
                            }`} />
                            {isPresent ? 'Presente' : 'Ausente'}
                          </button>

                          <Menu as="div" className="relative inline-block text-left">
                            <Menu.Button className="flex items-center justify-center h-8 w-8 rounded-full text-muted hover:text-brand-600 hover:bg-slate-100 transition-colors">
                              <EllipsisVerticalIcon className="h-5 w-5" />
                            </Menu.Button>
                            <Transition
                              as={Fragment}
                              enter="transition ease-out duration-100"
                              enterFrom="transform opacity-0 scale-95"
                              enterTo="transform opacity-100 scale-100"
                              leave="transition ease-in duration-75"
                              leaveFrom="transform opacity-100 scale-100"
                              leaveTo="transform opacity-0 scale-95"
                            >
                              <Menu.Items className="absolute right-0 z-10 mt-1 w-32 origin-top-right rounded-md bg-white shadow-lg ring-1 ring-black ring-opacity-5 focus:outline-none">
                                <div className="py-1">
                                  {showAll && !isCompPlayer ? (
                                    <Menu.Item>
                                      {({ active }) => (
                                        <button
                                          onClick={() => onAgregarJugador(p._id)}
                                          className={`${
                                            active ? 'bg-slate-100 text-brand-700' : 'text-slate-700'
                                          } flex w-full items-center px-3 py-1.5 text-2xs font-medium`}
                                        >
                                          <UserPlusIcon className="mr-2 h-3.5 w-3.5 text-brand-500" />
                                          Añadir a Competencia
                                        </button>
                                      )}
                                    </Menu.Item>
                                  ) : isCompPlayer ? (
                                    <Menu.Item>
                                      {({ active }) => (
                                        <button
                                          onClick={() => onEliminarJugador(p._id)}
                                          className={`${
                                            active ? 'bg-rose-50 text-rose-700' : 'text-rose-700'
                                          } flex w-full items-center px-3 py-1.5 text-2xs font-medium`}
                                        >
                                          <TrashIcon className="mr-2 h-3.5 w-3.5 text-rose-500" />
                                          Quitar
                                        </button>
                                      )}
                                    </Menu.Item>
                                  ) : null}
                                </div>
                              </Menu.Items>
                            </Transition>
                          </Menu>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-1.5 mt-0.5 pl-5.5">
                        {/* PJ Hoy */}
                        <span className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-2xs font-black border ${
                          pjHoy === 0
                            ? 'bg-emerald-50 text-emerald-600 border-emerald-100'
                            : 'bg-slate-50 text-slate-500 border-slate-100'
                        }`}>
                          {pjHoy === 0 ? '★ Sin jugar' : `PJ: ${pjHoy}`}
                        </span>

                        {/* Descanso (D: X) */}
                        {isPresent && rest >= 0 && (
                          <span
                            className={`flex items-center gap-1 rounded px-1.5 py-0.5 text-2xs font-black border ${
                              rest === 0
                                ? 'bg-red-50 text-red-600 border-red-200 animate-pulse'
                                : rest >= 2
                                  ? 'bg-brand-50 text-brand-700 border-brand-200'
                                  : 'bg-slate-50 text-slate-600 border-slate-200'
                            }`}
                            title="Partidos desde su última participación"
                          >
                            {rest === 0 ? 'RECIENTE' : `D: ${rest}`}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )
        ))}
      </div>

      <div className="mt-3 space-y-3">
        <div className="flex flex-col gap-2">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-600 text-center sm:text-left">Seleccionados: {selected.length}</span>
            <Button
              size="sm"
              variant="outline"
              disabled={busy || !matchActive || selected.length < 2}
              onClick={onAutoAssign}
              className="text-xs py-2 h-auto"
            >
              Auto-asignación balanceada
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button
              size="sm"
              variant="outline"
              className="text-red-600 border-red-200 hover:bg-red-50 text-xs h-auto py-2.5"
              disabled={busy || selected.length === 0}
              onClick={onAddToRojo}
            >
              Añadir a Rojo
            </Button>
            <Button
              size="sm"
              variant="outline"
              className="text-brand-600 border-brand-200 hover:bg-brand-50 text-xs h-auto py-2.5"
              disabled={busy || selected.length === 0}
              onClick={onAddToAzul}
            >
              Añadir a Azul
            </Button>
          </div>
        </div>

        <QuickAddPlayerModal 
          isOpen={isQuickAddOpen} 
          onClose={() => setIsQuickAddOpen(false)} 
          onSuccess={async (datos) => {
            await onQuickAddPlayer(datos);
            setIsQuickAddOpen(false);
          }}
        />

        <div className="space-y-2 pt-2 border-t">
          <Button size="sm" variant="outline" className="text-xs h-9 w-full" onClick={onChooseForNext}>
            Elegir próximos
          </Button>

          {onCopyPresentesDesde && otrasCompetencias.length > 0 && (
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) onCopyPresentesDesde(e.target.value);
                e.target.value = '';
              }}
              className="w-full rounded border border-slate-200 bg-slate-50 px-2 py-2 text-2xs font-medium text-slate-500 outline-none focus:ring-1 focus:ring-brand-500"
              title="Trae los presentes marcados hoy en otra competencia y los suma a esta lista"
            >
              <option value="">📋 Copiar presentes de...</option>
              {otrasCompetencias.map((c) => (
                <option key={c._id} value={c._id}>
                  {[c.modalidad, c.categoria].filter(Boolean).join(' ') || c.nombre || c._id}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className="flex w-full items-center justify-between rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 transition-colors"
          >
            <span>⋯ Más opciones</span>
            <span className={`transition-transform ${moreOpen ? 'rotate-180' : ''}`}>▾</span>
          </button>

          {moreOpen && (
            <div className="flex flex-col gap-1 rounded-md border border-slate-200 bg-white p-1.5">
              <label className="flex items-center gap-2 px-2 py-2 text-xs font-medium text-slate-600 cursor-pointer rounded hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={priorizarNoJugados}
                  onChange={(e) => setPriorizarNoJugados(e.target.checked)}
                  className="rounded text-brand-600 h-4 w-4 shrink-0"
                />
                <span>Priorizar descanso</span>
              </label>
              <div className="my-0.5 border-t border-slate-100" />
              <button type="button" className="text-left px-2 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 rounded" onClick={() => { onMarkAllPresent(); setMoreOpen(false); }}>Todos presentes</button>
              <button type="button" className="text-left px-2 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 rounded" onClick={() => { onClearPresentes(); setMoreOpen(false); }}>Limpiar presentes</button>
              <button type="button" className="text-left px-2 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 rounded disabled:opacity-40" onClick={() => { onClearSelected(); setMoreOpen(false); }} disabled={selected.length === 0}>Deseleccionar ({selected.length})</button>
              <div className="my-0.5 border-t border-slate-100" />
              <button type="button" className="text-left px-2 py-2 text-xs font-bold text-red-600 hover:bg-red-50 rounded" onClick={() => { onResetPJHoy(); setMoreOpen(false); }}>⚠ Reset PJ diario</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
