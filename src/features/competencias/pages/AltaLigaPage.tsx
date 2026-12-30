import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import SinOrganizacion from '../../../shared/components/SinOrganizacion/SinOrganizacion';
import { useOrganizacion } from '../../../app/providers/OrganizacionContext';
import { listCompetenciasByOrganizacion, type BackendCompetencia } from '../services/competenciasService';
import { crearAlta, getDatosAlta, listEquiposParaAlta, type DatosAlta, type EquipoOpcion, type ResultadoAlta } from '../services/altaGuiadaService';
import { armarPedido, borradorVacio, conLiga, PASOS, pasoPermitido, queFalta, type Borrador, type Paso } from '../altaGuiada/reglas';
import { Hecho, MarcoAsistente, principal, secundario } from '../altaGuiada/piezas';
import { PasoComo, PasoCuando, PasoQue, PasoRevisar } from '../altaGuiada/Pasos';
import PasoQuienes from '../altaGuiada/PasoQuienes';

const TITULOS: Record<Paso, string> = {
  que: '¿Qué querés armar?',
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

export default function AltaLigaPage() {
  const { organizacionSeleccionada } = useOrganizacion();
  if (!organizacionSeleccionada?.permisos) return <SinOrganizacion />;
  // Con otra organización el asistente empieza de nuevo: el borrador es de cada una.
  return <Asistente key={organizacionSeleccionada.id} organizacion={organizacionSeleccionada} />;
}

function Asistente({ organizacion }: { organizacion: NonNullable<ReturnType<typeof useOrganizacion>['organizacionSeleccionada']> }) {
  const { permisos } = organizacion;
  const navigate = useNavigate();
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
  const pedidoLiga = useRef(0);

  const pasos = PASOS;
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

  const elegir = (ligaId: string) => {
    if (ligaId === b.ligaId && datos) irA('cuando');
    else void traerLiga(ligaId, false);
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
    <MarcoAsistente
      titulo={listo ? '¡Listo!' : TITULOS[paso]}
      subtitulo={datos && !listo && paso !== 'que' ? datos.competencia.nombre : undefined}
      indice={indice}
      total={pasos.length}
      listo={!!listo}
      vista={listo ? 'listo' : paso}
      error={error}
      pie={listo ? (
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
    >
      {listo ? <Final r={listo} b={b} /> : cargandoLiga ? (
        <p className="text-sm text-slate-600" role="status">Trayendo la liga…</p>
      ) : (
        <>
          {paso === 'que' ? (
            <PasoQue b={b} ligas={visibles} puedeCrear={permisos.creaCompetencias} cargando={!ligas && !errorLigas} error={errorLigas} onElegir={elegir}
              onEdicion={(certamen) => navigate(`/competencias/edicion${certamen ? `?certamen=${certamen}` : ''}`)} onReintentar={cargarLigas} />
          ) : null}
          {paso === 'cuando' ? <PasoCuando valor={b.temporada} onChange={(temporada) => setB({ ...b, temporada })} /> : null}
          {paso === 'como' ? <PasoComo {...comunes} /> : null}
          {paso === 'quienes' ? <PasoQuienes b={b} datos={datos} todos={equipos} errorEquipos={errorEquipos} onReintentar={cargarEquipos} onChange={setB} /> : null}
          {paso === 'revisar' ? <PasoRevisar {...comunes} /> : null}
        </>
      )}
    </MarcoAsistente>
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
