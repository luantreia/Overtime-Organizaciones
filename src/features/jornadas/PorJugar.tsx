import { useMemo, useState } from 'react';
import { formatFechaPartido } from '../../shared/utils/fechaPartido';
import { BTN_SEC, CAMPO, SELECTOR } from './estilos';
import type { Lugar, PartidoJornada } from './jornadasService';
import { nombreLugar, titulo } from './programa';

const aclaracion = (p: PartidoJornada) => {
  if (p.motivo === 'no_jugado') return `No se jugó el ${formatFechaPartido(p.fecha)}`;
  if (p.motivo === 'suspendido') return 'Suspendido';
  if (p.motivo === 'con_fecha') return `Ya tiene fecha: ${formatFechaPartido(p.fecha)}${p.enJornada ? ` (${p.enJornada})` : ''}`;
  return '';
};
const atrasado = (p: PartidoJornada) => p.motivo === 'no_jugado' || p.motivo === 'suspendido';

type Props = {
  partidos: PartidoJornada[];
  lugares: Lugar[];
  onSumar: (partidos: PartidoJornada[], lugar: number) => void;
  onSumarProximos: (de: PartidoJornada[], cuantos: number, lugar: number) => void;
};

/** Lo que falta jugar, por liga. Se suma de a uno o de a varios, a la sede elegida. */
export default function PorJugar({ partidos, lugares, onSumar, onSumarProximos }: Props) {
  const [lugar, setLugar] = useState(0);
  const [conFecha, setConFecha] = useState(false);
  const [cuantos, setCuantos] = useState<Record<string, string>>({});
  const hayConFecha = partidos.some((p) => p.motivo === 'con_fecha');
  const destino = Math.min(lugar, lugares.length - 1);
  const donde = nombreLugar(lugares[destino], destino);

  const grupos = useMemo(() => {
    const mapa = new Map<string, { nombre: string; partidos: PartidoJornada[] }>();
    partidos.filter((p) => conFecha || p.motivo !== 'con_fecha').forEach((p) => {
      const clave = p.fase?._id ?? p.competencia._id;
      const nombre = [p.competencia.nombre, p.temporada, p.fase?.nombre].filter(Boolean).join(' · ');
      mapa.set(clave, { nombre, partidos: [...(mapa.get(clave)?.partidos ?? []), p] });
    });
    return [...mapa].map(([clave, g]) => ({ clave, ...g, partidos: [...g.partidos].sort((a, b) => +atrasado(b) - +atrasado(a) || (a.numeroFecha ?? 999) - (b.numeroFecha ?? 999)) }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [partidos, conFecha]);

  return (
    <section aria-labelledby="titulo-por-jugar">
      <h2 id="titulo-por-jugar" className="sr-only text-base font-semibold text-slate-900 lg:not-sr-only">Partidos por jugar</h2>
      {lugares.length > 1 && (
        <label className="flex items-center gap-2 text-sm lg:mt-2 font-medium text-slate-700">
          <span className="shrink-0">Sumarlos a</span>
          <select value={destino} onChange={(e) => setLugar(Number(e.target.value))} className={`${SELECTOR} min-w-0 flex-1`}>
            {lugares.map((l, i) => <option key={i} value={i}>{nombreLugar(l, i)}</option>)}
          </select>
        </label>
      )}
      {hayConFecha && (
        <label className="mt-1 flex min-h-11 items-center gap-2 text-sm text-slate-700">
          <input type="checkbox" className="h-5 w-5 rounded border-slate-300" checked={conFecha} onChange={(e) => setConFecha(e.target.checked)} />
          Ver también los que ya tienen fecha
        </label>
      )}
      {grupos.length === 0 && <p className="py-4 text-sm text-slate-600">No queda ninguno sin fecha.</p>}
      <div className="mt-2 space-y-3">
        {grupos.map((g) => {
          const atrasados = g.partidos.filter(atrasado).length;
          // Por defecto, la fecha que sigue completa, más lo que quedó pendiente.
          const nuevos = g.partidos.filter((p) => p.motivo === 'sin_fecha' && p.numeroFecha);
          const sigue = nuevos[0]?.numeroFecha;
          const deLaFecha = nuevos.filter((p) => p.numeroFecha === sigue).length;
          const sugeridos = Math.min(g.partidos.length, deLaFecha ? deLaFecha + atrasados : 4);
          const n = Math.min(g.partidos.length, Math.max(1, Number(cuantos[g.clave] ?? sugeridos) || 1));
          return (
            <div key={g.clave} className="rounded-xl border border-slate-200 bg-white px-4 pb-1 pt-3">
              <h3 className="break-words text-sm font-semibold text-slate-900">{g.nombre}</h3>
              <p className="text-sm text-slate-600">
                Faltan {g.partidos.length}
                {atrasados > 0 && <span className="font-medium text-amber-800"> · {atrasados} {atrasados === 1 ? 'quedó pendiente' : 'quedaron pendientes'}</span>}
                {sigue && ` · Sigue la Fecha ${sigue}, ${deLaFecha} ${deLaFecha === 1 ? 'partido' : 'partidos'}`}
              </p>
              <div className="mt-2 flex items-center gap-2">
                <input
                  type="number" min={1} max={g.partidos.length} aria-label={`Cuántos de ${g.nombre}`}
                  value={cuantos[g.clave] ?? String(sugeridos)}
                  onChange={(e) => setCuantos((c) => ({ ...c, [g.clave]: e.target.value }))}
                  className={`${CAMPO} w-16 shrink-0 px-2 text-center`}
                />
                <button type="button" className={`${BTN_SEC} min-w-0 flex-1 px-2`} aria-label={`Sumar ${n} de ${g.nombre}`} onClick={() => onSumarProximos(g.partidos, n, destino)}>
                  {n === 1 ? 'Sumar el próximo' : `Sumar los próximos ${n}`}
                </button>
              </div>
              <details className="mt-1">
                <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-brand-700">Elegir uno por uno</summary>
                <ul className="divide-y divide-slate-100">
                  {g.partidos.map((p) => (
                    <li key={p._id} className="flex items-center justify-between gap-3 py-1">
                      <span className="min-w-0 break-words text-sm text-slate-900">
                        {titulo(p)}
                        {(aclaracion(p) || p.grupo || p.numeroFecha) && <span className={`block text-xs ${atrasado(p) ? 'font-medium text-amber-800' : 'text-slate-600'}`}>{[p.numeroFecha && `Fecha ${p.numeroFecha}`, p.grupo, aclaracion(p)].filter(Boolean).join(' · ')}</span>}
                      </span>
                      <button type="button" className={`${BTN_SEC} shrink-0`} aria-label={`Sumar ${titulo(p)}${lugares.length > 1 ? ` a ${donde}` : ''}`} onClick={() => onSumar([p], destino)}>Sumar</button>
                    </li>
                  ))}
                </ul>
              </details>
            </div>
          );
        })}
      </div>
    </section>
  );
}
