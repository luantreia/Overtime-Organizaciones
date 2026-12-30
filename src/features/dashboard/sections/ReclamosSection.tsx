import { useCallback, useEffect, useState } from 'react';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { formatFechaPartido } from '../../../shared/utils/fechaPartido';
import { listarReclamos, resolverReclamo, type Lado, type Reclamo } from '../services/reclamosService';

const RESPUESTA = { pendiente: 'todavía no respondió', confirmado: 'confirmó el resultado', reclamado: 'reclama' };

function TarjetaReclamo({ reclamo, onResuelto }: { reclamo: Reclamo; onResuelto: () => void }) {
  const { addToast } = useToast();
  const [corrigiendo, setCorrigiendo] = useState(false);
  const [marcador, setMarcador] = useState<Record<Lado, string>>({ local: String(reclamo.local.marcador), visitante: String(reclamo.visitante.marcador) });
  const [guardando, setGuardando] = useState(false);
  const nombre = (lado: Lado) => reclamo[lado].nombre ?? (lado === 'local' ? 'Local' : 'Visitante');
  const valido = (['local', 'visitante'] as const).every((l) => /^\d{1,3}$/.test(marcador[l]));
  const cambio = Number(marcador.local) !== reclamo.local.marcador || Number(marcador.visitante) !== reclamo.visitante.marcador;

  const resolver = async (corrige: boolean) => {
    setGuardando(true);
    try {
      const { avisoLlave } = await resolverReclamo(reclamo.partido, corrige
        ? { accion: 'corregido', marcadorLocal: Number(marcador.local), marcadorVisitante: Number(marcador.visitante) }
        : { accion: 'mantenido' });
      addToast({ type: 'success', title: corrige ? 'Resultado corregido' : 'Resultado mantenido', message: 'Les avisamos a los dos equipos.' });
      if (avisoLlave) addToast({ type: 'warning', title: 'Revisá la llave', message: avisoLlave });
      onResuelto();
    } catch (e: any) {
      addToast({ type: 'error', title: 'No se pudo resolver', message: e?.message || 'Probá de nuevo.' });
      setGuardando(false);
    }
  };

  return (
    <li className="space-y-3 p-4">
      <div>
        <p className="font-semibold text-slate-900">
          {nombre('local')} {reclamo.local.marcador} - {reclamo.visitante.marcador} {nombre('visitante')}
        </p>
        <p className="text-xs text-slate-600">{[reclamo.competencia?.nombre, formatFechaPartido(reclamo.fecha)].filter(Boolean).join(' · ')}</p>
      </div>
      <ul className="space-y-1 text-sm text-slate-700">
        {reclamo.respuestas.map((r) => (
          <li key={r.lado} className="break-words">
            <span className="font-semibold">{nombre(r.lado)}</span> {RESPUESTA[r.estado]}{r.estado === 'reclamado' ? `: “${r.motivo}”` : '.'}
          </li>
        ))}
      </ul>
      {corrigiendo ? (
        <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); void resolver(true); }}>
          {(['local', 'visitante'] as const).map((l) => (
            <label key={l} className="min-w-0 max-w-[10rem] text-xs font-semibold text-slate-700">
              <span className="block truncate">{nombre(l)}</span>
              <input
                inputMode="numeric"
                value={marcador[l]}
                onChange={(e) => setMarcador((m) => ({ ...m, [l]: e.target.value }))}
                className="mt-1 min-h-11 w-20 rounded-lg border border-slate-300 px-3 text-center text-base text-slate-900"
              />
            </label>
          ))}
          <button type="submit" disabled={guardando || !valido || !cambio} className="min-h-11 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
            Guardar corrección
          </button>
          <button type="button" onClick={() => setCorrigiendo(false)} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-slate-600 hover:bg-slate-100">
            Volver
          </button>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setCorrigiendo(true)} disabled={guardando} className="min-h-11 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
            Corregir resultado
          </button>
          <button type="button" onClick={() => void resolver(false)} disabled={guardando} className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50">
            El resultado está bien
          </button>
        </div>
      )}
    </li>
  );
}

/** Resultados que un equipo reclamó y tiene que resolver quien organiza. Sin reclamos no ocupa lugar. */
export default function ReclamosSection({ organizacionId }: { organizacionId: string }) {
  const [reclamos, setReclamos] = useState<Reclamo[]>([]);
  const cargar = useCallback(() => {
    listarReclamos(organizacionId).then((r) => setReclamos(Array.isArray(r) ? r : [])).catch(() => setReclamos([]));
  }, [organizacionId]);
  useEffect(() => {
    setReclamos([]);
    cargar();
  }, [cargar]);

  if (!reclamos.length) return null;
  return (
    <section aria-labelledby="titulo-reclamos" className="rounded-2xl border border-rose-200 bg-white">
      <h2 id="titulo-reclamos" className="rounded-t-2xl bg-rose-50 px-4 py-3 text-base font-semibold text-rose-800">
        {reclamos.length === 1 ? 'Un resultado reclamado' : `${reclamos.length} resultados reclamados`}
      </h2>
      <ul className="divide-y divide-slate-100">
        {reclamos.map((r) => <TarjetaReclamo key={`${r.partido}-${r.local.marcador}-${r.visitante.marcador}`} reclamo={r} onResuelto={cargar} />)}
      </ul>
    </section>
  );
}
