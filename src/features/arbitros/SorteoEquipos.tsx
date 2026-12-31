import { useState } from 'react';
import { useToast } from '../../shared/components/Toast/ToastProvider';
import { contarSorteo, sortearEquipos } from './arbitrosService';

/** Sortea qué equipos arbitran los partidos de la fase, con la regla del reglamento. */
export default function SorteoEquipos({ faseId, conRegla }: { faseId: string; conRegla: boolean }) {
  const { addToast } = useToast();
  const [sorteando, setSorteando] = useState(false);
  const [rehacer, setRehacer] = useState(false);

  const sortear = async () => {
    setSorteando(true);
    try {
      addToast({ type: 'success', title: 'Sorteo listo', message: contarSorteo(await sortearEquipos(faseId, rehacer)) });
    } catch (e) {
      addToast({ type: 'error', title: 'No se pudo sortear', message: (e as Error)?.message || 'Probá de nuevo.' });
    } finally {
      setSorteando(false);
    }
  };

  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
      <h4 className="text-sm font-semibold text-slate-900">Equipos que arbitran</h4>
      {conRegla ? (
        <>
          <p className="mt-1 text-sm text-slate-600">
            Le toca a equipos que tienen gente libre a esa hora, repartido parejo. Conviene sortear con las fechas puestas: así elige a los que ya van ese día.
          </p>
          <label className="mt-2 flex min-h-11 items-center gap-3 text-sm text-slate-700">
            <input type="checkbox" className="h-5 w-5 rounded border-slate-300" checked={rehacer} onChange={(e) => setRehacer(e.target.checked)} />
            Rehacer lo ya sorteado. No cambia lo que elegiste a mano ni donde un equipo ya puso gente.
          </label>
          <button type="button" onClick={() => void sortear()} disabled={sorteando} className="mt-2 min-h-11 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
            {sorteando ? 'Sorteando…' : 'Sortear equipos'}
          </button>
        </>
      ) : (
        <p className="mt-1 text-sm text-slate-600">
          Para que los equipos pongan árbitros por sorteo, definí en «Configurar reglamento» qué puestos cubre cada uno.
        </p>
      )}
    </div>
  );
}
