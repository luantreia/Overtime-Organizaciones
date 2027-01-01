import { useMemo, useState } from 'react';
import type { DatosAlta, EquipoOpcion } from '../services/altaGuiadaService';
import { Fichas, campo } from './piezas';
import { alternarEquipo, conCantidadDeZonas, etiquetaZona, opcionesZonas, segunLaTabla, tipoInicial, type Borrador } from './reglas';

const plano = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

type Props = {
  b: Borrador;
  datos: DatosAlta | null;
  todos: EquipoOpcion[] | null;
  errorEquipos: boolean;
  onReintentar: () => void;
  onChange: (b: Borrador) => void;
};

/** Se tilda quién juega y en qué división. La lista no se reordena al tildar: nada salta de lugar. */
export default function PasoQuienes({ b, datos, todos, errorEquipos, onReintentar, onChange }: Props) {
  const [busqueda, setBusqueda] = useState('');
  // Los elegidos al entrar van arriba; los que se tilden después quedan donde estaban.
  const [alEntrar] = useState(() => new Set(b.equipos.map((e) => e.id)));

  const tipo = tipoInicial(b, datos);
  const cantidades = opcionesZonas(b, datos);
  // Entran directo: ya la jugaron o están afiliados a la organización.
  const conocidos = useMemo(
    () => new Set((datos ? datos.equipos : (todos ?? []).filter((e) => e.afiliado)).map((e) => e._id)),
    [datos, todos],
  );
  const jugaronAnterior = useMemo(() => new Set((datos?.anterior?.equipos ?? []).map((e) => e.equipo)), [datos]);
  const elegidos = new Map(b.equipos.map((e) => [e.id, e]));

  const lista = useMemo(() => {
    const porId = new Map<string, EquipoOpcion>();
    for (const e of [...(datos?.equipos ?? []), ...(todos ?? [])]) porId.set(e._id, { ...porId.get(e._id), ...e });
    const grupo = (e: EquipoOpcion) => (alEntrar.has(e._id) || jugaronAnterior.has(e._id) ? 0 : conocidos.has(e._id) ? 1 : 2);
    return [...porId.values()].sort((x, y) => grupo(x) - grupo(y) || x.nombre.localeCompare(y.nombre, 'es'));
  }, [datos, todos, alEntrar, jugaronAnterior, conocidos]);

  const termino = plano(busqueda);
  // Los que nunca jugaron ninguna liga aparecen sólo al buscarlos: si no, taparían a los conocidos.
  const visibles = lista.filter((e) => (termino ? plano(e.nombre).includes(termino) : e.verificado || conocidos.has(e._id)));

  const detalle = (e: EquipoOpcion) => {
    const tabla = segunLaTabla(b, datos, e._id);
    if (tabla?.aDefinir) return tabla.motivo ?? 'A definir';
    if (tabla?.cambio) return `${tabla.cambio === 'asciende' ? '↑' : '↓'} ${tabla.motivo ?? (tabla.cambio === 'asciende' ? 'Ascendió' : 'Descendió')} · Entra directo`;
    if (!conocidos.has(e._id)) return 'Le llega una invitación';
    return `${e.afiliado ? 'Afiliado' : 'Ya la jugó'} · Entra directo`;
  };

  return (
    <div className="space-y-3">
      {cantidades.length ? (
        <div>
          <Fichas
            titulo={tipo === 'grupo' ? '¿Cuántos grupos?' : '¿Hay divisiones?'}
            opciones={cantidades.map((n) => ({ valor: n, texto: n === 1 ? (tipo === 'grupo' ? '1' : 'No, todos juntos') : String(n) }))}
            valor={b.zonas.length || 1}
            onChange={(n) => onChange(conCantidadDeZonas(b, datos, n))}
          />
        </div>
      ) : null}
      {/* Queda a la vista mientras la lista corre por debajo. */}
      <div className="sticky top-0 z-10 -mx-1 bg-slate-50 px-1 pb-2">
        <label htmlFor="alta-buscar" className="sr-only">Buscar un equipo</label>
        <input id="alta-buscar" type="search" className={campo} placeholder="Buscar un equipo" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        <p className="mt-1 text-xs text-slate-600" aria-live="polite">
          <strong className="text-slate-900">{b.equipos.length} {b.equipos.length === 1 ? 'equipo' : 'equipos'}</strong>
          {b.zonas.map((z) => ` · ${etiquetaZona(z, tipo)}: ${b.equipos.filter((e) => e.zona === z).length}`).join('')}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <ul aria-label="Equipos" className="divide-y divide-slate-100">
          {visibles.map((e) => {
            const elegido = elegidos.get(e._id);
            return (
              <li key={e._id} className="flex items-center gap-2 pr-2">
                <label className="flex min-h-[3.25rem] min-w-0 flex-1 cursor-pointer items-center gap-3 py-1.5 pl-3">
                  <input
                    type="checkbox"
                    className="h-5 w-5 shrink-0 rounded border-slate-400 text-brand-600"
                    checked={!!elegido}
                    onChange={() => onChange(alternarEquipo(b, datos, e))}
                  />
                  {e.escudo
                    ? <img src={e.escudo} alt="" loading="lazy" className="h-8 w-8 shrink-0 rounded-full object-cover" />
                    : <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-600">{e.nombre.slice(0, 1)}</span>}
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-900">{e.nombre}</span>
                    <span className="block truncate text-xs text-slate-600">{detalle(e)}</span>
                  </span>
                </label>
                {elegido && b.zonas.length > 1 ? (
                  <select
                    aria-label={`${tipo === 'grupo' ? 'Grupo' : 'División'} de ${e.nombre}`}
                    className="h-11 max-w-[8rem] shrink-0 rounded-lg border border-slate-300 py-0 pl-3 pr-8 text-sm font-semibold"
                    value={elegido.zona ?? ''}
                    onChange={(ev) => onChange({ ...b, equipos: b.equipos.map((x) => (x.id === e._id ? { ...x, zona: ev.target.value } : x)) })}
                  >
                    {b.zonas.map((z) => <option key={z} value={z}>{z}</option>)}
                  </select>
                ) : null}
              </li>
            );
          })}
        </ul>
        {!todos && !errorEquipos ? <p className="p-3 text-sm text-slate-600">Cargando equipos…</p> : null}
        {errorEquipos ? (
          <p role="alert" className="p-3 text-sm text-slate-700">
            No pudimos traer el resto de los equipos.{' '}
            <button type="button" onClick={onReintentar} className="min-h-[2.75rem] font-semibold text-brand-700 underline">Reintentar</button>
          </p>
        ) : null}
        {todos && visibles.length === 0 ? (
          <p className="p-3 text-sm text-slate-600">No hay ningún equipo con ese nombre. Si es nuevo, primero lo tiene que crear su DT. Podés seguir y sumarlo después.</p>
        ) : null}
      </div>
    </div>
  );
}
