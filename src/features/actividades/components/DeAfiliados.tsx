import { useCallback, useEffect, useRef, useState } from 'react';
import { TIPOS, cuando, deAfiliados, ordenDia, type DeAfiliado } from '../services/actividadesService';

/** Lo público de los afiliados, sólo para mirar: sirve para no armar algo encima. Lo maneja cada uno. */
export default function DeAfiliados({ organizacionId }: { organizacionId: string }) {
  const [cargado, setCargado] = useState<{ org: string; items: DeAfiliado[] | null } | null>(null);
  const vigente = useRef(organizacionId);
  vigente.current = organizacionId;

  const cargar = useCallback(async () => {
    const items = await deAfiliados(organizacionId).catch(() => null);
    if (vigente.current === organizacionId) setCargado({ org: organizacionId, items });
  }, [organizacionId]);
  useEffect(() => { void cargar(); }, [cargar]);

  if (cargado?.org !== organizacionId) return null;
  const { items } = cargado;
  if (!items) {
    return (
      <p role="alert" className="text-sm text-slate-700">
        No pudimos cargar lo de tus afiliados.{' '}
        <button type="button" onClick={() => void cargar()} className="min-h-11 font-semibold text-brand-700 underline">Reintentar</button>
      </p>
    );
  }
  if (!items.length) return null;

  const ordenados = [
    ...items.filter((a) => a.semanal).sort((a, b) => ordenDia(a) - ordenDia(b) || (a.semanal && b.semanal ? a.horaInicio.localeCompare(b.horaInicio) : 0)),
    ...items.filter((a) => !a.semanal), // Ya vienen por fecha.
  ];
  return (
    <section aria-labelledby="de-afiliados" className="space-y-2">
      <div>
        <h2 id="de-afiliados" className="text-base font-semibold text-slate-900">De tus afiliados</h2>
        <p className="text-sm text-slate-600">Sólo para mirar: las maneja cada uno.</p>
      </div>
      <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
        {ordenados.map((a) => (
          <li key={a._id} className="px-4 py-3">
            <p className="break-words text-sm font-semibold text-slate-900">{a.nombre}</p>
            <p className="text-sm text-slate-700 first-letter:uppercase">{cuando(a)}</p>
            <p className="break-words text-xs text-slate-600">
              {[`De ${a.de}`, TIPOS.find((t) => t.valor === a.tipo)?.texto, a.sede?.nombre || a.ubicacion || 'Lugar a confirmar'].filter(Boolean).join(' · ')}
            </p>
          </li>
        ))}
      </ul>
    </section>
  );
}
