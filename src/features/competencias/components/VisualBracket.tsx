import React, { useMemo } from 'react';
import { fechaDePartido } from '../../../shared/utils/fechaPartido';
import type { Partido } from '../../../types';
import { derivarRondas, extraerTercerPuesto, etapasSecuencialesAMostrar, construirEnlaces, ETAPA_LABELS, POR_DEFINIR, type EtapaConocida } from './derivarRondas';
import { useConectoresLlave } from './useConectoresLlave';
import { accionable } from '../../../shared/utils/accionable';

/** `derivarRondas`/`construirEnlaces` necesitan el id de cada equipo en un campo plano
 * (`equipoLocalId`), no anidado (`equipoLocal.id`) — así el mismo código sirve para cualquier
 * forma de Partido entre apps. Se arma acá, una sola vez, sin tocar el tipo real de Partido. */
type PartidoConIds = Partido & { equipoLocalId?: string; equipoVisitanteId?: string };
const conIds = (matches: Partido[]): PartidoConIds[] =>
  matches.map((m) => ({ ...m, equipoLocalId: m.equipoLocal?.id, equipoVisitanteId: m.equipoVisitante?.id }));

interface VisualBracketProps {
  matches: Partido[];
  onMatchClick?: (matchId: string) => void;
  onAutoCreate?: (stage: string) => void;
  /** Intercambia la posición de dos partidos de la MISMA ronda (arrastrar uno sobre otro). Sin
   * esto el orden de una ronda creada a mano queda fijo por fecha/hora, que no necesariamente
   * refleja de qué mitad del cuadro salió cada equipo. */
  onReorder?: (partidoIdArrastrado: string, partidoIdDestino: string) => void;
}

/** Una línea de equipo dentro de un cruce: nombre + marcador, resaltada si ganó, con corona. */
const LineaEquipo: React.FC<{ nombre: string; marcador: number | undefined; gano: boolean }> = ({ nombre, marcador, gano }) => (
  <div className={`flex items-center justify-between gap-2 px-2.5 py-1.5 text-[12px] ${gano ? 'bg-emerald-50 font-bold text-slate-900' : 'text-slate-600'}`}>
    <span className="flex min-w-0 items-center gap-1.5">
      {gano && <span className="text-[11px]" aria-hidden>👑</span>}
      <span className="truncate">{nombre}</span>
    </span>
    <span
      className={`shrink-0 rounded px-1.5 py-0.5 text-[11.5px] font-extrabold [font-variant-numeric:tabular-nums] ${
        gano ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-500'
      }`}
    >
      {marcador ?? '–'}
    </span>
  </div>
);

export const VisualBracket: React.FC<VisualBracketProps> = ({ matches, onMatchClick, onAutoCreate, onReorder }) => {
  const [arrastrando, setArrastrando] = React.useState<string | null>(null);
  const matchesConIds = useMemo(() => conIds(matches), [matches]);
  const rondas = useMemo(() => derivarRondas(matchesConIds), [matchesConIds]);
  const tercerPuesto = extraerTercerPuesto(matchesConIds);
  // De qué partido de la ronda anterior salió cada equipo — lo que conecta la llave como árbol
  // en vez de columnas sueltas. Ver el comentario de `useConectoresLlave` sobre por qué esto se
  // MIDE después de pintar en vez de calcularse a mano.
  const enlaces = useMemo(() => construirEnlaces(rondas), [rondas]);
  const { containerRef, registrarTarjeta, conectores } = useConectoresLlave(enlaces);

  const etapasConDatos = new Set(rondas.map((r) => r.etapa));
  const secuenciales = etapasSecuencialesAMostrar(etapasConDatos);

  // Combina las rondas con partidos reales (en su orden derivado, que puede incluir repechaje
  // u otras etapas fuera de la secuencia estándar) con los placeholders de las etapas
  // siguientes que todavía no tienen partidos, para que el organizador pueda crearlos.
  type Columna = { etapa: string; label: string; matches: PartidoConIds[] };
  const columnas: Columna[] = [];
  const yaIncluidas = new Set<string>();

  for (const ronda of rondas) {
    columnas.push({ etapa: ronda.etapa, label: ronda.label, matches: ronda.partidos });
    yaIncluidas.add(ronda.etapa);
  }
  for (const etapa of secuenciales as EtapaConocida[]) {
    if (yaIncluidas.has(etapa)) continue;
    columnas.push({ etapa, label: ETAPA_LABELS[etapa], matches: [] });
  }
  // Las columnas con placeholder tienen que quedar después de las que ya tienen partidos, en
  // el orden secuencial real (no alfabético): reordenamos sólo esa cola.
  columnas.sort((a, b) => {
    const aVacia = a.matches.length === 0;
    const bVacia = b.matches.length === 0;
    if (aVacia !== bVacia) return aVacia ? 1 : -1;
    if (aVacia && bVacia) {
      const ia = secuenciales.indexOf(a.etapa as EtapaConocida);
      const ib = secuenciales.indexOf(b.etapa as EtapaConocida);
      return ia - ib;
    }
    return 0; // las que ya tienen partidos mantienen el orden que ya trae `rondas`
  });

  if (matches.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-12 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
        <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center text-2xl mb-4 text-muted">🏆</div>
        <p className="text-sm font-black text-muted uppercase tracking-widest text-center">
          Dibuja la competencia<br/>
          <span className="text-2xs font-bold lowercase opacity-70">Arrastra equipos para crear los primeros partidos</span>
        </p>
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto pb-2">
      <div ref={containerRef} className="relative flex min-w-max gap-6">
        {/* Las líneas de la llave: un partido conectado con el que le dio cada uno de sus dos
            equipos. Sin esto son columnas sueltas; con esto se lee como un árbol que termina en
            la final, que es la idea real de una llave "prehecha" que se va completando. */}
        <svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible" aria-hidden>
          {conectores.map((c) => {
            const xMedio = c.x1 + (c.x2 - c.x1) / 2;
            return (
              <path
                key={c.id}
                d={`M ${c.x1} ${c.y1} C ${xMedio} ${c.y1}, ${xMedio} ${c.y2}, ${c.x2} ${c.y2}`}
                fill="none"
                stroke="#cbd5e1"
                strokeWidth={2}
              />
            );
          })}
        </svg>
        {columnas.map((columna) => (
          <div key={columna.etapa} className="flex min-w-[184px] flex-1 flex-col">
            <h5 className="mb-3 rounded-md bg-slate-100 py-1.5 text-center text-2xs font-extrabold uppercase tracking-wide text-slate-500">
              {columna.label}
            </h5>

            <div
              className="flex flex-1 flex-col justify-around gap-3"
              // El drop se maneja acá, en la COLUMNA, no en cada tarjeta: con `justify-around` las
              // dos tarjetas de una ronda con pocos partidos quedan separadas por huecos grandes
              // (la columna estira su alto para igualar a las rondas siguientes), y un usuario real
              // suelta el mouse ahí casi tan seguido como sobre la tarjeta exacta. Soltar en el
              // hueco no tenía ningún `onDrop` escuchando y el navegador cancelaba el drag sin
              // avisar nada — "lo puedo agarrar pero al soltarlo no pasa nada". Acá se calcula la
              // tarjeta más cercana al punto donde se soltó, sea cual sea el pixel exacto.
              onDragOver={(e) => {
                if (!onReorder || !arrastrando) return;
                e.preventDefault();
              }}
              onDrop={(e) => {
                if (!onReorder || !arrastrando) return;
                e.preventDefault();
                const tarjetas = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[data-partido-id]'));
                let masCercana: { id: string; distancia: number } | null = null;
                for (const el of tarjetas) {
                  const rect = el.getBoundingClientRect();
                  const centroY = rect.top + rect.height / 2;
                  const distancia = Math.abs(e.clientY - centroY);
                  const id = el.dataset.partidoId!;
                  if (id === arrastrando) continue;
                  if (!masCercana || distancia < masCercana.distancia) masCercana = { id, distancia };
                }
                if (masCercana) onReorder(arrastrando, masCercana.id);
                setArrastrando(null);
              }}
            >
              {columna.matches.length > 0 ? columna.matches.map((m) => {
                const localGana = m.estado === 'finalizado' && (m.marcadorLocal ?? 0) > (m.marcadorVisitante ?? 0);
                const visitaGana = m.estado === 'finalizado' && (m.marcadorVisitante ?? 0) > (m.marcadorLocal ?? 0);

                return (
                  <div
                    key={m.id}
                    ref={registrarTarjeta(m.id)}
                    data-partido-id={m.id}
                    {...accionable(onMatchClick ? () => onMatchClick(m.id) : undefined)}
                    draggable={!!onReorder}
                    onDragStart={(e) => {
                      if (!onReorder) return;
                      e.dataTransfer.effectAllowed = 'move';
                      setArrastrando(m.id);
                    }}
                    onDragEnd={() => setArrastrando(null)}
                    className={`relative z-10 overflow-hidden rounded-lg border bg-white shadow-sm transition-all cursor-pointer
                      ${arrastrando === m.id ? 'opacity-40' : ''}
                      ${m.estado === 'en_juego'
                        ? 'border-red-400 shadow-red-100'
                        : 'border-slate-200 hover:border-brand-400 hover:shadow-md'}
                      ${onReorder ? 'cursor-grab active:cursor-grabbing' : ''}`}
                  >
                    {(m.estado === 'en_juego' || m.estado === 'finalizado' || m.estado === 'suspendido') && (
                      <div className="absolute right-0 top-0 z-10">
                        {m.estado === 'en_juego' && (
                          <span className="rounded-bl-md bg-red-500 px-1.5 py-0.5 text-2xs font-black uppercase tracking-tighter text-white animate-pulse">En Vivo</span>
                        )}
                        {m.estado === 'finalizado' && (
                          <span className="rounded-bl-md bg-emerald-500 px-1.5 py-0.5 text-2xs font-black uppercase tracking-tighter text-white">Final</span>
                        )}
                      </div>
                    )}
                    <div className="divide-y divide-slate-100">
                      <LineaEquipo nombre={m.localNombre || (m.estado === 'finalizado' ? 'Libre' : POR_DEFINIR)} marcador={m.marcadorLocal} gano={localGana} />
                      <LineaEquipo nombre={m.visitanteNombre || (m.estado === 'finalizado' ? 'Libre' : POR_DEFINIR)} marcador={m.marcadorVisitante} gano={visitaGana} />
                    </div>
                    <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-2.5 py-1">
                      <span className="text-2xs font-black uppercase italic text-muted">ID: {m.id.slice(-4)}</span>
                      <span className="text-2xs font-bold text-muted">{m.fechaAConfirmar ? 'A confirmar' : fechaDePartido(m.fecha)?.toLocaleDateString('es-AR')}</span>
                    </div>
                  </div>
                );
              }) : onAutoCreate ? (
                <button
                  onClick={() => onAutoCreate(columna.etapa)}
                  className="group flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-200 bg-slate-50/50 p-5 opacity-60 transition-all hover:border-brand-400 hover:bg-white hover:opacity-100"
                >
                  <span className="text-2xs font-black uppercase text-muted transition-colors group-hover:text-brand-600">+ Crear {columna.label}</span>
                </button>
              ) : (
                <div className="flex flex-col items-center justify-center rounded-lg border-2 border-dashed border-slate-100 bg-slate-50/30 p-5 opacity-40">
                  <span className="text-center text-2xs font-black uppercase tracking-widest text-muted">
                     {columna.label}<br/>
                     <span className="text-2xs italic font-bold lowercase opacity-70">Pendiente de resultados</span>
                  </span>
                </div>
              )}
            </div>
          </div>
        ))}

        {/* El tercer puesto va aparte: es un partido en paralelo a la final, no la ronda que
            sigue después. Antes esta pantalla no lo mostraba en absoluto. */}
        {tercerPuesto && (
          <div className="flex min-w-[184px] flex-1 flex-col">
            <h5 className="mb-3 rounded-md bg-amber-100 py-1.5 text-center text-2xs font-extrabold uppercase tracking-wide text-amber-700">
              3er Puesto
            </h5>
            <div className="flex flex-1 flex-col justify-around gap-3">
              <div
                {...accionable(onMatchClick ? () => onMatchClick(tercerPuesto.id) : undefined)}
                className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-sm transition-all cursor-pointer hover:border-amber-400 hover:shadow-md"
              >
                <div className="divide-y divide-slate-100">
                  <LineaEquipo
                    nombre={tercerPuesto.localNombre || POR_DEFINIR}
                    marcador={tercerPuesto.marcadorLocal}
                    gano={tercerPuesto.estado === 'finalizado' && (tercerPuesto.marcadorLocal ?? 0) > (tercerPuesto.marcadorVisitante ?? 0)}
                  />
                  <LineaEquipo
                    nombre={tercerPuesto.visitanteNombre || POR_DEFINIR}
                    marcador={tercerPuesto.marcadorVisitante}
                    gano={tercerPuesto.estado === 'finalizado' && (tercerPuesto.marcadorVisitante ?? 0) > (tercerPuesto.marcadorLocal ?? 0)}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
