import { useEffect, useId, useMemo, useState, type FormEvent } from 'react';
import ModalBase from '../../shared/components/ModalBase/ModalBase';
import { diaPartido, fechaParaGuardar, horaPartido } from '../../shared/utils/fechaPartido';
import { SedeService, idDe, type Sede } from '../sedes/services/sedeService';
import { BTN_PRI, BTN_SEC, CAMPO, SELECTOR, ETIQUETA } from './estilos';
import type { DatosJornada, Jornada, Lugar } from './jornadasService';

type Editado = Lugar & { clave: number; desde: number | null; /** Escribe el lugar a mano. */ aMano: boolean };
const OTRO = 'otro';
let proxima = 0;
const vacio = (): Editado => ({ clave: (proxima += 1), sede: null, ubicacion: '', canchas: [], desde: null, aMano: false });

type Props = { organizacionId: string; jornada: Jornada | null; /** Para una nueva: suele ser siempre el mismo. */ nombreInicial?: string; onCerrar: () => void; onGuardar: (datos: DatosJornada) => Promise<void> };

/** Día, hora, cuánto ocupa cada partido y en qué sedes, con las canchas de cada una. */
export default function FormularioJornada({ organizacionId, jornada, nombreInicial = '', onCerrar, onGuardar }: Props) {
  const id = useId();
  const [nombre, setNombre] = useState(jornada?.nombre ?? nombreInicial);
  const [dia, setDia] = useState(jornada ? diaPartido(jornada.fechaInicio) : '');
  const [hora, setHora] = useState(jornada ? horaPartido(jornada.fechaInicio) ?? '' : '10:00');
  const [minutos, setMinutos] = useState(String(jornada?.minutosPorPartido ?? 40));
  const [lugares, setLugares] = useState<Editado[]>(() => (jornada?.lugares.length
    ? jornada.lugares.map((l, desde) => ({ ...vacio(), ...l, desde, aMano: !l.sede && !!l.ubicacion })) : [vacio()]));
  const [sedes, setSedes] = useState<Sede[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let vigente = true;
    SedeService.getAll().then((s) => vigente && setSedes([...s].sort((a, b) => a.nombre.localeCompare(b.nombre)))).catch(() => vigente && setFallo(true));
    return () => { vigente = false; };
  }, []);
  const [propias, otras] = useMemo(() => {
    const esPropia = (s: Sede) => idDe(s.organizacion) === organizacionId || (s.compartidaCon ?? []).some((c) => idDe(c.organizacion) === organizacionId);
    return [(sedes ?? []).filter(esPropia), (sedes ?? []).filter((s) => !esPropia(s))];
  }, [sedes, organizacionId]);

  const cambiar = (clave: number, c: Partial<Editado>) => { setError(''); setLugares((ls) => ls.map((l) => (l.clave === clave ? { ...l, ...c } : l))); };
  const elegirSede = (l: Editado, valor: string) => {
    if (valor === OTRO) return cambiar(l.clave, { sede: null, ubicacion: '', canchas: [], aMano: true });
    const sede = sedes?.find((s) => s.id === valor);
    // Arranca con todas sus canchas: es lo que hay para repartir los partidos.
    return cambiar(l.clave, { sede: sede?.id ?? null, ubicacion: sede?.nombre ?? '', canchas: sede?.canchas ?? [], aMano: false });
  };

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    const sinElegir = lugares.find((l) => !l.sede && !l.ubicacion.trim());
    if (sinElegir && lugares.length > 1) return setError('Elegí cuál es cada sede.');
    const sinCanchas = lugares.find((l) => (sedes?.find((s) => s.id === l.sede)?.canchas?.length ?? 0) > 0 && !l.canchas.length);
    if (sinCanchas) return setError(`Marcá al menos una cancha de ${sinCanchas.ubicacion}.`);
    setGuardando(true);
    setError('');
    try {
      await onGuardar({
        nombre: nombre.trim(), fechaInicio: fechaParaGuardar(dia, hora), minutosPorPartido: Number(minutos),
        lugares: lugares.map(({ sede, ubicacion, canchas, desde }) => ({ sede, ubicacion: ubicacion.trim(), canchas, desde })),
      });
    } catch (err) {
      setError((err as Error)?.message || 'No se pudo guardar. Probá de nuevo.');
      setGuardando(false);
    }
    return undefined;
  };

  return (
    <ModalBase
      isOpen
      onClose={onCerrar}
      title={jornada ? 'Editar jornada' : 'Nueva jornada'}
      size="md"
      bodyClassName="p-4 sm:p-5"
      footer={
        <div className="flex justify-end gap-2 px-4 pb-1 sm:px-5">
          <button type="button" className={BTN_SEC} onClick={onCerrar}>Cancelar</button>
          <button type="submit" form={`${id}-form`} className={BTN_PRI} disabled={guardando}>{guardando ? 'Guardando…' : jornada ? 'Guardar' : 'Crear jornada'}</button>
        </div>
      }
    >
      <form id={`${id}-form`} onSubmit={(e) => void guardar(e)} className="space-y-4">
        {error && <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        <div>
          <label htmlFor={`${id}-nombre`} className={ETIQUETA}>Nombre</label>
          <input id={`${id}-nombre`} value={nombre} maxLength={100} placeholder="Ej.: Jornada de Liga Dodgeball Buenos Aires" onChange={(e) => setNombre(e.target.value)} className={`${CAMPO} mt-1 w-full`} />
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="col-span-2 sm:col-span-1">
            <label htmlFor={`${id}-dia`} className={ETIQUETA}>Día</label>
            <input id={`${id}-dia`} type="date" required value={dia} onChange={(e) => setDia(e.target.value)} className={`${CAMPO} mt-1 w-full`} />
          </div>
          <div>
            <label htmlFor={`${id}-hora`} className={ETIQUETA}>Primer partido</label>
            <input id={`${id}-hora`} type="time" required value={hora} onChange={(e) => setHora(e.target.value)} className={`${CAMPO} mt-1 w-full`} />
          </div>
          <div>
            <label htmlFor={`${id}-minutos`} className={ETIQUETA}>Minutos por partido</label>
            <input id={`${id}-minutos`} type="number" required min={5} max={240} step={5} value={minutos} onChange={(e) => setMinutos(e.target.value)} className={`${CAMPO} mt-1 w-full`} />
          </div>
        </div>
        <p className="text-sm text-slate-600">
          {jornada ? 'Si cambiás el día o una sede, sus partidos se mueven con la jornada.' : 'Contá también el tiempo entre un partido y otro.'}
        </p>

        {fallo && <p role="status" className="text-sm text-amber-800">No pudimos cargar las sedes. Podés escribir el lugar.</p>}
        {lugares.map((l, i) => {
          const sede = sedes?.find((s) => s.id === l.sede);
          const canchas = sede?.canchas ?? [];
          const usada = (s: Sede) => lugares.some((x) => x.clave !== l.clave && x.sede === s.id);
          const opciones = (lista: Sede[]) => lista.filter((s) => !usada(s)).map((s) => (
            <option key={s.id} value={s.id}>{s.nombre}{s.canchas?.length ? ` (${s.canchas.length} ${s.canchas.length === 1 ? 'cancha' : 'canchas'})` : ''}</option>
          ));
          const quien = lugares.length > 1 ? `Sede ${i + 1}` : 'Sede';
          return (
            <fieldset key={l.clave} className="space-y-3 rounded-xl border border-slate-200 p-3">
              <legend className="px-1 text-sm font-semibold text-slate-900">{quien}</legend>
              <div className="flex items-center gap-2">
                <select aria-label={quien} value={l.aMano ? OTRO : l.sede ?? ''} onChange={(e) => elegirSede(l, e.target.value)} className={`${SELECTOR} min-w-0 flex-1`}>
                  <option value="">A confirmar</option>
                  {l.sede && !sede && <option value={l.sede}>{l.ubicacion}</option>}
                  {propias.length > 0 && <optgroup label="Tus sedes">{opciones(propias)}</optgroup>}
                  {otras.length > 0 && <optgroup label={propias.length ? 'Otras sedes' : 'Sedes'}>{opciones(otras)}</optgroup>}
                  <option value={OTRO}>Otro lugar (escribirlo)</option>
                </select>
                {lugares.length > 1 && (
                  <button type="button" aria-label={`Quitar ${quien.toLowerCase()}`} onClick={() => setLugares((ls) => ls.filter((x) => x.clave !== l.clave))} className="min-h-11 px-2 text-sm font-semibold text-rose-700 hover:underline">Quitar</button>
                )}
              </div>
              {l.aMano && <input aria-label={`Lugar de ${quien.toLowerCase()}`} value={l.ubicacion} onChange={(e) => cambiar(l.clave, { ubicacion: e.target.value })} className={`${CAMPO} w-full`} />}
              {canchas.length > 0 ? (
                <div role="group" aria-label={`Canchas de ${sede?.nombre}`} className="flex flex-wrap gap-x-4">
                  {canchas.map((c) => (
                    <label key={c} className="flex min-h-11 items-center gap-2 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        className="h-5 w-5 rounded border-slate-300"
                        checked={l.canchas.includes(c)}
                        onChange={(e) => cambiar(l.clave, { canchas: canchas.filter((x) => (x === c ? e.target.checked : l.canchas.includes(x))) })}
                      />
                      {c}
                    </label>
                  ))}
                </div>
              ) : (
                <label className="flex items-center gap-3 text-sm text-slate-700">
                  Canchas a la vez
                  <select value={Math.max(1, l.canchas.length)} onChange={(e) => cambiar(l.clave, { canchas: Number(e.target.value) > 1 ? Array.from({ length: Number(e.target.value) }, (_, n) => `Cancha ${n + 1}`) : [] })} className={SELECTOR}>
                    {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                </label>
              )}
            </fieldset>
          );
        })}
        {lugares.length < 6 && <button type="button" className={BTN_SEC} onClick={() => setLugares((ls) => [...ls, vacio()])}>+ Sumar otra sede</button>}
      </form>
    </ModalBase>
  );
}
