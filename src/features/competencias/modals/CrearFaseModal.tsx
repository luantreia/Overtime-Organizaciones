import { useState } from 'react';
import ModalBase from '../../../shared/components/ModalBase/ModalBase';

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    nombre: string;
    descripcion?: string;
    tipo?: 'grupo' | 'liga' | 'playoff' | 'promocion' | 'otro';
    orden?: number;
    fechaInicio?: string;
    fechaFin?: string;
    numeroClasificados?: number;
    faseOrigenA?: string;
    faseOrigenB?: string;
  }) => void | Promise<void>;
};

/** Qué es cada tipo, en una línea: el select mostraba sólo la palabra y "grupo" se confundía con los grupos de adentro. */
const TIPOS: { valor: 'liga' | 'grupo' | 'playoff' | 'promocion' | 'otro'; etiqueta: string; ayuda: string }[] = [
  { valor: 'liga', etiqueta: 'Liga', ayuda: 'Todos contra todos en una sola tabla.' },
  { valor: 'grupo', etiqueta: 'Grupos', ayuda: 'Los equipos se reparten en varios grupos, cada uno con su tabla; los mejores clasifican.' },
  { valor: 'playoff', etiqueta: 'Playoff', ayuda: 'Eliminación directa: el que pierde queda afuera.' },
  { valor: 'promocion', etiqueta: 'Promoción', ayuda: 'Cruces entre equipos de dos divisiones para subir o bajar.' },
  { valor: 'otro', etiqueta: 'Otro', ayuda: 'Partidos sueltos, sin tabla ni llave.' },
];

export default function CrearFaseModal({ isOpen, onClose, onSubmit }: Props) {
  const [nombre, setNombre] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [tipo, setTipo] = useState<'grupo' | 'liga' | 'playoff' | 'promocion' | 'otro' | ''>('');
  const [orden, setOrden] = useState<number>(0);
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const [numeroClasificados, setNumeroClasificados] = useState<string>('');
  const [faseOrigenA, setFaseOrigenA] = useState('');
  const [faseOrigenB, setFaseOrigenB] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorNombre, setErrorNombre] = useState(false);
  const ayudaTipo = TIPOS.find((t) => t.valor === tipo)?.ayuda;

  const crear = async () => {
    if (!nombre.trim()) { setErrorNombre(true); return; }
    setSaving(true);
    try {
      await onSubmit({
        nombre,
        descripcion: descripcion || undefined,
        tipo: tipo || undefined,
        orden,
        fechaInicio: fechaInicio || undefined,
        fechaFin: fechaFin || undefined,
        numeroClasificados: numeroClasificados ? Number(numeroClasificados) : undefined,
        faseOrigenA: faseOrigenA || undefined,
        faseOrigenB: faseOrigenB || undefined,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalBase
      isOpen={isOpen}
      onClose={onClose}
      title="Crear fase"
      size="md"
      bodyClassName="p-4 sm:p-5"
      contentClassName="pt-2"
      footer={
        <div className="flex justify-end gap-2 pb-1">
          <button type="button" onClick={onClose} className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancelar</button>
          <button type="button" disabled={saving} onClick={() => void crear()} className="inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">{saving ? 'Creando…' : 'Crear'}</button>
        </div>
      }
    >
        <div className="space-y-3">
          <div>
            <label htmlFor="crearfasemodal-nombre" className="mb-1 block text-xs font-medium text-slate-600">Nombre</label>
            <input id="crearfasemodal-nombre" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" placeholder="Ej: Fase regular, Playoffs" aria-invalid={errorNombre} aria-describedby={errorNombre ? 'crearfasemodal-nombre-error' : undefined} value={nombre} onChange={(e)=>{ setNombre(e.target.value); setErrorNombre(false); }} />
            {errorNombre ? <p id="crearfasemodal-nombre-error" className="mt-1 text-xs font-medium text-rose-600">Poné un nombre para la fase.</p> : null}
          </div>
          <div className="grid gap-2 md:grid-cols-3">
            <div>
              <label htmlFor="crearfasemodal-tipo" className="mb-1 block text-xs font-medium text-slate-600">Tipo</label>
              <select id="crearfasemodal-tipo" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" value={tipo} onChange={(e)=>setTipo(e.target.value as any)}>
                <option value="">Elegí un formato</option>
                {TIPOS.map((t) => <option key={t.valor} value={t.valor}>{t.etiqueta}</option>)}
              </select>
            </div>
            <div className="md:col-span-2 self-end pb-2 text-xs text-slate-600">{ayudaTipo ?? 'El formato define si hay tabla de posiciones, llave o partidos sueltos.'}</div>
            <div>
              <label htmlFor="crearfasemodal-fecha-inicio" className="mb-1 block text-xs font-medium text-slate-600">Fecha inicio</label>
              <input id="crearfasemodal-fecha-inicio" type="date" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" value={fechaInicio} onChange={(e)=>setFechaInicio(e.target.value)} />
            </div>
            <div>
              <label htmlFor="crearfasemodal-fecha-fin" className="mb-1 block text-xs font-medium text-slate-600">Fecha fin</label>
              <input id="crearfasemodal-fecha-fin" type="date" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" value={fechaFin} onChange={(e)=>setFechaFin(e.target.value)} />
            </div>
            {tipo === 'grupo' ? (
            <div>
              <label htmlFor="crearfasemodal-clasificados-solo-grupo" className="mb-1 block text-xs font-medium text-slate-600">Cuántos clasifican por grupo</label>
              <input id="crearfasemodal-clasificados-solo-grupo" type="number" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" value={numeroClasificados} onChange={(e)=>setNumeroClasificados(e.target.value)} />
            </div>
            ) : null}
          </div>
          <details>
            <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-brand-700">Más opciones</summary>
            <div className="grid gap-2 md:grid-cols-3">
            <div>
              <label htmlFor="crearfasemodal-orden" className="mb-1 block text-xs font-medium text-slate-600">Orden</label>
              <input id="crearfasemodal-orden" type="number" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" value={orden} onChange={(e)=>setOrden(Number(e.target.value))} />
            </div>
            <div>
              <label htmlFor="crearfasemodal-fase-origen-a-opcional" className="mb-1 block text-xs font-medium text-slate-600">Fase de origen A</label>
              <input id="crearfasemodal-fase-origen-a-opcional" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" value={faseOrigenA} onChange={(e)=>setFaseOrigenA(e.target.value)} />
            </div>
            <div>
              <label htmlFor="crearfasemodal-fase-origen-b-opcional" className="mb-1 block text-xs font-medium text-slate-600">Fase de origen B</label>
              <input id="crearfasemodal-fase-origen-b-opcional" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" value={faseOrigenB} onChange={(e)=>setFaseOrigenB(e.target.value)} />
            </div>
            </div>
          <div className="mt-2">
            <label htmlFor="crearfasemodal-descripcion" className="mb-1 block text-xs font-medium text-slate-600">Descripción</label>
            <textarea id="crearfasemodal-descripcion" className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm" rows={2} value={descripcion} onChange={(e)=>setDescripcion(e.target.value)} />
          </div>
          </details>
        </div>
    </ModalBase>
  );
}
