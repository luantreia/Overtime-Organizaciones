import { useEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

export const campo = 'h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base text-slate-900 sm:text-sm';

/** Una opción grande para tocar. El tilde y el borde dicen cuál está elegida, no sólo el color. */
export const Opcion = ({ elegida, onClick, titulo, children, disabled }: {
  elegida: boolean; onClick: () => void; titulo: ReactNode; children?: ReactNode; disabled?: boolean;
}) => (
  <button
    type="button"
    aria-pressed={elegida}
    disabled={disabled}
    onClick={onClick}
    className={`flex min-h-[2.75rem] w-full items-start gap-3 rounded-xl border-2 px-4 py-2.5 text-left transition-colors disabled:opacity-60 ${
      elegida ? 'border-brand-600 bg-brand-50' : 'border-slate-200 bg-white hover:border-slate-300'
    }`}
  >
    <span aria-hidden="true" className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 text-xs font-bold ${
      elegida ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-300'
    }`}>{elegida ? '✓' : ''}</span>
    <span className="min-w-0">
      <span className="block text-sm font-semibold text-slate-900">{titulo}</span>
      {children ? <span className="mt-0.5 block text-xs text-slate-600">{children}</span> : null}
    </span>
  </button>
);

/** Por dónde se entra a crear algo: qué es y para quién, antes de tocar. */
export const Puerta = ({ titulo, onClick, children }: { titulo: string; onClick: () => void; children: ReactNode }) => (
  <button type="button" onClick={onClick} className="flex w-full items-center gap-3 rounded-2xl border-2 border-slate-200 bg-white px-4 py-4 text-left transition-colors hover:border-brand-600 hover:bg-brand-50">
    <span className="min-w-0 flex-1">
      <span className="block text-base font-semibold text-slate-900">{titulo}</span>
      <span className="mt-1 block text-sm text-slate-600">{children}</span>
    </span>
    <span aria-hidden="true" className="shrink-0 text-xl font-semibold text-brand-700">→</span>
  </button>
);

/** Las etapas de la competencia, en orden. */
export const Recorrido = ({ etapas }: { etapas: string[] }) => (
  <div>
    <p id="alta-recorrido" className="text-sm font-semibold text-slate-900">Así queda</p>
    <ol aria-labelledby="alta-recorrido" className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1.5">
      {etapas.map((e, i) => (
        <li key={i} className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          {i ? <span aria-hidden="true" className="text-slate-500">→</span> : null}
          <span className="rounded-lg bg-slate-100 px-3 py-1.5">{e}</span>
        </li>
      ))}
    </ol>
  </div>
);

/** Pocas opciones cortas, una al lado de la otra. */
export function Fichas<T extends string | number>({ titulo, ayuda, opciones, valor, onChange }: {
  titulo: string; ayuda?: string; opciones: { valor: T; texto: string }[]; valor: T | null; onChange: (v: T) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-semibold text-slate-900">{titulo}</legend>
      {ayuda ? <p className="text-xs text-slate-600">{ayuda}</p> : null}
      <div className="mt-1.5 flex flex-wrap gap-2">
        {opciones.map((o) => (
          <button
            key={o.valor}
            type="button"
            aria-pressed={o.valor === valor}
            onClick={() => onChange(o.valor)}
            className={`min-h-[2.75rem] min-w-[2.75rem] rounded-lg border-2 px-3 text-sm font-semibold ${
              o.valor === valor ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
            }`}
          >
            {o.texto}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

const boton = 'inline-flex min-h-[2.75rem] items-center justify-center rounded-lg px-5 text-sm font-semibold';
export const principal = `${boton} bg-brand-600 text-white shadow-sm hover:bg-brand-700 disabled:bg-slate-200 disabled:text-slate-600 disabled:shadow-none`;
export const secundario = `${boton} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;

/** Una pantalla del asistente: avance arriba, botones abajo y sólo el medio con scroll. */
export function MarcoAsistente({ titulo, subtitulo, indice, total, listo, vista, error, pie, children }: {
  titulo: string; subtitulo?: string; indice: number; total: number; listo?: boolean;
  /** Al cambiar, el foco va al título y el contenido vuelve arriba. */
  vista: string;
  error: string | null; pie: ReactNode; children: ReactNode;
}) {
  const encabezado = useRef<HTMLHeadingElement>(null);
  const cuerpo = useRef<HTMLDivElement>(null);
  const montado = useRef(false);
  useEffect(() => {
    if (montado.current) encabezado.current?.focus();
    montado.current = true;
    if (cuerpo.current) cuerpo.current.scrollTop = 0;
  }, [vista]);
  return (
    <div className="relative min-h-[26rem] flex-1">
      <div className="absolute inset-0 mx-auto flex max-w-3xl flex-col gap-3">
        <header className="shrink-0">
          <div className="flex min-h-[1.75rem] items-center justify-between gap-3">
            <p className="text-xs font-semibold text-slate-600">{listo ? 'Terminado' : `Paso ${indice + 1} de ${total}`}</p>
            {listo ? null : <Link to="/competencias" className="-my-2 inline-flex min-h-[2.75rem] items-center text-sm font-semibold text-slate-600 hover:text-slate-900">Salir</Link>}
          </div>
          <div aria-hidden="true" className="flex gap-1">
            {Array.from({ length: total }, (_, i) => <span key={i} className={`h-1.5 flex-1 rounded-full ${listo || i <= indice ? 'bg-brand-600' : 'bg-slate-200'}`} />)}
          </div>
          <h1 ref={encabezado} tabIndex={-1} className="mt-3 text-xl font-semibold text-slate-900 outline-none">{titulo}</h1>
          {subtitulo ? <p className="truncate text-xs text-slate-600">{subtitulo}</p> : null}
        </header>
        <div ref={cuerpo} className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-1">{children}</div>
        <footer className="shrink-0 border-t border-slate-200 pt-3">
          {error ? <p role="alert" className="mb-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
          {pie}
        </footer>
      </div>
    </div>
  );
}

export const Hecho = ({ children }: { children: ReactNode }) => (
  <li className="flex gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900">
    <span aria-hidden="true" className="font-bold text-emerald-700">✓</span><span>{children}</span>
  </li>
);
