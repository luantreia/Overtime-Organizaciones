import { useCallback, useEffect, useRef, useState } from 'react';
import { Overlay } from 'overtime-kit';
import { useToast } from '../../../shared/components/Toast/ToastProvider';
import { BTN_PRI, BTN_SEC, SELECTOR } from '../../jornadas/estilos';
import { confirmarMovimientos, getMovimientos, guardarReglas, type Afectado, type EquipoMovido, type Movimientos } from '../services/movimientosService';
import CamposReglas from './CamposReglas';
import { REGLAS_POR_DEFECTO, noAlcanzan, resumenReglas, type Reglas, type Tamano } from './reglas';

type Props = {
  fase: { _id: string; nombre?: string };
  /** Las de este torneo, de arriba hacia abajo. */
  divisiones: Tamano[];
  /** ¿La temporada tiene una fase de promoción? */
  hayPromocion: boolean;
  onClose: () => void;
  onCambio?: () => void | Promise<void>;
};
const NO_SIGUE = 'no-sigue';
const FLECHA: Partial<Record<NonNullable<EquipoMovido['cambio']>, string>> = { asciende: '↑ ', desciende: '↓ ' };
const aviso = 'rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900';
const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : 'Probá de nuevo.');
const lista = (nombres: string[]) => nombres.join(nombres.length === 2 ? ' y ' : ', ');

/** Las reglas de ascenso de un torneo y el paso de cada equipo al que sigue: se revisa, se corrige y se confirma. */
export default function MovimientosModal({ fase, divisiones, hayPromocion, onClose, onCambio }: Props) {
  const { addToast } = useToast();
  const [datos, setDatos] = useState<Movimientos | null>(null);
  const [fallo, setFallo] = useState<string | null>(null);
  /** No null: se están editando. */
  const [reglas, setReglas] = useState<Reglas | null>(null);
  const [afectados, setAfectados] = useState<Afectado[] | null>(null);
  const [bajas, setBajas] = useState<string[]>([]);
  const [aMano, setAMano] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const traer = useCallback(async (conBajas: string[]) => {
    setDatos(await getMovimientos(fase._id, conBajas));
  }, [fase._id]);

  const abrir = useCallback(async () => {
    setFallo(null);
    try {
      let d = await getMovimientos(fase._id);
      const { confirmado } = d;
      if (confirmado && d.resultado) {
        // Ya confirmado: se vuelve a mostrar con las bajas y las correcciones que se hicieron.
        const yaBajas = new Set(d.resultado.equipos.filter((e) => e.cambio === 'baja').map((e) => e.equipo));
        const suyas = confirmado.equipos.filter((e) => !e.a && !yaBajas.has(e.equipo)).map((e) => e.equipo);
        if (suyas.length) d = await getMovimientos(fase._id, suyas);
        const empatados = new Set(d.resultado?.empates.flatMap((e) => e.equipos));
        const calculado = new Map(d.resultado?.equipos.map((e) => [e.equipo, e.a]));
        setBajas(suyas);
        setAMano(Object.fromEntries(confirmado.equipos.filter((e) => e.a && (empatados.has(e.equipo) || calculado.get(e.equipo) !== e.a)).map((e) => [e.equipo, e.a as string])));
      }
      setDatos(d);
      if (!d.reglas) setReglas(REGLAS_POR_DEFECTO);
    } catch (e) {
      setFallo(mensajeDe(e));
    }
  }, [fase._id]);
  useEffect(() => { void abrir(); }, [abrir]);

  // En el celular la alerta aparece debajo de lo que se está mirando.
  const alerta = useRef<HTMLDivElement>(null);
  useEffect(() => { if (afectados) alerta.current?.scrollIntoView?.({ block: 'nearest' }); }, [afectados]);

  const resultado = datos?.resultado ?? null;
  const nombre = new Map(resultado?.equipos.map((e) => [e.equipo, e.nombre ?? 'Equipo']));
  const empatados = new Set(resultado?.empates.flatMap((e) => e.equipos));
  /** '' = todavía hay que elegir. */
  const destinoDe = (e: EquipoMovido) => {
    if (e.cambio === 'baja') return NO_SIGUE;
    return aMano[e.equipo] ?? (e.cambio === 'a_definir' || empatados.has(e.equipo) ? '' : e.a ?? '');
  };
  const sinLugar = new Set(resultado?.equipos.filter((e) => !destinoDe(e)).map((e) => e.equipo));
  // Una promoción sin definir ocupa un lugar en cada una de las dos divisiones.
  const enJuego = (division: string) => resultado?.promocion.filter((c) => c.divisiones.includes(division) && sinLugar.has(c.arriba) && sinLugar.has(c.abajo)).length ?? 0;
  const cuantos = resultado?.divisiones.map((d) => ({ ...d, quedan: resultado.equipos.filter((e) => destinoDe(e) === d.nombre).length + enJuego(d.nombre) })) ?? [];

  const mover = (e: EquipoMovido, destino: string) => {
    setError(null);
    const { [e.equipo]: _sale, ...resto } = aMano;
    const seBaja = destino === NO_SIGUE;
    const estaba = bajas.includes(e.equipo);
    const nuevas = seBaja ? [...bajas, e.equipo] : bajas.filter((x) => x !== e.equipo);
    if (!seBaja && !estaba) {
      setAMano({ ...aMano, [e.equipo]: destino });
      return;
    }
    // Una baja corre a los demás: se vuelve a calcular.
    setOcupado(true);
    traer(nuevas)
      .then(() => { setBajas(nuevas); setAMano(seBaja ? resto : { ...resto, [e.equipo]: destino }); })
      .catch((err) => setError(mensajeDe(err)))
      .finally(() => setOcupado(false));
  };

  const editarReglas = (r: Reglas | null) => { setReglas(r); setAfectados(null); setError(null); };

  const guardar = async () => {
    if (!reglas) return;
    setOcupado(true);
    setError(null);
    try {
      await guardarReglas(fase._id, reglas, !!afectados);
      // Con otras reglas, las correcciones de antes ya no corresponden.
      setAMano({});
      await traer(bajas);
      editarReglas(null);
      addToast({ type: 'success', title: 'Reglas guardadas' });
      void onCambio?.();
    } catch (e) {
      const { codigo, afectados: quienes } = (e as { details?: { codigo?: string; afectados?: Afectado[] } }).details ?? {};
      if (codigo === 'CONFIRMAR') setAfectados(quienes ?? []);
      else setError(mensajeDe(e));
    } finally {
      setOcupado(false);
    }
  };

  const confirmar = async () => {
    setOcupado(true);
    setError(null);
    try {
      const { proximo } = await confirmarMovimientos(fase._id, { bajas, ubicaciones: Object.entries(aMano).map(([equipo, division]) => ({ equipo, division })) });
      addToast({
        type: 'success', title: 'Divisiones confirmadas',
        message: proximo ? `${proximo.nombre} ya tiene a cada equipo en su división.` : 'Cuando armes la próxima edición, cada equipo arranca donde quedó.',
      });
      void onCambio?.();
      onClose();
    } catch (e) {
      setError(mensajeDe(e));
      setOcupado(false);
    }
  };

  const sinElegir = sinLugar.size;
  const falta = !datos?.tablaCerrada ? 'Vas a poder confirmarlo cuando cierres la tabla.'
    : sinElegir ? `Falta elegir la división de ${sinElegir === 1 ? '1 equipo' : `${sinElegir} equipos`}.` : null;
  const problema = reglas ? noAlcanzan(reglas, divisiones) : null;

  const pie = !datos ? undefined : (
    <div className="space-y-2">
      {error ? <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
      <div className="flex items-center justify-end gap-2">
        {reglas ? (
          <>
            <button type="button" disabled={ocupado} onClick={() => (datos.reglas ? editarReglas(null) : onClose())} className={BTN_SEC}>Cancelar</button>
            <button type="button" disabled={ocupado || !!problema} onClick={() => void guardar()} className={BTN_PRI}>{ocupado ? 'Guardando…' : afectados ? 'Cambiarlas igual' : 'Guardar reglas'}</button>
          </>
        ) : (
          <>
            <p id="movimientos-falta" aria-live="polite" className="min-w-0 flex-1 text-xs text-slate-600">{falta ?? ''}</p>
            <button type="button" disabled={ocupado || !!falta} aria-describedby="movimientos-falta" onClick={() => void confirmar()} className={`${BTN_PRI} shrink-0`}>{datos.confirmado ? 'Confirmar de nuevo' : 'Confirmar'}</button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <Overlay isOpen onClose={onClose} size="xl" title="Ascensos y descensos" subtitle={fase.nombre} footer={pie}>
      {fallo ? (
        <p role="alert" className="text-sm text-slate-700">{fallo}{' '}
          <button type="button" onClick={() => void abrir()} className="min-h-11 font-semibold text-brand-700 underline">Reintentar</button>
        </p>
      ) : !datos ? <p role="status" className="text-sm text-slate-600">Cargando…</p> : null}

      {datos && reglas ? (
        <div className="space-y-4">
          <CamposReglas reglas={reglas} divisiones={divisiones} onChange={editarReglas} />
          {reglas.promocion > 0 && !hayPromocion ? <p className={aviso}>Esta temporada no tiene una fase de promoción. Creala con «Nueva fase» para que podamos armar esos partidos.</p> : null}
          {afectados ? (
            <div ref={alerta} role="alert" className="rounded-xl border-2 border-amber-400 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <p className="font-semibold">El torneo ya empezó</p>
              <p>{afectados.length ? 'Con la tabla de hoy, estos equipos cambian de lugar. Alguno puede sentirse perjudicado:' : 'Con la tabla de hoy nadie cambia de lugar, pero los equipos venían jugando con otras reglas.'}</p>
              <ul className="mt-2 space-y-1">
                {afectados.map((a) => <li key={a.equipo}><strong>{a.nombre ?? 'Equipo'}</strong>: antes {a.antes ?? 'sin definir'}, ahora {a.despues ?? 'sin definir'}</li>)}
              </ul>
              <p className="mt-2">Queda registrado quién lo cambió. Les avisamos a los equipos y la tabla pública dice qué cambió.</p>
            </div>
          ) : null}
        </div>
      ) : null}

      {datos && !reglas && resultado ? (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-x-3">
            <p className="text-sm text-slate-700">{resumenReglas(datos.reglas!)}.</p>
            <button type="button" onClick={() => editarReglas(datos.reglas)} className="min-h-11 text-sm font-semibold text-brand-700 hover:underline">Cambiar reglas</button>
          </div>
          <p className="text-sm font-semibold text-slate-900">
            {datos.proximo ? `Así pasan a ${datos.proximo.nombre}` : 'Así pasan a la próxima edición'}
            {datos.tablaCerrada ? null : <span className="font-normal text-slate-600"> si la tabla termina como hoy{datos.partidosPendientes ? `. ${datos.partidosPendientes === 1 ? 'Falta 1 partido' : `Faltan ${datos.partidosPendientes} partidos`}` : ''}</span>}
          </p>
          <ul aria-label="Cuántos quedan" className="flex flex-wrap gap-2" aria-live="polite">
            {cuantos.map((d) => <li key={d.nombre} className="rounded-lg bg-slate-100 px-3 py-1.5 text-sm text-slate-900"><strong>{d.nombre}</strong>: {d.habia === d.quedan ? `sigue con ${d.quedan}` : `de ${d.habia} a ${d.quedan}`}</li>)}
          </ul>

          {resultado.promocion.length ? (
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Promoción</h3>
              <ul className="text-sm text-slate-700">
                {resultado.promocion.map((c) => (
                  <li key={`${c.arriba}${c.abajo}`}>{nombre.get(c.arriba)} ({c.divisiones[0]}) y {nombre.get(c.abajo)} ({c.divisiones[1]}): {
                    c.ganador ? `ganó ${nombre.get(c.ganador)}` : c.falta === 'desempate' ? 'empataron, falta cargar el desempate' : 'falta jugarla'}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {resultado.crucesDistintos ? <p className={aviso}>La promoción que se jugó no es la que salía de la tabla. Tomamos lo que se jugó.</p> : null}
          {resultado.empates.map((e) => <p key={e.equipos.join()} className={aviso}>{lista(e.equipos.map((x) => nombre.get(x) ?? ''))} terminaron iguales en todo en {e.division}. Elegí vos a qué división va cada uno.</p>)}
          {resultado.lugaresSinCubrir.map((l) => (
            <p key={l.division} className={aviso}>En {l.division} {l.lugares === 1 ? 'queda 1 lugar' : `quedan ${l.lugares} lugares`} sin cubrir{l.esperaPromocion ? ' hasta que se juegue la promoción' : ''}.</p>
          ))}

          {[...resultado.divisiones.map((d) => d.nombre), null].map((d) => {
            const suyos = resultado.equipos.filter((e) => e.de === d);
            return suyos.length ? (
              <section key={d ?? 'nuevos'} aria-label={d ? `Jugaron en ${d}` : 'Nuevos'}>
                <h3 className="text-sm font-semibold text-slate-900">{d ? `Jugaron en ${d}` : 'Nuevos'}</h3>
                <ul className="mt-1 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                  {suyos.map((e) => {
                    const destino = destinoDe(e);
                    const corregido = aMano[e.equipo] !== undefined && aMano[e.equipo] !== e.a;
                    // Una baja que ya se hizo desde la inscripción no se deshace acá.
                    const fija = e.cambio === 'baja' && !bajas.includes(e.equipo);
                    return (
                      <li key={e.equipo} className="flex items-center gap-2 py-1 pl-3 pr-1.5">
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-slate-900">{e.nombre ?? 'Equipo'}</span>
                          <span className="block text-xs text-slate-600">{corregido ? 'Ubicado por la organización' : `${(e.cambio && FLECHA[e.cambio]) ?? ''}${e.motivo}`}</span>
                        </span>
                        {fija ? <span className="inline-flex min-h-11 items-center px-3 text-sm text-slate-600">Se bajó</span> : (
                          <select aria-label={`A dónde va ${e.nombre ?? 'el equipo'}`} disabled={ocupado} value={destino} onChange={(ev) => mover(e, ev.target.value)}
                            className={`${SELECTOR} shrink-0 font-semibold ${destino ? '' : '!border-2 !border-amber-500'}`}>
                            {destino ? null : <option value="" disabled>{e.cambio === 'a_definir' ? 'A definir' : 'Elegí'}</option>}
                            {resultado.divisiones.map((x) => <option key={x.nombre} value={x.nombre}>{x.nombre}</option>)}
                            <option value={NO_SIGUE}>No sigue</option>
                          </select>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null;
          })}
          {datos.confirmado ? <p className="text-xs text-slate-600">Ya estaba confirmado. Podés corregirlo mientras lo que sigue no tenga partidos armados.</p> : null}
        </div>
      ) : null}
    </Overlay>
  );
}
