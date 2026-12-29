import type { ReactNode } from 'react';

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
