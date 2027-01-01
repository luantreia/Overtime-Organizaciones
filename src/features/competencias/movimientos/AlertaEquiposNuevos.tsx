import { useEffect, useRef } from 'react';

type Props = { mensaje: string; cantidad: number; ocupado: boolean; onSumar: () => void; onEsperar: () => void };

/** El torneo ya empezó: lo normal es que los equipos nuevos esperen, pero la organización decide. */
export default function AlertaEquiposNuevos({ mensaje, cantidad, ocupado, onSumar, onEsperar }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  // Con llaves: en Chrome nuevo scrollIntoView devuelve una promesa, y un efecto no puede devolver eso.
  useEffect(() => { ref.current?.scrollIntoView?.({ block: 'nearest' }); }, []);
  const uno = cantidad === 1;
  return (
    <div ref={ref} role="alert" className="rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <p className="font-semibold">{uno ? 'Ese equipo tendría que esperar' : `Esos ${cantidad} equipos tendrían que esperar`}</p>
      <p>{mensaje}</p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <button type="button" disabled={ocupado} onClick={onEsperar} className="min-h-11 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">{uno ? 'Que espere' : 'Que esperen'}</button>
        <button type="button" disabled={ocupado} onClick={onSumar} className="min-h-11 rounded-lg border border-amber-500 bg-white px-4 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-50">{uno ? 'Sumarlo ahora igual' : 'Sumarlos ahora igual'}</button>
      </div>
    </div>
  );
}
