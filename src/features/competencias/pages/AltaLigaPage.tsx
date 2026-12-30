import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import SinOrganizacion from '../../../shared/components/SinOrganizacion/SinOrganizacion';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import { listCompetenciasByOrganizacion, type BackendCompetencia } from '../services/competenciasService';
import { crearAlta, getDatosAlta, listEquiposParaAlta, type DatosAlta, type EquipoOpcion, type ResultadoAlta } from '../services/altaGuiadaService';
import { armarPedido, borradorVacio, conLiga, pasoPermitido, pasosDe, queFalta, type Borrador, type Paso } from '../altaGuiada/reglas';
import { PasoComo, PasoCuando, PasoLiga, PasoQue, PasoRevisar } from '../altaGuiada/Pasos';
import PasoQuienes from '../altaGuiada/PasoQuienes';

const TITULOS: Record<Paso, string> = {
  que: '¿Qué querés armar?',
  liga: '¿Cómo es la liga?',
  cuando: '¿Cuándo se juega?',
  como: '¿Cómo se juega?',
  quienes: '¿Qué equipos juegan?',
  revisar: 'Revisá y creá',
};
const clave = (orgId: string) => `overtime_alta_liga:${orgId}`;

/** Recargar o cerrar sin querer no pierde lo cargado. Dura lo que dura la pestaña. */
const leerBorrador = (orgId: string): Borrador => {
  try {
    const guardado = JSON.parse(sessionStorage.getItem(clave(orgId)) ?? 'null');
    return guardado?.temporada && Array.isArray(guardado.equipos) ? guardado : borradorVacio();
  } catch {
    return borradorVacio();
  }
};

const boton = 'inline-flex min-h-[2.75rem] items-center justify-center rounded-lg px-5 text-sm font-semibold';
const principal = `${boton} bg-brand-600 text-white shadow-sm hover:bg-brand-700 disabled:bg-slate-200 disabled:text-slate-600 disabled:shadow-none`;
const secundario = `${boton} border border-slate-300 bg-white text-slate-700 hover:bg-slate-50`;

export default function AltaLigaPage() {
  const { organizacionSeleccionada } = useOrganizacion();
  if (!organizacionSeleccionada?.permisos) return <SinOrganizacion />;
  // Con otra organización el asistente empieza de nuevo: el borrador es de cada una.
  return <Asistente key={organizacionSeleccionada.id} organizacion={organizacionSeleccionada} />;
}

function Asistente({ organizacion }: { organizacion: NonNullable<ReturnType<typeof useOrganizacion>['organizacionSeleccionada']> }) {
  const { permisos } = organizacion;
  const [params, setParams] = useSearchParams();
  const [b, setB] = useState<Borrador>(() => leerBorrador(organizacion.id));
  const [datos, setDatos] = useState<DatosAlta | null>(null);
  const [ligas, setLigas] = useState<BackendCompetencia[] | null>(null);
  const [errorLigas, setErrorLigas] = useState(false);
  const [equipos, setEquipos] = useState<EquipoOpcion[] | null>(null);
  const [errorEquipos, setErrorEquipos] = useState(false);
  const [cargandoLiga, setCargandoLiga] = useState(false);
  const [creando, setCreando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState<ResultadoAlta | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const cuerpo = useRef<HTMLDivElement>(null);
  const pedidoLiga = useRef(0);

  const pasos = pasosDe(b);
  // Mientras no llegan los datos de la liga no se puede saber si lo cargado sigue siendo válido.
  const esperandoDatos = !!b.ligaId && !datos;
  const paso = esperandoDatos ? 'que' : pasoPermitido(params.get('paso'), b, datos, organizacion.nombre);
  const falta = queFalta(paso, b, datos, organizacion.nombre);

  const irA = useCallback((destino: Paso, replace = false) => {
    setError(null);
    setParams({ paso: destino }, { replace });
  }, [setParams]);

  const cargarLigas = useCallback(() => {
    setErrorLigas(false);
    listCompetenciasByOrganizacion(organizacion.id).then(setLigas).catch(() => setErrorLigas(true));
  }, [organizacion.id]);
  const cargarEquipos = useCallback(() => {
    setErrorEquipos(false);
    listEquiposParaAlta(organizacion.id).then(setEquipos).catch(() => setErrorEquipos(true));
  }, [organizacion.id]);
  useEffect(() => { cargarLigas(); cargarEquipos(); }, [cargarLigas, cargarEquipos]);

  /** Trae la liga. Con `continuar`, conserva lo que ya estaba cargado (recarga de la página). */
  const traerLiga = useCallback(async (id: string, continuar: boolean) => {
    const turno = ++pedidoLiga.current;
    setCargandoLiga(true);
    setError(null);
    try {
      const d = await getDatosAlta(id);
      if (turno !== pedidoLiga.current) return;
      setDatos(d);
      if (!continuar) {
        setB(conLiga(borradorVacio(), d));
        irA('cuando');
      }
    } catch (e) {
      if (turno !== pedidoLiga.current) return;
      setB(borradorVacio());
      setError(e instanceof Error ? e.message : 'No pudimos traer esa liga.');
    } finally {
      if (turno === pedidoLiga.current) setCargandoLiga(false);
    }
  }, [irA]);

  // Al montar: el link "Nueva temporada" de una liga, o un borrador a medio hacer.
  useEffect(() => {
    const pedida = params.get('liga');
    if (pedida) void traerLiga(pedida, false);
    else if (b.ligaId) void traerLiga(b.ligaId, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sólo al montar
  }, []);

  useEffect(() => {
    if (!listo && b.ligaId !== undefined) sessionStorage.setItem(clave(organizacion.id), JSON.stringify(b));
  }, [b, listo, organizacion.id]);

  const montado = useRef(false);
  useEffect(() => {
    if (montado.current) titulo.current?.focus();
    montado.current = true;
    if (cuerpo.current) cuerpo.current.scrollTop = 0;
  }, [paso, listo]);

  const elegir = (ligaId: string | null) => {
    if (ligaId === b.ligaId && (ligaId === null || datos)) { irA(ligaId === null ? 'liga' : 'cuando'); return; }
    if (ligaId) { void traerLiga(ligaId, false); return; }
    pedidoLiga.current += 1;
    setCargandoLiga(false);
    setDatos(null);
    setB({ ...borradorVacio(), ligaId: null });
    irA('liga');
  };

  const empezarDeNuevo = () => {
    sessionStorage.removeItem(clave(organizacion.id));
    setDatos(null);
    setB(borradorVacio());
    setListo(null);
    irA('que', true);
    cargarLigas();
  };

  const crear = async () => {
    setCreando(true);
    setError(null);
    try {
      const r = await crearAlta(armarPedido(b, datos, organizacion));
      sessionStorage.removeItem(clave(organizacion.id));
      setListo(r);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo crear. Probá de nuevo.');
    } finally {
      setCreando(false);
    }
  };

  const indice = pasos.indexOf(paso);
  const comunes = { b, datos, organizacion: organizacion.nombre, onChange: setB };
  const visibles = (ligas ?? []).filter((c) => permisos.gestiona(c._id))
    .sort((x, y) => Number(x.estado === 'finalizada') - Number(y.estado === 'finalizada') || (x.nombre ?? '').localeCompare(y.nombre ?? '', 'es'));

  return (
    <div className="relative min-h-[26rem] flex-1">
      <div className="absolute inset-0 mx-auto flex max-w-3xl flex-col gap-3">
        <header className="shrink-0">
          <div className="flex min-h-[1.75rem] items-center justify-between gap-3">
            <p className="text-xs font-semibold text-slate-600">{listo ? 'Terminado' : `Paso ${indice + 1} de ${pasos.length}`}</p>
            {listo ? null : <Link to="/competencias" className="-my-2 inline-flex min-h-[2.75rem] items-center text-sm font-semibold text-slate-600 hover:text-slate-900">Salir</Link>}
          </div>
          <div aria-hidden="true" className="flex gap-1">
            {pasos.map((p, i) => <span key={p} className={`h-1.5 flex-1 rounded-full ${listo || i <= indice ? 'bg-brand-600' : 'bg-slate-200'}`} />)}
          </div>
          <h1 ref={titulo} tabIndex={-1} className="mt-3 text-xl font-semibold text-slate-900 outline-none">{listo ? '¡Listo!' : TITULOS[paso]}</h1>
          {datos && !listo && paso !== 'que' ? <p className="truncate text-xs text-slate-600">{datos.competencia.nombre}</p> : null}
        </header>

        <div ref={cuerpo} className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-1">
          {listo ? <Final r={listo} b={b} /> : cargandoLiga ? (
            <p className="text-sm text-slate-600" role="status">Trayendo la liga…</p>
          ) : (
            <>
              {paso === 'que' ? (
                <PasoQue b={b} ligas={visibles} puedeCrear={permisos.creaCompetencias} cargando={!ligas && !errorLigas} error={errorLigas} onElegir={elegir} onReintentar={cargarLigas} />
              ) : null}
              {paso === 'liga' ? <PasoLiga {...comunes} /> : null}
              {paso === 'cuando' ? <PasoCuando {...comunes} /> : null}
              {paso === 'como' ? <PasoComo {...comunes} /> : null}
              {paso === 'quienes' ? <PasoQuienes b={b} datos={datos} todos={equipos} errorEquipos={errorEquipos} onReintentar={cargarEquipos} onChange={setB} /> : null}
              {paso === 'revisar' ? <PasoRevisar {...comunes} /> : null}
            </>
          )}
        </div>

        <footer className="shrink-0 border-t border-slate-200 pt-3">
          {error ? <p role="alert" className="mb-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
          {listo ? (
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={empezarDeNuevo} className={secundario}>Armar otra</button>
              <Link to={`/competencias/${listo.competenciaId}`} className={principal}>Ver la liga</Link>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              {indice > 0 ? <button type="button" disabled={creando} onClick={() => irA(pasos[indice - 1])} className={secundario}>Atrás</button> : null}
              <p id="alta-falta" aria-live="polite" className="min-w-0 flex-1 text-right text-xs text-slate-600">{falta && !cargandoLiga ? falta : ''}</p>
              {paso === 'revisar' ? (
                <button type="button" onClick={() => void crear()} disabled={creando} className={principal}>{creando ? 'Creando…' : 'Crear'}</button>
              ) : (
                <button type="button" onClick={() => irA(pasos[indice + 1])} disabled={!!falta || cargandoLiga} aria-describedby="alta-falta" className={principal}>Seguir</button>
              )}
            </div>
          )}
        </footer>
      </div>
    </div>
  );
}

function Final({ r, b }: { r: ResultadoAlta; b: Borrador }) {
  const s = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-700">La temporada {b.temporada.nombre.trim()} quedó creada.</p>
      <ul className="space-y-2">
        {r.inscriptos ? <Hecho>{s(r.inscriptos, 'equipo ya está inscripto', 'equipos ya están inscriptos')}. Les avisamos.</Hecho> : null}
        {r.invitados ? <Hecho>{s(r.invitados, 'equipo recibió la invitación', 'equipos recibieron la invitación')}. {r.invitados === 1 ? 'Se suma' : 'Se suman'} al aceptar.</Hecho> : null}
        {r.partidos ? <Hecho>{s(r.partidos, 'partido armado', 'partidos armados')}, con fecha a confirmar.</Hecho> : null}
      </ul>
      {r.partidos ? (
        <Link to={`/partidos?competencia=${r.competenciaId}&temporada=${r.temporadaId}`} className="inline-flex min-h-[2.75rem] items-center text-sm font-semibold text-brand-700 underline">
          Ponerles día y sede
        </Link>
      ) : (
        <p className="text-sm text-slate-600">Cuando estén todos los equipos, entrá a la liga y tocá «Generar fixture».</p>
      )}
    </div>
  );
}

const Hecho = ({ children }: { children: React.ReactNode }) => (
  <li className="flex gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900">
    <span aria-hidden="true" className="font-bold text-emerald-700">✓</span><span>{children}</span>
  </li>
);
