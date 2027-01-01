import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import SinOrganizacion from '../../../shared/components/SinOrganizacion/SinOrganizacion';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import { crearEdicion, getDatosEdicion, listEquiposParaAlta, type DatosEdicion, type EquipoOpcion, type ResultadoEdicion } from '../services/altaGuiadaService';
import { armaFixture, avisoSinDefinir, avisoZonasVacias, fixturePosible, type Borrador } from '../altaGuiada/reglas';
import {
  DURACIONES, PASOS_EDICION, alternarCategoria, armarPedidoEdicion, cambiarCategoria, categoriaCompleta, datosDe, edicionDesde, edicionVacia, elegidas,
  faltaEnCategoria, ofrecidas, pasoPermitidoEdicion, queFaltaEdicion, type BorradorEdicion, type Clave, type PasoEdicion,
} from '../altaGuiada/edicion';
import { Fichas, Hecho, MarcoAsistente, campo, principal, secundario } from '../altaGuiada/piezas';
import { PasoComo, PasoCuando, PasoRevisar, nombreFormato } from '../altaGuiada/Pasos';
import PasoQuienes from '../altaGuiada/PasoQuienes';

const TITULOS: Record<PasoEdicion, string> = {
  cuales: '¿Qué categorías se juegan?',
  cuando: '¿Cuándo se juega?',
  categorias: 'Revisá cada categoría',
};
/** Lo que se puede cambiar de una categoría. */
const DETALLE = ['como', 'quienes', 'revisar'] as const;
type Detalle = (typeof DETALLE)[number];
const TITULO_DETALLE: Record<Detalle, string> = { como: '¿Cómo se juega?', quienes: '¿Qué equipos juegan?', revisar: 'Así queda' };

const clave = (orgId: string) => `overtime_alta_edicion:${orgId}`;
const leerBorrador = (orgId: string): BorradorEdicion | null => {
  try {
    const b = JSON.parse(sessionStorage.getItem(clave(orgId)) ?? 'null');
    return b?.temporada && b.categorias ? b : null;
  } catch {
    return null;
  }
};
const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export default function AltaEdicionPage() {
  const { organizacionSeleccionada } = useOrganizacion();
  const [params] = useSearchParams();
  if (!organizacionSeleccionada?.permisos) return <SinOrganizacion />;
  const certamenId = params.get('certamen');
  return <Asistente key={`${organizacionSeleccionada.id}:${certamenId}`} organizacion={organizacionSeleccionada} certamenId={certamenId} />;
}

/** Arma de una vez todas las categorías de una competencia: las fechas son de todas, y cada una tiene su formato y sus equipos. */
function Asistente({ organizacion, certamenId }: {
  organizacion: NonNullable<ReturnType<typeof useOrganizacion>['organizacionSeleccionada']>; certamenId: string | null;
}) {
  const [params, setParams] = useSearchParams();
  // Sólo sirve el borrador de esta misma competencia.
  const [b, setB] = useState<BorradorEdicion>(() => {
    const guardado = leerBorrador(organizacion.id);
    return guardado?.certamenId === certamenId ? guardado : edicionVacia();
  });
  const [datos, setDatos] = useState<DatosEdicion | null>(null);
  const [equipos, setEquipos] = useState<EquipoOpcion[] | null>(null);
  const [errorEquipos, setErrorEquipos] = useState(false);
  const [falloDatos, setFalloDatos] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState<ResultadoEdicion | null>(null);
  const retomado = useRef(b.certamenId === certamenId && certamenId !== null);

  const cargando = !!certamenId && !datos;
  const { creaCompetencias } = organizacion.permisos!;

  const cargarDatos = useCallback(() => {
    if (!certamenId) return;
    setFalloDatos(null);
    getDatosEdicion(certamenId).then((d) => {
      setDatos(d);
      if (!retomado.current) setB(edicionDesde(d));
    }).catch((e) => setFalloDatos(e instanceof Error ? e.message : 'No pudimos traer esta competencia.'));
  }, [certamenId]);
  const cargarEquipos = useCallback(() => {
    setErrorEquipos(false);
    listEquiposParaAlta(organizacion.id).then(setEquipos).catch(() => setErrorEquipos(true));
  }, [organizacion.id]);
  useEffect(() => { cargarDatos(); cargarEquipos(); }, [cargarDatos, cargarEquipos]);
  useEffect(() => {
    if (!listo && !cargando) sessionStorage.setItem(clave(organizacion.id), JSON.stringify(b));
  }, [b, listo, cargando, organizacion.id]);

  const paso = cargando ? 'cuales' : pasoPermitidoEdicion(params.get('paso'), b, datos);
  const indice = PASOS_EDICION.indexOf(paso);
  const falta = queFaltaEdicion(paso, b, datos);
  const claves = elegidas(b);
  const abierta: Clave | null = paso === 'categorias' && claves.includes(params.get('cat') ?? '') ? params.get('cat') : null;
  const detalle: Detalle = abierta && !faltaEnCategoria(b, datos, abierta) ? DETALLE.find((d) => d === params.get('ver')) ?? 'como' : 'como';

  const irA = (destino: PasoEdicion, cat?: Clave, ver?: Detalle) => {
    setError(null);
    setParams({ ...(certamenId ? { certamen: certamenId } : {}), paso: destino, ...(cat ? { cat, ver: ver ?? 'como' } : {}) });
  };

  const crear = async () => {
    setCreando(true);
    setError(null);
    try {
      const r = await crearEdicion(armarPedidoEdicion(b, datos, organizacion));
      sessionStorage.removeItem(clave(organizacion.id));
      setListo(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo crear. Probá de nuevo.');
    } finally {
      setCreando(false);
    }
  };

  const nombre = b.nombre.trim();
  const marco = { indice, total: PASOS_EDICION.length, error };

  if (listo) {
    return (
      <MarcoAsistente {...marco} titulo="¡Listo!" listo vista="listo" pie={<div className="flex justify-end"><Link to="/competencias" className={principal}>Ver mis competencias</Link></div>}>
        <p className="mb-3 text-sm text-slate-700">{nombre} {b.temporada.nombre.trim()} quedó creado. A los equipos ya les avisamos.</p>
        <ul className="space-y-2">
          {listo.categorias.map((c) => (
            <Hecho key={c.competenciaId}>
              <Link to={`/competencias/${c.competenciaId}`} className="font-semibold text-brand-700 underline">{c.nombre}</Link>
              {': '}
              {[
                cuantos(c.inscriptos, 'equipo inscripto', 'equipos inscriptos'),
                c.invitados ? cuantos(c.invitados, 'invitado', 'invitados') : null,
                c.partidos ? cuantos(c.partidos, 'partido armado', 'partidos armados') : null,
              ].filter(Boolean).join(', ')}.
            </Hecho>
          ))}
        </ul>
        {listo.categorias.some((c) => c.partidos) ? (
          <p className="mt-3 text-sm text-slate-600">
            Los partidos todavía no tienen día ni sede.{' '}
            <Link to="/jornadas" className="inline-flex min-h-11 items-center font-semibold text-brand-700 underline">Armar la primera jornada</Link>
          </p>
        ) : null}
      </MarcoAsistente>
    );
  }

  if (abierta) {
    const c = categoriaCompleta(b, abierta);
    const d = datosDe(datos, abierta);
    const cambiar = (nueva: Borrador) => setB(cambiarCategoria(b, abierta, nueva));
    const i = DETALLE.indexOf(detalle);
    const pendiente = faltaEnCategoria(b, datos, abierta);
    return (
      <MarcoAsistente
        {...marco}
        titulo={TITULO_DETALLE[detalle]}
        subtitulo={`${nombre} · ${abierta}`}
        vista={`${abierta}:${detalle}`}
        pie={
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => (i ? irA('categorias', abierta, DETALLE[i - 1]) : irA('categorias'))} className={secundario}>Atrás</button>
            <p id="alta-falta" aria-live="polite" className="min-w-0 flex-1 text-right text-xs text-slate-600">{pendiente ?? ''}</p>
            <button type="button" disabled={!!pendiente} aria-describedby="alta-falta" className={principal}
              onClick={() => (i < DETALLE.length - 1 ? irA('categorias', abierta, DETALLE[i + 1]) : irA('categorias'))}>
              {i < DETALLE.length - 1 ? 'Seguir' : 'Guardar'}
            </button>
          </div>
        }
      >
        {detalle === 'como' ? <PasoComo b={c} datos={d} organizacion={organizacion.nombre} onChange={cambiar} recomendada={DURACIONES.find((x) => x.valor === b.duracion)?.recomendada} /> : null}
        {detalle === 'quienes' ? <PasoQuienes key={abierta} b={c} datos={d} todos={equipos} errorEquipos={errorEquipos} onReintentar={cargarEquipos} onChange={cambiar} /> : null}
        {detalle === 'revisar' ? <PasoRevisar b={c} datos={d} organizacion={organizacion.nombre} onChange={cambiar} /> : null}
      </MarcoAsistente>
    );
  }

  return (
    <MarcoAsistente
      {...marco}
      titulo={TITULOS[paso]}
      subtitulo={paso !== 'cuales' || certamenId ? [nombre, paso === 'categorias' ? b.temporada.nombre.trim() : ''].filter(Boolean).join(' ') : undefined}
      vista={paso}
      pie={
        <div className="flex items-center gap-2">
          {indice > 0
            ? <button type="button" disabled={creando} onClick={() => irA(PASOS_EDICION[indice - 1])} className={secundario}>Atrás</button>
            : <Link to="/competencias/nueva" className={secundario}>Atrás</Link>}
          <p id="alta-falta" aria-live="polite" className="min-w-0 flex-1 text-right text-xs text-slate-600">{cargando ? '' : falta ?? ''}</p>
          {paso === 'categorias'
            ? <button type="button" onClick={() => void crear()} disabled={creando || !!falta} aria-describedby="alta-falta" className={principal}>{creando ? 'Creando…' : claves.length === 1 ? 'Crear' : `Crear las ${claves.length}`}</button>
            : <button type="button" onClick={() => irA(PASOS_EDICION[indice + 1])} disabled={cargando || !!falta} aria-describedby="alta-falta" className={principal}>Seguir</button>}
        </div>
      }
    >
      {falloDatos ? (
        <p role="alert" className="text-sm text-slate-700">{falloDatos}{' '}
          <button type="button" onClick={cargarDatos} className="min-h-[2.75rem] font-semibold text-brand-700 underline">Reintentar</button>
        </p>
      ) : cargando ? <p role="status" className="text-sm text-slate-600">Trayendo la última edición…</p> : null}

      {!cargando && paso === 'cuales' ? (
        <div className="space-y-4">
          {!certamenId ? (
            <>
              <div>
                <label htmlFor="edicion-nombre" className="text-sm font-semibold text-slate-900">Nombre</label>
                <p className="text-xs text-slate-600">Sin el año ni la categoría. Por ejemplo: Torneo Nacional.</p>
                <input id="edicion-nombre" className={`${campo} mt-1.5`} maxLength={80} value={b.nombre} onChange={(e) => setB({ ...b, nombre: e.target.value })} />
              </div>
              <Fichas titulo="¿Cuánto dura?" valor={b.duracion ?? null} opciones={DURACIONES}
                onChange={(duracion) => setB({ ...b, duracion, tipo: DURACIONES.find((d) => d.valor === duracion)!.tipo })} />
            </>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            {(['Foam', 'Cloth'] as const).map((m) => {
              const suyas = ofrecidas(datos, creaCompetencias).filter((o) => o.modalidad === m);
              return suyas.length ? (
                <fieldset key={m}>
                  <legend className="mb-1 text-sm font-semibold text-slate-900">{m}</legend>
                  <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                    {suyas.map((o) => (
                      <label key={o.clave} className="flex min-h-[2.75rem] cursor-pointer items-center gap-3 px-3 text-sm font-semibold text-slate-900">
                        <input type="checkbox" aria-label={o.clave} className="h-5 w-5 shrink-0 rounded border-slate-400 text-brand-600" checked={!!b.categorias[o.clave]} onChange={() => setB(alternarCategoria(b, datos, o.clave))} />
                        {o.categoria}
                        {certamenId && !o.existe ? <span className="ml-auto text-xs font-normal text-slate-600">Nueva</span> : null}
                      </label>
                    ))}
                  </div>
                </fieldset>
              ) : null;
            })}
          </div>
        </div>
      ) : null}

      {paso === 'cuando' ? <PasoCuando valor={b.temporada} onChange={(temporada) => setB({ ...b, temporada })} /> : null}

      {paso === 'categorias' ? (
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {claves.map((c) => {
            const completa = categoriaCompleta(b, c);
            const d = datosDe(datos, c);
            const pendiente = faltaEnCategoria(b, datos, c);
            const avisos = pendiente ? [] : [avisoZonasVacias(completa, d), avisoSinDefinir(completa, d)].filter(Boolean);
            const n = completa.equipos.length;
            const partidos = !pendiente && armaFixture(completa, d) ? fixturePosible(completa, d).partidos : 0;
            return (
              <li key={c} className="flex items-center gap-3 py-1.5 pl-4 pr-2">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900">{c}</p>
                  <p className={`text-xs ${pendiente ? 'font-semibold text-amber-800' : 'text-slate-600'}`}>
                    {pendiente ? 'Falta elegir cómo se juega' : [
                      nombreFormato(completa, d), n ? cuantos(n, 'equipo', 'equipos') : 'sin equipos por ahora'
                    ].join(' · ')}
                    {partidos ? <span className="hidden sm:inline"> · {cuantos(partidos, 'partido', 'partidos')}</span> : null}
                  </p>
                  {avisos.map((a) => <p key={a} className="text-xs text-amber-800">{a}</p>)}
                </div>
                <button type="button" aria-label={`${pendiente ? 'Elegir' : 'Cambiar'} ${c}`} onClick={() => irA('categorias', c)} className="min-h-[2.75rem] shrink-0 rounded-lg px-3 text-sm font-semibold text-brand-700 hover:bg-brand-50">
                  {pendiente ? 'Elegir' : 'Cambiar'}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </MarcoAsistente>
  );
}
