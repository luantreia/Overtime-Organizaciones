import { useEffect, useState } from 'react';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { asignarCertamen, listCompetenciasByOrganizacion } from '../services/competenciasService';

type Opcion = { _id: string; nombre: string };
const NUEVA = 'nueva';

/** De qué competencia es esta categoría: "Torneo Nacional" reúne a Foam Masculino, Cloth Mixto… */
export default function SelectorCertamen({ competenciaId, organizacionId, actual, onGuardado }: {
  competenciaId: string; organizacionId: string; actual: Opcion | null; onGuardado: () => Promise<unknown>;
}) {
  const { addToast } = useToast();
  const [opciones, setOpciones] = useState<Opcion[]>(actual ? [actual] : []);
  const [elegida, setElegida] = useState(actual?._id ?? '');
  const [nombre, setNombre] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { setElegida(actual?._id ?? ''); setNombre(''); }, [actual?._id]);
  useEffect(() => {
    let vigente = true;
    listCompetenciasByOrganizacion(organizacionId).then((lista) => {
      if (!vigente) return;
      const unicas = new Map(lista.flatMap((c) => (c.certamen ? [[c.certamen._id, c.certamen] as const] : [])));
      setOpciones([...unicas.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
    }).catch(() => { if (vigente) setError('No pudimos traer tus otras competencias.'); });
    return () => { vigente = false; };
  }, [organizacionId, actual?._id]);

  const guardar = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    try {
      await asignarCertamen(competenciaId, elegida === NUEVA ? { nombre: nombre.trim() } : { certamen: elegida || null });
      addToast({ type: 'success', title: 'Guardado' });
      await onGuardado();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar. Probá de nuevo.');
    } finally {
      setGuardando(false);
    }
  };

  const sinCambios = elegida === (actual?._id ?? '') || (elegida === NUEVA && !nombre.trim());
  const campo = 'min-h-[2.75rem] w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900';
  return (
    <form onSubmit={guardar} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
      <h2 className="text-lg font-semibold text-slate-900">¿Es una categoría de algo más grande?</h2>
      <p className="mt-1 text-sm text-slate-600">Por ejemplo, el Torneo Nacional tiene Foam Masculino, Cloth Mixto y otras. Las que elijas juntar se muestran como una sola competencia.</p>
      <div className="mt-4 grid items-end gap-3 md:grid-cols-3">
        <div>
          <label htmlFor="certamen" className="mb-1 block text-xs font-medium text-slate-600">Pertenece a</label>
          <select id="certamen" className={campo} value={elegida} onChange={(e) => setElegida(e.target.value)}>
            <option value="">Ninguna: va sola</option>
            {opciones.map((o) => <option key={o._id} value={o._id}>{o.nombre}</option>)}
            <option value={NUEVA}>Una nueva…</option>
          </select>
        </div>
        {elegida === NUEVA ? (
          <div>
            <label htmlFor="certamen-nombre" className="mb-1 block text-xs font-medium text-slate-600">Nombre de la nueva</label>
            <input id="certamen-nombre" className={campo} maxLength={80} placeholder="Torneo Nacional" value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </div>
        ) : null}
        <div>
          <button type="submit" disabled={sinCambios || guardando} className="min-h-[2.75rem] rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:bg-slate-200 disabled:text-slate-600">
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      </div>
      {error ? <p role="alert" className="mt-3 text-sm text-rose-800">{error}</p> : null}
    </form>
  );
}
