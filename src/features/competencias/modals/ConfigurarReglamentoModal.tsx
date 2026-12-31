import { useState, useEffect } from 'react';
import { Overlay } from 'overtime-kit';
import ReglaArbitraje, { errorDeRegla, type ReglaDeArbitraje } from '../../arbitros/ReglaArbitraje';
import { BackendFase } from '../services';

interface ReglamentoConfig {
  /** Minutos de cada tiempo en esta fase. null = la de la competencia. */
  duracionTiempoMinutos: number | null;
  arbitraje: ReglaDeArbitraje;
  puntuacion: {
    victoria: number;
    empate: number;
    derrota: number;
    setGanado: number;
    arbitroPresentado: number;
    penalizacionNoArbitro: number;
  };
  criteriosDesempate: string[];
  progresion: {
    clasificanDirecto: number;
    destinoGanadores: string | null;
    destinoPerdedores: string | null;
    estrategiaSembrado: 'posicion_directa' | 'manual' | 'aleatorio';
  };
  playoff: {
    formato: 'simple' | 'doble_eliminacion';
    tercerPuesto: boolean;
    idaYVuelta: boolean;
    rondasConConsolacion?: string[];
  };
}

interface ConfigurarReglamentoModalProps {
  isOpen: boolean;
  onClose: () => void;
  fase: BackendFase | null;
  todasLasFases: BackendFase[];
  onSave: (faseId: string, configuracion: ReglamentoConfig) => Promise<void>;
}

export default function ConfigurarReglamentoModal({ isOpen, onClose, fase, todasLasFases, onSave }: ConfigurarReglamentoModalProps) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [config, setConfig] = useState<ReglamentoConfig>({
    duracionTiempoMinutos: null,
    arbitraje: { equipos: [], sortearConFixture: false },
    puntuacion: {
      victoria: 3,
      empate: 1,
      derrota: 0,
      setGanado: 0,
      arbitroPresentado: 0,
      penalizacionNoArbitro: 0,
    },
    criteriosDesempate: ['PUNTOS', 'DIF_SETS', 'CARA_A_CARA'],
    progresion: {
      clasificanDirecto: 0,
      destinoGanadores: '',
      destinoPerdedores: '',
      estrategiaSembrado: 'posicion_directa'
    },
    playoff: {
      formato: 'simple',
      tercerPuesto: false,
      idaYVuelta: false,
      rondasConConsolacion: []
    }
  });

  useEffect(() => {
    if (fase?.configuracion) {
      const conf = fase.configuracion;
      setConfig({
        duracionTiempoMinutos: (conf as { duracionTiempoMinutos?: number | null }).duracionTiempoMinutos ?? null,
        arbitraje: {
          equipos: (conf.arbitraje?.equipos ?? []).map((e) => ({ puestos: e.puestos.map(({ rol, cantidad }) => ({ rol, cantidad })) })),
          sortearConFixture: conf.arbitraje?.sortearConFixture ?? false,
        },
        puntuacion: {
           victoria: conf.puntuacion?.victoria ?? 3,
           empate: conf.puntuacion?.empate ?? 1,
           derrota: conf.puntuacion?.derrota ?? 0,
           setGanado: conf.puntuacion?.setGanado ?? 0,
           arbitroPresentado: conf.puntuacion?.arbitroPresentado ?? 0,
           penalizacionNoArbitro: conf.puntuacion?.penalizacionNoArbitro ?? 0,
        },
        criteriosDesempate: conf.criteriosDesempate || ['PUNTOS', 'DIF_SETS', 'CARA_A_CARA'],
        progresion: {
           clasificanDirecto: conf.progresion?.clasificanDirecto ?? 0,
           destinoGanadores: conf.progresion?.destinoGanadores ?? '',
           destinoPerdedores: conf.progresion?.destinoPerdedores ?? '',
           estrategiaSembrado: conf.progresion?.estrategiaSembrado ?? 'posicion_directa',
        },
        playoff: {
           formato: conf.playoff?.formato ?? 'simple',
           tercerPuesto: conf.playoff?.tercerPuesto ?? false,
           idaYVuelta: conf.playoff?.idaYVuelta ?? false,
           rondasConConsolacion: conf.playoff?.rondasConConsolacion ?? []
        }
      });
    }
  }, [fase]);

  if (!isOpen || !fase) return null;

  const handleSave = async () => {
    const errorArbitraje = errorDeRegla(config.arbitraje);
    if (errorArbitraje) {
      setError(errorArbitraje);
      return;
    }
    try {
      setSaving(true);
      setError(null);
      // Sanitizar ObjectIds vacíos para que Mongoose no falle al validar strings vacíos como ObjectIds
      const sanitizedConfig = {
        ...config,
        progresion: {
          ...config.progresion,
          destinoGanadores: config.progresion.destinoGanadores || null,
          destinoPerdedores: config.progresion.destinoPerdedores || null,
        }
      };
      await onSave(fase._id, sanitizedConfig);
      onClose();
    } catch (err: any) {
      console.error('Error saving reglamento:', err);
      setError(err.message || 'Error al guardar el reglamento');
    } finally {
      setSaving(false);
    }
  };

  const isTableType = fase.tipo === 'liga' || fase.tipo === 'grupo';
  const isPlayoffType = fase.tipo === 'playoff';

  const moveCriterio = (index: number, direction: 'up' | 'down') => {
    const list = [...config.criteriosDesempate];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= list.length) return;
    const [moved] = list.splice(index, 1);
    list.splice(targetIndex, 0, moved);
    setConfig({...config, criteriosDesempate: list});
  };

  const toggleCriterio = (criterio: string) => {
    const current = config.criteriosDesempate || [];
    const next = current.includes(criterio) 
      ? current.filter((c: string) => c !== criterio)
      : [...current, criterio];
    setConfig({...config, criteriosDesempate: next});
  };

  return (
    <Overlay
      isOpen={isOpen}
      onClose={onClose}
      size="lg"
      title={<span className="text-2xl font-black text-slate-900 normal-case">REGLAMENTO DE FASE</span>}
      subtitle={
        <span className="flex items-center gap-2">
          <span className={`text-2xs font-black uppercase px-2 py-0.5 rounded border ${
            isTableType ? 'bg-blue-50 border-blue-200 text-blue-600' : 'bg-purple-50 border-purple-200 text-purple-600'
          }`}>
            {fase.tipo}
          </span>
          <span className="text-sm font-bold text-muted italic">{fase.nombre}</span>
        </span>
      }
      footer={
        <div className="flex justify-end gap-4">
          <button
            disabled={saving}
            onClick={onClose}
            className="px-6 py-2.5 text-sm font-black text-muted uppercase tracking-widest hover:text-slate-600 transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            disabled={saving}
            onClick={handleSave}
            className="rounded-xl bg-brand-600 px-8 py-2.5 text-sm font-black text-white shadow-[4px_4px_0px_0px_rgba(30,58,138,1)] uppercase tracking-widest hover:-translate-y-1 hover:shadow-[6px_6px_0px_0px_rgba(30,58,138,1)] active:translate-y-0 active:shadow-none transition-all disabled:opacity-50 disabled:translate-y-0 disabled:shadow-none"
          >
            {saving ? 'Guardando...' : 'Guardar Reglamento'}
          </button>
        </div>
      }
    >
      {error && (
        <div className="mb-6 p-4 bg-rose-50 border-2 border-rose-100 rounded-xl flex items-start gap-3 animate-in fade-in slide-in-from-top-2">
          <span className="text-xl">⚠️</span>
          <div>
            <p className="text-xs font-black text-rose-600 uppercase tracking-widest">Error de validación</p>
            <p className="text-[11px] font-bold text-rose-500 leading-tight">{error}</p>
          </div>
        </div>
      )}

      <div className="mb-6 space-y-2">
        <h3 className="text-xs font-black uppercase tracking-widest text-brand-600 border-b border-brand-100 pb-1">Reloj de juego</h3>
        <label htmlFor="configurarreglamentomodal-duracion-tiempo" className="text-2xs font-black uppercase text-slate-500">
          Duración de cada tiempo (minutos)
        </label>
        <input
          id="configurarreglamentomodal-duracion-tiempo"
          type="number"
          min={1}
          max={120}
          placeholder="La de la competencia"
          value={config.duracionTiempoMinutos ?? ''}
          onChange={(e) => setConfig({ ...config, duracionTiempoMinutos: Number(e.target.value) > 0 ? Number(e.target.value) : null })}
          className="block w-40 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
        />
        <p className="text-2xs text-muted">Vacío = la duración de la competencia (o 20 si tampoco tiene).</p>
      </div>

      <ReglaArbitraje valor={config.arbitraje} onChange={(arbitraje) => setConfig({ ...config, arbitraje })} />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {isTableType && (
            <>
              {/* SECCIÓN PUNTUACIÓN */}
              <div className="space-y-4">
                <h3 className="text-xs font-black uppercase tracking-widest text-brand-600 border-b border-brand-100 pb-1">Reglas de Puntuación</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="configurarreglamentomodal-victoria" className="text-2xs font-black uppercase text-slate-500">Victoria</label>
                    <input id="configurarreglamentomodal-victoria" 
                      type="number" 
                      value={config.puntuacion?.victoria} 
                      onChange={(e) => setConfig({...config, puntuacion: {...config.puntuacion, victoria: Number(e.target.value)}})}
                      className="w-full rounded-lg border-2 border-slate-100 p-2 font-black text-slate-700 focus:border-brand-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="configurarreglamentomodal-empate" className="text-2xs font-black uppercase text-slate-500">Empate</label>
                    <input id="configurarreglamentomodal-empate" 
                      type="number" 
                      value={config.puntuacion?.empate} 
                      onChange={(e) => setConfig({...config, puntuacion: {...config.puntuacion, empate: Number(e.target.value)}})}
                      className="w-full rounded-lg border-2 border-slate-100 p-2 font-black text-slate-700 focus:border-brand-500 focus:outline-none"
                    />
                  </div>
                  <div className="col-span-2 grid grid-cols-2 gap-4 bg-slate-50 p-3 rounded-xl border border-dashed border-slate-200">
                    <div>
                      <label htmlFor="configurarreglamentomodal-set-ganado" className="text-2xs font-black uppercase text-brand-500">Set Ganado (+)</label>
                      <input id="configurarreglamentomodal-set-ganado" 
                        type="number" 
                        value={config.puntuacion?.setGanado} 
                        onChange={(e) => setConfig({...config, puntuacion: {...config.puntuacion, setGanado: Number(e.target.value)}})}
                        className="w-full rounded-lg border-2 border-white p-1.5 font-bold text-slate-600 focus:border-brand-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="configurarreglamentomodal-arbitro" className="text-2xs font-black uppercase text-brand-500">Árbitro (+) </label>
                      <input id="configurarreglamentomodal-arbitro" 
                        type="number" 
                        value={config.puntuacion?.arbitroPresentado} 
                        onChange={(e) => setConfig({...config, puntuacion: {...config.puntuacion, arbitroPresentado: Number(e.target.value)}})}
                        className="w-full rounded-lg border-2 border-white p-1.5 font-bold text-slate-600 focus:border-brand-500 focus:outline-none"
                      />
                    </div>
                  </div>
                  <div className="col-span-2">
                    <label htmlFor="configurarreglamentomodal-penalizacion-no-arbitro" className="text-2xs font-black uppercase text-rose-500">Penalización No Árbitro (-)</label>
                    <input id="configurarreglamentomodal-penalizacion-no-arbitro" 
                      type="number" 
                      value={config.puntuacion?.penalizacionNoArbitro} 
                      onChange={(e) => setConfig({...config, puntuacion: {...config.puntuacion, penalizacionNoArbitro: Number(e.target.value)}})}
                      className="w-full rounded-lg border-2 border-rose-50 p-2 font-bold text-rose-700 focus:border-rose-500 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* SECCIÓN DESEMPATE CON ORDEN */}
              <div className="space-y-4">
                <h3 className="text-xs font-black uppercase tracking-widest text-brand-600 border-b border-brand-100 pb-1">Prioridad de Desempate</h3>
                <p className="text-2xs text-muted italic">El primer criterio es el más importante. Arrastra para ordenar.</p>
                <div className="space-y-2">
                  {config.criteriosDesempate.map((c: string, idx: number) => (
                    <div key={c} className="flex items-center justify-between p-2 rounded-xl bg-white border-2 border-slate-100 shadow-sm">
                      <div className="flex items-center gap-3">
                        <span className="text-2xs font-black text-muted">#{idx + 1}</span>
                        <span className="text-[11px] font-black text-slate-700">{c.replace(/_/g, ' ')}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => moveCriterio(idx, 'up')} className="p-1 hover:bg-slate-50 rounded text-xs opacity-50 hover:opacity-100">▲</button>
                        <button onClick={() => moveCriterio(idx, 'down')} className="p-1 hover:bg-slate-50 rounded text-xs opacity-50 hover:opacity-100">▼</button>
                        <button onClick={() => toggleCriterio(c)} className="p-1 text-rose-400 hover:text-rose-600 text-xs ml-2">✕</button>
                      </div>
                    </div>
                  ))}
                  
                  {/* Selector para añadir nuevos criterios */}
                  <select 
                    onChange={(e) => {
                      if (e.target.value) {
                        toggleCriterio(e.target.value);
                        e.target.value = '';
                      }
                    }}
                    className="w-full mt-4 rounded-lg bg-slate-50 border-2 border-dashed border-slate-200 p-2 text-2xs font-black uppercase text-muted focus:border-brand-500 focus:outline-none"
                  >
                    <option value="">+ Añadir Criterio</option>
                    {['PUNTOS', 'DIF_SETS', 'SETS_FAVOR', 'PUNTOS_FAVOR', 'DIF_PUNTOS', 'CARA_A_CARA', 'MENOS_TARJETAS']
                      .filter(c => !config.criteriosDesempate.includes(c))
                      .map(o => <option key={o} value={o}>{o.replace(/_/g, ' ')}</option>)
                    }
                  </select>
                </div>
              </div>

              {/* SECCIÓN PROGRESIÓN (Copa Moran Style) */}
              <div className="md:col-span-2 space-y-4 bg-slate-50 p-6 rounded-2xl border-2 border-slate-100">
                <h3 className="text-xs font-black uppercase tracking-widest text-slate-900 border-b border-slate-200 pb-2">Destino de Equipos (Progresión / Copa de Plata)</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {isTableType && (
                    <div>
                      <label htmlFor="configurarreglamentomodal-cuantos-clasifican" className="text-2xs font-black uppercase text-slate-500">¿Cuántos clasifican?</label>
                      <input id="configurarreglamentomodal-cuantos-clasifican" 
                          type="number" 
                          value={config.progresion?.clasificanDirecto} 
                          onChange={(e) => setConfig({...config, progresion: {...config.progresion, clasificanDirecto: Number(e.target.value)}})}
                          className="w-full rounded-lg border-2 border-white p-2 font-black text-slate-700 shadow-sm focus:border-brand-500 focus:outline-none"
                        />
                    </div>
                  )}
                  <div className={isPlayoffType ? "md:col-span-1" : ""}>
                    <label htmlFor="configurarreglamentomodal-destino-ganadores" className="text-2xs font-black uppercase text-green-600">Destino Ganadores</label>
                    <p className="text-2xs text-muted mb-1 italic">Para campeones o clasificados</p>
                    <select id="configurarreglamentomodal-destino-ganadores" 
                      value={config.progresion?.destinoGanadores || ''}
                      onChange={(e) => setConfig({...config, progresion: {...config.progresion, destinoGanadores: e.target.value}})}
                      className="w-full rounded-lg border-2 border-white p-2 text-xs font-bold text-slate-700 shadow-sm focus:border-green-500 focus:outline-none"
                    >
                      <option value="">Ninguno</option>
                      {todasLasFases.filter(f2 => f2._id !== fase._id).map(f2 => (
                        <option key={f2._id} value={f2._id}>{f2.nombre} ({f2.tipo})</option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-1">
                    <label htmlFor="configurarreglamentomodal-estrategia-de-sembrado-seed" className="text-2xs font-black uppercase text-brand-600">Estrategia de Sembrado (Seed)</label>
                    <p className="text-2xs text-muted mb-1 italic">¿Cómo se asigna el número de seed al clasificar?</p>
                    <select id="configurarreglamentomodal-estrategia-de-sembrado-seed" 
                      value={config.progresion?.estrategiaSembrado}
                      onChange={(e) => setConfig({...config, progresion: {...config.progresion, estrategiaSembrado: e.target.value as any}})}
                      className="w-full rounded-lg border-2 border-white p-2 text-xs font-bold text-slate-700 shadow-sm focus:border-brand-500 focus:outline-none"
                    >
                      <option value="posicion_directa">Posición final (1º=Seed 1, 2º=Seed 2...)</option>
                      <option value="manual">Manual (Sin seed automático)</option>
                      <option value="aleatorio">Aleatorio (Sorteo)</option>
                    </select>
                  </div>
                  <div className={isPlayoffType ? "md:col-span-2" : ""}>
                    <label htmlFor="configurarreglamentomodal-destino-perdedores-copa-de-pla" className="text-2xs font-black uppercase text-rose-600">Destino Perdedores (Copa de Plata / Repechaje)</label>
                    <p className="text-2xs text-muted mb-1 italic">¿A dónde van los que quedan eliminados de esta fase?</p>
                    <select id="configurarreglamentomodal-destino-perdedores-copa-de-pla" 
                      value={config.progresion?.destinoPerdedores || ''}
                      onChange={(e) => setConfig({...config, progresion: {...config.progresion, destinoPerdedores: e.target.value}})}
                      className="w-full rounded-lg border-2 border-white p-2 text-xs font-bold text-slate-700 shadow-sm focus:border-rose-500 focus:outline-none"
                    >
                      <option value="">Ninguno</option>
                      {todasLasFases.filter(f2 => f2._id !== fase._id).map(f2 => (
                        <option key={f2._id} value={f2._id}>{f2.nombre} ({f2.tipo})</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            </>
          )}

          {isPlayoffType && (
            <div className="md:col-span-2 space-y-6">
              {/* Para Playoffs, mostramos la progresión arriba también para el caso de perdedores a otra fase */}
              {!isTableType && (
                 <div className="bg-slate-50 p-6 rounded-2xl border-2 border-slate-100">
                    <h3 className="text-xs font-black uppercase tracking-widest text-slate-900 border-b border-slate-200 pb-2 mb-4">Flujo de Perdedores</h3>
                    <div>
                      <label htmlFor="configurarreglamentomodal-enviar-eliminados-a-otra-fase" className="text-2xs font-black uppercase text-rose-600">Enviar eliminados a otra fase:</label>
                      <p className="text-2xs text-muted mb-2 italic">Ej: Perdedores de esta llave pasan a la "Llave de Plata"</p>
                      <select id="configurarreglamentomodal-enviar-eliminados-a-otra-fase" 
                        value={config.progresion?.destinoPerdedores || ''}
                        onChange={(e) => setConfig({...config, progresion: {...config.progresion, destinoPerdedores: e.target.value}})}
                        className="w-full rounded-lg border-2 border-white p-2 text-xs font-bold text-slate-700 shadow-sm focus:border-rose-500 focus:outline-none"
                      >
                        <option value="">Ninguno (Eliminación directa)</option>
                        {todasLasFases.filter(f2 => f2._id !== fase._id).map(f2 => (
                          <option key={f2._id} value={f2._id}>{f2.nombre} ({f2.tipo})</option>
                        ))}
                      </select>
                    </div>

                    {config.progresion?.destinoPerdedores && (
                      <div className="mt-4 animate-in slide-in-from-top-2">
                        <p className="text-2xs font-black uppercase text-slate-500 mb-2 block">¿En qué rondas hay revancha (Plata)?</p>
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { label: 'Treintaidosavos', value: 'treintaidosavos' },
                            { label: 'Dieciseisavos', value: 'dieciseisavos' },
                            { label: 'Octavos', value: 'octavos' },
                            { label: 'Cuartos', value: 'cuartos' },
                            { label: 'Semifinal', value: 'semifinal' },
                            { label: 'Final', value: 'final' }
                          ].map(ronda => (
                            <label key={ronda.value} className="flex items-center gap-2 p-2 bg-white rounded-lg border border-slate-200 cursor-pointer hover:bg-rose-50 transition-colors">
                              <input 
                                type="checkbox"
                                checked={config.playoff?.rondasConConsolacion?.includes(ronda.value)}
                                onChange={(e) => {
                                  const prevRondas = config.playoff?.rondasConConsolacion || [];
                                  const nuevas = e.target.checked 
                                    ? [...prevRondas, ronda.value]
                                    : prevRondas.filter((r: string) => r !== ronda.value);
                                  setConfig({
                                    ...config, 
                                    playoff: {
                                      ...config.playoff, 
                                      rondasConConsolacion: nuevas
                                    }
                                  });
                                }}
                                className="accent-rose-500"
                              />
                              <span className="text-2xs font-bold text-slate-600">{ronda.label}</span>
                            </label>
                          ))}
                        </div>
                        <p className="text-2xs text-muted mt-2 italic">Solo los perdedores de estas rondas viajarán a la fase de destino.</p>
                      </div>
                    )}
                 </div>
              )}
              <div className="bg-purple-50 p-6 rounded-2xl border-2 border-purple-100">
                 <h3 className="text-xs font-black uppercase tracking-widest text-purple-900 mb-4 flex items-center gap-2">
                   Mecánicas de Eliminación
                   <span className="bg-purple-200 text-purple-700 text-2xs px-1.5 py-0.5 rounded-full">INFO</span>
                 </h3>
                 
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                   <div className="space-y-4">
                     <div>
                       <label htmlFor="configurarreglamentomodal-formato-del-cuadro" className="text-2xs font-black uppercase text-purple-500 mb-2 block">Formato del cuadro</label>
                       <select id="configurarreglamentomodal-formato-del-cuadro" 
                          value={config.playoff.formato} 
                          onChange={(e) => setConfig({...config, playoff: {...config.playoff, formato: e.target.value as 'simple' | 'doble_eliminacion'}})}
                          className="w-full rounded-lg border-2 border-white p-3 font-black text-slate-700 shadow-sm focus:border-brand-500 focus:outline-none"
                        >
                         <option value="simple">Eliminación Simple</option>
                         <option value="doble_eliminacion">Doble Eliminación</option>
                       </select>
                     </div>
                     <div className="p-3 bg-white/50 rounded-xl border border-purple-200">
                        <p className="text-2xs font-bold text-purple-800 leading-relaxed">
                          {config.playoff?.formato === 'simple' 
                            ? "🚩 Eliminación directa. Se puede configurar que los perdedores de ciertas rondas (ej: Octavos) pasen a otra fase de consolación."
                            : "🔄 Llave de ganadores y perdedores dentro de la misma fase (Double Bracket). Se necesitan dos derrotas para quedar fuera."}
                        </p>
                     </div>
                   </div>

                   <div className="flex flex-col gap-4 py-2">
                     <div className="group relative">
                        <label htmlFor="configurarreglamentomodal-campo-430" className="flex items-center gap-3 cursor-pointer p-4 rounded-2xl bg-white border-2 border-transparent hover:border-purple-300 transition-all">
                          <input id="configurarreglamentomodal-campo-430" 
                            type="checkbox" 
                            checked={config.playoff?.tercerPuesto}
                            onChange={(e) => setConfig({...config, playoff: {...config.playoff, tercerPuesto: e.target.checked}})}
                            className="accent-purple-600 w-6 h-6"
                          />
                          <div>
                            <span className="text-xs font-black text-slate-700 block">¿Partido por 3er Puesto?</span>
                            <span className="text-2xs font-bold text-muted">Duelo entre perdedores de semis</span>
                          </div>
                        </label>
                     </div>

                     <div className="group relative">
                        <label htmlFor="configurarreglamentomodal-campo-445" className="flex items-center gap-3 cursor-pointer p-4 rounded-2xl bg-white border-2 border-transparent hover:border-purple-300 transition-all">
                          <input id="configurarreglamentomodal-campo-445" 
                            type="checkbox" 
                            checked={config.playoff?.idaYVuelta}
                            onChange={(e) => setConfig({...config, playoff: {...config.playoff, idaYVuelta: e.target.checked}})}
                            className="accent-purple-600 w-6 h-6"
                          />
                          <div>
                            <span className="text-xs font-black text-slate-700 block">¿Ida y Vuelta?</span>
                            <span className="text-2xs font-bold text-muted">Dos partidos por cada cruce</span>
                          </div>
                        </label>
                     </div>
                   </div>
                 </div>
              </div>
            </div>
          )}
        </div>
    </Overlay>
  );
}
