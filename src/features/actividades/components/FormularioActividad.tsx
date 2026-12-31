import { useId, useState, type FormEvent } from 'react';
import { Overlay } from 'overtime-kit';
import SelectorSede, { lugarDe, lugarParaGuardar } from '../../../shared/features/sedes/SelectorSede';
import { ABIERTO_A, DIAS, TIPOS, actualizar, crear, type AbiertoA, type Actividad, type TipoActividad } from '../services/actividadesService';

const CAMPO = 'mt-1 min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-normal text-slate-900';
const ETIQUETA = 'block text-sm font-medium text-slate-700';

const dos = (n: number) => String(n).padStart(2, '0');
const diaLocal = (d: Date) => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
const horaLocal = (d: Date) => `${dos(d.getHours())}:${dos(d.getMinutes())}`;
const diaSiguiente = (dia: string) => {
  const d = new Date(`${dia}T12:00`);
  d.setDate(d.getDate() + 1);
  return diaLocal(d);
};

const inicial = (a: Actividad | null) => {
  const unica = a && !a.semanal ? a : null;
  const [inicio, fin] = unica ? [new Date(unica.fechaInicio), new Date(unica.fechaFin)] : [null, null];
  const base = {
    nombre: a?.nombre ?? '',
    tipo: a?.tipo ?? ('recreativo' as TipoActividad),
    diaSemana: a?.semanal ? a.diaSemana : 'viernes',
    fecha: inicio ? diaLocal(inicio) : '',
    horaInicio: inicio ? horaLocal(inicio) : a?.semanal ? a.horaInicio : '20:00',
    horaFin: fin ? horaLocal(fin) : a?.semanal ? a.horaFin : '22:00',
    varios: false,
    ultimoDia: '',
    abiertoA: a?.abiertoA ?? ('cualquiera' as AbiertoA),
    descripcion: a?.descripcion ?? '',
    visibilidadPublica: a?.visibilidadPublica ?? true,
  };
  // Terminar a la madrugada no es durar dos días.
  if (fin && base.fecha) {
    const termina = diaLocal(fin);
    const deMadrugada = termina === diaSiguiente(base.fecha) && base.horaFin <= base.horaInicio;
    if (termina !== base.fecha && !deMadrugada) return { ...base, varios: true, ultimoDia: termina };
  }
  return base;
};

type Props = { organizacionId: string; actividad: Actividad | null; onCerrar: () => void; onGuardada: () => void };

/** Un solo formulario para lo que pasa un día y lo que se repite todas las semanas. */
export default function FormularioActividad({ organizacionId, actividad, onCerrar, onGuardada }: Props) {
  const id = useId();
  const [v, setV] = useState(() => inicial(actividad));
  const [lugar, setLugar] = useState(() => lugarDe(actividad ?? {}));
  const [semanal, setSemanal] = useState(actividad?.semanal ?? true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const poner = (c: Partial<typeof v>) => setV((p) => ({ ...p, ...c }));

  const varios = !semanal && v.varios;
  const cruza = !varios && !!v.horaInicio && !!v.horaFin && v.horaFin < v.horaInicio;

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!varios && v.horaInicio === v.horaFin) return setError('La hora de fin tiene que ser distinta de la de inicio.');
    const inicio = semanal ? null : new Date(`${v.fecha}T${v.horaInicio}`);
    const fin = semanal ? null : new Date(`${varios ? v.ultimoDia : cruza ? diaSiguiente(v.fecha) : v.fecha}T${v.horaFin}`);
    if (inicio && fin && fin <= inicio) return setError('El último día tiene que ser después del primero.');

    const { sede, ubicacion = '' } = lugarParaGuardar(lugar) as { sede: string | null; ubicacion?: string };
    const comun = {
      nombre: v.nombre.trim(), tipo: v.tipo, sede, ubicacion, abiertoA: v.abiertoA,
      descripcion: v.descripcion.trim(), visibilidadPublica: v.visibilidadPublica,
    };
    const datos = inicio && fin
      ? { ...comun, fechaInicio: inicio.toISOString(), fechaFin: fin.toISOString() }
      : { ...comun, diaSemana: v.diaSemana, horaInicio: v.horaInicio, horaFin: v.horaFin };
    setError('');
    setGuardando(true);
    try {
      await (actividad ? actualizar(semanal, actividad._id, datos) : crear(semanal, organizacionId, datos));
      onGuardada();
    } catch (err) {
      setError((err as Error)?.message || 'No se pudo guardar.');
      setGuardando(false);
    }
  };

  const hora = (campo: 'horaInicio' | 'horaFin', texto: string) => (
    <div>
      <label htmlFor={`${id}-${campo}`} className={ETIQUETA}>{texto}</label>
      <input id={`${id}-${campo}`} type="time" required value={v[campo]} onChange={(e) => poner({ [campo]: e.target.value })} className={CAMPO} />
    </div>
  );

  return (
    <Overlay
      isOpen
      onClose={onCerrar}
      // Un toque afuera no pierde lo escrito.
      closeOnBackdrop={false}
      title={actividad ? 'Editar actividad' : 'Nueva actividad'}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCerrar} className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50">Cancelar</button>
          <button type="submit" form={`${id}-form`} disabled={guardando} className="min-h-[44px] rounded-lg bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50">
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      }
    >
      <form id={`${id}-form`} onSubmit={guardar} className="space-y-4">
        {!actividad && (
          <fieldset>
            <legend className={ETIQUETA}>¿Cuándo pasa?</legend>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {[{ si: true, texto: 'Todas las semanas' }, { si: false, texto: 'Una sola vez' }].map(({ si, texto }) => (
                <label
                  key={texto}
                  className={`flex min-h-[44px] cursor-pointer items-center justify-center rounded-lg border px-2 text-center text-sm font-semibold focus-within:ring-2 focus-within:ring-brand-500 ${
                    semanal === si ? 'border-brand-600 bg-brand-50 text-brand-800' : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <input type="radio" name={`${id}-repite`} className="sr-only" checked={semanal === si} onChange={() => { setSemanal(si); setError(''); }} />
                  {texto}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        <div>
          <label htmlFor={`${id}-nombre`} className={ETIQUETA}>Nombre</label>
          <input id={`${id}-nombre`} required maxLength={100} placeholder="Ej: Dodgeball para principiantes" value={v.nombre} onChange={(e) => poner({ nombre: e.target.value })} className={CAMPO} />
        </div>
        {semanal ? (
          <div>
            <label htmlFor={`${id}-dia`} className={ETIQUETA}>Día</label>
            <select id={`${id}-dia`} value={v.diaSemana} onChange={(e) => poner({ diaSemana: e.target.value })} className={CAMPO}>
              {DIAS.map((d) => <option key={d.valor} value={d.valor}>{d.texto}</option>)}
            </select>
          </div>
        ) : (
          <div>
            <label htmlFor={`${id}-fecha`} className={ETIQUETA}>{varios ? 'Primer día' : 'Día'}</label>
            <input id={`${id}-fecha`} type="date" required value={v.fecha} onChange={(e) => poner({ fecha: e.target.value })} className={CAMPO} />
            <label className="mt-1 flex min-h-[44px] items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" className="h-5 w-5" checked={v.varios} onChange={(e) => poner({ varios: e.target.checked })} />
              Dura más de un día
            </label>
            {varios && (
              <>
                <label htmlFor={`${id}-ultimo`} className={ETIQUETA}>Último día</label>
                <input id={`${id}-ultimo`} type="date" required min={v.fecha} value={v.ultimoDia} onChange={(e) => poner({ ultimoDia: e.target.value })} className={CAMPO} />
              </>
            )}
          </div>
        )}
        <div>
          <div className="grid grid-cols-2 gap-3">
            {hora('horaInicio', 'Empieza')}
            {hora('horaFin', 'Termina')}
          </div>
          {cruza && <p className="mt-1 text-xs text-slate-600">Termina a la madrugada del día siguiente.</p>}
        </div>
        <SelectorSede value={lugar} onChange={setLugar} organizacionId={organizacionId} sinCancha />
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-tipo`} className={ETIQUETA}>Tipo</label>
            <select id={`${id}-tipo`} value={v.tipo} onChange={(e) => poner({ tipo: e.target.value as TipoActividad })} className={CAMPO}>
              {TIPOS.filter((t) => t.valor !== 'jornada' || actividad?.tipo === 'jornada').map((t) => <option key={t.valor} value={t.valor}>{t.texto}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor={`${id}-abierto`} className={ETIQUETA}>¿Quién puede ir?</label>
            <select id={`${id}-abierto`} value={v.abiertoA} onChange={(e) => poner({ abiertoA: e.target.value as AbiertoA })} className={CAMPO}>
              {ABIERTO_A.map((t) => <option key={t.valor} value={t.valor}>{t.texto}</option>)}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor={`${id}-desc`} className={ETIQUETA}>Información (opcional)</label>
          <textarea id={`${id}-desc`} rows={3} maxLength={1000} placeholder="Precio, qué llevar, cómo anotarse…" value={v.descripcion} onChange={(e) => poner({ descripcion: e.target.value })} className={CAMPO} />
        </div>
        <label className="flex min-h-[44px] items-center gap-2 text-sm font-medium text-slate-700">
          <input type="checkbox" className="h-5 w-5 shrink-0" checked={v.visibilidadPublica} onChange={(e) => poner({ visibilidadPublica: e.target.checked })} />
          Mostrar en la página pública
        </label>
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
      </form>
    </Overlay>
  );
}
