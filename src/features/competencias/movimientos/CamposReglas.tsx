import { useId } from 'react';
import { Fichas, campo } from '../altaGuiada/piezas';
import { PREGUNTAS, efecto, noAlcanzan, type Reglas, type Tamano } from './reglas';

const NUMEROS = [
  { campo: 'descienden', titulo: '¿Cuántos bajan directo?' },
  { campo: 'ascienden', titulo: '¿Cuántos suben directo?' },
  { campo: 'promocion', titulo: '¿Cuántos partidos de promoción?' },
] as const;

/** Quién sube y quién baja. Los tres números a la vista; el resto ya viene elegido y se puede abrir. */
export default function CamposReglas({ reglas, divisiones, onChange }: { reglas: Reglas; divisiones: Tamano[]; onChange: (r: Reglas) => void }) {
  const id = useId();
  const problema = noAlcanzan(reglas, divisiones);
  const hasta = Math.max(3, reglas.descienden, reglas.ascienden, reglas.promocion);
  const opciones = Array.from({ length: hasta + 1 }, (_, n) => ({ valor: n, texto: String(n) }));
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {NUMEROS.map((n) => (
          <Fichas key={n.campo} titulo={n.titulo} opciones={opciones} valor={reglas[n.campo]} onChange={(v) => onChange({ ...reglas, [n.campo]: v })} />
        ))}
      </div>
      <p className="text-xs text-slate-600">En la promoción, uno de arriba juega contra uno de abajo. El que gana se queda con el lugar en la división de arriba.</p>
      <div aria-live="polite">
        {problema
          ? <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">{problema}</p>
          : <p className="text-sm font-semibold text-slate-900">{efecto(reglas, divisiones)}</p>}
      </div>
      <details className="group rounded-xl border border-slate-200 bg-white px-4">
        <summary className="flex min-h-[2.75rem] cursor-pointer items-center justify-between text-sm font-semibold text-brand-700">Empates, bajas y equipos nuevos<span aria-hidden="true" className="transition-transform group-open:rotate-180">▾</span></summary>
        <div className="grid gap-3 pb-4 md:grid-cols-2">
          {PREGUNTAS.map((p) => (
            <div key={p.campo} className="flex flex-col justify-end">
              <label htmlFor={`${id}-${p.campo}`} className="text-sm font-semibold text-slate-900">{p.titulo}</label>
              <select id={`${id}-${p.campo}`} className={`${campo} mt-1.5 truncate pr-9`} value={reglas[p.campo]} onChange={(e) => onChange({ ...reglas, [p.campo]: e.target.value })}>
                {p.opciones.map((o) => <option key={o.valor} value={o.valor}>{o.texto}</option>)}
              </select>
            </div>
          ))}
        </div>
      </details>
    </div>
  );
}
