import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRightIcon } from '@heroicons/react/24/outline';
import type { Paso } from '../utils/queSigue';

/** Los que entran en el celular sin desplazar la página. */
const aLaVista = () => (window.innerHeight < 700 ? 3 : 5);
const FILA = 'flex min-h-14 w-full items-center gap-3 px-3.5 py-1.5 text-left hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500';

/** Lo pendiente, en orden, con un botón para resolver cada cosa. */
export default function QueSigueSection({ pasos, onResultados }: { pasos: Paso[]; onResultados: () => void }) {
  const [todos, setTodos] = useState(false);
  const [cuantos] = useState(aLaVista);
  const ocultos = pasos.length - cuantos;
  // Por uno solo no vale la pena un botón.
  const visibles = todos || ocultos <= 1 ? pasos : pasos.slice(0, cuantos);
  return (
    <section aria-labelledby="titulo-que-sigue">
      <h2 id="titulo-que-sigue" className="mb-2 text-base font-semibold text-slate-900">Qué sigue</h2>
      {pasos.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white px-4 py-5 text-sm text-slate-600">No hay nada pendiente.</p>
      ) : (
        <ul className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white">
          {visibles.map((x) => {
            const contenido = (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm font-semibold text-slate-900">{x.titulo}</span>
                  {x.detalle && <span className="line-clamp-2 break-words text-xs text-slate-600">{x.detalle}</span>}
                </span>
                <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-700">{x.accion}<ChevronRightIcon className="h-4 w-4" aria-hidden="true" /></span>
              </>
            );
            return <li key={x.id}>{x.href ? <Link to={x.href} className={FILA}>{contenido}</Link> : <button type="button" onClick={onResultados} className={FILA}>{contenido}</button>}</li>;
          })}
          {visibles.length < pasos.length && (
            <li><button type="button" onClick={() => setTodos(true)} className="min-h-11 w-full px-3.5 text-sm font-semibold text-brand-700 hover:bg-slate-50">Ver {ocultos} más</button></li>
          )}
        </ul>
      )}
    </section>
  );
}
